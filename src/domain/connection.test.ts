import { describe, expect, it } from 'vitest';
import {
	apiBaseUrl,
	authorizationHeader,
	cloudSiteOrigin,
	effectiveBaseUrl,
	isValidCloudId,
	requiredSecret,
	siteBaseUrl,
} from './connection';
import { DEFAULT_SETTINGS } from './settings';

describe('effectiveBaseUrl', () => {
	it.each([
		['https://example.atlassian.net', 'https://example.atlassian.net/wiki'],
		['https://example.atlassian.net/', 'https://example.atlassian.net/wiki'],
		['https://example.atlassian.net/wiki/', 'https://example.atlassian.net/wiki'],
		[' https://example.atlassian.net/wiki ', 'https://example.atlassian.net/wiki'],
		['https://example.atlassian.net/wiki/spaces/DOC/overview', 'https://example.atlassian.net/wiki'],
		['https://Example.Atlassian.net/wiki/spaces/DOC/pages/1/Title', 'https://example.atlassian.net/wiki'],
	])('reduces the Cloud URL %s to the /wiki base', (confluenceUrl, expected) => {
		expect(effectiveBaseUrl({ deployment: 'cloud', confluenceUrl })).toBe(expected);
	});

	it('keeps Server/Data Center context paths and strips trailing slashes only', () => {
		expect(effectiveBaseUrl({ deployment: 'datacenter', confluenceUrl: 'https://confluence.example.com/' }))
			.toBe('https://confluence.example.com');
		expect(effectiveBaseUrl({ deployment: 'datacenter', confluenceUrl: 'https://example.com/confluence/' }))
			.toBe('https://example.com/confluence');
	});

	it.each([
		'not a url',
		'https://user:secret@example.atlassian.net',
		'https://example.atlassian.net/wiki?x=1',
	])('leaves %s for transport validation', (confluenceUrl) => {
		expect(effectiveBaseUrl({ deployment: 'cloud', confluenceUrl })).toBe(confluenceUrl);
	});
});

describe('requiredSecret and authorizationHeader', () => {
	const account = { ...DEFAULT_SETTINGS, username: 'dc-user', cloudEmail: ' me@example.com ' };
	const basic = (value: string) => `Basic ${Buffer.from(value).toString('base64')}`;

	it.each([
		['Cloud, even when PAT is selected', { deployment: 'cloud', authType: 'pat' }, 'cloudApiToken', basic('me@example.com:secret')],
		['a Server/DC token', { deployment: 'datacenter', authType: 'pat' }, 'token', 'Bearer secret'],
		['Server/DC Basic Auth', { deployment: 'datacenter', authType: 'basic' }, 'password', basic('dc-user: secret\n')],
	] as const)('selects the secret and header for %s', (_case, override, kind, header) => {
		const settings = { ...account, ...override };

		expect(requiredSecret(settings)).toBe(kind);
		// Tokens are trimmed; a password keeps its whitespace.
		expect(authorizationHeader(settings, ' secret\n')).toBe(header);
	});

	it('requires the account name that belongs to the secret', () => {
		expect(() => requiredSecret({ ...account, deployment: 'cloud', cloudEmail: ' ' })).toThrow('account email');
		expect(() => requiredSecret({ ...account, authType: 'basic', username: '' })).toThrow('username');
	});

	it('rejects a blank token', () => {
		expect(() => authorizationHeader(account, ' \n')).toThrow('empty');
	});
});

describe('apiBaseUrl', () => {
	const cloud = {
		deployment: 'cloud' as const,
		confluenceUrl: 'https://example.atlassian.net/wiki/spaces/DOC',
		cloudTokenType: 'scoped' as const,
		cloudId: ' 0d1e2f3a-4b5c-6d7e-8f90-a1b2c3d4e5f6 ',
		cloudIdSite: 'https://example.atlassian.net',
	};

	it('routes scoped Cloud tokens through the Atlassian API gateway', () => {
		expect(apiBaseUrl(cloud))
			.toBe('https://api.atlassian.com/ex/confluence/0d1e2f3a-4b5c-6d7e-8f90-a1b2c3d4e5f6/wiki');
	});

	it('keeps the site URL for classic Cloud tokens and Server/Data Center', () => {
		expect(apiBaseUrl({ ...cloud, cloudTokenType: 'classic' })).toBe('https://example.atlassian.net/wiki');
		expect(apiBaseUrl({ ...cloud, deployment: 'datacenter', confluenceUrl: 'https://dc.example.com/c/' }))
			.toBe('https://dc.example.com/c');
	});

	it('requires a path-safe Cloud ID for scoped tokens', () => {
		expect(() => apiBaseUrl({ ...cloud, cloudId: '' })).toThrow('Please set the Cloud ID');
		expect(() => apiBaseUrl({ ...cloud, cloudId: '../../other' })).toThrow('letters, digits, and hyphens');
		expect(isValidCloudId('abc-123')).toBe(true);
		expect(isValidCloudId('a/b')).toBe(false);
	});

	it('refuses a Cloud ID that was set for another site', () => {
		expect(() => apiBaseUrl({ ...cloud, confluenceUrl: 'https://other.atlassian.net' }))
			.toThrow('The Cloud ID was set for https://example.atlassian.net, not https://other.atlassian.net');
		expect(() => apiBaseUrl({ ...cloud, cloudIdSite: '' })).toThrow('was set for another site');
	});

	it('ignores the Cloud ID binding for classic tokens', () => {
		expect(apiBaseUrl({ ...cloud, cloudTokenType: 'classic', cloudIdSite: 'https://elsewhere.atlassian.net' }))
			.toBe('https://example.atlassian.net/wiki');
	});
});

describe('siteBaseUrl', () => {
	it('rejects the API gateway as a Cloud site URL', () => {
		expect(() => siteBaseUrl({
			deployment: 'cloud', confluenceUrl: 'https://api.atlassian.com/ex/confluence/abc/wiki',
		})).toThrow('not the api.atlassian.com gateway URL');
		expect(cloudSiteOrigin({ deployment: 'cloud', confluenceUrl: 'https://API.atlassian.com' })).toBe('');
	});

	it('returns the site origin used to bind a Cloud ID', () => {
		expect(cloudSiteOrigin({ deployment: 'cloud', confluenceUrl: 'https://Example.atlassian.net/wiki/spaces/X' }))
			.toBe('https://example.atlassian.net');
	});
});
