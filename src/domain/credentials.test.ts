import { describe, expect, it, vi } from 'vitest';
import { emptySecretLocations, isOnePasswordAccount, isSecretReference, movePlaintextSecrets, type Keychain } from './credentials';

function keychain(initial: Record<string, string> = {}): Keychain & { values: Map<string, string> } {
	const values = new Map(Object.entries(initial));
	return {
		values,
		getSecret: (id) => values.get(id) ?? null,
		setSecret: vi.fn((id: string, secret: string) => { values.set(id, secret); }),
	};
}

const settings = (plaintext: Record<string, unknown>) => ({ ...plaintext, secrets: emptySecretLocations() });

describe('movePlaintextSecrets', () => {
	const session = () => new Set<string>();

	it('copies first and deletes the plaintext only in a later session', () => {
		const store = keychain();
		const data = settings({ token: 'a', password: ' b ', cloudApiToken: '' });
		const first = session();

		expect(movePlaintextSecrets(data, () => store, first))
			.toEqual({ changed: true, failed: [], pending: ['token', 'password'], conflicts: [] });
		expect(data).toMatchObject({ token: 'a', password: ' b ' });
		expect(data).not.toHaveProperty('cloudApiToken');
		expect(data.secrets.token.keychain).toBe('confluence-publisher-token');

		// Reloading only the plugin is still the same session.
		expect(movePlaintextSecrets(data, () => store, first).pending).toEqual(['token', 'password']);
		expect(data).toHaveProperty('token');

		expect(movePlaintextSecrets(data, () => store, session()))
			.toEqual({ changed: true, failed: [], pending: [], conflicts: [] });
		expect(data).toEqual({ secrets: {
			...emptySecretLocations(),
			token: { keychain: 'confluence-publisher-token', onePassword: '' },
			password: { keychain: 'confluence-publisher-password', onePassword: '' },
		} });
		expect(store.values.get('confluence-publisher-password')).toBe(' b ');
	});

	it('copies again when the Keychain lost the value after a restart', () => {
		const data = settings({ token: 'a' });
		movePlaintextSecrets(data, () => keychain(), session());

		const afterRestart = keychain();
		expect(movePlaintextSecrets(data, () => afterRestart, session()).pending).toEqual(['token']);
		expect(data).toHaveProperty('token', 'a');
		expect(afterRestart.values.get('confluence-publisher-token')).toBe('a');
	});

	it('removes empty fields without opening the Keychain', () => {
		const data = settings({ token: '', password: null });
		const open = vi.fn(() => keychain());

		expect(movePlaintextSecrets(data, open, session()).changed).toBe(true);
		expect(open).not.toHaveBeenCalled();
		expect(movePlaintextSecrets(data, open, session()).changed).toBe(false);
	});

	it('never replaces a different secret with the same name', () => {
		const store = keychain({ 'confluence-publisher-token': 'other' });
		const data = settings({ token: 'a' });

		movePlaintextSecrets(data, () => store, session());

		expect(store.values.get('confluence-publisher-token')).toBe('other');
		expect(data.secrets.token.keychain).toBe('confluence-publisher-token-2');
		expect(store.values.get('confluence-publisher-token-2')).toBe('a');
	});

	it('keeps both values when the plaintext differs from the selected secret', () => {
		const store = keychain({ 'confluence-publisher-token': 'revoked' });
		const data = settings({ token: 'entered after a downgrade' });
		data.secrets.token.keychain = 'confluence-publisher-token';

		movePlaintextSecrets(data, () => store, session());
		expect(data).toHaveProperty('token');
		const result = movePlaintextSecrets(data, () => store, session());

		expect(result.conflicts).toEqual([{ kind: 'token', name: 'confluence-publisher-token-2' }]);
		expect(data).not.toHaveProperty('token');
		expect(data.secrets.token.keychain).toBe('confluence-publisher-token');
		expect(store.values.get('confluence-publisher-token-2')).toBe('entered after a downgrade');
	});

	it('uses the synced name on a device whose Keychain does not have it', () => {
		const store = keychain();
		const data = settings({ token: 'a' });
		data.secrets.token.keychain = 'shared-name';

		movePlaintextSecrets(data, () => store, session());

		expect(store.values.get('shared-name')).toBe('a');
		expect(data.secrets.token.keychain).toBe('shared-name');
	});

	it.each([
		['throws', () => { throw new Error('locked: a'); }],
		['drops the value', () => undefined],
	])('keeps the plaintext when the Keychain %s', (_case, setSecret) => {
		const data = settings({ token: 'a' });

		expect(movePlaintextSecrets(data, () => ({ getSecret: () => null, setSecret }), session()))
			.toEqual({ changed: false, failed: ['token'], pending: [], conflicts: [] });
		expect(data).toMatchObject({ token: 'a', secrets: { token: { keychain: '' } } });
	});
});

it.each([
	['my.1password.com', true],
	['https://acme.1password.eu/', true],
	['ABCDEFGHIJKLMNOPQRSTUVWX23', true],
	['ATATT3xFfGF0_abc-def=1234', false],
	['NDk1NTI2MTY3MDEwOabc/def+ghi', false],
	['--debug', false],
	['my.1password', true],
])('recognizes the 1Password account %j: %s', (value, expected) => {
	expect(isOnePasswordAccount(value)).toBe(expected);
});

it.each([
	['op://Work/Confluence/token', true],
	['op://My Vault/Confluence/API/token', true],
	['op://Work/Confluence/one-time password?attribute=otp', true],
	['op://Work/Confluence', false],
	['ATATT3xFfGF0', false],
	['--help', false],
	['op://Work/Confluence/to\nken', false],
])('recognizes the secret reference %j: %s', (value, expected) => {
	expect(isSecretReference(value)).toBe(expected);
});
