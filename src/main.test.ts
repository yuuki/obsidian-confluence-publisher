import { describe, expect, it, vi } from 'vitest';
import type { App, Command, PluginManifest, TFile } from 'obsidian';
import ConfluencePublisherPlugin from './main';
import { DEFAULT_SETTINGS } from './domain/settings';
import { Publisher } from './publisher';
import { FileSelectModal } from './ui/file-select-modal';
import { OverwriteTargetModal } from './ui/overwrite-target-modal';
import { PublishReviewModal } from './ui/publish-review-modal';

vi.mock('obsidian', async () => ({
	...await import('./test/obsidian'),
	Notice: vi.fn(),
	Plugin: class {
		addCommand(command: Command) { return command; }
		addSettingTab() {}
		loadData() { return DEFAULT_SETTINGS; }
	},
	PluginSettingTab: class {},
	SecretComponent: class {},
	Modal: class { open() {} close() {} },
	SuggestModal: class {},
}));

vi.mock('./ui/file-select-modal', () => ({
	FileSelectModal: vi.fn(class {
		containerEl = { isConnected: true };
		open() {}
		close() {}
	}),
}));
vi.mock('./ui/publish-review-modal');
vi.mock('./ui/overwrite-target-modal');

describe('publish review', () => {
	it.each(['publish-current', 'publish-selected', 'update-published'])(
		'waits for confirmation and uses the reviewed target for %s', async (id) => {
			const file = { path: 'Team/Plan.md', basename: 'Plan', extension: 'md' } as TFile;
			const plugin = new ConfluencePublisherPlugin({} as App, {} as PluginManifest);
			const commands = vi.spyOn(plugin, 'addCommand');
			await plugin.onload();
			plugin.app = {
				workspace: { getActiveFile: () => file },
				secretStorage: { getSecret: () => 'test' },
				vault: {
					getAbstractFileByPath: () => file,
					getMarkdownFiles: () => [file],
					cachedRead: async () => '---\nconfluence-page-id: 123\n---\nReviewed',
				},
			} as unknown as App;
			const destination = { id: 'target', label: 'Team', spaceKey: 'DOC', parentPageId: '42' };
			plugin.settings = {
				...DEFAULT_SETTINGS, destinations: [destination],
				confluenceUrl: 'https://example.test',
				secrets: { ...DEFAULT_SETTINGS.secrets, token: { keychain: 'pat', onePassword: '' } },
			};
			const publish = vi.spyOn(Publisher.prototype, 'publish').mockImplementation(async function* () {});
			vi.mocked(PublishReviewModal).mockClear();
			const command = commands.mock.calls.find(([cmd]) => cmd.id === id)![0];
			if (command.checkCallback) command.checkCallback(false);
			else command.callback!();
			if (id === 'publish-selected') {
				const [, submit] = vi.mocked(FileSelectModal).mock.calls[0];
				submit({ files: [file], mainFile: file, outgoingChildPaths: new Set() });
			}
			await vi.waitFor(() => expect(PublishReviewModal).toHaveBeenCalledOnce());
			const [, review, confirm] = vi.mocked(PublishReviewModal).mock.calls[0];
			expect(review).toMatchObject({
				site: 'https://example.test', destination, files: [{ path: 'Team/Plan.md' }],
				canGoBack: id === 'publish-selected',
			});
			expect(publish).not.toHaveBeenCalled();
			plugin.app.workspace.getActiveFile = () => null;
			destination.spaceKey = 'OTHER';
			confirm();
			expect(publish).toHaveBeenCalledWith(
				[expect.objectContaining({ path: 'Team/Plan.md' })],
				expect.objectContaining({ spaceKey: 'DOC' }), expect.any(AbortSignal), expect.anything(),
			);
		},
	);
});

describe('overwrite review', () => {
	async function openOverwrite(getSecret: () => string = () => 'test') {
		const file = { path: 'Team/Plan.md', basename: 'Plan', extension: 'md' } as TFile;
		const plugin = new ConfluencePublisherPlugin({} as App, {} as PluginManifest);
		const commands = vi.spyOn(plugin, 'addCommand');
		await plugin.onload();
		plugin.app = {
			workspace: { getActiveFile: () => file },
			secretStorage: { getSecret },
			vault: { getAbstractFileByPath: () => file, cachedRead: async () => 'Body' },
		} as unknown as App;
		plugin.settings = {
			...DEFAULT_SETTINGS, confluenceUrl: 'https://example.test',
			secrets: { ...DEFAULT_SETTINGS.secrets, token: { keychain: 'pat', onePassword: '' } },
			destinations: [{ id: 'target', label: 'Team', spaceKey: 'DOC', parentPageId: '42' }],
		};
		vi.mocked(OverwriteTargetModal).mockClear();
		vi.mocked(PublishReviewModal).mockClear();
		commands.mock.calls.find(([cmd]) => cmd.id === 'overwrite-existing')![0].checkCallback!(false);
		return vi.mocked(OverwriteTargetModal).mock.calls[0][3];
	}

	it('publishes only the reviewed page and version after confirmation', async () => {
		const submit = await openOverwrite();
		const overwrite = { pageId: '900', version: 7, title: 'Old', pageUrl: 'https://example.test/x' };
		const inspect = vi.spyOn(Publisher.prototype, 'inspectOverwrite').mockResolvedValue(overwrite);
		const publish = vi.spyOn(Publisher.prototype, 'publish').mockImplementation(async function* () {});
		publish.mockClear();

		await submit('https://example.test/pages/viewpage.action?pageId=900', new AbortController().signal);

		expect(inspect.mock.calls[0][2]).toEqual({ pageId: '900' });
		const [, review, confirm] = vi.mocked(PublishReviewModal).mock.calls[0];
		expect(review).toMatchObject({ overwrite, files: [{ path: 'Team/Plan.md' }] });
		expect(publish).not.toHaveBeenCalled();
		confirm();
		expect(publish).toHaveBeenCalledWith(
			[expect.objectContaining({ path: 'Team/Plan.md' })], expect.objectContaining({ id: 'target' }),
			expect.any(AbortSignal), { overwrite: { pageId: '900', version: 7 } },
		);
	});

	it('checks the page URL before reading the credential', async () => {
		const getSecret = vi.fn(() => 'test');
		const submit = await openOverwrite(getSecret);

		await expect(submit('https://other.test/pages/viewpage.action?pageId=1', new AbortController().signal))
			.rejects.toThrow('must belong to');
		expect(getSecret).not.toHaveBeenCalled();
	});

	it('does not open a review for a rejected page or a closed dialog', async () => {
		const submit = await openOverwrite();
		const inspect = vi.spyOn(Publisher.prototype, 'inspectOverwrite').mockRejectedValueOnce(new Error('no parent'));
		await expect(submit('900', new AbortController().signal)).rejects.toThrow('no parent');

		inspect.mockResolvedValueOnce({ pageId: '900', version: 1, title: 'a', pageUrl: '' });
		await expect(submit('900', AbortSignal.abort())).rejects.toThrow();
		expect(PublishReviewModal).not.toHaveBeenCalled();
	});
});

describe('plaintext credential migration', () => {
	it('deletes saved tokens only after Obsidian restarted', async () => {
		const stored = new Map<string, string>();
		let data: unknown = { ...DEFAULT_SETTINGS, token: 'plain-pat', password: '', cloudApiToken: 'plain-api' };
		const load = async () => {
			const plugin = new ConfluencePublisherPlugin({} as App, {} as PluginManifest);
			plugin.app = { secretStorage: {
				getSecret: (id: string) => stored.get(id) ?? null,
				setSecret: (id: string, value: string) => { stored.set(id, value); },
			} } as unknown as App;
			plugin.loadData = async () => data;
			plugin.saveData = async (value: unknown) => { data = JSON.parse(JSON.stringify(value)); };
			await plugin.onload();
			return plugin;
		};
		const restart = () => Reflect.deleteProperty(globalThis, Symbol.for('confluence-publisher.keychain-writes'));

		restart();
		await load();
		await load();
		expect([...stored.values()]).toEqual(['plain-pat', 'plain-api']);
		expect(data).toMatchObject({ token: 'plain-pat', cloudApiToken: 'plain-api' });

		restart();
		const plugin = await load();
		expect(JSON.stringify(data)).not.toContain('plain-');
		expect(plugin.settings.secrets.token.keychain).toBe('confluence-publisher-token');
	});
});
