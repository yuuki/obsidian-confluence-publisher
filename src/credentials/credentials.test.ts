import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '../domain/settings';
import { emptySecretLocations } from '../domain/credentials';
import { readOnePassword, type RunCommand } from './one-password';
import { readSecret } from './secret-reader';

const REFERENCE = 'op://Work/Confluence/token';

function command(error: object | null, stdout = '', stderr = '') {
	const end = vi.fn();
	const run = vi.fn<RunCommand>((_file, _args, _options, callback) => {
		callback(error as Error | null, stdout, stderr);
		return { stdin: { end } };
	});
	return { run, end };
}

describe('readOnePassword', () => {
	it('passes the reference as one argument and closes stdin', async () => {
		const { run, end } = command(null, 'secret');

		await expect(readOnePassword(REFERENCE, '', undefined, run)).resolves.toBe('secret');
		const [file, args, options] = run.mock.calls[0];
		expect([file, ...args]).toEqual(['op', 'read', '--no-newline', REFERENCE]);
		expect(options.timeout).toBeGreaterThan(0);
		if (process.platform !== 'win32') expect(options.env.PATH).toContain('/usr/local/bin');
	});

	it('passes a valid account and never anything else as an argument', async () => {
		const { run } = command(null, 'secret');
		await readOnePassword(REFERENCE, 'my.1password.com', undefined, run);
		expect(run.mock.calls[0][1]).toEqual(['read', '--no-newline', '--account=my.1password.com', REFERENCE]);

		await expect(readOnePassword(REFERENCE, 'pasted-credential', undefined, run)).rejects.toThrow('sign-in address');
		expect(run).toHaveBeenCalledTimes(1);
	});

	it('passes the cancel signal to the process', async () => {
		const { run } = command(null, 'secret');
		const { signal } = new AbortController();
		await readOnePassword(REFERENCE, '', signal, run);
		expect(run.mock.calls[0][2].signal).toBe(signal);
	});

	it('does not run the CLI for anything but a reference', async () => {
		const { run } = command(null, 'x');
		await expect(readOnePassword('--version', '', undefined, run)).rejects.toThrow('op://vault/item/field');
		expect(run).not.toHaveBeenCalled();
	});

	it.each([
		['a missing CLI', { code: 'ENOENT' }, '', 'was not found'],
		['a timeout', { killed: true }, '', 'did not respond in time'],
		['oversized output', { killed: true, code: 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER' }, '', 'too large'],
		['a cancellation', { name: 'AbortError' }, '', 'was canceled'],
		['a CLI error', { code: 1 }, '[ERROR] item not found\nmore', 'could not read the secret: [ERROR] item not found'],
	])('explains %s without showing stdout', async (_case, error, stderr, message) => {
		const { run } = command({ ...error, message: 'Command failed: partial-secret' }, 'partial-secret', stderr);

		const failure: unknown = await readOnePassword(REFERENCE, '', undefined, run).catch((caught: unknown) => caught);
		expect((failure as Error).message).toContain(message);
		expect((failure as Error).message).not.toContain('partial-secret');
	});

	it('rejects an empty value', async () => {
		await expect(readOnePassword(REFERENCE, '', undefined, command(null, '').run)).rejects.toThrow('empty value');
	});
});

describe('readSecret', () => {
	const settings = (store: 'keychain' | '1password', keychain: string, onePassword: string) => ({
		...DEFAULT_SETTINGS, credentialStore: store, onePasswordAccount: 'acme',
		secrets: { ...emptySecretLocations(), token: { keychain, onePassword } },
	});
	const storage = (values: Record<string, string>) => () => ({
		getSecret: (id: string) => values[id] ?? null, setSecret: () => undefined,
	});

	it('uses the Keychain by default', async () => {
		expect(DEFAULT_SETTINGS.credentialStore).toBe('keychain');
		await expect(readSecret(settings('keychain', 'pat', REFERENCE), 'token', storage({ pat: 'a' }))).resolves.toBe('a');
	});

	it('reads from 1Password without opening the Keychain', async () => {
		const keychain = vi.fn(storage({ pat: 'a' }));
		const read = vi.fn(async () => 'b');

		await expect(readSecret(settings('1password', 'pat', REFERENCE), 'token', keychain, undefined, read)).resolves.toBe('b');
		expect(read).toHaveBeenCalledWith(REFERENCE, 'acme', undefined);
		expect(keychain).not.toHaveBeenCalled();
	});

	it.each([
		['nothing is selected', settings('keychain', '', REFERENCE), 'select your Personal Access Token'],
		['the secret is missing on this device', settings('keychain', 'gone', REFERENCE), 'not in the Obsidian Keychain on this device'],
		['no reference is set', settings('1password', 'pat', ''), 'set the 1Password reference'],
	])('does not fall back to another store when %s', async (_case, value, message) => {
		const read = vi.fn(async () => 'b');
		await expect(readSecret({ ...value, token: 'plaintext' } as typeof value, 'token', storage({ pat: 'a' }), undefined, read))
			.rejects.toThrow(message);
		expect(read).not.toHaveBeenCalled();
	});
});
