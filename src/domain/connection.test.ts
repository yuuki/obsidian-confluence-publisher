import { describe, expect, it } from 'vitest';
import {
	apiBaseUrl,
	authorizationHeader,
	cloudSiteOrigin,
	effectiveBaseUrl,
	isValidCloudId,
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

describe('authorizationHeader', () => {
	const credentials = {
		...DEFAULT_SETTINGS,
		token: 'pat',
		username: 'dc-user',
		password: 'dc-password',
		cloudEmail: 'me@example.com',
		cloudApiToken: 'api-token',
	};

	it('uses the Cloud email and API token even when PAT is selected', () => {
		const header = authorizationHeader({ ...credentials, deployment: 'cloud', authType: 'pat' });

		expect(header).toBe(`Basic ${Buffer.from('me@example.com:api-token').toString('base64')}`);
	});

	it('never sends Server/DC Basic credentials to Cloud', () => {
		expect(() => authorizationHeader({
			...credentials, deployment: 'cloud', cloudEmail: '', cloudApiToken: '',
		})).toThrow('email and API token');
	});

	it('trims pasted Cloud credentials', () => {
		const header = authorizationHeader({
			...credentials, deployment: 'cloud', cloudEmail: ' me@example.com ', cloudApiToken: 'api-token\n',
		});

		expect(header).toBe(`Basic ${Buffer.from('me@example.com:api-token').toString('base64')}`);
	});

	it('keeps Server/Data Center PAT and Basic Auth', () => {
		expect(authorizationHeader({ ...credentials, deployment: 'datacenter', authType: 'pat' })).toBe('Bearer pat');
		expect(authorizationHeader({ ...credentials, deployment: 'datacenter', authType: 'basic' }))
			.toBe(`Basic ${Buffer.from('dc-user:dc-password').toString('base64')}`);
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
