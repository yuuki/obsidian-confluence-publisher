import { describe, expect, it } from 'vitest';
import { groupNotes, selectedChildren } from './note-selection';

const current = { path: 'Start.md', basename: 'Start', extension: 'md' };
const plan = { path: 'Team/Plan.MD', basename: 'Plan', extension: 'MD' };
const other = { ...plan, path: 'Other/Plan.MD' };
const image = { path: 'Photo.png', basename: 'Photo', extension: 'png' };

describe('note selection', () => {
	it('deduplicates by path, excludes self-links and keeps distinct same-name notes', () => {
		const groups = groupNotes(current, [current, plan, image], [current, { ...plan }, other]);
		expect(groups).toEqual({ current: [current], outgoing: [plan], backlinks: [other] });
		expect(selectedChildren(current, groups.outgoing, new Set([current, plan, other])))
			.toEqual(new Set([plan.path]));
	});

	it('requires both a selected parent and selected outgoing notes', () => {
		expect(selectedChildren(current, [plan], new Set([plan]))).toEqual(new Set());
		expect(selectedChildren(current, [plan], new Set([current, other]))).toEqual(new Set());
		expect(selectedChildren(null, [plan], new Set([plan]))).toEqual(new Set());
	});

	it('never offers a non-Markdown active file as a parent', () => {
		expect(groupNotes(image, [], [plan])).toEqual({ current: [], outgoing: [], backlinks: [plan] });
	});
});
