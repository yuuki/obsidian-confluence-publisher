import type { PublishRepository } from '../domain/publication';
import type { ConfluencePublisherSettings } from '../domain/settings';
import { apiBaseUrl, authorizationHeader, requiredSecret, siteBaseUrl } from '../domain/connection';
import type { SecretKind } from '../domain/credentials';
import { ConfluenceCloudRepository } from './cloud-repository';
import { ConfluenceRepository } from './repository';
import {
  NodeHttpTransport,
  validateConfluenceBaseUrl,
  type NodeHttpTransportOptions,
} from './transport';

export interface ConfluenceConnection {
  /** Publication identity and page-link base. Never the API gateway. */
  siteUrl: string;
  /** Where requests are sent: the site URL, or the API gateway for scoped Cloud tokens. */
  requestUrl: string;
  repository: PublishRepository;
}

/**
 * Validates the connection settings and builds the repository for one publish.
 * Throws a user-facing error before any request when settings are incomplete. The secret is
 * read only after every other setting is valid, because reading it can prompt the user.
 */
export async function createConfluenceConnection(
  settings: ConfluencePublisherSettings,
  readSecret: (kind: SecretKind) => Promise<string>,
  createTransport: (options: NodeHttpTransportOptions) => NodeHttpTransport
    = (options) => new NodeHttpTransport(options),
): Promise<ConfluenceConnection> {
  const siteUrl = siteBaseUrl(settings);
  const requestUrl = apiBaseUrl(settings);
  validateConfluenceBaseUrl(siteUrl);
  validateConfluenceBaseUrl(requestUrl);
  const authorization = authorizationHeader(settings, await readSecret(requiredSecret(settings)));
  const transport = createTransport({
    baseUrl: requestUrl,
    headers: { Authorization: authorization, Accept: 'application/json' },
  });
  const repository = settings.deployment === 'cloud'
    ? new ConfluenceCloudRepository(transport, siteUrl, requestUrl)
    : new ConfluenceRepository(transport);
  return { siteUrl, requestUrl, repository };
}
