import { isUrlWithinBase, validatePublicationPlanInput } from './publication-planner';
import type {
	Destination,
	NoteCandidate,
	PageLookup,
	PlannedPage,
	PublicationPlanResult,
	ResolvedPage,
} from './publication';

export type PageReference =
	| { pageId: string }
	| { spaceKey: string; title: string };

/** The page a user reviewed and agreed to overwrite. */
export interface OverwriteTarget {
	pageId: string;
	version: number;
}

/**
 * Reads a page ID or a page URL of the configured site.
 * A URL of another site is rejected because its page ID means a different page here.
 */
export function parsePageReference(input: string, siteUrl: string): PageReference {
	const value = input.trim();
	if (/^\d+$/.test(value)) return { pageId: value };

	let url: URL;
	try {
		url = new URL(value);
	} catch {
		throw new Error('Enter a Confluence page URL or a numeric page ID.');
	}
	if (!isUrlWithinBase(value, siteUrl)) {
		throw new Error(`The page URL must belong to ${siteUrl}.`);
	}

	const path = url.pathname.slice(new URL(siteUrl).pathname.replace(/\/+$/, '').length);
	const pageId = url.searchParams.get('pageId')
		?? /^\/spaces\/[^/]+\/pages\/(?:edit(?:-v2)?\/)?(\d+)(?:\/|$)/.exec(path)?.[1];
	if (pageId && /^\d+$/.test(pageId)) return { pageId };

	const display = /^\/display\/([^/]+)\/([^/]+)\/?$/.exec(path);
	const spaceKey = display ? decodeSegment(display[1]) : url.searchParams.get('spaceKey');
	const title = display ? decodeSegment(display[2]) : url.searchParams.get('title');
	if (spaceKey && title) return { spaceKey, title };

	throw new Error('No page ID was found in the URL. Enter the numeric page ID instead.');
}

/**
 * Plans the replacement of one page that the user named explicitly.
 *
 * This is the only path that claims a page without prior evidence that this plugin or its
 * legacy metadata created it, so it accepts exactly one note and one page, and it never takes
 * a page from another note. Throws a user-facing error when the page cannot be overwritten.
 */
export async function planOverwrite(input: {
	baseUrl: string;
	destination: Destination;
	note: NoteCandidate;
	reference: PageReference;
	repository: PageLookup;
	signal: AbortSignal;
	/** Version the user reviewed. Omit while preparing the review. */
	expectedVersion?: number;
}): Promise<{ page: ResolvedPage; plan: Extract<PublicationPlanResult, { ok: true }> }> {
	const { note, repository, signal } = input;
	const { snapshot, issues } = validatePublicationPlanInput(input.baseUrl, input.destination, [note]);
	if (issues.length > 0) throw new Error(issues.map((issue) => issue.message).join('\n'));

	const page = await findTarget(input.reference, snapshot.spaceKey, repository, signal);
	signal.throwIfAborted();
	if (page.spaceKey !== snapshot.spaceKey) {
		throw new Error(
			`Page "${page.title}" is in space ${page.spaceKey || '(unknown)'}, but the destination uses ${snapshot.spaceKey}. Choose or add a destination for that space.`,
		);
	}
	if (page.parentPageId === null) {
		throw new Error(`Page "${page.title}" has no parent page. Space home pages and other top-level pages cannot be overwritten.`);
	}
	const { ownership } = page;
	if (ownership !== null && (
		ownership.destinationId !== snapshot.destinationId || ownership.sourcePath !== note.path
	)) {
		throw new Error(`Page "${page.title}" is already managed by the note "${ownership.sourcePath}".`);
	}
	if (input.expectedVersion !== undefined && page.version !== input.expectedVersion) {
		throw new Error(`Page "${page.title}" was edited after you reviewed it. Review the page again.`);
	}

	const savedPageId = note.publication?.pageId ?? note.legacyPublication?.pageId;
	if (savedPageId !== undefined && savedPageId !== page.id
		&& await repository.getPage(savedPageId, signal) !== null) {
		throw new Error(`This note is already published to page ${savedPageId} at this destination. Overwriting another page would leave that page unmanaged.`);
	}

	// Titles are unique within a space, so a taken title would fail after the page was claimed.
	signal.throwIfAborted();
	const sameTitle = await repository.findPagesByTitle(snapshot.spaceKey, note.title, signal);
	signal.throwIfAborted();
	if (sameTitle.some((candidate) => candidate.id !== page.id)) {
		throw new Error(`Another page in space ${snapshot.spaceKey} is already titled "${note.title}". Change the note title first.`);
	}

	const planned: PlannedPage = {
		note,
		title: note.title,
		...(page.parentPageId === snapshot.parentPageId ? {} : { parentPageId: page.parentPageId }),
		pageId: page.id,
		operation: 'update',
		migrateLegacy: note.publication === null && note.legacyPublication !== null,
		claimOwnership: ownership === null,
	};
	return { page, plan: { ok: true, snapshot, pages: [planned] } };
}

async function findTarget(
	reference: PageReference,
	destinationSpaceKey: string,
	repository: PageLookup,
	signal: AbortSignal,
): Promise<ResolvedPage> {
	if ('pageId' in reference) {
		const page = await repository.getPage(reference.pageId, signal);
		if (page === null) {
			throw new Error(`Page ${reference.pageId} was not found or is not visible to this account.`);
		}
		return page;
	}
	if (reference.spaceKey !== destinationSpaceKey) {
		throw new Error(
			`The page URL is in space ${reference.spaceKey}, but the destination uses ${destinationSpaceKey}. Choose or add a destination for that space.`,
		);
	}
	const pages = await repository.findPagesByTitle(reference.spaceKey, reference.title, signal);
	if (pages.length !== 1) {
		throw new Error(`Unable to find a unique page titled "${reference.title}". Enter the numeric page ID instead.`);
	}
	return pages[0];
}

function decodeSegment(value: string): string {
	try {
		// Server/Data Center writes spaces as "+" in /display/ URLs.
		return decodeURIComponent(value.replace(/\+/g, ' '));
	} catch {
		return '';
	}
}
