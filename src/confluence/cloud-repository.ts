import {
  PAGE_OWNERSHIP_PROPERTY,
  type PageOwnership,
  type ResolvedPage,
} from '../domain/publication';
import {
  ATTACHMENT_LIMIT,
  ConfluenceRepository,
  assertUnvisited,
  isRecord,
  parseOwnershipProperty,
} from './repository';
import { TransportError, type NodeHttpTransport } from './transport';
import type { ConfluenceAttachmentResponse } from './types';

const PAGE_LIMIT = 100;

interface CloudPageResponse {
  id: string;
  status?: string;
  title: string;
  spaceId: string;
  parentId?: string | null;
  version: { number: number };
  _links?: { webui?: string };
}

interface CloudCollection<T> {
  results: T[];
  _links?: { next?: string };
}

interface CloudSpaceResponse {
  id: string;
  key: string;
}

/**
 * Confluence Cloud repository.
 *
 * Cloud deprecates most REST API v1 content endpoints, so pages, content properties,
 * and attachment listings use REST API v2. v2 has no attachment upload endpoint, so
 * uploads keep the v1 `child/attachment` endpoints inherited from the base class.
 * v2 identifies spaces by numeric ID while the domain uses space keys, so this class
 * translates between them and caches both directions.
 *
 * `siteBaseUrl` is the site's `/wiki` URL. `apiBaseUrl` is where requests are sent: the
 * same URL for classic API tokens, or the `api.atlassian.com/ex/confluence/<cloudId>/wiki`
 * gateway for scoped API tokens.
 */
export class ConfluenceCloudRepository extends ConfluenceRepository {
  private readonly origins: Set<string>;
  private readonly viaGateway: boolean;
  private readonly contextPaths: string[];
  private readonly spaceIdsByKey = new Map<string, string>();
  private readonly spaceKeysById = new Map<string, string>();

  constructor(transport: NodeHttpTransport, siteBaseUrl: string, apiBaseUrl = siteBaseUrl) {
    super(transport);
    const site = new URL(siteBaseUrl);
    const api = new URL(apiBaseUrl);
    this.origins = new Set([site.origin, api.origin]);
    this.viaGateway = site.origin !== api.origin;
    // Longest first, so the gateway prefix is removed before the bare `/wiki` prefix.
    this.contextPaths = [...new Set([api.pathname, site.pathname])]
      .map((path) => path.replace(/\/+$/, ''))
      .filter((path) => path !== '')
      .sort((left, right) => right.length - left.length);
  }

  async getPage(pageId: string, signal: AbortSignal): Promise<ResolvedPage | null> {
    let response: unknown;
    try {
      response = await this.transport.requestJson<unknown>({
        method: 'GET',
        path: `/api/v2/pages/${encodeURIComponent(pageId)}?status=current`,
        signal,
      });
    } catch (error) {
      if (error instanceof TransportError && error.status === 404) return null;
      throw error;
    }
    if (!isCloudPageResponse(response)) throw new Error('Confluence returned an invalid page response.');
    // A trashed, archived, or draft page must look missing, as v1 GET does on Server/DC.
    // Otherwise the planner would plan an update, and a v2 PUT with status "current"
    // only restores such a page without writing the new body.
    if (response.status !== undefined && response.status !== 'current') return null;
    const spaceKey = await this.spaceKeyForId(response.spaceId, signal);
    const ownership = await this.fetchCloudOwnership(pageId, signal);
    return resolveCloudPage(response, spaceKey, ownership);
  }

  async findPagesByTitle(
    spaceKey: string,
    title: string,
    signal: AbortSignal,
  ): Promise<ResolvedPage[]> {
    const spaceId = await this.spaceIdForKey(spaceKey, signal);
    const query = new URLSearchParams({
      'space-id': spaceId,
      title,
      status: 'current',
      limit: String(PAGE_LIMIT),
    });
    let path: string | undefined = `/api/v2/pages?${query.toString()}`;
    const visited = new Set<string>();
    const pages: ResolvedPage[] = [];

    while (path !== undefined) {
      assertUnvisited(path, visited, 'page search');
      const collection = cloudCollection(await this.transport.requestJson<unknown>({
        method: 'GET', path, signal,
      }), isCloudPageResponse, 'page');
      for (const page of collection.results) {
        const pageSpaceKey = page.spaceId === spaceId
          ? spaceKey
          : await this.spaceKeyForId(page.spaceId, signal);
        const ownership = await this.fetchCloudOwnership(page.id, signal);
        pages.push(resolveCloudPage(page, pageSpaceKey, ownership));
      }
      path = this.nextPath(collection);
    }
    return pages;
  }

  async createPage(
    spaceKey: string,
    parentId: string,
    title: string,
    body: string,
    signal: AbortSignal,
  ): Promise<ResolvedPage> {
    const spaceId = await this.spaceIdForKey(spaceKey, signal);
    const page = await this.transport.requestJson<unknown>({
      method: 'POST',
      path: '/api/v2/pages',
      body: JSON.stringify({
        spaceId,
        status: 'current',
        title,
        parentId,
        body: { representation: 'storage', value: body },
      }),
      headers: { 'Content-Type': 'application/json' },
      signal,
    });
    if (!isCloudPageResponse(page)) throw new Error('Confluence returned an invalid page response.');
    return resolveCloudPage({ ...page, parentId: page.parentId ?? parentId }, spaceKey, null);
  }

  async setPageOwnership(
    pageId: string,
    ownership: PageOwnership,
    signal: AbortSignal,
  ): Promise<void> {
    await this.transport.requestJson<unknown>({
      method: 'POST',
      path: `/api/v2/pages/${encodeURIComponent(pageId)}/properties`,
      body: JSON.stringify({ key: PAGE_OWNERSHIP_PROPERTY, value: ownership }),
      headers: { 'Content-Type': 'application/json' },
      signal,
    });
  }

  async deletePageOwnership(pageId: string, signal: AbortSignal): Promise<void> {
    // v2 deletes a property by its own ID, not by key.
    const property = await this.fetchOwnershipProperty(pageId, signal);
    if (property === undefined) return;
    if (typeof property.id !== 'string' || property.id.length === 0) {
      throw new Error('Confluence returned an invalid content property response.');
    }
    await this.transport.requestEmpty({
      method: 'DELETE',
      path: `/api/v2/pages/${encodeURIComponent(pageId)}/properties/${encodeURIComponent(property.id)}`,
      signal,
    });
  }

  /**
   * Moves the page to the trash, then tries to purge it so rolled-back placeholders do
   * not accumulate there. Purging needs space admin permission and may hit the rollback
   * deadline, so any purge failure is ignored: the page has already left the published tree.
   */
  async deletePage(pageId: string, signal: AbortSignal): Promise<void> {
    const path = `/api/v2/pages/${encodeURIComponent(pageId)}`;
    await this.transport.requestEmpty({ method: 'DELETE', path, signal });
    try {
      await this.transport.requestEmpty({ method: 'DELETE', path: `${path}?purge=true`, signal });
    } catch {
      // Best effort only; see above.
    }
  }

  async updatePage(
    pageId: string,
    title: string,
    body: string,
    currentVersion: number,
    signal: AbortSignal,
  ): Promise<void> {
    await this.transport.requestEmpty({
      method: 'PUT',
      path: `/api/v2/pages/${encodeURIComponent(pageId)}`,
      body: JSON.stringify({
        id: pageId,
        status: 'current',
        title,
        body: { representation: 'storage', value: body },
        version: { number: currentVersion + 1 },
      }),
      headers: { 'Content-Type': 'application/json' },
      signal,
    });
  }

  protected async fetchAttachments(
    pageId: string,
    signal: AbortSignal,
  ): Promise<Map<string, ConfluenceAttachmentResponse>> {
    let path: string | undefined = `/api/v2/pages/${encodeURIComponent(pageId)}/attachments?limit=${ATTACHMENT_LIMIT}`;
    const visited = new Set<string>();
    const attachments = new Map<string, ConfluenceAttachmentResponse>();
    while (path !== undefined) {
      assertUnvisited(path, visited, 'attachment listing');
      const collection = cloudCollection(await this.transport.requestJson<unknown>({
        method: 'GET', path, signal,
      }), isCloudAttachmentResponse, 'attachment');
      for (const attachment of collection.results) {
        attachments.set(attachment.title, {
          id: attachment.id,
          title: attachment.title,
          metadata: typeof attachment.mediaType === 'string'
            ? { mediaType: attachment.mediaType }
            : undefined,
        });
      }
      path = this.nextPath(collection);
    }
    return attachments;
  }

  private async fetchCloudOwnership(
    pageId: string,
    signal: AbortSignal,
  ): Promise<PageOwnership | null> {
    const property = await this.fetchOwnershipProperty(pageId, signal);
    return property === undefined ? null : parseOwnershipProperty(pageId, property);
  }

  private async fetchOwnershipProperty(
    pageId: string,
    signal: AbortSignal,
  ): Promise<Record<string, unknown> | undefined> {
    const query = new URLSearchParams({ key: PAGE_OWNERSHIP_PROPERTY });
    let response: unknown;
    try {
      response = await this.transport.requestJson<unknown>({
        method: 'GET',
        path: `/api/v2/pages/${encodeURIComponent(pageId)}/properties?${query.toString()}`,
        signal,
      });
    } catch (error) {
      if (error instanceof TransportError && error.status === 404) return undefined;
      throw error;
    }
    const collection = cloudCollection(response, isRecord, 'content property');
    return collection.results.find((item) => item.key === PAGE_OWNERSHIP_PROPERTY);
  }

  private async spaceIdForKey(spaceKey: string, signal: AbortSignal): Promise<string> {
    const cached = this.spaceIdsByKey.get(spaceKey);
    if (cached !== undefined) return cached;
    const query = new URLSearchParams({ keys: spaceKey, limit: '1' });
    let response: unknown;
    try {
      response = await this.transport.requestJson<unknown>({
        method: 'GET', path: `/api/v2/spaces?${query.toString()}`, signal,
      });
    } catch (error) {
      // The gateway answers an unknown Cloud ID and rejected credentials alike with 404.
      if (this.viaGateway && error instanceof TransportError && error.status === 404) {
        throw new Error(
          `The Atlassian API gateway returned 404 while looking up space ${spaceKey}. Check the Cloud ID, the API token, and its scopes.`,
        );
      }
      throw error;
    }
    const collection = cloudCollection(response, isCloudSpaceResponse, 'space');
    const space = collection.results.find((item) => item.key === spaceKey);
    if (space === undefined) {
      const differentCase = collection.results.find(
        (item) => item.key.toLowerCase() === spaceKey.toLowerCase(),
      );
      if (differentCase !== undefined) {
        throw new Error(
          `Confluence space key ${spaceKey} does not match ${differentCase.key}; space keys are case-sensitive.`,
        );
      }
      throw new Error(this.viaGateway
        ? `Confluence space ${spaceKey} was not found or is not visible to this account. Check that the scoped API token includes read:space:confluence.`
        : `Confluence space ${spaceKey} was not found or is not visible to this account.`);
    }
    this.rememberSpace(space);
    return space.id;
  }

  private async spaceKeyForId(spaceId: string, signal: AbortSignal): Promise<string> {
    const cached = this.spaceKeysById.get(spaceId);
    if (cached !== undefined) return cached;
    let response: unknown;
    try {
      response = await this.transport.requestJson<unknown>({
        method: 'GET', path: `/api/v2/spaces/${encodeURIComponent(spaceId)}`, signal,
      });
    } catch (error) {
      // An invisible space cannot match any destination; the planner reports the mismatch.
      if (error instanceof TransportError && error.status === 404) return '';
      throw error;
    }
    if (!isCloudSpaceResponse(response)) throw new Error('Confluence returned an invalid space response.');
    this.rememberSpace(response);
    return response.key;
  }

  private rememberSpace(space: CloudSpaceResponse): void {
    this.spaceIdsByKey.set(space.key, space.id);
    this.spaceKeysById.set(space.id, space.key);
  }

  /**
   * v2 `_links.next` is root-relative and already contains a context path (`/wiki`, or
   * the gateway path), while the transport prefixes every request with the API base path.
   */
  private nextPath(collection: CloudCollection<unknown>): string | undefined {
    const next = collection._links?.next;
    if (next === undefined) return undefined;
    let path = next;
    if (/^[a-z][a-z\d+.-]*:/i.test(next) || next.startsWith('//')) {
      const url = new URL(next);
      if (!this.origins.has(url.origin)) {
        throw new Error('Confluence returned a pagination link to a different origin.');
      }
      path = `${url.pathname}${url.search}`;
    }
    const contextPath = this.contextPaths.find((prefix) => path.startsWith(`${prefix}/`));
    if (contextPath !== undefined) return path.slice(contextPath.length);
    if (path.startsWith('/ex/')) {
      throw new Error('Confluence returned a pagination link for a different Cloud site.');
    }
    return path;
  }
}

function resolveCloudPage(
  page: CloudPageResponse,
  spaceKey: string,
  ownership: PageOwnership | null,
): ResolvedPage {
  return {
    id: page.id,
    title: page.title,
    spaceKey,
    parentPageId: page.parentId ?? null,
    version: page.version.number,
    webui: page._links?.webui ?? null,
    ownership,
  };
}

function cloudCollection<T>(
  value: unknown,
  isItem: (item: unknown) => item is T,
  itemName: string,
): CloudCollection<T> {
  if (!isRecord(value) || !Array.isArray(value.results) || !value.results.every(isItem)) {
    throw new Error(`Confluence returned an invalid ${itemName} collection response.`);
  }
  if (value._links !== undefined && (
    !isRecord(value._links)
    || (value._links.next !== undefined && typeof value._links.next !== 'string')
  )) {
    throw new Error(`Confluence returned an invalid ${itemName} collection response.`);
  }
  return value as unknown as CloudCollection<T>;
}

function isCloudPageResponse(value: unknown): value is CloudPageResponse {
  if (
    !isRecord(value)
    || typeof value.id !== 'string'
    || value.id.length === 0
    || typeof value.title !== 'string'
    || typeof value.spaceId !== 'string'
    || !isRecord(value.version)
    || typeof value.version.number !== 'number'
    || !Number.isSafeInteger(value.version.number)
  ) return false;
  if (value.status !== undefined && typeof value.status !== 'string') return false;
  if (value.parentId !== undefined && value.parentId !== null && typeof value.parentId !== 'string') {
    return false;
  }
  if (value._links !== undefined && (
    !isRecord(value._links)
    || (value._links.webui !== undefined && typeof value._links.webui !== 'string')
  )) return false;
  return true;
}

function isCloudAttachmentResponse(
  value: unknown,
): value is { id: string; title: string; mediaType?: string } {
  return isRecord(value)
    && typeof value.id === 'string'
    && value.id.length > 0
    && typeof value.title === 'string';
}

function isCloudSpaceResponse(value: unknown): value is CloudSpaceResponse {
  return isRecord(value)
    && typeof value.id === 'string'
    && value.id.length > 0
    && typeof value.key === 'string';
}
