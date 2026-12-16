import type { ProgressEvent } from '../publisher';

export interface ProgressState {
	totalPages: number;
	completedPages: number;
	unsavedRecords: number;
	succeeded: number;
	failed: number;
	done: boolean;
	cancelled: boolean;
	label: string;
}

export function initialProgressState(): ProgressState {
	return {
		totalPages: 0,
		completedPages: 0,
		unsavedRecords: 0,
		succeeded: 0,
		failed: 0,
		done: false,
		cancelled: false,
		label: 'Checking notes and destination…',
	};
}

export function createCancelHandler(onCancel: () => void): () => void {
	let cancelled = false;
	return () => {
		if (cancelled) return;
		cancelled = true;
		onCancel();
	};
}

export function reduceProgress(state: ProgressState, event: ProgressEvent): ProgressState {
	if (state.done) return state;

	switch (event.type) {
		case 'planned':
			return runningState(state, { totalPages: event.total });
		case 'page-updated':
		case 'failed':
			if (event.type === 'failed' && event.phase !== 'content-update' && event.phase !== 'metadata-write') return state;
			return runningState(state, {
				completedPages: Math.min(state.completedPages + 1, state.totalPages),
				unsavedRecords: state.unsavedRecords + (event.type === 'failed' && event.phase === 'metadata-write' ? 1 : 0),
			});
		case 'cancelled':
		case 'complete':
			return {
				...state,
				succeeded: event.succeeded,
				failed: event.failed,
				done: true,
				cancelled: event.type === 'cancelled',
				label: resultLabel(event, state.unsavedRecords),
			};
		case 'page-created':
		case 'attachment-created':
		case 'attachment-updated':
			return state;
	}
}

function runningState(
	state: ProgressState,
	changes: Partial<Pick<ProgressState, 'totalPages' | 'completedPages' | 'unsavedRecords'>>,
): ProgressState {
	const next = { ...state, ...changes };
	return {
		...next,
		label: `Publishing ${next.completedPages} / ${next.totalPages} pages...`,
	};
}

function resultLabel(
	event: Extract<ProgressEvent, { type: 'complete' | 'cancelled' }>,
	unsaved: number,
): string {
	const published = event.succeeded + unsaved;
	const failed = event.failed - unsaved;
	const cancelled = event.type === 'cancelled';
	if (cancelled && !published && !failed) return 'Cancelled before any pages finished.';
	if (!cancelled && !event.failed) return `${published} page${published === 1 ? '' : 's'} published`;
	const summary = `${published} published, ${failed} failed`;
	const warning = unsaved ? ` · ${unsaved} local record${unsaved === 1 ? '' : 's'} not saved` : '';
	return (cancelled ? 'Cancelled · ' : '') + summary + warning;
}
