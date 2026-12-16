import type { ConfluencePublisherSettings } from './settings';

type ConnectionSettings = Pick<
	ConfluencePublisherSettings,
	| 'deployment' | 'confluenceUrl' | 'authType' | 'token' | 'username' | 'password'
	| 'cloudEmail' | 'cloudApiToken' | 'cloudTokenType' | 'cloudId' | 'cloudIdSite'
>;

export const ATLASSIAN_API_GATEWAY = 'https://api.atlassian.com';
const ATLASSIAN_API_GATEWAY_HOST = new URL(ATLASSIAN_API_GATEWAY).hostname;

/**
 * Returns the Cloud site URL used as publication identity, or throws when the URL is the
 * API gateway. The gateway is shared by every site, so it cannot identify publications.
 * Server/Data Center URLs are returned unchanged.
 */
export function siteBaseUrl(settings: Pick<ConnectionSettings, 'deployment' | 'confluenceUrl'>): string {
	const url = effectiveBaseUrl(settings);
	if (settings.deployment === 'cloud' && hostnameOf(url) === ATLASSIAN_API_GATEWAY_HOST) {
		throw new Error(
			'Use your site URL (https://<site>.atlassian.net) as the Confluence URL, not the api.atlassian.com gateway URL.',
		);
	}
	return url;
}

/** Origin of the Cloud site, used to bind a Cloud ID to the site it was set for. */
export function cloudSiteOrigin(settings: Pick<ConnectionSettings, 'deployment' | 'confluenceUrl'>): string {
	try {
		return new URL(siteBaseUrl(settings)).origin;
	} catch {
		return '';
	}
}

/**
 * Returns the base URL that requests are sent to.
 *
 * Scoped Cloud API tokens are rejected by the site URL and must use the Atlassian API
 * gateway, which addresses the site by Cloud ID. Everything else uses the site URL.
 * Publication records and page links keep using {@link effectiveBaseUrl}, so switching
 * between classic and scoped tokens does not change any publication identity.
 */
export function apiBaseUrl(
	settings: Pick<
		ConnectionSettings,
		'deployment' | 'confluenceUrl' | 'cloudTokenType' | 'cloudId' | 'cloudIdSite'
	>,
): string {
	const site = siteBaseUrl(settings);
	if (settings.deployment !== 'cloud' || settings.cloudTokenType !== 'scoped') return site;
	const cloudId = settings.cloudId.trim();
	if (cloudId.length === 0) {
		throw new Error('Please set the Cloud ID in settings to use a scoped API token.');
	}
	if (!isValidCloudId(cloudId)) {
		throw new Error('Cloud ID may contain only letters, digits, and hyphens.');
	}
	// The gateway routes by Cloud ID alone, so a Cloud ID left over from another site would
	// send writes there while records and links name the configured site.
	const origin = cloudSiteOrigin(settings);
	if (settings.cloudIdSite !== origin) {
		throw new Error(
			`The Cloud ID was set for ${settings.cloudIdSite || 'another site'}, not ${origin || 'the configured URL'}. Press Detect or re-enter the Cloud ID.`,
		);
	}
	return `${ATLASSIAN_API_GATEWAY}/ex/confluence/${cloudId}/wiki`;
}

function hostnameOf(value: string): string {
	try {
		return new URL(value).hostname.toLowerCase();
	} catch {
		return '';
	}
}

/** Cloud IDs are usually UUIDs, but not always; only path-safe characters are required. */
export function isValidCloudId(value: string): boolean {
	return /^[A-Za-z0-9-]+$/.test(value);
}

/**
 * Returns the base URL that REST paths are joined to and publication records store.
 *
 * Confluence Cloud always serves its REST APIs and page URLs under `/wiki`, so any Cloud
 * URL is reduced to `<origin>/wiki`. A bare site URL, the `/wiki` URL, and a pasted page
 * URL such as `https://example.atlassian.net/wiki/spaces/DOC/overview` therefore produce
 * the same API base and publication identity.
 */
export function effectiveBaseUrl(settings: Pick<ConnectionSettings, 'deployment' | 'confluenceUrl'>): string {
	const trimmed = settings.confluenceUrl.trim().replace(/\/+$/, '');
	if (settings.deployment !== 'cloud') return trimmed;
	let url: URL;
	try {
		url = new URL(trimmed);
	} catch {
		// Leave invalid input untouched so URL validation reports it.
		return trimmed;
	}
	// Keep anything that is not a plain origin (credentials, query) for transport validation.
	if (url.username || url.password || url.search || url.hash || url.origin === 'null') return trimmed;
	return `${url.origin}/wiki`;
}

/**
 * Builds the Authorization header value.
 *
 * Server/Data Center accepts a Personal Access Token as a Bearer token or Basic Auth.
 * Confluence Cloud accepts only Basic Auth with the Atlassian account email and an API
 * token, so Cloud ignores `authType` and uses its own credential fields. Keeping them
 * separate from the Server/DC fields prevents a Server/DC password from being sent to
 * Cloud after the deployment is switched.
 */
export function authorizationHeader(settings: ConnectionSettings): string {
	if (settings.deployment === 'cloud') {
		const email = settings.cloudEmail.trim();
		const apiToken = settings.cloudApiToken.trim();
		if (email.length === 0 || apiToken.length === 0) {
			throw new Error('Please set your Atlassian account email and API token in settings.');
		}
		return basic(email, apiToken);
	}
	if (settings.authType === 'pat') {
		if (settings.token.length === 0) {
			throw new Error('Please set your Personal Access Token in settings.');
		}
		return `Bearer ${settings.token}`;
	}
	if (settings.username.length === 0 || settings.password.length === 0) {
		throw new Error('Please set username and password in settings.');
	}
	return basic(settings.username, settings.password);
}

function basic(username: string, password: string): string {
	return `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`;
}
