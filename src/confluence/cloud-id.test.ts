import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { detectCloudId } from './cloud-id';

const closers: Array<() => Promise<void>> = [];

async function serve(
  status: number,
  contentType: string,
  body: string,
): Promise<{ url: string; seen: IncomingMessage[] }> {
  const seen: IncomingMessage[] = [];
  const server = createServer((req: IncomingMessage, res: ServerResponse) => {
    seen.push(req);
    res.writeHead(status, { 'Content-Type': contentType });
    res.end(body);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  closers.push(() => new Promise<void>((resolve) => server.close(() => resolve())));
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, seen };
}

afterEach(async () => {
  await Promise.all(closers.splice(0).map((close) => close()));
});

describe('detectCloudId', () => {
  it('reads tenant_info from the site origin without credentials', async () => {
    const site = await serve(200, 'application/json', '{"cloudId":"0d1e2f3a-4b5c"}');

    await expect(detectCloudId(`${site.url}/wiki/spaces/DOC`)).resolves.toBe('0d1e2f3a-4b5c');
    expect(site.seen[0].url).toBe('/_edge/tenant_info');
    expect(site.seen[0].headers.authorization).toBeUndefined();
  });

  it.each([
    ['a missing cloudId', '{}'],
    ['a path-unsafe cloudId', '{"cloudId":"../x"}'],
  ])('rejects %s', async (_case, body) => {
    const site = await serve(200, 'application/json', body);

    await expect(detectCloudId(site.url)).rejects.toThrow('valid Cloud ID');
  });

  it('explains a missing site without echoing the HTML error page', async () => {
    const site = await serve(404, 'text/html', '<html><body>Site not found</body></html>');

    const error: unknown = await detectCloudId(site.url).then(() => null, (caught: unknown) => caught);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe(`No Atlassian Cloud site was found at ${site.url}.`);
  });

  it('explains a successful non-JSON answer from a site that is not Atlassian Cloud', async () => {
    const site = await serve(200, 'text/html', '<html>Server/DC login</html>');

    await expect(detectCloudId(site.url)).rejects.toThrow('did not return Cloud ID information');
  });
});
