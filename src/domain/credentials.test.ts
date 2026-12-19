import { describe, expect, it, vi } from 'vitest';
import { emptySecretLocations, isSecretReference, movePlaintextSecrets, type Keychain } from './credentials';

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
	it('moves every value and removes the plaintext fields', () => {
		const store = keychain();
		const data = settings({ token: 'a', password: ' b ', cloudApiToken: 'c' });

		expect(movePlaintextSecrets(data, () => store)).toEqual({ changed: true, failed: [] });
		expect(data).toEqual({ secrets: {
			token: { keychain: 'confluence-publisher-token', onePassword: '' },
			password: { keychain: 'confluence-publisher-password', onePassword: '' },
			cloudApiToken: { keychain: 'confluence-publisher-cloud-api-token', onePassword: '' },
		} });
		expect(store.values.get('confluence-publisher-password')).toBe(' b ');
	});

	it('removes empty fields without opening the Keychain', () => {
		const data = settings({ token: '', password: null });
		const open = vi.fn(() => keychain());

		expect(movePlaintextSecrets(data, open)).toEqual({ changed: true, failed: [] });
		expect(open).not.toHaveBeenCalled();
		expect(movePlaintextSecrets(data, open).changed).toBe(false);
	});

	it('never replaces a different secret with the same name, and reuses an equal one', () => {
		const store = keychain({ 'confluence-publisher-token': 'other', 'confluence-publisher-password': 'b' });
		const data = settings({ token: 'a', password: 'b' });

		movePlaintextSecrets(data, () => store);

		expect(store.values.get('confluence-publisher-token')).toBe('other');
		expect(data.secrets.token.keychain).toBe('confluence-publisher-token-2');
		expect(store.values.get('confluence-publisher-token-2')).toBe('a');
		expect(data.secrets.password.keychain).toBe('confluence-publisher-password');
		expect(store.setSecret).toHaveBeenCalledTimes(1);
	});

	it('keeps a secret the user already selected', () => {
		const store = keychain({ mine: 'current' });
		const data = settings({ token: 'old' });
		data.secrets.token.keychain = 'mine';

		movePlaintextSecrets(data, () => store);

		expect(data).not.toHaveProperty('token');
		expect(data.secrets.token.keychain).toBe('mine');
		expect(store.values.get('mine')).toBe('current');
	});

	it.each([
		['throws', () => { throw new Error('locked: a'); }],
		['drops the value', () => undefined],
	])('keeps only the failed plaintext when the Keychain %s', (_case, setSecret) => {
		const data = settings({ token: 'a', password: '' });

		expect(movePlaintextSecrets(data, () => ({ getSecret: () => null, setSecret })))
			.toEqual({ changed: true, failed: ['token'] });
		expect(data).toMatchObject({ token: 'a', secrets: { token: { keychain: '' } } });
		expect(data).not.toHaveProperty('password');
	});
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
