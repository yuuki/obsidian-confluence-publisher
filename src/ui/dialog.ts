import { randomUUID } from 'crypto';
import type { Modal } from 'obsidian';

export function labelDialog(modal: Modal, title: string, description?: HTMLElement): void {
	const { modalEl, titleEl } = modal;
	titleEl.textContent = title;
	titleEl.id ||= randomUUID();
	modalEl.setAttribute('role', 'dialog');
	modalEl.setAttribute('aria-modal', 'true');
	modalEl.setAttribute('aria-labelledby', titleEl.id);
	if (description) {
		description.id ||= randomUUID();
		modalEl.setAttribute('aria-describedby', description.id);
	}
}
