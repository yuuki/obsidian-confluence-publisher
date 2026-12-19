/** Secrets the plugin can need. The names match the plaintext fields used up to v0.4.0. */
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

/**
 * Moves plaintext secrets written by v0.4.0 and earlier from the settings to the Keychain.
 * A plaintext value is removed only after the Keychain returns it unchanged, so a failure
 * leaves it in place to be retried on the next load.
 */
export function movePlaintextSecrets(
	settings: { secrets: SecretLocations },
	keychain: () => Keychain,
): { changed: boolean; failed: SecretKind[] } {
	const source = settings as unknown as Record<string, unknown>;
	const failed: SecretKind[] = [];
	let changed = false;
	for (const kind of SECRET_KINDS) {
		if (!(kind in source)) continue;
		const value = source[kind];
		if (typeof value === 'string' && value !== '') {
			try {
				settings.secrets[kind].keychain = storeSecret(
					keychain(), settings.secrets[kind].keychain, KEYCHAIN_NAMES[kind], value,
				);
			} catch {
				// The error is dropped because it could quote the value. The caller reports the kind.
				failed.push(kind);
				continue;
			}
		}
		delete source[kind];
		changed = true;
	}
	return { changed, failed };
}

/** Returns the name that holds the value. Never replaces a different secret. */
function storeSecret(keychain: Keychain, selected: string, defaultName: string, value: string): string {
	// A secret the user already selected wins over a leftover plaintext value.
	if (selected !== '' && keychain.getSecret(selected)) return selected;
	const base = selected || defaultName;
	for (let suffix = 1; suffix <= 100; suffix++) {
		const name = suffix === 1 ? base : `${base}-${suffix}`;
		const existing = keychain.getSecret(name);
		if (existing && existing !== value) continue;
		if (existing !== value) keychain.setSecret(name, value);
		if (keychain.getSecret(name) !== value) throw new Error('The Keychain did not keep the secret.');
		return name;
	}
	throw new Error('No free Keychain name was found.');
}
