import { isValidCloudId } from '../domain/connection';
import { NodeHttpTransport, TransportError } from './transport';

/**
 * Looks up a Cloud site's Cloud ID from `<origin>/_edge/tenant_info`.
 *
 * Atlassian's support documentation describes this endpoint for finding the Cloud ID, but
 * it is not a versioned REST API. It is therefore only used to fill in the setting on
 * request; publishing reads the stored Cloud ID and never depends on this lookup.
 * The endpoint is public, so no credentials are sent.
 */
export async function detectCloudId(
	siteBaseUrl: string,
	signal?: AbortSignal,
	timeoutMs?: number,
): Promise<string> {
	const transport = new NodeHttpTransport({
		baseUrl: new URL(siteBaseUrl).origin,
		headers: { Accept: 'application/json' },
		timeoutMs,
	});
	const origin = new URL(siteBaseUrl).origin;
	let response: unknown;
	try {
		response = await transport.requestJson<unknown>({
			method: 'GET', path: '/_edge/tenant_info', signal,
		});
	} catch (error) {
		throw new Error(describeTenantInfoError(error, origin));
	}
	const cloudId = typeof response === 'object' && response !== null && 'cloudId' in response
		? response.cloudId
		: undefined;
	if (typeof cloudId !== 'string' || !isValidCloudId(cloudId)) {
		throw new Error('The site did not return a valid Cloud ID.');
	}
	return cloudId;
}

/** Replaces raw response bodies (often an HTML error page) with a short explanation. */
function describeTenantInfoError(error: unknown, origin: string): string {
	if (!(error instanceof TransportError)) {
		return error instanceof Error ? error.message : String(error);
	}
	switch (error.code) {
		case 'http':
			return error.status === 404
				? `No Atlassian Cloud site was found at ${origin}.`
				: `${origin} answered the Cloud ID lookup with HTTP ${error.status}.`;
		case 'redirect':
			return `${origin} redirected the Cloud ID lookup. Check that the URL is your atlassian.net site.`;
		case 'content-type':
		case 'json':
			return `${origin} did not return Cloud ID information. Check that the URL is your atlassian.net site.`;
		default:
			return error.message;
	}
}
