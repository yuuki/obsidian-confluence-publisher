import { labelDialog } from './dialog';
import { App, Modal, TFile } from 'obsidian';
import { groupNotes, noteCount, selectedChildren } from './note-selection';

const STYLES = `
.confluence-file-select .confluence-search-input {
	width: 100%;
	margin-bottom: 12px;
}
.confluence-file-list {
	max-height: min(400px, 43vh);
	overflow-y: auto;
	border: 1px solid var(--background-modifier-border);
	border-radius: 6px;
}
.confluence-section-header, .confluence-file-item, .confluence-child-pages-option {
	display: flex;
	align-items: center;
	gap: 8px;
	padding: 7px 12px;
	font-size: var(--font-ui-small);
}
.confluence-section-header {
	padding-block: 2px;
	background: var(--background-secondary);
}
.confluence-section-header button {
	flex: 1;
	display: flex;
	justify-content: space-between;
	padding: 0;
	font-weight: 600;
	background: transparent;
	box-shadow: none;
}
.confluence-section-header button:hover, .confluence-file-item:hover {
	background: var(--background-modifier-hover);
}
.confluence-file-select input[type="checkbox"] {
	margin: 0;
	flex-shrink: 0;
}
.confluence-file-select :focus-visible {
	outline: 2px solid var(--interactive-accent);
	outline-offset: 1px;
}
.confluence-file-item {
	cursor: pointer;
	padding-left: 20px;
}
.confluence-file-name, .confluence-file-path {
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}
.confluence-file-name { flex: 1; }
.confluence-file-path { max-width: 45%; }
.confluence-file-path, .confluence-section-count, .confluence-selection-status,
.confluence-empty-state {
	color: var(--text-muted);
	font-size: var(--font-ui-smaller);
}
.confluence-empty-state { padding: 20px; text-align: center; }
.confluence-child-pages-option { padding: 12px 0 0; }
.confluence-child-pages-option:has(:disabled) { color: var(--text-muted); }
.confluence-selection-footer {
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 8px;
	margin-top: 16px;
}
.confluence-selection-status { flex: 1 1 auto; }
.confluence-file-select [hidden] { display: none; }
`;

export interface FileSelection {
	files: TFile[];
	mainFile: TFile | null;
	outgoingChildPaths: ReadonlySet<string>;
}

export class FileSelectModal extends Modal {
	constructor(app: App, private readonly onSubmit: (selection: FileSelection) => void) {
		super(app);
	}

	onOpen(): void {
		const { contentEl } = this;
		labelDialog(this, 'Select notes to publish');
		contentEl.addClass('confluence-file-select');
		contentEl.createEl('style', { text: STYLES });

		const { current, outgoing, backlinks } = this.getNotes();
		const mainFile = current[0] ?? null;
		const selected = new Set(current);
		const search = contentEl.createEl('input', {
			type: 'search', cls: 'confluence-search-input',
			placeholder: 'Filter current and linked notes by name or path',
		});
		search.setAttribute('aria-label', search.placeholder);
		const list = contentEl.createDiv({ cls: 'confluence-file-list' });
		const sections = [
			this.renderSection(list, 'Current note', current, selected, refresh),
			this.renderSection(list, 'Outgoing links', outgoing, selected, refresh),
			this.renderSection(list, 'Backlinks', backlinks, selected, refresh),
		];
		const empty = list.createDiv({ cls: 'confluence-empty-state' });

		const option = contentEl.createEl('label', { cls: 'confluence-child-pages-option' });
		option.hidden = !mainFile || !outgoing.length;
		const childPages = option.createEl('input', { type: 'checkbox' });
		option.appendText('Publish selected outgoing links as child pages of the current note');
		option.title = 'Select the current note and at least one outgoing link to use this option.';

		const footer = contentEl.createDiv({ cls: 'confluence-selection-footer' });
		const summary = footer.createSpan({ cls: 'confluence-selection-status' });
		summary.setAttribute('role', 'status');
		const clear = footer.createEl('button', { text: 'Clear filter' });
		const submit = footer.createEl('button', { cls: 'mod-cta', text: 'Review' });

		function refresh(): void {
			const query = search.value.trim().toLowerCase();
			const counts = sections.map(update => update(query));
			empty.hidden = counts.some(count => count.matched > 0);
			empty.textContent = query
				? 'No matching notes. Clear the filter to see all linked notes.'
				: 'Open a Markdown note to select it and its linked notes.';
			const hidden = selected.size - counts.reduce((n, count) => n + count.visibleSelected, 0);
			summary.textContent = `${noteCount(selected.size)} selected` + (hidden ? ` · ${hidden} hidden` : '');
			clear.hidden = !query;
			submit.disabled = selected.size === 0;
			childPages.disabled = selectedChildren(mainFile, outgoing, selected).size === 0;
			if (childPages.disabled) childPages.checked = false;
		}

		search.addEventListener('input', refresh);
		clear.addEventListener('click', () => {
			search.value = '';
			refresh();
			search.focus();
		});
		submit.addEventListener('click', () => {
			if (!selected.size) return;
			this.onSubmit({
				files: Array.from(selected),
				mainFile,
				outgoingChildPaths: childPages.checked
					? selectedChildren(mainFile, outgoing, selected) : new Set(),
			});
		});
		refresh();
		search.focus();
	}

	// Snapshot the graph once so search, selection and child placement use the same links.
	private getNotes() {
		const active = this.app.workspace.getActiveFile();
		const links = this.app.metadataCache.resolvedLinks;
		const resolve = (paths: string[]) => paths
			.map(path => this.app.vault.getAbstractFileByPath(path))
			.filter((file): file is TFile => file instanceof TFile);
		return groupNotes(
			active,
			active ? resolve(Object.keys(links[active.path] ?? {})) : [],
			active ? resolve(Object.keys(links).filter(path => active.path in links[path])) : [],
		);
	}

	private renderSection(
		list: HTMLElement, label: string, files: TFile[], selected: Set<TFile>, refresh: () => void,
	) {
		const section = list.createDiv();
		const header = section.createDiv({ cls: 'confluence-section-header' });
		const bulk = header.createEl('input', { type: 'checkbox' });
		bulk.setAttribute('aria-label', `Select all matching notes in ${label}`);
		const toggle = header.createEl('button', { text: label });
		const count = toggle.createSpan({ cls: 'confluence-section-count' });
		const items = section.createDiv();
		let collapsed = false;
		const rows = files.map(file => {
			const row = items.createEl('label', { cls: 'confluence-file-item', title: file.path });
			const checkbox = row.createEl('input', { type: 'checkbox' });
			checkbox.setAttribute('aria-label', `Select ${file.path}`);
			checkbox.addEventListener('change', () => {
				if (checkbox.checked) selected.add(file);
				else selected.delete(file);
				refresh();
			});
			row.createSpan({ cls: 'confluence-file-name', text: file.basename });
			if (file.parent && file.parent.path !== '/') {
				row.createSpan({ cls: 'confluence-file-path', text: file.parent.path });
			}
			return { row, checkbox, file, path: file.path.toLowerCase() };
		});
		toggle.addEventListener('click', () => {
			collapsed = !collapsed;
			refresh();
		});
		bulk.addEventListener('change', () => {
			for (const { row, file } of rows) {
				if (row.hidden) continue;
				if (bulk.checked) selected.add(file);
				else selected.delete(file);
			}
			refresh();
		});

		// Keep controls mounted so keyboard focus and scroll position survive a change.
		let lastQuery = '';
		return (query: string) => {
			const filterChanged = query !== lastQuery;
			if (filterChanged) collapsed = false;
			lastQuery = query;
			let matched = 0;
			let checked = 0;
			for (const { row, checkbox, file, path } of rows) {
				if (filterChanged) row.hidden = !path.includes(query);
				if (row.hidden) continue;
				matched++;
				checkbox.checked = selected.has(file);
				if (checkbox.checked) checked++;
			}
			section.hidden = !matched;
			items.hidden = collapsed;
			toggle.setAttribute('aria-expanded', String(!collapsed));
			count.textContent = `${checked} / ${matched}  ${collapsed ? '▸' : '▾'}`;
			bulk.checked = checked === matched && matched > 0;
			bulk.indeterminate = checked > 0 && checked < matched;
			// Obsidian themes use this attribute to draw the mixed-state mark.
			bulk.dataset.indeterminate = String(bulk.indeterminate);
			return { matched, visibleSelected: collapsed ? 0 : checked };
		};
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
