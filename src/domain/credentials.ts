/** Secrets the plugin can need. The names match the plaintext fields used up to v0.4.1. */
export const SECRET_KINDS = ['token', 'password', 'cloudApiToken'] as const;
export type SecretKind = typeof SECRET_KINDS[number];

export type CredentialStore = 'keychain' | '1password';

/** Where a secret is kept. Holds locations only, never the secret itself. */
export interface SecretLocation {
	/** Name of a secret in the Obsidian Keychain. */
	keychain: string;
	/** 1Password secret reference, such as op://Work/Confluence/token. */
	onePassword: string;
}

export type SecretLocations = Record<SecretKind, SecretLocation>;

/** The part of Obsidian's SecretStorage that the plugin uses. */
export interface Keychain {
	getSecret(id: string): string | null;
	setSecret(id: string, secret: string): void;
}

const KEYCHAIN_NAMES: Record<SecretKind, string> = {
	token: 'confluence-publisher-token',
	password: 'confluence-publisher-password',
	cloudApiToken: 'confluence-publisher-cloud-api-token',
};

export function emptySecretLocations(): SecretLocations {
	return {
		token: { keychain: '', onePassword: '' },
		password: { keychain: '', onePassword: '' },
		cloudApiToken: { keychain: '', onePassword: '' },
	};
}

export function isSecretReference(value: string): boolean {
	return /^op:\/\/[^/\s][^/]*(?:\/[^/]+){2,3}$/.test(value) && !/[\x00-\x1f\x7f]/.test(value);
}

/** A sign-in address or an account ID. Keeps a credential pasted by mistake out of the settings. */
export function isOnePasswordAccount(value: string): boolean {
	return /^(?:https:\/\/)?[a-z0-9-]+(?:\.[a-z0-9-]+)+\/?$/i.test(value) || /^[A-Z0-9]{26}$/.test(value);
}

export interface PlaintextMigration {
	changed: boolean;
	/** The Keychain refused the value. The plaintext is kept. */
	failed: SecretKind[];
	/** Copied in this session. The plaintext is kept until a later session finds the copy. */
	pending: SecretKind[];
	/** The plaintext differed from the selected secret and was kept under this name. */
	conflicts: Array<{ kind: SecretKind; name: string }>;
}

export function plaintextSecrets(settings: object): SecretKind[] {
	const source = settings as Record<string, unknown>;
	return SECRET_KINDS.filter((kind) => typeof source[kind] === 'string' && source[kind] !== '');
}

/**
 * Moves plaintext secrets written by v0.4.1 and earlier from the settings to the Keychain.
 *
 * Obsidian saves the Keychain asynchronously and answers reads from memory, so reading a value
 * back right after writing it does not prove that it was saved. The plaintext is therefore
 * deleted only when the Keychain returns the same value under a name that was not written in
 * this session. `written` collects those names and must outlive a reload of the plugin alone.
 */
export function movePlaintextSecrets(
	settings: { secrets: SecretLocations },
	keychain: () => Keychain,
	written: Set<string>,
): PlaintextMigration {
	const source = settings as unknown as Record<string, unknown>;
	const result: PlaintextMigration = { changed: false, failed: [], pending: [], conflicts: [] };
	const plaintext = plaintextSecrets(settings);
	for (const kind of SECRET_KINDS) {
		if (!(kind in source)) continue;
		if (plaintext.includes(kind)) {
			const location = settings.secrets[kind];
			try {
				const store = keychain();
				const name = storeSecret(store, location.keychain, KEYCHAIN_NAMES[kind], source[kind] as string, written);
				const selectedExists = location.keychain !== '' && Boolean(store.getSecret(location.keychain));
				if (!selectedExists) {
					location.keychain = name;
					result.changed = true;
				}
				if (written.has(name)) {
					result.pending.push(kind);
					continue;
				}
				if (location.keychain !== name) result.conflicts.push({ kind, name });
			} catch {
				// The error is dropped because it could quote the value. The caller reports the kind.
				result.failed.push(kind);
				continue;
			}
		}
		delete source[kind];
		result.changed = true;
	}
	return result;
}

/** Returns the name that holds the value. Never replaces a different secret. */
function storeSecret(
	keychain: Keychain,
	selected: string,
	defaultName: string,
	value: string,
	written: Set<string>,
): string {
	const names = selected === '' ? [] : [selected];
	for (let suffix = 1; suffix <= 100; suffix++) {
		names.push(suffix === 1 ? defaultName : `${defaultName}-${suffix}`);
	}
	for (const name of names) {
		const existing = keychain.getSecret(name);
		if (existing === value) return name;
		if (existing) continue;
		written.add(name);
		keychain.setSecret(name, value);
		if (keychain.getSecret(name) !== value) throw new Error('The Keychain did not accept the secret.');
		return name;
	}
	throw new Error('No free Keychain name was found.');
}
