import { describe, expect, it } from 'vitest';
import type { ProgressEvent } from '../publisher';
import { createCancelHandler, initialProgressState, reduceProgress } from './progress-state';

const eventsAfterCompletion: ProgressEvent[] = [
	{ type: 'planned', total: 99 },
	{ type: 'page-created', title: 'Late' },
	{ type: 'attachment-created', title: 'Late', filename: 'late.png' },
	{ type: 'attachment-updated', title: 'Late', filename: 'late.png' },
	{ type: 'page-updated', pageUrl: 'https://example.test/page', title: 'Late' },
	{ type: 'failed', title: 'Late', phase: 'content-update', error: 'late failure' },
	{ type: 'cancelled', succeeded: 0, failed: 1 },
	{ type: 'complete', succeeded: 0, failed: 1 },
];

describe('progress state', () => {
	it('counts completed pages rather than internal phases', () => {
		const planned = reduceProgress(initialProgressState(), { type: 'planned', total: 2 });
		const created = reduceProgress(planned, { type: 'page-created', title: 'One' });
		const attached = reduceProgress(created, {
			type: 'attachment-created', title: 'One', filename: 'image.png',
		});
		const updated = reduceProgress(attached, { type: 'page-updated', pageUrl: 'https://example.test/page', title: 'One' });

		expect(updated.label).toBe('Publishing 1 / 2 pages...');
		expect(updated.completedPages).toBe(1);
	});

	it('excludes page resolution failures from completed pages', () => {
		const planned = reduceProgress(initialProgressState(), { type: 'planned', total: 2 });
		const resolutionFailure = reduceProgress(planned, {
			type: 'failed', title: 'One', phase: 'page-resolution', error: 'failed',
		});
		const contentFailure = reduceProgress(resolutionFailure, {
			type: 'failed', title: 'Two', phase: 'content-update', error: 'failed',
		});

		expect(contentFailure.completedPages).toBe(1);
	});

	it('keeps cancellation terminal when complete arrives later', () => {
		const cancelled = reduceProgress(initialProgressState(), {
			type: 'cancelled', succeeded: 0, failed: 0,
		});
		const completed = reduceProgress(cancelled, { type: 'complete', succeeded: 0, failed: 0 });

		expect(completed.done).toBe(true);
		expect(completed.cancelled).toBe(true);
		expect(completed.label).toBe('Cancelled before any pages finished.');
	});

	it('retains actual progress on cancellation and early failure', () => {
		const planned = reduceProgress(initialProgressState(), { type: 'planned', total: 3 });
		const updated = reduceProgress(planned, {
			type: 'page-updated', title: 'One', pageUrl: 'https://example.test/one',
		});
		const cancelled = reduceProgress(updated, { type: 'cancelled', succeeded: 1, failed: 0 });
		expect(cancelled.completedPages).toBe(1);
		expect(cancelled.label).toContain('1 published');
		const failed = reduceProgress(planned, { type: 'complete', succeeded: 0, failed: 3 });
		expect(failed.completedPages).toBe(0);
		expect(failed.label).toContain('3 failed');
	});

	it.each(['complete', 'cancelled'] as const)('reports unsaved local records separately on %s', type => {
		const planned = reduceProgress(initialProgressState(), { type: 'planned', total: 2 });
		const partial = reduceProgress(planned, {
			type: 'failed', title: 'One', phase: 'metadata-write', error: 'Disk full',
		});
		const result = reduceProgress(partial, { type, succeeded: 0, failed: 1 });
		expect(result.completedPages).toBe(1);
		expect(result.label).toContain('1 published, 0 failed · 1 local record not saved');
	});

	it.each(eventsAfterCompletion)('keeps completion terminal after $type', (event) => {
		const completed = reduceProgress(
			reduceProgress(initialProgressState(), { type: 'planned', total: 2 }),
			{ type: 'complete', succeeded: 2, failed: 0 },
		);

		expect(reduceProgress(completed, event)).toBe(completed);
	});

	it('invokes cancellation only once', () => {
		let calls = 0;
		const cancel = createCancelHandler(() => calls++);

		cancel();
		cancel();

		expect(calls).toBe(1);
	});
});
