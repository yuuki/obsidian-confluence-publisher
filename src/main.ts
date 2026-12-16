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
import { Publisher, type PublishOptions } from './publisher';
import { ObsidianNoteRepository, type NoteFileRef } from './obsidian/note-repository';
import {
	createConfluenceConnection,
	type ConfluenceConnection,
} from './confluence/connection-factory';

export default class ConfluencePublisherPlugin extends Plugin {
	settings: ConfluencePublisherSettings = DEFAULT_SETTINGS;
	private activePublish: AbortController | null = null;

	async onload(): Promise<void> {
		await this.loadSettings();
		this.addSettingTab(new ConfluenceSettingTab(this.app, this));

		this.addCommand({
			id: 'publish-selected',
			name: 'Publish selected notes to Confluence',
			callback: () => {
				const picker = new FileSelectModal(this.app, (selection) =>
					this.selectDestinationAndPublish(selection, picker),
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
				if (!checking) this.selectDestinationAndPublish({ files: [file], mainFile: file, outgoingChildPaths: new Set() });
				return true;
			},
		});

		this.addCommand({
			id: 'update-published',
			name: 'Update already published notes',
			callback: () => this.selectDestination((destination) => {
				void this.updatePublished(destination);
			}),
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

	private selectDestinationAndPublish(selection: FileSelection, picker?: FileSelectModal): void {
		const { files } = selection;
		if (files.length === 0) {
			new Notice('No files selected.');
			return;
		}
		this.selectDestination((destination) => this.reviewPublish(files, destination, {
			mainPath: selection.mainFile?.path,
			outgoingChildPaths: selection.outgoingChildPaths,
		}, picker));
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

	private async updatePublished(destination: ConfluenceDestination): Promise<void> {
		try {
			const notes = new ObsidianNoteRepository(this.app);
			const files = await notes.listPublicationCandidates(destination.id);
			if (files.length === 0) {
				new Notice('No notes are published to this destination.');
				return;
			}
			this.reviewPublish(files, destination);
		} catch (error) {
			new Notice(`Unable to scan published notes: ${error instanceof Error ? error.message : String(error)}`);
		}
	}

	private reviewPublish(
		files: NoteFileRef[],
		destination: ConfluenceDestination,
		options: PublishOptions = {},
		picker?: FileSelectModal,
	): void {
		if (this.activePublish !== null) {
			new Notice('A Confluence publish is already running.');
			return;
		}

		const errors = [
			...validateDestination(destination),
			...validatePublishFiles(files),
		];
		if (errors.length > 0) {
			new Notice(errors.join('\n'));
			return;
		}

		let connection: ConfluenceConnection;
		try {
			connection = createConfluenceConnection(this.settings);
		} catch (error) {
			new Notice(error instanceof Error ? error.message : String(error));
			return;
		}

		// Publish the exact paths and destination shown, even if the active note changes.
		const review: PublishReview = {
			site: connection.siteUrl,
			destination: { ...destination },
			files: files.map(({ path, extension, basename }) => ({ path, extension, basename })),
			options,
			canGoBack: !!picker,
		};
		new PublishReviewModal(this.app, review, () => {
			picker?.close();
			void this.runPublish(review, connection);
		}).open();
	}

	private async runPublish(
		{ files, destination, options }: PublishReview,
		connection: ConfluenceConnection,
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
			const publisher = this.createPublisher(connection);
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

	private createPublisher(connection: ConfluenceConnection): Publisher {
		return new Publisher({
			notes: new ObsidianNoteRepository(this.app),
			repository: connection.repository,
			// Publication records and page links use the site URL, never the API gateway.
			settings: { ...this.settings, confluenceUrl: connection.siteUrl },
		});
	}
}
