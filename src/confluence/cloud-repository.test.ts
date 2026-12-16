import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { describe, expect, it, vi } from 'vitest';
import { NodeHttpTransport, TransportError, type JsonRequest } from './transport';
import { ConfluenceCloudRepository } from './cloud-repository';

const BASE_URL = 'https://example.atlassian.net/wiki';
const OWNERSHIP = { schemaVersion: 1, destinationId: 'docs', sourcePath: 'note.md' } as const;

function signal(): AbortSignal {
  return new AbortController().signal;
}

function fakeTransport(responses: unknown[]): NodeHttpTransport {
  return {
    requestJson: vi.fn(async (_request: JsonRequest) => {
      const response = responses.shift();
      if (response instanceof Error) throw response;
      return response;
    }),
    requestEmpty: vi.fn(async (_request: JsonRequest) => undefined),
  } as unknown as NodeHttpTransport;
}

function requests(transport: NodeHttpTransport, method: 'requestJson' | 'requestEmpty' = 'requestJson'): JsonRequest[] {
  return vi.mocked(transport[method]).mock.calls.map(([request]) => request);
}

const space = { id: '98304', key: 'DOC' };

describe('ConfluenceCloudRepository', () => {
  it('reads a page through v2 and maps space ID, parent ID, and ownership', async () => {
    const transport = fakeTransport([
      {
        id: '123', title: 'Note', spaceId: '98304', parentId: '42',
        version: { number: 4 }, _links: { webui: '/spaces/DOC/pages/123/Note' },
      },
      space,
      { results: [{ id: 'p1', key: 'obsidian-confluence-publisher', value: OWNERSHIP }] },
    ]);

    const page = await new ConfluenceCloudRepository(transport, BASE_URL).getPage('123', signal());

    expect(page).toEqual({
      id: '123', title: 'Note', spaceKey: 'DOC', parentPageId: '42', version: 4,
      webui: '/spaces/DOC/pages/123/Note', ownership: OWNERSHIP,
    });
    expect(requests(transport).map((request) => request.path)).toEqual([
      '/api/v2/pages/123?status=current',
      '/api/v2/spaces/98304',
      '/api/v2/pages/123/properties?key=obsidian-confluence-publisher',
    ]);
  });

  it('treats an empty property collection as an unowned page', async () => {
    const transport = fakeTransport([
      { id: '123', title: 'Note', spaceId: '98304', parentId: null, version: { number: 1 } },
      space,
      { results: [] },
    ]);

    const page = await new ConfluenceCloudRepository(transport, BASE_URL).getPage('123', signal());

    expect(page?.ownership).toBeNull();
    expect(page?.parentPageId).toBeNull();
  });

  it('returns null only when getPage receives a 404', async () => {
    const transport = fakeTransport([new TransportError('http', 'missing', 404)]);

    await expect(new ConfluenceCloudRepository(transport, BASE_URL).getPage('x', signal())).resolves.toBeNull();
  });

  it('rejects malformed ownership instead of treating the page as unowned', async () => {
    const transport = fakeTransport([
      { id: '123', title: 'Note', spaceId: '98304', version: { number: 1 } },
      space,
      { results: [{ key: 'obsidian-confluence-publisher', value: { schemaVersion: 2 } }] },
    ]);

    await expect(new ConfluenceCloudRepository(transport, BASE_URL).getPage('123', signal()))
      .rejects.toThrow('invalid ownership property');
  });

  it('searches titles by resolved space ID and follows v2 next links without doubling /wiki', async () => {
    const transport = fakeTransport([
      { results: [space] },
      {
        results: [{ id: 'one', title: 'Same', spaceId: '98304', parentId: '42', version: { number: 1 } }],
        _links: { next: '/wiki/api/v2/pages?space-id=98304&title=Same&cursor=abc' },
      },
      { results: [] },
      {
        results: [{ id: 'two', title: 'Same', spaceId: '98304', parentId: '77', version: { number: 1 } }],
      },
      { results: [] },
    ]);
    const repository = new ConfluenceCloudRepository(transport, BASE_URL);

    const pages = await repository.findPagesByTitle('DOC', 'Same', signal());

    expect(pages.map((page) => [page.id, page.spaceKey, page.parentPageId])).toEqual([
      ['one', 'DOC', '42'],
      ['two', 'DOC', '77'],
    ]);
    const paths = requests(transport).map((request) => request.path);
    expect(paths[0]).toBe('/api/v2/spaces?keys=DOC&limit=1');
    expect(paths[1]).toBe('/api/v2/pages?space-id=98304&title=Same&status=current&limit=100');
    expect(paths[3]).toBe('/api/v2/pages?space-id=98304&title=Same&cursor=abc');
  });

  it('reports a space key that the account cannot see', async () => {
    const transport = fakeTransport([{ results: [] }]);

    await expect(new ConfluenceCloudRepository(transport, BASE_URL).findPagesByTitle('NOPE', 'T', signal()))
      .rejects.toThrow('Confluence space NOPE was not found');
  });

  it('sends v2 create, ownership, update, and delete payloads and caches the space ID', async () => {
    const transport = fakeTransport([
      { results: [space] },
      { id: '500', title: 'New', spaceId: '98304', parentId: '42', version: { number: 1 } },
      { id: 'prop', key: 'obsidian-confluence-publisher', value: OWNERSHIP },
      { id: '501', title: 'Other', spaceId: '98304', parentId: '42', version: { number: 1 } },
    ]);
    const repository = new ConfluenceCloudRepository(transport, BASE_URL);
    const abort = signal();

    const created = await repository.createPage('DOC', '42', 'New', '<p>x</p>', abort);
    await repository.setPageOwnership('500', OWNERSHIP, abort);
    await repository.createPage('DOC', '42', 'Other', '<p>y</p>', abort);
    await repository.updatePage('500', 'New', '<p>z</p>', 1, abort);
    await repository.deletePage('500', abort);

    expect(created).toMatchObject({ id: '500', spaceKey: 'DOC', parentPageId: '42', ownership: null });
    const json = requests(transport);
    expect(json.map((request) => `${request.method} ${request.path}`)).toEqual([
      'GET /api/v2/spaces?keys=DOC&limit=1',
      'POST /api/v2/pages',
      'POST /api/v2/pages/500/properties',
      'POST /api/v2/pages',
    ]);
    expect(JSON.parse(json[1].body as string)).toEqual({
      spaceId: '98304', status: 'current', title: 'New', parentId: '42',
      body: { representation: 'storage', value: '<p>x</p>' },
    });
    expect(JSON.parse(json[2].body as string)).toEqual({ key: 'obsidian-confluence-publisher', value: OWNERSHIP });
    const empty = requests(transport, 'requestEmpty');
    expect(empty.map((request) => `${request.method} ${request.path}`)).toEqual([
      'PUT /api/v2/pages/500',
      'DELETE /api/v2/pages/500',
      'DELETE /api/v2/pages/500?purge=true',
    ]);
    expect(JSON.parse(empty[0].body as string)).toEqual({
      id: '500', status: 'current', title: 'New',
      body: { representation: 'storage', value: '<p>z</p>' },
      version: { number: 2 },
    });
    expect([...json, ...empty].every((request) => request.signal === abort)).toBe(true);
  });

  it('lists attachments through v2 and updates an existing one through the v1 upload endpoint', async () => {
    const transport = fakeTransport([
      {
        results: [{ id: 'att1', title: 'other.png', mediaType: 'image/png' }],
        _links: { next: '/wiki/api/v2/pages/500/attachments?cursor=n' },
      },
      { results: [{ id: 'att2', title: 'image.png', mediaType: 'image/png' }] },
      { results: [{ id: 'att2', title: 'image.png' }], size: 1 },
      { results: [{ id: 'att3', title: 'new.png' }], size: 1 },
    ]);
    const repository = new ConfluenceCloudRepository(transport, BASE_URL);

    await expect(repository.putAttachment('500', 'image.png', new ArrayBuffer(1), 'image/png', signal()))
      .resolves.toBe('updated');
    await expect(repository.putAttachment('500', 'new.png', new ArrayBuffer(1), 'image/png', signal()))
      .resolves.toBe('created');

    expect(requests(transport).map((request) => `${request.method} ${request.path}`)).toEqual([
      'GET /api/v2/pages/500/attachments?limit=100',
      'GET /api/v2/pages/500/attachments?cursor=n',
      'POST /rest/api/content/500/child/attachment/att2/data',
      'POST /rest/api/content/500/child/attachment',
    ]);
  });

  it.each(['trashed', 'archived', 'draft', 'deleted'])(
    'treats a %s page as missing so it is never restored instead of updated',
    async (status) => {
      const transport = fakeTransport([
        { id: '123', status, title: 'Note', spaceId: '98304', parentId: '42', version: { number: 2 } },
      ]);

      await expect(new ConfluenceCloudRepository(transport, BASE_URL).getPage('123', signal())).resolves.toBeNull();
      expect(transport.requestJson).toHaveBeenCalledTimes(1);
    },
  );

  it('propagates getPage errors other than 404', async () => {
    const error = new TransportError('http', 'server failed', 500);

    await expect(new ConfluenceCloudRepository(fakeTransport([error]), BASE_URL).getPage('1', signal()))
      .rejects.toBe(error);
  });

  it('propagates ownership lookup errors other than 404 instead of treating the page as unowned', async () => {
    const error = new TransportError('http', 'forbidden', 403);
    const transport = fakeTransport([
      { id: '123', status: 'current', title: 'Note', spaceId: '98304', version: { number: 1 } },
      space,
      error,
    ]);

    await expect(new ConfluenceCloudRepository(transport, BASE_URL).getPage('123', signal())).rejects.toBe(error);
  });

  it('maps an invisible space to an empty key so the planner reports a location mismatch', async () => {
    const transport = fakeTransport([
      { id: '123', title: 'Note', spaceId: '1', parentId: '42', version: { number: 1 } },
      new TransportError('http', 'missing', 404),
      { results: [] },
    ]);

    const page = await new ConfluenceCloudRepository(transport, BASE_URL).getPage('123', signal());

    expect(page?.spaceKey).toBe('');
  });

  it('explains a space key that differs only by case', async () => {
    const transport = fakeTransport([{ results: [space] }]);

    await expect(new ConfluenceCloudRepository(transport, BASE_URL).findPagesByTitle('doc', 'T', signal()))
      .rejects.toThrow('space keys are case-sensitive');
  });

  it('accepts same-origin absolute next links and rejects other origins', async () => {
    const sameOrigin = fakeTransport([
      { results: [], _links: { next: 'https://example.atlassian.net/wiki/api/v2/pages/5/attachments?cursor=a' } },
      { results: [] },
    ]);
    await new ConfluenceCloudRepository(sameOrigin, BASE_URL)
      .putAttachment('5', 'a.png', new ArrayBuffer(1), 'image/png', signal())
      .catch(() => undefined);
    expect(requests(sameOrigin)[1].path).toBe('/api/v2/pages/5/attachments?cursor=a');

    const foreign = fakeTransport([
      { results: [], _links: { next: 'https://evil.example.com/wiki/api/v2/pages/5/attachments?cursor=a' } },
    ]);
    await expect(new ConfluenceCloudRepository(foreign, BASE_URL)
      .putAttachment('5', 'a.png', new ArrayBuffer(1), 'image/png', signal()))
      .rejects.toThrow('different origin');
  });

  it('keeps a rollback successful when only the purge is refused', async () => {
    const transport = fakeTransport([]);
    vi.mocked(transport.requestEmpty)
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new TransportError('http', 'forbidden', 403));

    await expect(new ConfluenceCloudRepository(transport, BASE_URL).deletePage('9', signal())).resolves.toBeUndefined();
  });

  it('fails a rollback when moving the page to the trash fails', async () => {
    const error = new TransportError('http', 'forbidden', 403);
    const transport = fakeTransport([]);
    vi.mocked(transport.requestEmpty).mockRejectedValueOnce(error);

    await expect(new ConfluenceCloudRepository(transport, BASE_URL).deletePage('9', signal())).rejects.toBe(error);
    expect(transport.requestEmpty).toHaveBeenCalledTimes(1);
  });

  it('sends paginated v2 requests under a single /wiki prefix through the real transport', async () => {
    const seen: string[] = [];
    const server = createServer((req: IncomingMessage, res: ServerResponse) => {
      seen.push(req.url ?? '');
      const body = req.url?.startsWith('/wiki/api/v2/spaces?')
        ? { results: [space] }
        : req.url?.includes('cursor=')
          ? { results: [] }
          : req.url?.startsWith('/wiki/api/v2/pages?')
            ? { results: [], _links: { next: '/wiki/api/v2/pages?space-id=98304&cursor=YWJj%2FZA%3D%3D' } }
            : null;
      res.writeHead(body === null ? 404 : 200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(body ?? {}));
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    try {
      const { port } = server.address() as AddressInfo;
      const baseUrl = `http://127.0.0.1:${port}/wiki`;
      const transport = new NodeHttpTransport({ baseUrl, headers: {} });

      await new ConfluenceCloudRepository(transport, baseUrl).findPagesByTitle('DOC', 'T', signal());

      expect(seen).toEqual([
        '/wiki/api/v2/spaces?keys=DOC&limit=1',
        '/wiki/api/v2/pages?space-id=98304&title=T&status=current&limit=100',
        '/wiki/api/v2/pages?space-id=98304&cursor=YWJj%2FZA%3D%3D',
      ]);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it.each([
    ['site-relative', '/wiki/api/v2/pages/5/attachments?cursor=a'],
    ['gateway-relative', '/ex/confluence/cid/wiki/api/v2/pages/5/attachments?cursor=a'],
    ['gateway-absolute', 'https://api.atlassian.com/ex/confluence/cid/wiki/api/v2/pages/5/attachments?cursor=a'],
  ])('follows %s next links through the scoped-token gateway', async (_case, next) => {
    const transport = fakeTransport([
      { results: [], _links: { next } },
      { results: [] },
      { results: [{ id: 'att9', title: 'a.png' }], size: 1 },
    ]);
    const repository = new ConfluenceCloudRepository(
      transport, BASE_URL, 'https://api.atlassian.com/ex/confluence/cid/wiki',
    );

    await repository.putAttachment('5', 'a.png', new ArrayBuffer(1), 'image/png', signal());

    expect(requests(transport)[1].path).toBe('/api/v2/pages/5/attachments?cursor=a');
  });

  it('sends v2 requests under the gateway path through the real transport', async () => {
    const seen: string[] = [];
    const server = createServer((req: IncomingMessage, res: ServerResponse) => {
      seen.push(req.url ?? '');
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(req.url?.includes('/api/v2/spaces?') ? { results: [space] } : { results: [] }));
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    try {
      const { port } = server.address() as AddressInfo;
      const gateway = `http://127.0.0.1:${port}/ex/confluence/cid/wiki`;
      const transport = new NodeHttpTransport({ baseUrl: gateway, headers: {} });

      await new ConfluenceCloudRepository(transport, BASE_URL, gateway).findPagesByTitle('DOC', 'T', signal());

      expect(seen).toEqual([
        '/ex/confluence/cid/wiki/api/v2/spaces?keys=DOC&limit=1',
        '/ex/confluence/cid/wiki/api/v2/pages?space-id=98304&title=T&status=current&limit=100',
      ]);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('explains a gateway 404 on space lookup as a Cloud ID or token problem', async () => {
    const transport = fakeTransport([new TransportError('http', 'missing', 404)]);
    const repository = new ConfluenceCloudRepository(
      transport, BASE_URL, 'https://api.atlassian.com/ex/confluence/cid/wiki',
    );

    await expect(repository.findPagesByTitle('DOC', 'T', signal()))
      .rejects.toThrow('Check the Cloud ID, the API token, and its scopes');
  });

  it('keeps the site 404 error unchanged without the gateway', async () => {
    const error = new TransportError('http', 'missing', 404);

    await expect(new ConfluenceCloudRepository(fakeTransport([error]), BASE_URL).findPagesByTitle('DOC', 'T', signal()))
      .rejects.toBe(error);
  });

  it('rejects a gateway pagination link for another Cloud ID', async () => {
    const transport = fakeTransport([
      { results: [], _links: { next: '/ex/confluence/OTHER/wiki/api/v2/pages/5/attachments?cursor=a' } },
    ]);
    const repository = new ConfluenceCloudRepository(
      transport, BASE_URL, 'https://api.atlassian.com/ex/confluence/cid/wiki',
    );

    await expect(repository.putAttachment('5', 'a.png', new ArrayBuffer(1), 'image/png', signal()))
      .rejects.toThrow('different Cloud site');
  });

  it('deletes the ownership property by its ID and nothing when it is absent', async () => {
    const transport = fakeTransport([
      { results: [{ id: '77', key: 'obsidian-confluence-publisher', value: OWNERSHIP }] },
      { results: [] },
    ]);
    const repository = new ConfluenceCloudRepository(transport, BASE_URL);

    await repository.deletePageOwnership('500', signal());
    await repository.deletePageOwnership('501', signal());

    expect(requests(transport, 'requestEmpty').map((request) => `${request.method} ${request.path}`))
      .toEqual(['DELETE /api/v2/pages/500/properties/77']);
  });
});
