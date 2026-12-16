import { randomUUID } from 'crypto';
import { Notice, Plugin } from 'obsidian';
import {
	ConfluencePublisherSettings,
	ConfluenceDestination,
	DEFAULT_SETTINGS,
	ConfluenceSettingTab,
} from './settings';
import { loadMigratedSettings } from './domain/settings';
import { validateDestination, validatePublishFiles } from './domain/validation';
import { FileSelectModal, type FileSelection } from './ui/file-select-modal';
import { DestinationSelectModal } from './ui/destination-select-modal';
import { ProgressModal } from './ui/progress-modal';
import { PublishReviewModal, type PublishReview } from './ui/publish-review-modal';
import { Publisher } from './publisher';
import { ObsidianNoteRepository } from './obsidian/note-repository';
import { createConfluenceConnection } from './confluence/connection-factory';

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
			id: 'update-published',
			name: 'Update already published notes',
			callback: () => this.selectDestination(dest => this.reviewPublish(dest)),
		});
	}

	private async loadSettings(): Promise<void> {
		const data = await this.loadData();
		this.settings = await loadMigratedSettings(
			data,
			randomUUID,
			(settings) => this.saveData(settings),
		);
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
			const connection = createConfluenceConnection(this.settings);
			const notes = new ObsidianNoteRepository(this.app);
			const publisher = new Publisher({
				notes,
				repository: connection.repository,
				// Publication records and page links use the site URL, never the API gateway.
				settings: { ...this.settings, confluenceUrl: connection.siteUrl },
			});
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
			const review = { site: connection.siteUrl, destination, files, options, canGoBack: !!picker };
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
