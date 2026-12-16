import { labelDialog } from './dialog';
import { App, Modal } from 'obsidian';
import type { Destination } from '../domain/publication';
import type { ReviewedNote } from '../obsidian/note-repository';
import type { PublishOptions } from '../publisher';
import { noteCount } from './note-selection';

export interface PublishReview {
	site: string;
	destination: Destination;
	files: ReviewedNote[];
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
		contentEl.style.overflowWrap = 'anywhere';
		const target = contentEl.createDiv();
		target.createEl('strong', { text: destination.label || destination.spaceKey });
		target.createDiv({ text: site, cls: 'setting-item-description' });
		target.createDiv({
			text: `Space: ${destination.spaceKey} · Destination parent ID: ${destination.parentPageId}`,
		});

		labelDialog(this, 'Review before publishing', target);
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
			} else if (file.savedParentPageId) {
				row.createDiv({ cls: 'setting-item-description', text: `Keeps parent page ID: ${file.savedParentPageId}` });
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
