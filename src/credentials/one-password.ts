import { execFile } from 'child_process';
import { isOnePasswordAccount, isSecretReference } from '../domain/credentials';

/** Long enough for the user to notice and approve the 1Password prompt. */
const TIMEOUT_MS = 60_000;
const MAX_OUTPUT_BYTES = 64 * 1024;

// Apps started from the macOS Finder or a Linux desktop do not inherit the shell's PATH.
const EXTRA_PATHS = ['/opt/homebrew/bin', '/usr/local/bin', '/home/linuxbrew/.linuxbrew/bin'];

export type RunCommand = (
	file: string,
	args: string[],
	options: { env: NodeJS.ProcessEnv; timeout: number; maxBuffer: number; windowsHide: boolean; signal?: AbortSignal },
	callback: (error: (Error & { code?: unknown; killed?: boolean }) | null, stdout: string, stderr: string) => void,
) => { stdin?: { end(): void } | null };

/** Reads one secret with the 1Password CLI. Nothing is cached or written to disk. */
export function readOnePassword(
	reference: string,
	account: string,
	signal?: AbortSignal,
	run: RunCommand = execFile as unknown as RunCommand,
): Promise<string> {
	if (!isSecretReference(reference)) {
		return Promise.reject(new Error('The 1Password reference must look like op://vault/item/field.'));
	}
	if (account !== '' && !isOnePasswordAccount(account)) {
		return Promise.reject(new Error('The 1Password account must be a sign-in address or an account ID.'));
	}
	// Arguments are passed without a shell. "=" keeps an account that starts with "-" a value.
	const args = ['read', '--no-newline', ...(account === '' ? [] : [`--account=${account}`]), reference];
	return new Promise((resolve, reject) => {
		const child = run('op', args, {
			env: commandEnvironment(),
			timeout: TIMEOUT_MS,
			maxBuffer: MAX_OUTPUT_BYTES,
			windowsHide: true,
			...(signal === undefined ? {} : { signal }),
		}, (error, stdout, stderr) => {
			if (error !== null) reject(new Error(describeFailure(error, stderr)));
			else if (stdout === '') reject(new Error('1Password returned an empty value for the reference.'));
			else resolve(stdout);
		});
		// Without a terminal the CLI must fail instead of waiting for a typed password.
		child.stdin?.end();
	});
}

function commandEnvironment(): NodeJS.ProcessEnv {
	if (process.platform === 'win32') return process.env;
	const path = [process.env.PATH, ...EXTRA_PATHS].filter(Boolean).join(':');
	return { ...process.env, PATH: path };
}

/** Uses stderr only: stdout could contain the secret. */
function describeFailure(error: Error & { code?: unknown; killed?: boolean }, stderr: string): string {
	if (error.code === 'ENOENT') {
		return 'The 1Password CLI (op) was not found. Install it and turn on "Integrate with 1Password CLI" in the 1Password app.';
	}
	if (error.name === 'AbortError') return 'Reading from 1Password was canceled.';
	// Checked before "killed", which is also set when the output limit stops the process.
	if (error.code === 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER') return 'The value returned by 1Password is too large.';
	if (error.killed) return '1Password did not respond in time. Approve the 1Password prompt and try again.';
	const detail = stderr.trim().split('\n')[0].slice(0, 300);
	return `1Password could not read the secret${detail ? `: ${detail}` : '.'}`;
}
