import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS, type ConfluencePublisherSettings } from '../domain/settings';
import { ConfluenceCloudRepository } from './cloud-repository';
import { createConfluenceConnection } from './connection-factory';
import { ConfluenceRepository } from './repository';
import type { NodeHttpTransport, NodeHttpTransportOptions } from './transport';

const cloud: ConfluencePublisherSettings = {
  ...DEFAULT_SETTINGS,
  deployment: 'cloud',
  confluenceUrl: 'https://example.atlassian.net',
  cloudEmail: 'me@example.com',
  cloudApiToken: 'token',
  cloudId: 'cid',
  cloudIdSite: 'https://example.atlassian.net',
};

function capture(): {
  options: NodeHttpTransportOptions[];
  create: (options: NodeHttpTransportOptions) => NodeHttpTransport;
} {
  const options: NodeHttpTransportOptions[] = [];
  return {
    options,
    create: (value) => {
      options.push(value);
      return { requestJson: vi.fn(), requestEmpty: vi.fn() } as unknown as NodeHttpTransport;
    },
  };
}

describe('createConfluenceConnection', () => {
  it('keeps the site URL as publication identity when switching to a scoped token', () => {
    const classicTransport = capture();
    const scopedTransport = capture();

    const classic = createConfluenceConnection({ ...cloud, cloudTokenType: 'classic' }, classicTransport.create);
    const scoped = createConfluenceConnection({ ...cloud, cloudTokenType: 'scoped' }, scopedTransport.create);

    expect(classic.siteUrl).toBe('https://example.atlassian.net/wiki');
    expect(scoped.siteUrl).toBe(classic.siteUrl);
    expect(classicTransport.options[0].baseUrl).toBe('https://example.atlassian.net/wiki');
    expect(scopedTransport.options[0].baseUrl).toBe('https://api.atlassian.com/ex/confluence/cid/wiki');
    expect(scoped.requestUrl).toBe(scopedTransport.options[0].baseUrl);
    expect(scoped.repository).toBeInstanceOf(ConfluenceCloudRepository);
  });

  it('sends Cloud Basic credentials and builds the Server/DC repository for Data Center', () => {
    const cloudTransport = capture();
    const dcTransport = capture();

    createConfluenceConnection({ ...cloud, cloudTokenType: 'scoped' }, cloudTransport.create);
    const dc = createConfluenceConnection({
      ...cloud, deployment: 'datacenter', confluenceUrl: 'https://dc.example.com/c', token: 'pat',
    }, dcTransport.create);

    expect(cloudTransport.options[0].headers.Authorization)
      .toBe(`Basic ${Buffer.from('me@example.com:token').toString('base64')}`);
    expect(dc.siteUrl).toBe('https://dc.example.com/c');
    expect(dcTransport.options[0].headers.Authorization).toBe('Bearer pat');
    expect(dc.repository).toBeInstanceOf(ConfluenceRepository);
    expect(dc.repository).not.toBeInstanceOf(ConfluenceCloudRepository);
  });

  it.each([
    ['a Cloud ID bound to another site', { cloudTokenType: 'scoped' as const, confluenceUrl: 'https://other.atlassian.net' }, 'was set for'],
    ['the gateway as site URL', { confluenceUrl: 'https://api.atlassian.com/ex/confluence/cid/wiki' }, 'gateway URL'],
    ['missing Cloud credentials', { cloudApiToken: '' }, 'email and API token'],
    ['a plain HTTP site', { confluenceUrl: 'http://example.atlassian.net' }, 'HTTPS'],
  ])('fails before creating a transport for %s', (_case, override, message) => {
    const transport = capture();

    expect(() => createConfluenceConnection({ ...cloud, ...override }, transport.create)).toThrow(message);
    expect(transport.options).toHaveLength(0);
  });
});
