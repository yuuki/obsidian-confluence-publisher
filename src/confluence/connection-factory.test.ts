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
  cloudId: 'cid',
  cloudIdSite: 'https://example.atlassian.net',
};

const secrets = async (kind: string) => `secret-${kind}`;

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
  it('keeps the site URL as publication identity when switching to a scoped token', async () => {
    const classicTransport = capture();
    const scopedTransport = capture();

    const classic = await createConfluenceConnection({ ...cloud, cloudTokenType: 'classic' }, secrets, classicTransport.create);
    const scoped = await createConfluenceConnection({ ...cloud, cloudTokenType: 'scoped' }, secrets, scopedTransport.create);

    expect(classic.siteUrl).toBe('https://example.atlassian.net/wiki');
    expect(scoped.siteUrl).toBe(classic.siteUrl);
    expect(classicTransport.options[0].baseUrl).toBe('https://example.atlassian.net/wiki');
    expect(scopedTransport.options[0].baseUrl).toBe('https://api.atlassian.com/ex/confluence/cid/wiki');
    expect(scoped.requestUrl).toBe(scopedTransport.options[0].baseUrl);
    expect(scoped.repository).toBeInstanceOf(ConfluenceCloudRepository);
  });

  it('sends Cloud Basic credentials and builds the Server/DC repository for Data Center', async () => {
    const cloudTransport = capture();
    const dcTransport = capture();

    await createConfluenceConnection({ ...cloud, cloudTokenType: 'scoped' }, secrets, cloudTransport.create);
    const dc = await createConfluenceConnection({
      ...cloud, deployment: 'datacenter', confluenceUrl: 'https://dc.example.com/c',
    }, secrets, dcTransport.create);

    expect(cloudTransport.options[0].headers.Authorization)
      .toBe(`Basic ${Buffer.from('me@example.com:secret-cloudApiToken').toString('base64')}`);
    expect(dc.siteUrl).toBe('https://dc.example.com/c');
    expect(dcTransport.options[0].headers.Authorization).toBe('Bearer secret-token');
    expect(dc.repository).toBeInstanceOf(ConfluenceRepository);
    expect(dc.repository).not.toBeInstanceOf(ConfluenceCloudRepository);
  });

  it.each([
    ['a Cloud ID bound to another site', { cloudTokenType: 'scoped' as const, confluenceUrl: 'https://other.atlassian.net' }, 'was set for'],
    ['the gateway as site URL', { confluenceUrl: 'https://api.atlassian.com/ex/confluence/cid/wiki' }, 'gateway URL'],
    ['a missing Cloud email', { cloudEmail: '' }, 'account email'],
    ['a plain HTTP site', { confluenceUrl: 'http://example.atlassian.net' }, 'HTTPS'],
  ])('fails before reading the secret for %s', async (_case, override, message) => {
    const transport = capture();

    const read = vi.fn(secrets);

    await expect(createConfluenceConnection({ ...cloud, ...override }, read, transport.create)).rejects.toThrow(message);
    expect(read).not.toHaveBeenCalled();
    expect(transport.options).toHaveLength(0);
  });
});
