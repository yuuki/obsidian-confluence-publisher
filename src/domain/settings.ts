import type { Destination } from './publication';
import {
	emptySecretLocations,
	movePlaintextSecrets,
	SECRET_KINDS,
	type CredentialStore,
	type Keychain,
	type PlaintextMigration,
	type SecretLocations,
} from './credentials';

export type ConfluenceDeployment = 'datacenter' | 'cloud';
export type CloudTokenType = 'classic' | 'scoped';

export interface ConfluencePublisherSettings {
	deployment: ConfluenceDeployment;
	confluenceUrl: string;
	destinations: Destination[];
	authType: 'pat' | 'basic';
	username: string;
	cloudEmail: string;
	credentialStore: CredentialStore;
	/** Where each secret is kept. Settings must never contain a secret value. */
	secrets: SecretLocations;
	/** Sign-in address or ID passed to the 1Password CLI. Empty uses its default account. */
	onePasswordAccount: string;
	cloudTokenType: CloudTokenType;
	cloudId: string;
	/** Site origin the Cloud ID belongs to; a Cloud ID is never used for another site. */
	cloudIdSite: string;
	stripFrontmatter: boolean;
	titleSource: 'frontmatter' | 'filename';
}

export const DEFAULT_SETTINGS: ConfluencePublisherSettings = {
	deployment: 'datacenter',
	confluenceUrl: '',
	destinations: [],
	authType: 'pat',
	username: '',
	cloudEmail: '',
	credentialStore: 'keychain',
	secrets: emptySecretLocations(),
	onePasswordAccount: '',
	cloudTokenType: 'classic',
	cloudId: '',
	cloudIdSite: '',
	stripFrontmatter: true,
	titleSource: 'frontmatter',
};

export interface MigrationResult {
	settings: ConfluencePublisherSettings;
	changed: boolean;
}

export function migrateSettings(
	data: unknown,
	createId: () => string,
): MigrationResult {
	const validSource = isRecord(data);
	const source = validSource ? data : {};
	let changed = !validSource;
	let rawDestinations: unknown[] = Array.isArray(source.destinations)
		? source.destinations
		: [];
	if (!Array.isArray(source.destinations)) changed = true;
	const hasValidatedLegacyPair = typeof source.spaceKey === 'string'
		&& typeof source.parentPageId === 'string';
	if (
		rawDestinations.length === 0
		&& hasValidatedLegacyPair
	) {
		rawDestinations = [{
			id: createId(),
			label: source.spaceKey,
			spaceKey: source.spaceKey,
			parentPageId: source.parentPageId,
		}];
		changed = true;
	}
	const destinations = rawDestinations.map((value): Destination => {
		const destination = isRecord(value) ? value : {};
		const id = typeof destination.id === 'string' && destination.id.trim().length > 0
			? destination.id
			: createId();
		const label = typeof destination.label === 'string' ? destination.label : '';
		const spaceKey = typeof destination.spaceKey === 'string' ? destination.spaceKey : '';
		const parentPageId = typeof destination.parentPageId === 'string'
			? destination.parentPageId
			: '';
		if (
			!isRecord(value)
			|| destination.id !== id
			|| destination.label !== label
			|| destination.spaceKey !== spaceKey
			|| destination.parentPageId !== parentPageId
		) {
			changed = true;
		}
		return { ...destination, id, label, spaceKey, parentPageId };
	});
	if (hasValidatedLegacyPair) changed = true;
	const deployment = source.deployment === 'datacenter' || source.deployment === 'cloud'
		? source.deployment
		: DEFAULT_SETTINGS.deployment;
	const confluenceUrl = normalizeStringSetting(source.confluenceUrl, DEFAULT_SETTINGS.confluenceUrl);
	const username = normalizeStringSetting(source.username, DEFAULT_SETTINGS.username);
	const cloudEmail = normalizeStringSetting(source.cloudEmail, DEFAULT_SETTINGS.cloudEmail);
	const credentialStore = source.credentialStore === 'keychain' || source.credentialStore === '1password'
		? source.credentialStore
		: DEFAULT_SETTINGS.credentialStore;
	const onePasswordAccount = normalizeStringSetting(source.onePasswordAccount, DEFAULT_SETTINGS.onePasswordAccount);
	const secrets = normalizeSecretLocations(source.secrets);
	const cloudTokenType = source.cloudTokenType === 'classic' || source.cloudTokenType === 'scoped'
		? source.cloudTokenType
		: DEFAULT_SETTINGS.cloudTokenType;
	const cloudId = normalizeStringSetting(source.cloudId, DEFAULT_SETTINGS.cloudId);
	const cloudIdSite = normalizeStringSetting(source.cloudIdSite, DEFAULT_SETTINGS.cloudIdSite);
	const authType = source.authType === 'pat' || source.authType === 'basic'
		? source.authType
		: DEFAULT_SETTINGS.authType;
	const stripFrontmatter = typeof source.stripFrontmatter === 'boolean'
		? source.stripFrontmatter
		: DEFAULT_SETTINGS.stripFrontmatter;
	const titleSource = source.titleSource === 'frontmatter' || source.titleSource === 'filename'
		? source.titleSource
		: DEFAULT_SETTINGS.titleSource;
	if (
		source.deployment !== deployment
		|| source.confluenceUrl !== confluenceUrl
		|| source.authType !== authType
		|| source.username !== username
		|| source.cloudEmail !== cloudEmail
		|| source.credentialStore !== credentialStore
		|| source.onePasswordAccount !== onePasswordAccount
		|| JSON.stringify(source.secrets) !== JSON.stringify(secrets)
		|| source.cloudTokenType !== cloudTokenType
		|| source.cloudId !== cloudId
		|| source.cloudIdSite !== cloudIdSite
		|| source.stripFrontmatter !== stripFrontmatter
		|| source.titleSource !== titleSource
	) {
		changed = true;
	}
	const settings: ConfluencePublisherSettings = {
		...source,
		deployment,
		confluenceUrl,
		destinations,
		authType,
		username,
		cloudEmail,
		credentialStore,
		secrets,
		onePasswordAccount,
		cloudTokenType,
		cloudId,
		cloudIdSite,
		stripFrontmatter,
		titleSource,
	} as ConfluencePublisherSettings;
	if (hasValidatedLegacyPair) {
		delete (settings as ConfluencePublisherSettings & { spaceKey?: unknown }).spaceKey;
		delete (settings as ConfluencePublisherSettings & { parentPageId?: unknown }).parentPageId;
	}
	return { settings, changed };
}

export async function loadMigratedSettings(
	data: unknown,
	createId: () => string,
	save: (settings: ConfluencePublisherSettings) => Promise<void>,
	keychain: () => Keychain,
	writtenSecrets: Set<string>,
): Promise<{ settings: ConfluencePublisherSettings; migration: PlaintextMigration }> {
	const { settings, changed } = migrateSettings(data, createId);
	const migration = movePlaintextSecrets(settings, keychain, writtenSecrets);
	if (changed || migration.changed) await save(settings);
	return { settings, migration };
}

function normalizeSecretLocations(value: unknown): SecretLocations {
	const source = isRecord(value) ? value : {};
	const locations = emptySecretLocations();
	for (const kind of SECRET_KINDS) {
		const location = isRecord(source[kind]) ? source[kind] : {};
		locations[kind].keychain = normalizeStringSetting(location.keychain, '');
		locations[kind].onePassword = normalizeStringSetting(location.onePassword, '');
	}
	return locations;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeStringSetting(value: unknown, fallback: string): string {
	return typeof value === 'string' ? value : fallback;
}
