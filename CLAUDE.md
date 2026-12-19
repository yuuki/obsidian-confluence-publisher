# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with this repository.

## Commands

Use Node.js 24 LTS and install dependencies with `npm ci`.

```bash
npm run dev        # Watch-mode bundle
npm run build      # Production bundle to main.js
npm run typecheck  # TypeScript without emitting files
npm test           # Vitest suite
npm run check      # Typecheck, tests, and production build
```

After building, reload Obsidian (`Ctrl/Cmd+R`) to load the new bundle.

## Product boundary

This is a desktop-only Obsidian plugin for Confluence Server/Data Center (REST API v1) and Confluence Cloud (REST API v2, plus the v1 attachment upload endpoints that v2 lacks). The `deployment` setting selects the repository implementation. It outputs one committed `main.js` bundle and relies on Node.js `http`, `https`, `crypto`, and `child_process` (1Password CLI only), which are externalized by esbuild. Mobile Obsidian is outside scope.

## Architecture

```text
src/main.ts + src/ui/          Commands, destination selection, single-run guard, cancel, progress
             |
             v
src/publisher.ts               Two-stage publication application service
        |              |
        v              v
src/domain/             src/converter/
  publication.ts         obsidian-marked-extension.ts
  settings.ts            storage-renderer.ts
  publication-metadata.ts attachment-name.ts
  publication-planner.ts
  overwrite-target.ts
  credentials.ts
  validation.ts
        |              |
        +-------+------+
                v
src/confluence/repository.ts   Server/DC: pages, ownership properties, attachments (v1)
src/confluence/cloud-repository.ts  Cloud: v2 pages/properties/attachment listing, v1 upload
src/confluence/connection-factory.ts Settings -> site URL, request URL, repository
                |
                v
src/confluence/transport.ts    Node HTTP(S), timeout, abort, response validation

src/obsidian/note-repository.ts Vault reads, frontmatter parsing/writes, link resolution
```

### Domain and planning

`src/domain/publication.ts` owns destination snapshots, destination-scoped publication records, page ownership, candidates, plans, and repository ports. `publication-metadata.ts` reads/writes `confluence-publications` and migrates validated legacy keys. `publication-planner.ts` validates every local candidate before remote writes, then resolves pages by verified location and ownership. `settings.ts` migrates persisted settings without sharing or mutating defaults. `validation.ts` enforces Markdown inputs and complete destinations at command boundaries.

A page is plugin-owned only when the Confluence content property `obsidian-confluence-publisher` contains schema version 1, the selected destination ID, and the vault source path. Location and ownership must both match before an update. Legacy frontmatter may claim an unowned page only after its explicit page ID, space, and direct parent are validated. An unowned same-title page is never adopted.

`publicationTitle` in `publication.ts` chooses the title of an existing page. `page-title` in the record is the last title the plugin set; a different remote title is a rename in Confluence and is kept. When a rename is kept, do not update `page-title`, or the next publish would revert it. Use `PlannedPage.title`, not the note title, for links and duplicate checks on published pages.

`src/domain/overwrite-target.ts` is the single exception: the overwrite command claims one page that the user named by URL or ID and confirmed in review. `planOverwrite` runs twice, in `Publisher.inspectOverwrite` for the review and again in `publish` with the reviewed version, and refuses other spaces, top-level pages, and pages owned by another note or destination. `Publisher` also refuses pages recorded in another note, including legacy records. Immediately before the update it requires the reviewed version, location, and ownership again, so do not replace this with the freshly read version. Until the body is replaced, any failure or cancellation releases a claim made by this run. The page keeps its title. The record omits `page-title` unless it equals the note title, because a stale value could make the next publish rename the page. The page also keeps its parent: the record stores it as `parent-page-id` next to `destination-parent-page-id`, so later publishes use the same path as preserved child pages. Never reach this path from a title match.

### Converter

`obsidian-marked-extension.ts` recognizes wikilinks, image embeds, note embeds, and callouts as typed `marked` tokens without interpreting code fences or inline code. `storage-renderer.ts` renders that token tree directly to Confluence Storage Format and centralizes XML/attribute escaping and CDATA handling. It also reports unresolved references. `attachment-name.ts` derives collision-resistant attachment names from normalized vault paths and a short SHA-256 hash.

Do not reintroduce a string-placeholder XML preprocessing pipeline. Extend the token types and renderer together, with fixture-style tests for the resulting Storage Format.

### Publisher application service

`src/publisher.ts` coordinates preflight, page resolution, conversion, attachment writes, page updates, and frontmatter writes. Stage one creates any required placeholder pages and immediately records ownership so the complete link map is available. If ownership storage fails, only that newly created placeholder is deleted with a separate five-second cleanup signal. Stage two continues across per-page content failures. A note's publication record is written only after its attachments and page update succeed.

Partial publishes load destination-matching publication records from the vault so links to unselected published notes remain resolvable. Every remote operation receives the active `AbortSignal`; cancellation starts no new normal work, apart from the bounded rollback described above.

### Confluence boundary

`src/confluence/repository.ts` implements REST semantics over an injectable transport: page lookup/create/update/delete, ownership content properties, paginated attachments, create-versus-update upload endpoints, and safe multipart bodies. Existing generated-name attachments are updated on every publish.

`src/confluence/cloud-repository.ts` extends the Server/DC repository for Confluence Cloud. Most v1 content endpoints are deprecated on Cloud, so it uses REST API v2 for page lookup/create/update/delete, title search, ownership properties, and attachment listing, and inherits the v1 attachment upload path because v2 has no upload endpoint. v2 identifies spaces by ID, so the repository resolves and caches space key ↔ space ID; the domain keeps using space keys. v2 `_links.next` already contains the `/wiki` context path, which is stripped before the transport prefixes it again; absolute next links are accepted only for the configured origin. Pages whose v2 `status` is not `current` are reported as missing, because a v2 PUT with `status: current` restores a trashed or archived page without writing its body. `deletePage` (rollback only) trashes the page and then attempts a best-effort purge.

`src/domain/connection.ts` derives the site base URL, which identifies publications and builds page links, (any Cloud URL is reduced to `<origin>/wiki`, so a bare site URL, the `/wiki` URL, and a pasted page URL yield the same publication identity) and the Authorization header (Cloud always uses Basic Auth with `cloudEmail` and the `cloudApiToken` secret, never the Server/DC `username`/`password`). With `cloudTokenType: 'scoped'`, `apiBaseUrl` sends requests to the Atlassian API gateway (`https://api.atlassian.com/ex/confluence/<cloudId>/wiki`) because scoped tokens are rejected on the site URL; the site URL remains the publication identity. `cloudIdSite` binds the Cloud ID to the site origin it was detected or typed for; `apiBaseUrl` refuses a mismatch so a stale Cloud ID can never route writes to another site. `siteBaseUrl` rejects the `api.atlassian.com` gateway as a site URL. `src/confluence/cloud-id.ts` fills in the Cloud ID from the public `/_edge/tenant_info` endpoint only when the user presses Detect; publishing never depends on it.

`src/confluence/connection-factory.ts` turns settings into `{ siteUrl, requestUrl, repository }` and validates everything before a request is possible. `main.ts` calls it before opening the progress dialog and passes `siteUrl` (never `requestUrl`) to the Publisher; `connection-factory.test.ts` pins that identity across token types.

`ConfluenceCloudRepository` receives both URLs: it accepts pagination links from either origin and strips either context path (gateway path first, then `/wiki`).

`src/domain/credentials.ts` and `src/credentials/` handle secrets. Settings store only `secrets[kind]` locations: a Keychain name and a 1Password reference. Never add a setting that holds a secret value, and never log or show one; 1Password errors use stderr because stdout can contain the secret. `requiredSecret` picks the one secret a connection needs, and `createConfluenceConnection` reads it last, from a settings snapshot, because reading can prompt the user and settings may change meanwhile. `readSecret` does not fall back between stores. `movePlaintextSecrets` migrates the `token`, `password`, and `cloudApiToken` fields of v0.4.1 and earlier. Obsidian saves the Keychain asynchronously and answers reads from memory, so a read-back in the same session proves nothing: a plaintext value is deleted only when the Keychain returns it under a name not written since Obsidian started. Never delete a plaintext value that differs from every Keychain secret. `minAppVersion` is 1.11.5 because earlier Keychain versions were not encrypted on disk.

`src/confluence/transport.ts` accepts HTTPS and loopback-only HTTP, never follows redirects, applies a 30-second default timeout and `AbortSignal`, limits response size, and validates HTTP status, content type, and JSON. Keep authentication construction outside the transport; diagnostics must not expose credentials.

### Obsidian and UI adapters

`src/obsidian/note-repository.ts` parses YAML, supplies vault-wide destination publication records, resolves Obsidian links, reads image bytes, and writes destination-scoped frontmatter. `src/main.ts` wires the plugin, transport, repository, and Publisher. It allows only one active publish, validates inputs before review, and scopes the update command to the destination selected first. All commands pass a snapshot of note paths and destination to `src/ui/publish-review-modal.ts` before any publish request. Use one `ObsidianNoteRepository` instance from review through publication. It checks vault file identity and a digest of the reviewed note during preflight and before frontmatter writes. Keep the selection or overwrite-target modal open until confirmation so Back preserves its input. `src/ui/note-selection.ts` deduplicates Markdown candidates and excludes self-links from child pages. A `metadata-write` failure means the remote update succeeded but local recording failed. The progress dialog counts completed content operations, preserves partial progress on cancellation, and links only to the page URL emitted after a successful frontmatter write. Removing a destination requires confirmation because its ID links notes to page ownership.

## Testing and change rules

- Place behavior tests next to their module as `*.test.ts`; Vitest uses the Obsidian test stub in `src/test/obsidian.ts`.
- Run the narrow test first while iterating, then `npm run check` before completion.
- A production build rewrites the committed `main.js`; verify it matches the source change and is not unexpectedly dirty.
- Keep `package.json`, `package-lock.json`, `manifest.json`, release tags, and release assets version-aligned.
- Update README and this file whenever user-visible behavior or module boundaries change.
