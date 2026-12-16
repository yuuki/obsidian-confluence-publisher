import { labelDialog } from './dialog';
import { App, Modal } from 'obsidian';
import type { ProgressEvent } from '../publisher';
import {
	createCancelHandler,
	initialProgressState,
	reduceProgress,
	type ProgressState,
} from './progress-state';

export class ProgressModal extends Modal {
	private progressBar!: HTMLProgressElement;
	private statusEl!: HTMLElement;
	private logEl!: HTMLElement;
	private actionBtn!: HTMLButtonElement;
	private state: ProgressState = initialProgressState();
	private readonly cancel: () => void;

	constructor(app: App, onCancel: () => void) {
		super(app);
		this.cancel = createCancelHandler(onCancel);
	}

	onOpen(): void {
		const { contentEl } = this;
		contentEl.addClass('confluence-progress');
		labelDialog(this, 'Publishing to Confluence');
		this.statusEl = contentEl.createDiv({ cls: 'confluence-progress-status', text: this.state.label });
		this.statusEl.setAttribute('role', 'status');

		this.progressBar = contentEl.createEl('progress', { cls: 'confluence-progress-bar' });
		this.progressBar.setAttribute('aria-label', 'Pages processed');
		this.progressBar.style.width = '100%';

		this.logEl = contentEl.createDiv({ cls: 'confluence-progress-log' });
		this.logEl.style.cssText = 'max-height:40vh;overflow-y:auto;overflow-wrap:anywhere;margin-top:12px;font-size:var(--font-ui-small);user-select:text';
		const buttons = contentEl.createDiv({ cls: 'modal-button-container' });
		this.actionBtn = buttons.createEl('button', { text: 'Cancel' });
		this.actionBtn.addEventListener('click', () => {
			if (this.state.done) {
				this.close();
				return;
			}
			this.actionBtn.disabled = true;
			this.actionBtn.textContent = 'Cancelling…';
			this.statusEl.textContent = 'Waiting for the current operation to stop…';
			this.cancel();
		});
	}

	handleEvent(event: ProgressEvent): void {
		if (this.state.done) return;
		const previous = this.state;
		this.state = reduceProgress(previous, event);
		this.appendEvent(event);
		if (this.state === previous) return;
		if (this.state.totalPages > 0) {
			this.progressBar.max = this.state.totalPages;
			this.progressBar.value = this.state.completedPages;
		}
		if (this.state.done) {
			this.titleEl.textContent = 'Confluence publish results';
			this.progressBar.hidden = this.state.totalPages === 0;
			this.actionBtn.disabled = false;
			this.actionBtn.textContent = 'Close';
			this.actionBtn.addClass('mod-cta');
			const error = this.logEl.querySelector<HTMLElement>('.confluence-log-error');
			if (error) error.scrollIntoView({ block: 'nearest' });
		}
		if (!this.actionBtn.disabled) this.statusEl.textContent = this.state.label;
	}

	private appendEvent(event: ProgressEvent): void {
		if (event.type === 'planned' || event.type === 'cancelled' || event.type === 'complete') return;
		const { logEl } = this;
		const atBottom = logEl.scrollHeight - logEl.clientHeight - logEl.scrollTop < 2;
		const line = logEl.createDiv({ cls: 'confluence-log-line' });
		line.style.padding = '4px 0';
		switch (event.type) {
			case 'page-created':
				line.textContent = `Placeholder created · ${event.title}`;
				break;
			case 'attachment-created':
			case 'attachment-updated':
				line.textContent = `Image uploaded · ${event.filename}`;
				break;
			case 'page-updated':
				line.appendText('Published · ');
				line.createEl('a', { text: event.title, href: event.pageUrl, cls: 'external-link' });
				break;
			case 'failed':
				line.addClass('confluence-log-error');
				line.style.color = 'var(--text-error)';
				const message = event.phase === 'metadata-write'
					? `Published to Confluence, but the local record could not be saved. ${event.error}`
					: event.error;
				line.textContent = event.title ? `${event.title}: ${message}` : message;
				break;
		}
		if (atBottom) logEl.scrollTop = logEl.scrollHeight;
	}

	onClose(): void {
		if (!this.state.done) this.cancel();
		this.contentEl.empty();
	}
}
