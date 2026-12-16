import { App, Modal } from 'obsidian';
import type { Destination } from '../domain/publication';
import { labelDialog } from './dialog';

/** Asks which page to overwrite. Stays open under the review so Back keeps the input. */
export class OverwriteTargetModal extends Modal {
	private readonly lookup = new AbortController();

	constructor(
		app: App,
		private readonly notePath: string,
		private readonly destination: Destination,
		private readonly onSubmit: (reference: string, signal: AbortSignal) => Promise<void>,
	) {
		super(app);
	}

	onOpen(): void {
		const { contentEl, destination } = this;
		contentEl.style.overflowWrap = 'anywhere';
		const description = contentEl.createDiv({
			text: `Choose the page in ${destination.label || destination.spaceKey} (space ${destination.spaceKey}) to replace with ${this.notePath}. You can review the page before anything changes.`,
		});
		labelDialog(this, 'Overwrite existing page', description);

		const form = contentEl.createEl('form');
		form.style.marginTop = '16px';
		const label = form.createEl('label', { text: 'Page URL or page ID' });
		const input = label.createEl('input', { type: 'text' });
		input.style.cssText = 'display:block;width:100%;margin-top:4px';
		input.autocomplete = 'off';
		const error = form.createDiv();
		error.setAttribute('role', 'alert');
		error.style.cssText = 'margin-top:8px;color:var(--text-error);white-space:pre-line';

		const buttons = form.createDiv({ cls: 'modal-button-container' });
		const cancel = buttons.createEl('button', { text: 'Cancel', type: 'button' });
		cancel.addEventListener('click', () => this.close());
		const review = buttons.createEl('button', { cls: 'mod-cta', text: 'Review', type: 'submit' });

		form.addEventListener('submit', (event) => {
			event.preventDefault();
			if (review.disabled) return;
			error.textContent = '';
			review.disabled = true;
			review.textContent = 'Checking page…';
			this.onSubmit(input.value, this.lookup.signal)
				.catch((caught: unknown) => {
					error.textContent = caught instanceof Error ? caught.message : String(caught);
				})
				.finally(() => {
					review.disabled = false;
					review.textContent = 'Review';
				});
		});
		input.focus();
	}

	onClose(): void {
		this.lookup.abort();
	}
}
