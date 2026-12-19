import type { Keychain, SecretKind } from '../domain/credentials';
import type { ConfluencePublisherSettings } from '../domain/settings';
import { readOnePassword } from './one-password';

export const SECRET_LABELS: Record<SecretKind, string> = {
	token: 'Personal Access Token',
	password: 'password',
	cloudApiToken: 'API token',
};

/**
 * Reads a secret from the selected store. A missing secret is an error: it never falls back
 * to the other store or to a plaintext value left in the settings.
 */
export async function readSecret(
	settings: Pick<ConfluencePublisherSettings, 'credentialStore' | 'onePasswordAccount' | 'secrets'>,
	kind: SecretKind,
	keychain: () => Keychain,
	signal?: AbortSignal,
	fromOnePassword: typeof readOnePassword = readOnePassword,
): Promise<string> {
	const label = SECRET_LABELS[kind];
	const location = settings.secrets[kind];
	if (settings.credentialStore === '1password') {
		if (location.onePassword === '') {
			throw new Error(`Please set the 1Password reference for your ${label} in settings.`);
		}
		return fromOnePassword(location.onePassword, settings.onePasswordAccount, signal);
	}
	if (location.keychain === '') throw new Error(`Please select your ${label} in settings.`);
	const secret = keychain().getSecret(location.keychain);
	if (!secret) {
		throw new Error(
			`The secret "${location.keychain}" is not in the Obsidian Keychain on this device. Add it in Settings → Keychain, or select another one.`,
		);
	}
	return secret;
}
