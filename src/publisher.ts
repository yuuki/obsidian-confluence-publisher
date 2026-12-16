import { convertMarkdown } from './converter/storage-renderer';
import {
	normalizeBaseUrl,
	isSamePublicationDestination,
	publicationTitle,
	type Destination,
	type DestinationSnapshot,
	type PublicationPlanResult,
	type NoteCandidate,
	type PageOwnership,
	type PlannedPage,
	type PublicationRecord,
	type PublishRepository,
	type ResolvedPage,
} from './domain/publication';
import {
	readLegacyPublication,
	readPublication,
} from './domain/publication-metadata';
import { buildPublicationPlan, validatePublicationPlanInput } from './domain/publication-planner';
import {
	planOverwrite,
	type OverwriteTarget,
	type PageReference,
} from './domain/overwrite-target';
import type { ConfluencePublisherSettings } from './domain/settings';
import {
	resolveNoteTitle,
	selectPublishContent,
	type NoteFileRef,
	type NoteRepository,
} from './obsidian/note-repository';

const PLACEHOLDER_BODY = '<p>Importing from Obsidian...</p>';
const CLEANUP_TIMEOUT_MS = 5_000;

export type ProgressEvent =
	| { type: 'planned'; total: number }
	| { type: 'page-created'; title: string }
	| { type: 'attachment-created' | 'attachment-updated'; title: string; filename: string }
	| { type: 'page-updated'; title: string; pageUrl: string }
	| {
		type: 'failed';
		title: string | null;
		phase: 'preflight' | 'page-resolution' | 'content-update' | 'metadata-write';
		error: string;
	}
	| { type: 'cancelled'; succeeded: number; failed: number }
	| { type: 'complete'; succeeded: number; failed: number };

export interface PublisherDependencies {
	notes: NoteRepository;
	repository: PublishRepository;
	settings: Pick<
		ConfluencePublisherSettings,
		'confluenceUrl' | 'stripFrontmatter' | 'titleSource'
	>;
}

export interface CleanupSignal {
	signal: AbortSignal;
	dispose(): void;
}

export interface PublishOptions {
	mainPath?: string;
	outgoingChildPaths?: ReadonlySet<string>;
	/** Replaces this reviewed page with the single selected note instead of resolving one. */
	overwrite?: OverwriteTarget;
}

export interface OverwriteReview extends OverwriteTarget {
	title: string;
	pageUrl: string;
}

interface OverwriteClaim {
	pageId: string;
	ownership: PageOwnership;
}

interface PreparedPage {
	file: NoteFileRef;
	planned: PlannedPage;
	pageId: string;
	webui: string | null;
}

export class Publisher {
	constructor(private readonly dependencies: PublisherDependencies) {}

	/** Resolves and checks the page a user wants to overwrite. Performs no remote writes. */
	async inspectOverwrite(
		file: NoteFileRef,
		destination: Destination,
		reference: PageReference,
		signal: AbortSignal,
	): Promise<OverwriteReview> {
		const prepared = await this.prepareCandidates([file], destination, signal);
		if ('failures' in prepared) throw new Error(prepared.failures.map((failure) => failure.error).join('\n'));
		const [note] = prepared.candidates;
		const baseUrl = this.dependencies.settings.confluenceUrl;
		const { page } = await this.planOverwrite(note, destination, reference, signal);
		return {
			pageId: page.id,
			version: page.version,
			title: page.title,
			pageUrl: pageUrl(baseUrl, page.id, page.webui),
		};
	}

	async *publish(
		files: NoteFileRef[],
		destination: Destination,
		signal: AbortSignal,
		options: PublishOptions = {},
	): AsyncGenerator<ProgressEvent> {
		let succeeded = 0;
		let failed = 0;
		// Set while an overwritten page is claimed but its body has not been replaced.
		let claim: OverwriteClaim | null = null;

		try {
			signal.throwIfAborted();
			const inputErrors = validateInput(files, destination, this.dependencies.settings.confluenceUrl);
			if (inputErrors.length > 0) {
				for (const error of inputErrors) {
					yield { type: 'failed', title: error.title, phase: 'preflight', error: error.message };
				}
				yield completeEvent(files.length, 0);
				return;
			}

			const prepared = await this.prepareCandidates(files, destination, signal);
			if ('failures' in prepared) {
				for (const failure of prepared.failures) yield failure;
				yield completeEvent(files.length, 0);
				return;
			}

			const { overwrite } = options;
			if (overwrite !== undefined && prepared.candidates.length !== 1) {
				throw new Error('Select exactly one note to overwrite a page.');
			}
			const childPaths = (overwrite ? undefined : options.outgoingChildPaths) ?? new Set<string>();
			const childCandidates = prepared.candidates.filter((candidate) => childPaths.has(candidate.path));
			const preservedChildCandidates = prepared.candidates.filter((candidate) =>
				overwrite === undefined
				&& !childPaths.has(candidate.path)
				&& candidate.publication?.destinationParentPageId !== undefined
				&& candidate.publication.parentPageId !== candidate.publication.destinationParentPageId,
			);
			const initialCandidates = prepared.candidates.filter((candidate) =>
				!childPaths.has(candidate.path) && !preservedChildCandidates.includes(candidate),
			);
			if (childCandidates.length > 0 && (
				options.mainPath === undefined
				|| childPaths.has(options.mainPath)
				|| !prepared.filesByPath.has(options.mainPath)
			)) {
				yield { type: 'failed', title: null, phase: 'preflight', error: 'Child-page publishing requires the selected current note.' };
				yield completeEvent(files.length, 0);
				return;
			}
			const childPreflight = validatePublicationPlanInput(
				this.dependencies.settings.confluenceUrl, destination, childCandidates,
			);
			if (childPreflight.issues.length > 0) {
				for (const issue of childPreflight.issues) yield { type: 'failed', title: issue.path, phase: 'preflight', error: issue.message };
				yield completeEvent(files.length, 0);
				return;
			}

			const plan: PublicationPlanResult = overwrite !== undefined
				? (await this.planOverwrite(
					initialCandidates[0], destination, { pageId: overwrite.pageId }, signal, overwrite.version,
				)).plan
				: await buildPublicationPlan({
					baseUrl: this.dependencies.settings.confluenceUrl,
					destination,
					notes: initialCandidates,
					repository: this.dependencies.repository,
					signal,
				});
			if (!plan.ok) {
				for (const issue of plan.issues) {
					yield {
						type: 'failed',
						title: issue.path,
						phase: 'preflight',
						error: issue.message,
					};
				}
				yield completeEvent(files.length, 0);
				return;
			}
			for (const child of preservedChildCandidates) {
				const childPlan = await this.buildChildPlan(
					[child], destination, plan.snapshot, child.publication!.parentPageId, signal,
				);
				if (!childPlan.ok) {
					for (const issue of childPlan.issues) yield { type: 'failed', title: issue.path, phase: 'preflight', error: issue.message };
					yield completeEvent(files.length, 0);
					return;
				}
				plan.pages.push(...childPlan.pages);
			}

			const mainPage = plan.pages.find((page) => page.note.path === options.mainPath);
			const misplaced = await this.findMisplacedChildren(childCandidates, mainPage?.pageId ?? null, signal);
			if (misplaced.length > 0) {
				for (const child of misplaced) {
					yield {
						type: 'failed', title: child.path, phase: 'preflight',
						error: 'This note is already published under another parent page. Publish it without the child-page option to update it in place.',
					};
				}
				yield completeEvent(files.length, 0);
				return;
			}

			const pageTitles = await this.loadPublishedPageTitles(
				plan.snapshot,
				new Set(prepared.candidates.map((candidate) => candidate.path)),
				signal,
			);
			yield { type: 'planned', total: prepared.candidates.length };
			const resolved: PreparedPage[] = [];
			const plannedPages = [...plan.pages];
			let childrenPlanned = false;
			for (let index = 0; index < plannedPages.length; index++) {
				const planned = plannedPages[index];
				signal.throwIfAborted();
				const file = prepared.filesByPath.get(planned.note.path);
				if (file === undefined) throw new Error(`Prepared note is missing: ${planned.note.path}`);
				const ownership = pageOwnership(destination, planned.note.path);
				if (planned.operation === 'create') {
					let page: ResolvedPage;
					try {
						page = await this.dependencies.repository.createPage(
							plan.snapshot.spaceKey,
							planned.parentPageId ?? plan.snapshot.parentPageId,
							planned.note.title,
							PLACEHOLDER_BODY,
							signal,
						);
					} catch (error) {
						if (isAbort(error)) throw error;
						failed++;
						yield resolutionFailure(planned.note.title, error);
						yield completeEvent(files.length, succeeded);
						return;
					}

					try {
						signal.throwIfAborted();
						await this.dependencies.repository.setPageOwnership(page.id, ownership, signal);
					} catch (ownershipError) {
						const cleanupError = await this.rollbackCreatedPage(page.id);
						if (cleanupError !== null) {
							failed++;
							yield {
								type: 'failed',
								title: planned.note.title,
								phase: 'page-resolution',
								error: orphanedPageError(page, ownershipError, cleanupError, plan.snapshot.baseUrl),
							};
						}
						if (isAbort(ownershipError)) throw ownershipError;
						if (cleanupError === null) {
							failed++;
							yield resolutionFailure(planned.note.title, ownershipError);
						}
						yield completeEvent(files.length, succeeded);
						return;
					}
					yield { type: 'page-created', title: planned.note.title };
					resolved.push({ file, planned, pageId: page.id, webui: page.webui });
					if (planned.note.path === options.mainPath && !childrenPlanned) {
						const childPlan = await this.buildChildPlan(childCandidates, destination, plan.snapshot, page.id, signal);
						if (!childPlan.ok) {
							for (const issue of childPlan.issues) yield { type: 'failed', title: issue.path, phase: 'preflight', error: issue.message };
							yield completeEvent(files.length, succeeded);
							return;
						}
						plannedPages.push(...childPlan.pages);
						childrenPlanned = true;
					}
					continue;
				}

				const pageId = planned.pageId as string;
				if (planned.claimOwnership) {
					try {
						signal.throwIfAborted();
						// Set before the request: a timed-out request may still have been applied.
						if (overwrite !== undefined) claim = { pageId, ownership };
						await this.dependencies.repository.setPageOwnership(pageId, ownership, signal);
					} catch (error) {
						if (isAbort(error)) throw error;
						const remaining = claim === null ? null : await this.releaseClaim(claim);
						claim = null;
						failed++;
						yield resolutionFailure(planned.note.title, withRemainingClaim(error, remaining));
						yield completeEvent(files.length, succeeded);
						return;
					}
				}
				resolved.push({ file, planned, pageId, webui: null });
				if (planned.note.path === options.mainPath && !childrenPlanned) {
					const childPlan = await this.buildChildPlan(childCandidates, destination, plan.snapshot, pageId, signal);
					if (!childPlan.ok) {
						for (const issue of childPlan.issues) yield { type: 'failed', title: issue.path, phase: 'preflight', error: issue.message };
						yield completeEvent(files.length, succeeded);
						return;
					}
					plannedPages.push(...childPlan.pages);
					childrenPlanned = true;
				}
			}

			for (const item of resolved) pageTitles.set(item.planned.note.path, item.planned.title);
			for (const item of resolved) {
				signal.throwIfAborted();
				try {
					const conversion = convertMarkdown(
						selectPublishContent(item.planned.note, this.dependencies.settings.stripFrontmatter),
						{
							sourcePath: item.planned.note.path,
							spaceKey: plan.snapshot.spaceKey,
							pageTitles,
							resolveLink: (target, sourcePath) =>
								this.dependencies.notes.resolveLink(target, sourcePath),
						},
					);
					if (conversion.issues.length > 0) {
						throw new Error(`Unresolved image attachments: ${conversion.issues.map((issue) => issue.target).join(', ')}`);
					}

					const images = new Map(conversion.images.map((image) => [image.attachmentName, image]));
					for (const image of images.values()) {
						signal.throwIfAborted();
						const data = await this.dependencies.notes.readBinary(image.resolvedPath);
						signal.throwIfAborted();
						const result = await this.dependencies.repository.putAttachment(
							item.pageId,
							image.attachmentName,
							data,
							mimeTypeForPath(image.resolvedPath),
							signal,
						);
						yield {
							type: result === 'created' ? 'attachment-created' : 'attachment-updated',
							title: item.planned.note.title,
							filename: image.attachmentName,
						};
					}

					signal.throwIfAborted();
					const current = await this.dependencies.repository.getPage(item.pageId, signal);
					if (current === null) throw new Error(`Page ${item.pageId} disappeared.`);
					if (overwrite !== undefined) assertStillReviewed(current, overwrite, item.planned, plan.snapshot);
					signal.throwIfAborted();
					// Decide again from the fresh page, which may have been renamed since planning.
					const { note } = item.planned;
					const title = overwrite !== undefined ? current.title : publicationTitle(note, current);
					await this.dependencies.repository.updatePage(
						item.pageId,
						title,
						conversion.storage,
						current.version,
						signal,
					);
					claim = null;
					const record: PublicationRecord = {
						...plan.snapshot,
						parentPageId: item.planned.parentPageId ?? plan.snapshot.parentPageId,
						destinationParentPageId: plan.snapshot.parentPageId,
						pageId: item.pageId,
						// A title-based webui link from before a rename can point to the wrong page.
						pageUrl: pageUrl(plan.snapshot.baseUrl, item.pageId,
							current.title === title ? current.webui ?? item.webui : null),
						// For a kept Confluence title, keep the old value so the rename stays detectable.
						// An overwrite drops it: a stale value could match and rename the page next time.
						pageTitle: title === note.title ? title
							: overwrite !== undefined ? undefined : note.publication?.pageTitle,
					};
					try {
						await this.dependencies.notes.writePublication(item.file, record);
					} catch (error) {
						failed++;
						yield {
							type: 'failed', title: item.planned.note.title,
							phase: 'metadata-write', error: errorMessage(error),
						};
						continue;
					}
					succeeded++;
					yield { type: 'page-updated', title, pageUrl: record.pageUrl };
				} catch (error) {
					if (isAbort(error)) throw error;
					const remaining = claim === null ? null : await this.releaseClaim(claim);
					claim = null;
					failed++;
					yield {
						type: 'failed',
						title: item.planned.note.title,
						phase: 'content-update',
						error: errorMessage(withRemainingClaim(error, remaining)),
					};
				}
			}

			yield completeEvent(files.length, succeeded);
		} catch (error) {
			const remaining = claim === null ? null : await this.releaseClaim(claim);
			if (remaining !== null) {
				failed++;
				yield { type: 'failed', title: null, phase: 'page-resolution', error: remaining };
			}
			if (isAbort(error)) {
				yield { type: 'cancelled', succeeded, failed };
				return;
			}
			failed++;
			yield { type: 'failed', title: null, phase: 'preflight', error: errorMessage(error) };
			yield completeEvent(files.length, succeeded);
		}
	}

	private async planOverwrite(
		note: NoteCandidate,
		destination: Destination,
		reference: PageReference,
		signal: AbortSignal,
		expectedVersion?: number,
	): ReturnType<typeof planOverwrite> {
		const result = await planOverwrite({
			baseUrl: this.dependencies.settings.confluenceUrl,
			destination, note, reference, signal, expectedVersion,
			repository: this.dependencies.repository,
		});
		// Legacy records leave no ownership property on the page, so check the vault as well.
		const others = (await this.dependencies.notes.findNotesForPage(result.page.id, result.plan.snapshot))
			.filter((path) => path !== note.path);
		signal.throwIfAborted();
		if (others.length > 0) {
			throw new Error(`Page "${result.page.title}" is already recorded in the note "${others.join('", "')}".`);
		}
		return result;
	}

	/**
	 * Finds children whose existing page is not under the main page. Without this check the
	 * child plan would reject them only after the main page had been created.
	 */
	private async findMisplacedChildren(
		children: NoteCandidate[],
		mainPageId: string | null,
		signal: AbortSignal,
	): Promise<NoteCandidate[]> {
		const misplaced: NoteCandidate[] = [];
		for (const child of children) {
			const savedPageId = child.publication?.pageId ?? child.legacyPublication?.pageId;
			if (savedPageId === undefined) continue;
			signal.throwIfAborted();
			const page = await this.dependencies.repository.getPage(savedPageId, signal);
			if (page !== null && page.parentPageId !== mainPageId) misplaced.push(child);
		}
		return misplaced;
	}

	/**
	 * Undoes the claim of an overwrite that did not replace the page body, so the page is not
	 * left managed by a note that has no record of it. Returns a message if the claim remains.
	 */
	private async releaseClaim(claim: OverwriteClaim): Promise<string | null> {
		const cleanup = createCleanupSignal();
		const { repository } = this.dependencies;
		try {
			const page = await repository.getPage(claim.pageId, cleanup.signal);
			if (page !== null && sameOwnership(page.ownership, claim.ownership)) {
				await repository.deletePageOwnership(claim.pageId, cleanup.signal);
			}
			return null;
		} catch (error) {
			return `Page ${claim.pageId} is still marked as managed by this note (${errorMessage(error)}). Run the overwrite command again to finish or retry.`;
		} finally {
			cleanup.dispose();
		}
	}

	private async buildChildPlan(
		children: NoteCandidate[],
		destination: Destination,
		snapshot: DestinationSnapshot,
		parentPageId: string,
		signal: AbortSignal,
	): Promise<PublicationPlanResult> {
		if (children.length === 0) return { ok: true, snapshot, pages: [] };
		return buildPublicationPlan({
			baseUrl: snapshot.baseUrl,
			destination,
			notes: children,
			repository: this.dependencies.repository,
			signal,
			parentPageId,
		});
	}

	private async prepareCandidates(
		files: NoteFileRef[],
		destination: Destination,
		signal: AbortSignal,
	): Promise<{
		candidates: NoteCandidate[];
		filesByPath: Map<string, NoteFileRef>;
	} | { failures: Extract<ProgressEvent, { type: 'failed' }>[] }> {
		const candidates: NoteCandidate[] = [];
		const filesByPath = new Map<string, NoteFileRef>();
		const failures: Extract<ProgressEvent, { type: 'failed' }>[] = [];
		for (const file of files) {
			signal.throwIfAborted();
			try {
				const note = await this.dependencies.notes.read(file);
				const title = resolveNoteTitle(note, this.dependencies.settings.titleSource);
				const conversion = convertMarkdown(
					selectPublishContent(note, this.dependencies.settings.stripFrontmatter),
					{
						sourcePath: note.path,
						spaceKey: destination.spaceKey,
						pageTitles: new Map(),
						resolveLink: (target, sourcePath) => this.dependencies.notes.resolveLink(target, sourcePath),
					},
				);
				candidates.push({
					...note,
					title,
					publication: readPublication(note.frontmatter, destination.id),
					legacyPublication: readLegacyPublication(note.frontmatter),
					images: [
						...conversion.images,
						...conversion.issues.map((issue) => ({ sourcePath: issue.target, resolvedPath: null as null })),
					],
				});
				filesByPath.set(note.path, file);
			} catch (error) {
				if (isAbort(error)) throw error;
				failures.push({
					type: 'failed',
					title: file.path,
					phase: 'preflight',
					error: errorMessage(error),
				});
			}
		}
		return failures.length > 0 ? { failures } : { candidates, filesByPath };
	}

	private async loadPublishedPageTitles(
		destination: DestinationSnapshot,
		selectedPaths: ReadonlySet<string>,
		signal: AbortSignal,
	): Promise<Map<string, string>> {
		signal.throwIfAborted();
		const pageTitles = new Map<string, string>();
		for (const published of await this.dependencies.notes.listPublished(
			destination,
			this.dependencies.settings.titleSource,
		)) {
			if (
				selectedPaths.has(published.path)
				|| !isSamePublicationDestination(published.record, destination)
			) continue;
			signal.throwIfAborted();
			const page = await this.dependencies.repository.getPage(published.record.pageId, signal);
			if (page !== null && isPublishedPage(published.path, published.record, page, destination)) {
				pageTitles.set(published.path, page.title);
			}
		}
		signal.throwIfAborted();
		return pageTitles;
	}

	private async rollbackCreatedPage(pageId: string): Promise<unknown | null> {
		const cleanup = createCleanupSignal();
		try {
			await this.dependencies.repository.deletePage(pageId, cleanup.signal);
			return null;
		} catch (error) {
			return error;
		} finally {
			cleanup.dispose();
		}
	}
}

/** The reviewed version is also sent as the base of the update, so Confluence rejects later edits. */
function assertStillReviewed(
	page: ResolvedPage,
	reviewed: OverwriteTarget,
	planned: PlannedPage,
	snapshot: DestinationSnapshot,
): void {
	if (
		page.version !== reviewed.version
		|| page.spaceKey !== snapshot.spaceKey
		|| page.parentPageId !== (planned.parentPageId ?? snapshot.parentPageId)
		|| !sameOwnership(page.ownership, {
			schemaVersion: 1, destinationId: snapshot.destinationId, sourcePath: planned.note.path,
		})
	) {
		throw new Error(`Page "${page.title}" was edited or moved while publishing. Its body was not replaced. Review the page again.`);
	}
}

function sameOwnership(left: PageOwnership | null, right: PageOwnership): boolean {
	return left?.schemaVersion === right.schemaVersion
		&& left.destinationId === right.destinationId
		&& left.sourcePath === right.sourcePath;
}

function withRemainingClaim(error: unknown, remaining: string | null): unknown {
	return remaining === null ? error : new Error(`${errorMessage(error)} ${remaining}`);
}

function isPublishedPage(
	sourcePath: string,
	record: PublicationRecord,
	page: ResolvedPage,
	destination: DestinationSnapshot,
): boolean {
	return page.id === record.pageId
		&& page.spaceKey === destination.spaceKey
		&& page.parentPageId === record.parentPageId
		&& page.ownership?.schemaVersion === 1
		&& page.ownership.destinationId === destination.destinationId
		&& page.ownership.sourcePath === sourcePath;
}

export function createCleanupSignal(): CleanupSignal {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), CLEANUP_TIMEOUT_MS);
	return {
		signal: controller.signal,
		dispose: () => clearTimeout(timer),
	};
}

function validateInput(
	files: NoteFileRef[],
	destination: Destination,
	baseUrl: string,
): Array<{ title: string | null; message: string }> {
	const failures: Array<{ title: string | null; message: string }> = [];
	if (!destination.id.trim() || !destination.spaceKey.trim() || !destination.parentPageId.trim()) {
		failures.push({ title: null, message: 'Destination is incomplete.' });
	}
	try {
		const url = new URL(normalizeBaseUrl(baseUrl));
		if (!url.protocol || !url.host) throw new Error('invalid');
	} catch {
		failures.push({ title: null, message: 'Confluence base URL is invalid.' });
	}
	for (const file of files) {
		if (file.extension.toLowerCase() !== 'md') {
			failures.push({ title: file.path, message: `${file.path} is not a Markdown file.` });
		}
	}
	return failures;
}

function pageOwnership(destination: Destination, sourcePath: string): PageOwnership {
	return { schemaVersion: 1, destinationId: destination.id, sourcePath };
}

function resolutionFailure(title: string, error: unknown): Extract<ProgressEvent, { type: 'failed' }> {
	return { type: 'failed', title, phase: 'page-resolution', error: errorMessage(error) };
}

function orphanedPageError(
	page: ResolvedPage,
	ownershipError: unknown,
	cleanupError: unknown,
	baseUrl: string,
): string {
	return [
		`Ownership creation failed: ${errorMessage(ownershipError)}.`,
		`Rollback failed: ${errorMessage(cleanupError)}.`,
		`Orphan page ${page.id}: ${pageUrl(baseUrl, page.id, page.webui)}`,
	].join(' ');
}

function pageUrl(baseUrl: string, pageId: string, webui: string | null): string {
	const normalized = normalizeBaseUrl(baseUrl);
	const base = new URL(normalized);
	if (webui !== null) {
		if (/^[a-z][a-z\d+.-]*:\/\//i.test(webui)) {
			try {
				const candidate = new URL(webui);
				if (
					candidate.origin === base.origin
					&& candidate.username === ''
					&& candidate.password === ''
				) return candidate.toString();
			} catch {
				// Fall back to the stable page ID URL below.
			}
		} else if (!webui.startsWith('//')) {
			const basePath = base.pathname.replace(/\/+$/, '');
			const relativePath = webui.startsWith(`${basePath}/`)
				? webui.slice(basePath.length)
				: webui;
			try {
				const candidate = new URL(`${normalized}/${relativePath.replace(/^\/+/, '')}`);
				const withinBasePath = basePath === ''
					|| candidate.pathname === basePath
					|| candidate.pathname.startsWith(`${basePath}/`);
				if (candidate.origin === base.origin && withinBasePath) return candidate.toString();
			} catch {
				// Fall back to the stable page ID URL below.
			}
		}
	}
	return `${normalized}/pages/viewpage.action?pageId=${encodeURIComponent(pageId)}`;
}

export function mimeTypeForPath(path: string): string {
	const extension = path.slice(path.lastIndexOf('.') + 1).toLowerCase();
	return ({
		png: 'image/png',
		jpg: 'image/jpeg',
		jpeg: 'image/jpeg',
		gif: 'image/gif',
		svg: 'image/svg+xml',
		webp: 'image/webp',
	} as Record<string, string>)[extension] ?? 'application/octet-stream';
}

function isAbort(error: unknown): boolean {
	if (error instanceof DOMException && error.name === 'AbortError') return true;
	return typeof error === 'object'
		&& error !== null
		&& 'code' in error
		&& error.code === 'aborted';
}

function completeEvent(total: number, succeeded: number): Extract<ProgressEvent, { type: 'complete' }> {
	return { type: 'complete', succeeded, failed: Math.max(0, total - succeeded) };
}

function errorMessage(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}
