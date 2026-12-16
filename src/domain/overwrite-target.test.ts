import { describe, expect, it, vi } from 'vitest';
import { parsePageReference, planOverwrite } from './overwrite-target';
import type { Destination, NoteCandidate, ResolvedPage } from './publication';

const server = 'https://example.test/confluence';
const cloud = 'https://example.atlassian.net/wiki';

describe('parsePageReference', () => {
	it.each([
		[' 123 ', server, { pageId: '123' }],
		[`${server}/pages/viewpage.action?pageId=123&focusedCommentId=9`, server, { pageId: '123' }],
		[`${server}/spaces/DOC/pages/123/Title`, server, { pageId: '123' }],
		[`${cloud}/spaces/DOC/pages/123/Title+456`, cloud, { pageId: '123' }],
		[`${cloud}/spaces/DOC/pages/edit-v2/123`, cloud, { pageId: '123' }],
		[`${server}/display/~me/%E8%A8%AD%E8%A8%88+A%2BB`, server, { spaceKey: '~me', title: '設計 A+B' }],
		[`${server}/pages/viewpage.action?spaceKey=DOC&title=My+Page`, server, { spaceKey: 'DOC', title: 'My Page' }],
	])('reads %s', (input, site, expected) => {
		expect(parsePageReference(input, site)).toEqual(expected);
	});

	it.each([
		['', 'page URL or a numeric page ID'],
		['My page', 'page URL or a numeric page ID'],
		['https://other.test/confluence/pages/viewpage.action?pageId=1', 'must belong to'],
		['https://example.test/other/pages/viewpage.action?pageId=1', 'must belong to'],
		[`${server}/x/AbC1`, 'No page ID'],
		[`${server}/spaces/DOC/blog/2026/01/01/123/Post`, 'No page ID'],
		[`${server}/pages/viewpage.action?pageId=../1`, 'No page ID'],
	])('rejects %s', (input, message) => {
		expect(() => parsePageReference(input, server)).toThrow(message);
	});
});

describe('planOverwrite', () => {
	const destination: Destination = { id: 'dest-1', label: 'Docs', spaceKey: 'DOC', parentPageId: '42' };
	const target: ResolvedPage = {
		id: '900', title: 'Old', spaceKey: 'DOC', parentPageId: '42', version: 3, webui: null, ownership: null,
	};
	const note: NoteCandidate = {
		path: 'note.md', basename: 'note', raw: '', frontmatter: {}, body: '', title: 'New',
		publication: null, legacyPublication: null, images: [],
	};
	function run(options: {
		page?: Partial<ResolvedPage>;
		note?: Partial<NoteCandidate>;
		others?: ResolvedPage[];
		sameTitle?: ResolvedPage[];
		reference?: Parameters<typeof planOverwrite>[0]['reference'];
	} = {}) {
		const pages = [{ ...target, ...options.page }, ...(options.others ?? [])];
		return planOverwrite({
			baseUrl: server, destination, note: { ...note, ...options.note },
			reference: options.reference ?? { pageId: '900' }, signal: new AbortController().signal,
			repository: {
				getPage: async (id) => pages.find((page) => page.id === id) ?? null,
				findPagesByTitle: vi.fn(async () => options.sameTitle ?? []),
			},
		});
	}
	const owned = (sourcePath: string, destinationId = 'dest-1') =>
		({ ownership: { schemaVersion: 1 as const, destinationId, sourcePath } });
	const record = {
		destinationId: 'dest-1', baseUrl: server, spaceKey: 'DOC', parentPageId: '42', pageId: '800', pageUrl: 'x',
	};

	it('claims an unmanaged page and keeps its title and parent', async () => {
		const { plan } = await run({ page: { parentPageId: '77' } });
		expect(plan.pages).toEqual([expect.objectContaining({
			pageId: '900', title: 'Old', operation: 'update', claimOwnership: true, parentPageId: '77',
		})]);
	});

	it('does not claim again after an earlier attempt by the same note', async () => {
		const { plan } = await run({ page: owned('note.md') });
		expect(plan.pages[0].claimOwnership).toBe(false);
	});

	it('finds a display URL by title', async () => {
		const { page } = await run({ reference: { spaceKey: 'DOC', title: 'Old' }, sameTitle: [target] });
		expect(page.id).toBe('900');
	});

	it('ignores another page that uses the note title, which is not applied', async () => {
		const { plan } = await run({ sameTitle: [{ ...target, id: '901', title: 'New' }] });
		expect(plan.pages[0].title).toBe('Old');
	});

	it('replaces a saved record whose page no longer exists', async () => {
		await expect(run({ note: { publication: record } })).resolves.toBeDefined();
	});

	it.each([
		['a missing page', { reference: { pageId: '1' } }, 'not found'],
		['another space', { page: { spaceKey: 'OPS' } }, 'is in space OPS'],
		['a display URL of another space', { reference: { spaceKey: 'OPS', title: 'Old' } }, 'is in space OPS'],
		['an ambiguous display URL', { reference: { spaceKey: 'DOC', title: 'Old' } }, 'unique page'],
		['a top-level page', { page: { parentPageId: null } }, 'no parent page'],
		['a page of another note', { page: owned('other.md') }, 'managed by the note "other.md"'],
		['a page of another destination', { page: owned('note.md', 'dest-2') }, 'already managed'],
		['a note with a live page elsewhere', {
			note: { publication: record }, others: [{ ...target, id: '800' }],
		}, 'already published to page 800'],
		['an unresolved image', { note: { images: [{ sourcePath: 'a.png', resolvedPath: null }] } }, 'Unable to resolve image'],
	] satisfies Array<[string, Parameters<typeof run>[0], string]>)('rejects %s', async (_case, options, message) => {
		await expect(run(options)).rejects.toThrow(message);
	});
});
