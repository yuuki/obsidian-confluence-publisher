import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, loadMigratedSettings, migrateSettings } from './settings';
import type { ConfluencePublisherSettings } from './settings';
import { emptySecretLocations } from './credentials';
import { validateDestination } from './validation';

const noKeychain = (): never => {
	throw new Error('must not open the Keychain');
};

describe('migrateSettings', () => {
	it('defaults existing settings to Server/Data Center and preserves Cloud', () => {
		const createId = (): string => 'unused';
		const legacy = migrateSettings({ ...DEFAULT_SETTINGS, deployment: undefined }, createId);
		const cloud = migrateSettings({ ...DEFAULT_SETTINGS, deployment: 'cloud' }, createId);
		const invalid = migrateSettings({ ...DEFAULT_SETTINGS, deployment: 'server' }, createId);

		expect(legacy).toMatchObject({ changed: true, settings: { deployment: 'datacenter' } });
		expect(cloud).toMatchObject({ changed: false, settings: { deployment: 'cloud' } });
		expect(invalid).toMatchObject({ changed: true, settings: { deployment: 'datacenter' } });
	});

	it('normalizes secret locations and never invents a plaintext field', () => {
		const result = migrateSettings({
			...DEFAULT_SETTINGS, credentialStore: 'file',
			secrets: { token: { keychain: 'kept', onePassword: 3 }, other: 'x' },
		}, () => 'unused');

		expect(result.changed).toBe(true);
		expect(result.settings.credentialStore).toBe('keychain');
		expect(result.settings.secrets).toEqual({
			...emptySecretLocations(), token: { keychain: 'kept', onePassword: '' },
		});
		expect(result.settings).not.toHaveProperty('token');
		expect(result.settings.secrets).not.toBe(DEFAULT_SETTINGS.secrets);
		expect(migrateSettings(result.settings, () => 'unused').changed).toBe(false);
	});

	it('normalizes, saves, and stably reloads falsy persisted data', async () => {
		const saved: ConfluencePublisherSettings[] = [];
		const save = async (settings: ConfluencePublisherSettings): Promise<void> => {
			saved.push(settings);
		};
		const createId = (): string => {
			throw new Error('must not create a destination id');
		};

		const { settings: first } = await loadMigratedSettings(false, createId, save, noKeychain, new Set());

		expect(first).toEqual(DEFAULT_SETTINGS);
		expect(first).not.toBe(DEFAULT_SETTINGS);
		expect(first.destinations).not.toBe(DEFAULT_SETTINGS.destinations);
		expect(saved).toEqual([first]);

		const { settings: reloaded } = await loadMigratedSettings(saved[0], createId, save, noKeychain, new Set());

		expect(reloaded).toEqual(first);
		expect(saved).toHaveLength(1);
	});

	it.each([
		['space key only', { spaceKey: 'DOC' }],
		['parent page ID only', { parentPageId: '42' }],
		['invalid parent page ID', { spaceKey: 'DOC', parentPageId: 42 }],
	] satisfies Array<[string, Record<string, unknown>]>)
	('preserves %s until legacy settings form a valid pair', (_case, data) => {
		const createId = (): string => {
			throw new Error('must not create a destination id');
		};

		const first = migrateSettings(data, createId);
		const reloaded = migrateSettings(first.settings, createId);

		expect(first.changed).toBe(true);
		expect(first.settings).toMatchObject(data);
		expect(first.settings.destinations).toEqual([]);
		expect(reloaded.changed).toBe(false);
		expect(reloaded.settings).toMatchObject(data);
	});

	it.each([
		['string', 'corrupted'],
		['number', 42],
		['boolean', true],
		['null', null],
		['array', []],
	])('normalizes invalid %s persisted data', (_type, data) => {
		const result = migrateSettings(data, () => 'must-not-run');

		expect(result.changed).toBe(true);
		expect(result.settings).toEqual(DEFAULT_SETTINGS);
		expect(result.settings).not.toBe(DEFAULT_SETTINGS);
		expect(result.settings.destinations).not.toBe(DEFAULT_SETTINGS.destinations);
	});

	it('creates stable destination ids without mutating defaults', () => {
		const legacy = { spaceKey: 'DOC', parentPageId: '42' };
		const first = migrateSettings(legacy, () => 'dest-generated');
		const second = migrateSettings(first.settings, () => 'must-not-run');

		expect(first.changed).toBe(true);
		expect(first.settings.destinations[0]).toMatchObject({
			id: 'dest-generated', spaceKey: 'DOC', parentPageId: '42',
		});
		expect(second.changed).toBe(false);
		expect(second.settings.destinations[0].id).toBe('dest-generated');
		expect(DEFAULT_SETTINGS.destinations).toEqual([]);
	});

	it.each([
		['null destination', null],
		['non-object destination', 42],
		['invalid destination fields', {
			id: null,
			label: false,
			spaceKey: 7,
			parentPageId: null,
		}],
	])('normalizes a %s before validation', (_case, destination) => {
		const first = migrateSettings(
			{ ...DEFAULT_SETTINGS, destinations: [destination] },
			() => 'dest-generated',
		);

		expect(first.changed).toBe(true);
		expect(first.settings.destinations).toEqual([{
			id: 'dest-generated',
			label: '',
			spaceKey: '',
			parentPageId: '',
		}]);
		expect(validateDestination(first.settings.destinations[0])).toEqual([
			'Space key is required.',
			'Parent page ID is required.',
		]);

		const reloaded = migrateSettings(first.settings, () => {
			throw new Error('must preserve the generated destination id');
		});

		expect(reloaded.changed).toBe(false);
		expect(reloaded.settings).toEqual(first.settings);
	});

	it('preserves valid destination IDs while normalizing other fields', () => {
		const result = migrateSettings({
			...DEFAULT_SETTINGS,
			destinations: [{
				id: 'dest-stable',
				label: null,
				spaceKey: 7,
				parentPageId: '42',
			}],
		}, () => {
			throw new Error('must preserve a valid destination id');
		});

		expect(result.changed).toBe(true);
		expect(result.settings.destinations[0]).toEqual({
			id: 'dest-stable',
			label: '',
			spaceKey: '',
			parentPageId: '42',
		});
	});

	it('replaces a whitespace-only destination ID once and preserves the generated ID', () => {
		let createIdCalls = 0;
		const first = migrateSettings({
			...DEFAULT_SETTINGS,
			destinations: [{
				id: '   ',
				label: 'Docs',
				spaceKey: 'DOC',
				parentPageId: '42',
			}],
		}, () => {
			createIdCalls += 1;
			return 'dest-generated';
		});

		expect(first.changed).toBe(true);
		expect(first.settings.destinations[0].id).toBe('dest-generated');
		expect(createIdCalls).toBe(1);

		const reloaded = migrateSettings(first.settings, () => {
			throw new Error('must preserve the generated destination id');
		});
		expect(reloaded.changed).toBe(false);
		expect(reloaded.settings.destinations[0].id).toBe('dest-generated');
		expect(createIdCalls).toBe(1);
	});

	it('normalizes invalid known top-level fields and preserves unknown fields', () => {
		const result = migrateSettings({
			confluenceUrl: 42,
			destinations: [],
			authType: 'invalid',
			username: false,
			secrets: 'invalid',
			stripFrontmatter: 'yes',
			titleSource: 'invalid',
			unknownSetting: 'preserved',
			spaceKey: 'partial-legacy',
		}, () => 'must-not-run');

		expect(result.changed).toBe(true);
		expect(result.settings).toMatchObject({
			...DEFAULT_SETTINGS,
			unknownSetting: 'preserved',
			spaceKey: 'partial-legacy',
		});
		expect(result.settings.destinations).not.toBe(DEFAULT_SETTINGS.destinations);

		const reloaded = migrateSettings(result.settings, () => 'must-not-run');
		expect(reloaded.changed).toBe(false);
		expect(reloaded.settings).toEqual(result.settings);
	});
});
