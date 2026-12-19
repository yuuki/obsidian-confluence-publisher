import { randomUUID } from 'crypto';
import { Notice, Plugin, type TFile } from 'obsidian';
import {
	ConfluencePublisherSettings,
	ConfluenceDestination,
	DEFAULT_SETTINGS,
	ConfluenceSettingTab,
} from './settings';
import { siteBaseUrl } from './domain/connection';
import type { PlaintextMigration, SecretKind } from './domain/credentials';
import { parsePageReference } from './domain/overwrite-target';
import { loadMigratedSettings } from './domain/settings';
import { readSecret, SECRET_LABELS } from './credentials/secret-reader';
import { validateDestination, validatePublishFiles } from './domain/validation';
import { FileSelectModal, type FileSelection } from './ui/file-select-modal';
import { DestinationSelectModal } from './ui/destination-select-modal';
import { ProgressModal } from './ui/progress-modal';
import { OverwriteTargetModal } from './ui/overwrite-target-modal';
import { PublishReviewModal, type PublishReview } from './ui/publish-review-modal';
import { Publisher } from './publisher';
import { ObsidianNoteRepository } from './obsidian/note-repository';
import { createConfluenceConnection } from './confluence/connection-factory';

const KEYCHAIN_WRITES = Symbol.for('confluence-publisher.keychain-writes');

/**
 * Names of the secrets written since Obsidian started. Kept on the window because module state
 * is lost when only the plugin is reloaded, while the Keychain is still answering from memory.
 */
function keychainWrites(): Set<string> {
	const holder = globalThis as { [KEYCHAIN_WRITES]?: Set<string> };
	return holder[KEYCHAIN_WRITES] ??= new Set();
}

export default class ConfluencePublisherPlugin extends Plugin {
	settings: ConfluencePublisherSettings = DEFAULT_SETTINGS;
	private preparingReview = false;
	private activePublish: AbortController | null = null;

	async onload(): Promise<void> {
		await this.loadSettings();
		this.addSettingTab(new ConfluenceSettingTab(this.app, this));

		this.addCommand({
			id: 'publish-selected',
			name: 'Publish selected notes to Confluence',
			callback: () => {
				const picker = new FileSelectModal(this.app, (selection) =>
					this.selectDestination(dest => this.reviewPublish(dest, selection, picker)),
				);
				picker.open();
			},
		});

		this.addCommand({
			id: 'publish-current',
			name: 'Publish current note to Confluence',
			checkCallback: (checking) => {
				const file = this.app.workspace.getActiveFile();
				if (file === null || file.extension.toLowerCase() !== 'md') return false;
				if (!checking) this.selectDestination(dest => this.reviewPublish(dest, {
					files: [file], mainFile: file, outgoingChildPaths: new Set(),
				}));
				return true;
			},
		});

		this.addCommand({
			id: 'overwrite-existing',
			name: 'Overwrite existing Confluence page with current note',
			checkCallback: (checking) => {
				const file = this.app.workspace.getActiveFile();
				if (file === null || file.extension.toLowerCase() !== 'md') return false;
				if (!checking) this.selectDestination((dest) => {
					const picker: OverwriteTargetModal = new OverwriteTargetModal(this.app, file.path, dest, (reference, signal) =>
						this.reviewOverwrite(dest, file, reference, picker, signal));
					picker.open();
				});
				return true;
			},
		});

		this.addCommand({
			id: 'update-published',
			name: 'Update already published notes',
			callback: () => this.selectDestination(dest => this.reviewPublish(dest)),
		});
	}

	private async loadSettings(): Promise<void> {
		const data = await this.loadData();
		const { settings, migration } = await loadMigratedSettings(
			data,
			randomUUID,
			(settings) => this.saveData(settings),
			() => this.app.secretStorage,
			keychainWrites(),
		);
		this.settings = settings;
		this.reportMigration(migration);
	}

	private reportMigration({ failed, pending, conflicts }: PlaintextMigration): void {
		const labels = (kinds: SecretKind[]) => kinds.map((kind) => SECRET_LABELS[kind]).join(', ');
		if (failed.length > 0) {
			new Notice(`Confluence Publisher could not copy these credentials to the Obsidian Keychain: ${labels(failed)}. They remain unencrypted in the plugin settings. Restart Obsidian to try again.`, 0);
		}
		if (pending.length > 0) {
			new Notice(`Confluence Publisher copied these credentials to the Obsidian Keychain: ${labels(pending)}. Restart Obsidian to finish. The unencrypted copy is deleted once the Keychain is confirmed to have saved them.`, 0);
		}
		for (const { kind, name } of conflicts) {
			new Notice(`The plugin settings contained a different ${SECRET_LABELS[kind]} than the selected Keychain secret. It was saved in the Keychain as "${name}". Check which one is current in the plugin settings.`, 0);
		}
	}

	private selectDestination(onChoose: (destination: ConfluenceDestination) => void): void {
		if (this.activePublish !== null) {
			new Notice('A Confluence publish is already running.');
			return;
		}
		const destinations = this.settings.destinations.filter((destination) =>
			validateDestination(destination).length === 0,
		);
		if (destinations.length === 0) {
			new Notice('Please configure a complete Confluence destination in settings.');
			return;
		}
		if (destinations.length === 1) {
			onChoose(destinations[0]);
			return;
		}
		new DestinationSelectModal(this.app, destinations, onChoose).open();
	}

	private async reviewPublish(
		target: ConfluenceDestination,
		selection?: FileSelection,
		picker?: FileSelectModal,
	): Promise<void> {
		if (this.preparingReview || this.activePublish) {
			new Notice('A Confluence publish is already in progress.');
			return;
		}
		this.preparingReview = true;
		try {
			const destination = { ...target };
			const errors = validateDestination(destination);
			if (selection) errors.push(...validatePublishFiles(selection.files));
			if (errors.length) {
				new Notice(errors.join('\n'));
				return;
			}
			const { siteUrl, notes, publisher } = await this.createPublisher();
			const options = {
				mainPath: selection?.mainFile?.path,
				outgoingChildPaths: selection?.outgoingChildPaths,
			};
			const files = await notes.prepareReview(destination.id, selection?.files);
			if (picker && !picker.containerEl.isConnected) return;
			if (!files.length) {
				new Notice('No notes are published to this destination.');
				return;
			}
			const review = { site: siteUrl, destination, files, options, canGoBack: !!picker };
			new PublishReviewModal(this.app, review, () => {
				picker?.close();
				void this.runPublish(review, publisher);
			}).open();
		} catch (error) {
			new Notice(error instanceof Error ? error.message : String(error));
		} finally {
			this.preparingReview = false;
		}
	}

	/** Throws a user-facing error, which the page input dialog shows next to the input. */
	private async reviewOverwrite(
		target: ConfluenceDestination,
		file: TFile,
		input: string,
		picker: OverwriteTargetModal,
		signal: AbortSignal,
	): Promise<void> {
		if (this.preparingReview || this.activePublish) {
			throw new Error('A Confluence publish is already in progress.');
		}
		this.preparingReview = true;
		try {
			const destination = { ...target };
			// Check the input first: reading the credential can prompt the user.
			const reference = parsePageReference(input, siteBaseUrl(this.settings));
			const { siteUrl, notes, publisher } = await this.createPublisher(signal);
			signal.throwIfAborted();
			const files = await notes.prepareReview(destination.id, [file]);
			const overwrite = await publisher.inspectOverwrite(files[0], destination, reference, signal);
			if (signal.aborted) return;
			const options = { overwrite: { pageId: overwrite.pageId, version: overwrite.version } };
			const review = { site: siteUrl, destination, files, options, canGoBack: true, overwrite };
			new PublishReviewModal(this.app, review, () => {
				picker.close();
				void this.runPublish(review, publisher);
			}).open();
		} finally {
			this.preparingReview = false;
		}
	}

	private async createPublisher(signal?: AbortSignal) {
		// Settings can change while 1Password waits for approval. Using one snapshot keeps the
		// secret, the URL, and the deployment it belongs to together.
		const settings = structuredClone(this.settings);
		const waiting = settings.credentialStore === '1password'
			? new Notice('Reading the Confluence credential from 1Password…', 0)
			: null;
		try {
			const { siteUrl, repository } = await createConfluenceConnection(
				settings, (kind) => readSecret(settings, kind, () => this.app.secretStorage, signal),
			);
			const notes = new ObsidianNoteRepository(this.app);
			const publisher = new Publisher({
				notes,
				repository,
				// Publication records and page links use the site URL, never the API gateway.
				settings: { ...settings, confluenceUrl: siteUrl },
			});
			return { siteUrl, notes, publisher };
		} finally {
			waiting?.hide();
		}
	}

	private async runPublish(
		{ files, destination, options }: PublishReview,
		publisher: Publisher,
	): Promise<void> {
		if (this.activePublish !== null) {
			new Notice('A Confluence publish is already running.');
			return;
		}
		const controller = new AbortController();
		this.activePublish = controller;
		const progressModal = new ProgressModal(this.app, () => controller.abort());
		progressModal.open();

		try {
			for await (const event of publisher.publish(files, destination, controller.signal, options)) {
				progressModal.handleEvent(event);
			}
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			new Notice(`Publishing failed: ${message}`);
			progressModal.handleEvent({
				type: 'failed', title: null, phase: 'preflight', error: message,
			});
			progressModal.handleEvent({ type: 'complete', succeeded: 0, failed: files.length });
		} finally {
			this.activePublish = null;
		}
	}
}
