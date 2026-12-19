# Confluence Publisher for Obsidian

Publish Obsidian notes to **Confluence Cloud** and **Confluence Server / Data Center** while preserving images, wikilinks, callouts, and task lists.

## Features

- **Safe multi-destination publishing** — Each destination has a stable identity, and every note keeps an independent publication record for each destination.
- **Ownership-aware updates** — Published pages carry an `obsidian-confluence-publisher` content property. A manually created page with the same title is never claimed or overwritten automatically.
- **Explicit overwrite** — Replace one existing page, including one written by hand, after naming it by URL or ID and reviewing it.
- **Wikilink resolution** — Links to notes already published to the selected destination remain Confluence page links even during a single-note publish.
- **Storage Format conversion** — Markdown is parsed as tokens before rendering headings, tables, code, callouts, task lists, wikilinks, and embeds to Confluence Storage Format.
- **Reliable image updates** — Vault paths produce collision-resistant attachment names, and referenced attachments are created or updated on every publish.
- **Preflight validation and recovery** — Invalid destinations, duplicate titles or page IDs, unresolved images, and ownership mismatches stop the publish before remote writes.
- **Cancelable publishing** — A running publish can be canceled, and only the placeholder page whose ownership could not be recorded is rolled back.
- **Cloud and Server/Data Center** — Cloud uses REST API v2 with email + API token; Server/Data Center uses REST API v1 with a Personal Access Token (Bearer) or Basic Auth (username/password).
- **Credentials outside the settings file** — Tokens and passwords are kept in the Obsidian Keychain by default, or stay in 1Password.

## Requirements

- Obsidian **1.11.5+** on desktop, the first release that encrypts the Keychain on disk
- One of:
  - Confluence **Cloud** (`https://<site>.atlassian.net`) and an Atlassian account email plus [API token](https://id.atlassian.com/manage-profile/security/api-tokens)
  - Confluence **Server or Data Center** with REST API v1 enabled and a Personal Access Token or username/password
- Permission to read, create, update, and delete pages, manage content properties, and upload attachments
- An HTTPS Confluence URL; plain HTTP is accepted only for `localhost`, `127.0.0.1`, and `::1`

Obsidian mobile is not supported.

## Installation

### Using BRAT

[BRAT](https://tfthacker.com/BRAT) installs release builds directly from GitHub. This repository supports BRAT from `v0.1.0`; each compatible GitHub Release must contain `main.js` and `manifest.json` assets.

1. Install and enable **BRAT** from Obsidian's Community plugins.
2. In BRAT settings, choose **Add Beta plugin**.
3. Enter `https://github.com/yuuki/obsidian-confluence-publisher`.
4. Enable **Confluence Publisher** in Obsidian → Settings → Community plugins.
5. Configure the Confluence URL, credentials, and at least one destination.

### Manual installation

Copy `main.js` and `manifest.json` from a GitHub Release into:

```text
<vault>/.obsidian/plugins/confluence-publisher/
```

Then enable **Confluence Publisher** in Obsidian's Community plugins settings.

### Build from source

Use Node.js 24 LTS and npm.

```bash
npm ci
npm run build
```

Copy `main.js` and `manifest.json` into the plugin directory shown above.

## Configuration

Open Obsidian → Settings → Confluence Publisher.

| Setting | Description |
|---|---|
| **Deployment** | `Server / Data Center` (default) or `Cloud (atlassian.net)`. |
| **Confluence URL** | Server/DC: base URL including its context path if applicable. Cloud: the site URL; any path is replaced by `/wiki`, so `https://example.atlassian.net`, `https://example.atlassian.net/wiki`, and a pasted page URL are equivalent. HTTPS is required except for loopback development URLs. |
| **Destinations** | One or more presets containing an optional label, Space Key, and direct Parent Page ID. Incomplete rows remain editable but cannot be selected for publishing. |
| **Authentication** | Server/DC: Personal Access Token or Basic Auth. Cloud: account email and API token (sent as Basic Auth), stored separately from the Server/DC credentials so switching deployments never sends one product's credentials to the other. Choose **API token (classic)** or **API token with scopes**; see [Scoped API tokens](#scoped-api-tokens-cloud). |
| **Credential storage** | `Obsidian Keychain` (default) or `1Password`. See [Credential storage](#credential-storage). |
| **Strip frontmatter** | Remove YAML frontmatter from published content (enabled by default). |
| **Title source** | Use the frontmatter `title` value when present, or use the note filename. A title changed later in Confluence is kept; see [Page titles](#page-titles). |

To find a Parent Page ID, open the target parent page and locate `pageId=123456` in its URL (Server/DC) or the number in `/wiki/spaces/KEY/pages/123456/...` (Cloud). On Cloud, the Space Key is the key shown in `/wiki/spaces/KEY/`; personal spaces use keys such as `~5f1a...`.

Changing the label of a destination keeps its identity. Changing its space or parent makes existing publication records fail validation; add a new destination when it should represent a different target.

**Remove destination** asks for confirmation. Removing a destination leaves Confluence pages and note metadata intact. Adding the same space and parent again generates a new destination ID, so it cannot update pages owned by the removed destination.

### Credential storage

The plugin settings file (`data.json`) holds only where a credential is kept, never the credential itself.

**Obsidian Keychain** (default). Select or add a secret next to the token or password field. Obsidian encrypts the Keychain on disk with the encryption of your operating system. On Linux this needs KWallet or GNOME libsecret; without one, secrets are stored unencrypted. Any plugin enabled in the vault can read Keychain secrets. If you use the vault on several devices, you may need to add the secret on each one under the same name.

**1Password.** The credential never leaves 1Password except while the plugin runs.

1. Install the [1Password CLI](https://developer.1password.com/docs/cli/get-started/) and turn on **Integrate with 1Password CLI** in the 1Password app's Developer settings.
2. Choose `1Password` as the credential storage and enter a secret reference such as `op://Work/Confluence/token`. In the 1Password app, use **Copy Secret Reference** on the field.
3. Choose **Test** and approve the 1Password prompt. Set the account only if you use several accounts.

The plugin runs `op read` before every review, so 1Password may ask for approval. It looks for `op` in your `PATH`, `/opt/homebrew/bin`, `/usr/local/bin`, and the Linuxbrew directory.

**Upgrading from v0.4.1 or earlier.** Those versions stored credentials as plain text in `data.json`. On the first start, the plugin copies them to the Keychain and asks you to restart Obsidian. After the restart it checks that the Keychain saved the same values, and only then deletes them from `data.json`. If a value differs from a secret you already selected, the plugin keeps your selection, saves the other value under a separate name, and tells you. Backups and synced copies of the old file can still contain them, so create new tokens and revoke the old ones. After a downgrade you must enter the credentials again.

### Scoped API tokens (Cloud)

Atlassian rejects scoped API tokens on the site URL, so with **API token with scopes** the plugin sends requests to the Atlassian API gateway, `https://api.atlassian.com/ex/confluence/<Cloud ID>/wiki`. Page links and publication records still use the site URL, so switching between classic and scoped tokens keeps existing publications valid.

1. Create the token at [id.atlassian.com → Security → API tokens](https://id.atlassian.com/manage-profile/security/api-tokens) with **Create API token with scopes**, choosing Confluence.
2. Select the scopes below.
3. In the plugin settings, enter your site URL (not the `api.atlassian.com` gateway URL), choose **API token with scopes**, enter the email and token, then press **Detect** next to **Cloud ID**. Detection reads `https://<site>.atlassian.net/_edge/tenant_info`, which Atlassian documents for finding the Cloud ID but does not version as a REST API; if it fails, copy the Cloud ID from `admin.atlassian.com/s/<Cloud ID>/` instead. A Cloud ID is bound to the site URL it was detected or entered for; after changing the site URL, detect or enter it again, otherwise publishing stops before sending any request.

The gateway answers both an unknown Cloud ID and rejected credentials with `404`, so a 404 during the space lookup is reported as a Cloud ID, token, or scope problem.

| Scope | Used for |
|---|---|
| `read:space:confluence` | Resolving the destination space key to its ID |
| `read:page:confluence` | Reading pages, title search, reading the ownership property |
| `write:page:confluence` | Creating and updating pages, writing the ownership property |
| `delete:page:confluence` | Rolling back a placeholder page whose ownership could not be recorded |
| `read:attachment:confluence` | Listing existing attachments |
| `write:attachment:confluence` | Uploading and updating images (REST API v1) |
| `read:content-details:confluence` | Reading the v1 attachment upload response |

The scope for each v2 endpoint follows Atlassian's v2 reference. The v1 attachment upload has no published v2 equivalent, and its scope pair is based on reported working configurations. If a request fails with `401 ... scope does not match`, the error names the endpoint whose scope is missing.

## Usage

The Command Palette provides four commands:

| Command | Description |
|---|---|
| **Publish selected notes to Confluence** | Select Markdown notes from the current note, outgoing links, or backlinks, then choose a destination. When the current note and outgoing links are selected, the outgoing links can be published as child pages of the current note. |
| **Publish current note to Confluence** | Publish the active Markdown note to a selected destination. The command is unavailable for non-Markdown files. |
| **Overwrite existing Confluence page with current note** | Replace one page you name by URL or page ID with the active note. See [Overwrite an existing page](#overwrite-an-existing-page). |
| **Update already published notes** | Choose a destination first, then update only notes recorded for that destination. Notes with validated legacy metadata are also migration candidates. |

In **Publish selected notes**, filter by name or path. Section checkboxes affect matching notes in that section. Filtering or collapsing a section keeps your selections and shows how many are hidden. Choose **Review** to continue.

All commands show a final review, even with a single destination. If several destinations are available, search by label, space key, or parent page ID. Check the site, space, parent page ID, note paths, and any selected child pages before choosing **Publish**. Existing child pages show their saved parent ID when they will keep that parent. Use **Back** to edit a selection without losing the filter.

Review reads the selected notes locally. If a note is moved, replaced, or edited while you review, the plugin stops at preflight. Start the command again to review the latest version.

Only one publish can run at a time. **Cancel** stops new network work and waits for the current request to finish canceling. Completed changes are kept. The results dialog links to successfully published pages and brings the first error into view if any occurred. If Confluence accepted an update but the local publication record could not be saved, the results count the page as published and flag the unsaved record separately.

### Page titles

A new page takes the note title. After that you can rename the page in Confluence, and publishing the note again updates the body but keeps your title. Links from other notes use the new title the next time those notes are published.

If the title was not changed in Confluence, changing the note title renames the page on the next publish. If both changed, the Confluence title wins. To let the note control the title again, rename the page in Confluence to match the note title and publish once.

The plugin detects a rename by comparing the page with `page-title`, the last title it set. Pages published before this was recorded keep their current Confluence title until it matches the note title at a publish. Overwriting a page keeps its title in the same way.

### Overwrite an existing page

Use this to take over a page that was written by hand or by another tool.

1. Run **Overwrite existing Confluence page with current note** and choose a destination in the same space as the page. The page may be under any parent.
2. Enter the page URL or the numeric page ID. Short links (`/x/...`) are not supported.
3. Review the page title, ID, and version, then choose **Overwrite page**.

The note replaces the whole page body. The page keeps its title, ID, parent, child pages, page comments, and existing attachments, and the previous body stays in the Confluence page history. Content that exists only in Confluence, such as macros, is not merged, and inline comments lose the text they were attached to.

Afterwards the note manages the page, so the other publish commands update it in place under its current parent. A note whose page is under a different parent cannot also be published with the child-page option; the plugin reports this before creating any page.

If the overwrite fails or is canceled before the body is replaced, the plugin removes the ownership property it added. Images uploaded by then remain as page attachments.

The plugin leaves the page body unchanged if:

- the page was edited or moved after you reviewed it, including while images are uploading
- it is in another space, or has no parent page (such as a space home page)
- another note or destination already manages it, or another note in the vault records it
- the note is already published to a different page that still exists at that destination

### Publication frontmatter

After a successful page update, the note stores a destination-scoped record:

```yaml
confluence-publications:
  550e8400-e29b-41d4-a716-446655440000:
    base-url: https://confluence.example.com
    space-key: DOC
    parent-page-id: "12345"
    page-id: "67890"
    page-url: https://confluence.example.com/pages/viewpage.action?pageId=67890
    page-title: My note
```

The key under `confluence-publications` is the destination ID managed by the plugin. The record is written only after the page content and all referenced attachments succeed.

Legacy `confluence-page-id` and `confluence-url` fields remain readable. They are migrated only after the page's base URL, space, and direct parent have been validated. A successful migration writes the destination-scoped record and removes the legacy fields.

## Safety model

Before creating or changing pages, the plugin validates all selected notes, titles, page IDs, images, destination snapshots, and existing page ownership. Published pages receive the `obsidian-confluence-publisher` content property containing the schema version, destination ID, and source note path. Existing pages are updated only when their location and ownership match. A human-authored page without that property, including one with the same title, is left untouched and reported as a conflict. The only exception is a page you name and confirm in the overwrite command.

Publishing then runs in two stages:

1. Resolve existing owned pages and create any required placeholder pages. A new page receives its ownership property immediately so links can be resolved safely.
2. Render content, upload each referenced attachment, update the page, and write frontmatter. Failure on one page does not prevent other resolved pages from completing.

If saving ownership on a newly created placeholder fails, the plugin attempts a one-time rollback with an independent five-second timeout, even after cancellation. If both ownership storage and rollback fail, the error reports the orphan page ID and URL for manual recovery. Owned placeholder pages left by another interruption can be recovered on the next publish by matching space, parent, title, destination ID, and source path.

## Images and links

Embedded vault images use deterministic attachment names based on their normalized vault path, basename, and a short SHA-256 hash. This prevents two files with the same basename in different folders from colliding. Duplicate references on one page upload once; an existing attachment with that generated name is updated on every publish so local changes are reflected. Old basename-only attachments are not deleted.

Wikilinks resolve only against publication records for the selected destination. An unpublished linked note is rendered as display text. Note embeds become links to published pages rather than expanded note content. Heading fragments and aliases are preserved.

## Supported Markdown

| Obsidian or Markdown syntax | Confluence result |
|---|---|
| `![[image.png\|600]]` | Attached image with optional width |
| `![[Note Name]]` | Link to an owned published page |
| `[[Page#Heading\|alias]]` | Page link with anchor and display text |
| `> [!NOTE] title` | Confluence info/warning/tip/note macro |
| `# Heading` | `<h1>` through `<h6>` |
| Fenced code | Code macro preserving CDATA content |
| Tables | Confluence table markup |
| `- [x] task` | Confluence native task list |
| `![alt](https://example.com/image.png)` | External image |

## Limitations

- Normal publishes create direct children of the configured parent. Selected outgoing links can instead be created as direct children of the selected current note; note folders do not create a Confluence hierarchy.
- Removing a note does not delete its Confluence page or attachments.
- Old basename-only image attachments are retained.
- Note embeds are links, not transclusions.
- On Cloud, a published page that was moved to the trash, archived, or turned into a draft is treated as missing, as on Server/DC. Republishing creates a new page instead of silently restoring the old one.
- On Cloud, a rolled-back placeholder page is moved to the trash and then purged. Purging requires space admin permission; without it the page stays in the space trash.

## License

[MIT](LICENSE)
