import { App, Modal } from 'obsidian';
import type { Destination } from '../domain/publication';
import type { NoteFileRef } from '../obsidian/note-repository';
import type { PublishOptions } from '../publisher';
import { noteCount } from './note-selection';

export interface PublishReview {
	site: string;
	destination: Destination;
	files: NoteFileRef[];
	options: PublishOptions;
	canGoBack: boolean;
}

export class PublishReviewModal extends Modal {
	constructor(
		app: App,
		private readonly review: PublishReview,
		private readonly onConfirm: () => void,
	) {
		super(app);
	}

	onOpen(): void {
		const { contentEl } = this;
		const { site, destination, files, options, canGoBack } = this.review;
		this.titleEl.textContent = 'Review before publishing';
		contentEl.style.overflowWrap = 'anywhere';
		contentEl.createEl('strong', { text: destination.label || destination.spaceKey });
		contentEl.createDiv({ text: site, cls: 'setting-item-description' });
		contentEl.createDiv({
			text: `Space: ${destination.spaceKey} · Parent page ID: ${destination.parentPageId}`,
		});

		const list = contentEl.createDiv({ cls: 'confluence-review-list' });
		list.style.cssText = 'margin-top:16px;max-height:40vh;overflow-y:auto';
		list.setAttribute('role', 'list');
		list.setAttribute('aria-label', 'Notes to publish');
		for (const file of files) {
			const row = list.createDiv({ text: file.path });
			row.setAttribute('role', 'listitem');
			row.style.cssText = 'padding:6px 0;border-top:1px solid var(--background-modifier-border)';
			if (options.outgoingChildPaths?.has(file.path)) {
				row.createDiv({ cls: 'setting-item-description', text: `Child of ${options.mainPath}` });
			}
		}
		const buttons = contentEl.createDiv({ cls: 'modal-button-container' });
		const cancel = buttons.createEl('button', { text: canGoBack ? 'Back' : 'Cancel' });
		cancel.addEventListener('click', () => this.close());
		const publish = buttons.createEl('button', { cls: 'mod-cta', text: `Publish ${noteCount(files.length)}` });
		publish.addEventListener('click', () => {
			this.close();
			this.onConfirm();
		}, { once: true });
		cancel.focus();
	}
}
