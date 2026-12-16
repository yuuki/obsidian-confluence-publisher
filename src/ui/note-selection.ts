import type { NoteFileRef } from '../obsidian/note-repository';

export function groupNotes<T extends NoteFileRef>(
	current: T | null, outgoing: T[], backlinks: T[],
) {
	const seen = new Set<string>();
	function unique(files: T[]): T[] {
		return files.filter(file => {
			if (file.extension.toLowerCase() !== 'md' || seen.has(file.path)) return false;
			seen.add(file.path);
			return true;
		});
	}
	return {
		current: unique(current ? [current] : []),
		outgoing: unique(outgoing),
		backlinks: unique(backlinks),
	};
}

export function selectedChildren<T extends NoteFileRef>(
	current: T | null, outgoing: T[], selected: ReadonlySet<T>,
): Set<string> {
	if (!current || !selected.has(current)) return new Set();
	return new Set(outgoing.filter(file => selected.has(file)).map(file => file.path));
}

export function noteCount(count: number): string {
	return `${count} note${count === 1 ? '' : 's'}`;
}
