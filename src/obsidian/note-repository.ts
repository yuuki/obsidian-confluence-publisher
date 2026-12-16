import { createHash } from 'crypto';
import { parseYaml, type App, type TFile } from 'obsidian';
import {
	readLegacyPublication,
	readPublication,
	writePublication as updatePublicationFrontmatter,
} from '../domain/publication-metadata';
import { isUrlWithinBase } from '../domain/publication-planner';
import {
	isSamePublicationDestination,
	type DestinationSnapshot,
	type NoteInput,
	type PublicationRecord,
} from '../domain/publication';

const FRONTMATTER_START_RE = /^---\r?\n/;
const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)^---[ \t]*(?:\r?\n|$)/m;

export interface NoteFileRef {
	path: string;
	basename: string;
	extension: string;
}

export interface ReviewedNote extends NoteFileRef {
	savedParentPageId?: string;
}

export interface NoteRepository {
	read(file: NoteFileRef): Promise<NoteInput>;
	listMarkdownFiles(): NoteFileRef[];
	listPublished(
		destination: DestinationSnapshot,
		titleSource: PublicationTitleSource,
	): Promise<Array<{
		path: string;
		title: string;
		record: PublicationRecord;
	}>>;
	/** Paths of notes whose saved or legacy record points to this page at the destination. */
	findNotesForPage(pageId: string, destination: DestinationSnapshot): Promise<string[]>;
	resolveLink(target: string, sourcePath: string): string | null;
	readBinary(path: string): Promise<ArrayBuffer>;
	writePublication(file: NoteFileRef, record: PublicationRecord): Promise<void>;
}

export type PublicationTitleSource = 'frontmatter' | 'filename';

export class InvalidFrontmatterError extends Error {
	constructor(readonly path: string, message?: string) {
		super(`Invalid YAML frontmatter in ${path}.${message ? ` ${message}` : ''}`);
		this.name = 'InvalidFrontmatterError';
	}
}

export function parseNoteSource(path: string, basename: string, raw: string): NoteInput {
	if (FRONTMATTER_START_RE.test(raw) && !FRONTMATTER_RE.test(raw)) {
		throw new InvalidFrontmatterError(path);
	}
	const match = FRONTMATTER_RE.exec(raw);
	if (match === null) return { path, basename, raw, frontmatter: {}, body: raw };

	let parsed: unknown;
	try {
		parsed = parseYaml(match[1]);
	} catch (error) {
		throw new InvalidFrontmatterError(path, error instanceof Error ? error.message : undefined);
	}
	if (parsed !== null && (typeof parsed !== 'object' || Array.isArray(parsed))) {
		throw new InvalidFrontmatterError(path, 'Frontmatter must be an object.');
	}
	return {
		path,
		basename,
		raw,
		frontmatter: (parsed ?? {}) as Record<string, unknown>,
		body: raw.slice(match[0].length),
	};
}

export function selectPublishContent(note: NoteInput, stripFrontmatter: boolean): string {
	return stripFrontmatter ? note.body : note.raw;
}

export function resolveNoteTitle(note: Pick<NoteInput, 'basename' | 'frontmatter'>, titleSource: PublicationTitleSource): string {
	const title = note.frontmatter.title;
	return titleSource === 'frontmatter' && typeof title === 'string' && title.trim()
		? title.trim()
		: note.basename;
}

export class ObsidianNoteRepository implements NoteRepository {
	// One repository per review and publish. A vault path can be reused by a different note.
	private readonly reviewed = new Map<string, { file: TFile; digest: string }>();

	constructor(private readonly app: App) {}

	async read(file: NoteFileRef): Promise<NoteInput> {
		const obsidianFile = this.getFile(file.path);
		const raw = await this.app.vault.cachedRead(obsidianFile);
		const expected = this.reviewed.get(file.path);
		if (expected && (this.getFile(file.path) !== obsidianFile || digest(raw) !== expected.digest)) {
			throw changedNote(file.path);
		}
		return parseNoteSource(file.path, file.basename, raw);
	}

	listMarkdownFiles(): NoteFileRef[] {
		return this.app.vault.getMarkdownFiles().map(toFileRef);
	}

	async listPublished(
		destination: DestinationSnapshot,
		titleSource: PublicationTitleSource,
	): Promise<Array<{
		path: string;
		title: string;
		record: PublicationRecord;
	}>> {
		const published: Array<{ path: string; title: string; record: PublicationRecord }> = [];
		for (const file of this.listMarkdownFiles()) {
			const note = await this.readForVaultScan(file);
			if (note === null) continue;
			const record = readPublication(note.frontmatter, destination.destinationId);
			if (record !== null && isSamePublicationDestination(record, destination)) {
				published.push({ path: note.path, title: resolveNoteTitle(note, titleSource), record });
			}
		}
		return published;
	}

	async findNotesForPage(pageId: string, destination: DestinationSnapshot): Promise<string[]> {
		const paths: string[] = [];
		for (const file of this.listMarkdownFiles()) {
			const note = await this.readForVaultScan(file);
			if (note === null) continue;
			const record = readPublication(note.frontmatter, destination.destinationId);
			const legacy = record === null ? readLegacyPublication(note.frontmatter) : null;
			const matches = record !== null
				? record.pageId === pageId
				: legacy?.pageId === pageId
					&& (legacy.pageUrl === null || isUrlWithinBase(legacy.pageUrl, destination.baseUrl));
			if (matches) paths.push(note.path);
		}
		return paths;
	}

	async prepareReview(destinationId: string, selection?: TFile[]): Promise<ReviewedNote[]> {
		const files = (selection ?? this.app.vault.getMarkdownFiles()).map(file => ({
			file, ref: toFileRef(file),
		}));
		const candidates: ReviewedNote[] = [];
		for (const { file, ref } of files) {
			if (this.getFile(ref.path) !== file) throw changedNote(ref.path);
			const note = selection ? await this.read(ref) : await this.readForVaultScan(ref);
			if (!note) continue;
			const record = readPublication(note.frontmatter, destinationId);
			if (!selection && !record && !readLegacyPublication(note.frontmatter)) continue;
			if (this.getFile(ref.path) !== file) throw changedNote(ref.path);
			this.reviewed.set(ref.path, { file, digest: digest(note.raw) });
			const child = record?.destinationParentPageId !== undefined
				&& record.parentPageId !== record.destinationParentPageId;
			candidates.push(child ? { ...ref, savedParentPageId: record.parentPageId } : ref);
		}
		return candidates;
	}

	resolveLink(target: string, sourcePath: string): string | null {
		return this.app.metadataCache.getFirstLinkpathDest(target, sourcePath)?.path ?? null;
	}

	async readBinary(path: string): Promise<ArrayBuffer> {
		return this.app.vault.readBinary(this.getFile(path));
	}

	async writePublication(file: NoteFileRef, record: PublicationRecord): Promise<void> {
		if (this.reviewed.has(file.path)) await this.read(file);
		const obsidianFile = this.getFile(file.path);
		await this.app.fileManager.processFrontMatter(obsidianFile, (frontmatter) => {
			if (this.getFile(file.path) !== obsidianFile) throw changedNote(file.path);
			const next = updatePublicationFrontmatter(frontmatter, record);
			for (const key of Object.keys(frontmatter)) delete frontmatter[key];
			Object.assign(frontmatter, next);
		});
	}

	private getFile(path: string): TFile {
		const file = this.app.vault.getAbstractFileByPath(path);
		const expected = this.reviewed.get(path);
		if (expected && (file !== expected.file || expected.file.path !== path)) throw changedNote(path);
		if (file === null || !('extension' in file)) {
			throw new Error(`Vault file not found: ${path}`);
		}
		return file as TFile;
	}

	private async readForVaultScan(file: NoteFileRef): Promise<NoteInput | null> {
		try {
			return await this.read(file);
		} catch (error) {
			if (error instanceof InvalidFrontmatterError) return null;
			throw error;
		}
	}
}

function toFileRef(file: TFile): NoteFileRef {
	return { path: file.path, basename: file.basename, extension: file.extension };
}

function digest(raw: string): string {
	return createHash('sha256').update(raw).digest('hex');
}

function changedNote(path: string): Error {
	return new Error(`Note changed or moved: ${path}. Review the selection again.`);
}
