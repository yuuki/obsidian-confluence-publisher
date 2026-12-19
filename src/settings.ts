import { labelDialog } from './ui/dialog';
import { randomUUID } from 'crypto';
import { App, Modal, Notice, PluginSettingTab, SecretComponent, Setting, Plugin } from 'obsidian';
import { detectCloudId } from './confluence/cloud-id';
import { readSecret, SECRET_LABELS } from './credentials/secret-reader';
import { cloudSiteOrigin, siteBaseUrl } from './domain/connection';
import {
	isOnePasswordAccount,
	isSecretReference,
	plaintextSecrets,
	type CredentialStore,
	type SecretKind,
} from './domain/credentials';
import type { Destination } from './domain/publication';
import type {
	CloudTokenType,
	ConfluenceDeployment,
	ConfluencePublisherSettings,
} from './domain/settings';
import { validateDestination } from './domain/validation';

export { DEFAULT_SETTINGS, migrateSettings } from './domain/settings';
export type { ConfluencePublisherSettings } from './domain/settings';
export type ConfluenceDestination = Destination;

export class ConfluenceSettingTab extends PluginSettingTab {
	private plugin: Plugin & { settings: ConfluencePublisherSettings };
	private authContainerEl: HTMLElement | null = null;
	private cloudIdSetting?: Setting;

	constructor(
		app: App,
		plugin: Plugin & { settings: ConfluencePublisherSettings },
	) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();
		this.cloudIdSetting = undefined;

		containerEl.createEl('h2', { text: 'Confluence Publisher Settings' });

		this.addConnectionSection(containerEl);
		this.addDestinationsSection(containerEl);
		this.addAuthSection(containerEl);
		this.addPublishingSection(containerEl);
	}

	private addConnectionSection(containerEl: HTMLElement): void {
		containerEl.createEl('h3', { text: 'Connection' });

		new Setting(containerEl)
			.setName('Deployment')
			.setDesc('Confluence Cloud uses REST API v2 and API token authentication.')
			.addDropdown((dropdown) =>
				dropdown
					.addOption('datacenter', 'Server / Data Center')
					.addOption('cloud', 'Cloud (atlassian.net)')
					.setValue(this.plugin.settings.deployment)
					.onChange(async (value) => {
						this.plugin.settings.deployment = value as ConfluenceDeployment;
						await this.plugin.saveData(this.plugin.settings);
						this.display();
					}),
			);

		const cloud = this.plugin.settings.deployment === 'cloud';
		const placeholder = cloud
			? 'https://your-site.atlassian.net/wiki'
			: 'https://confluence.example.com';
		new Setting(containerEl)
			.setName('Confluence URL')
			.setDesc(
				cloud
					? 'Your Atlassian site URL (e.g. https://your-site.atlassian.net). Any path is replaced by "/wiki".'
					: 'Base URL of your Confluence Server/DC instance, including its context path if any',
			)
			.addText((text) =>
				text
					.setPlaceholder(placeholder)
					.setValue(this.plugin.settings.confluenceUrl)
					.onChange(async (value) => {
						this.plugin.settings.confluenceUrl = value.replace(
							/\/+$/,
							'',
						);
						this.updateCloudIdHint();
						await this.plugin.saveData(this.plugin.settings);
					}),
			);
	}

	private destinationsContainerEl: HTMLElement | null = null;

	private addDestinationsSection(containerEl: HTMLElement): void {
		containerEl.createEl('h3', { text: 'Destinations' });
		containerEl.createEl('p', {
			text: 'Add a destination for each space and parent page. To change where notes are published, add a new destination so existing records stay linked.',
			cls: 'setting-item-description',
		});

		this.destinationsContainerEl = containerEl.createDiv();
		this.renderDestinations();

		new Setting(containerEl)
			.addButton((btn) =>
				btn
					.setButtonText('Add destination')
					.setCta()
					.onClick(async () => {
						this.plugin.settings.destinations.push({
							id: randomUUID(),
							label: '',
							spaceKey: '',
							parentPageId: '',
						});
						await this.plugin.saveData(this.plugin.settings);
						this.renderDestinations();
						this.destinationsContainerEl?.lastElementChild?.querySelector('input')?.focus();
					}),
			);
	}

	private renderDestinations(): void {
		if (!this.destinationsContainerEl) return;
		this.destinationsContainerEl.empty();

		const dests = this.plugin.settings.destinations;
		for (const dest of dests) {
			const row = this.destinationsContainerEl.createDiv({
				cls: 'confluence-destination-row',
			});
			row.style.border = '1px solid var(--background-modifier-border)';
			row.style.borderRadius = '6px';
			row.style.padding = '8px 12px';
			row.style.marginBottom = '8px';
			const validationEl = row.createDiv({ cls: 'setting-item-description' });
			validationEl.setAttribute('role', 'status');
			const updateValidation = (): void => {
				const errors = validateDestination(dest);
				validationEl.textContent = errors.join(' ');
				validationEl.style.color = errors.length > 0
					? 'var(--text-error)'
					: '';
			};
			updateValidation();

			new Setting(row)
				.setName('Label (optional)')
				.addText((text) =>
					text
						.setPlaceholder('e.g. Research Space')
						.setValue(dest.label)
						.onChange(async (value) => {
							dest.label = value.trim();
							await this.plugin.saveData(this.plugin.settings);
						}),
				);

			new Setting(row)
				.setName('Space key')
				.addText((text) =>
					text
						.setPlaceholder('RESEARCH')
						.setValue(dest.spaceKey)
						.onChange(async (value) => {
							dest.spaceKey = value.trim();
							updateValidation();
							await this.plugin.saveData(this.plugin.settings);
						}),
				);

			new Setting(row)
				.setName('Parent page ID')
				.setDesc(this.plugin.settings.deployment === 'cloud'
					? 'In /spaces/TEAM/pages/12345/…, the space key is TEAM and the parent ID is 12345.'
					: 'Open the parent page and look for the number after pageId= in its URL.')
				.addText((text) =>
					text
						.setPlaceholder('12345')
						.setValue(dest.parentPageId)
						.onChange(async (value) => {
							dest.parentPageId = value.trim();
							updateValidation();
							await this.plugin.saveData(this.plugin.settings);
						}),
				);

			new Setting(row)
				.addButton((btn) =>
					btn
						.setButtonText('Remove destination')
						.onClick(() => {
							new RemoveDestinationModal(this.app, dest, async () => {
								const index = dests.indexOf(dest);
								if (index < 0) return;
								dests.splice(index, 1);
								try {
									await this.plugin.saveData(this.plugin.settings);
								} catch {
									dests.splice(index, 0, dest);
									new Notice('Could not save settings. The destination was kept.');
								}
								this.renderDestinations();
							}).open();
						}),
				);
		}
	}

	private addAuthSection(containerEl: HTMLElement): void {
		containerEl.createEl('h3', { text: 'Authentication' });
		this.addCredentialStoreSettings(containerEl);

		if (this.plugin.settings.deployment === 'cloud') {
			this.authContainerEl = containerEl.createDiv();
			this.renderCloudAuthFields(this.authContainerEl);
			return;
		}

		new Setting(containerEl)
			.setName('Authentication type')
			.setDesc('Choose between Personal Access Token or Basic Auth')
			.addDropdown((dropdown) =>
				dropdown
					.addOption('pat', 'Personal Access Token')
					.addOption('basic', 'Basic Auth (username/password)')
					.setValue(this.plugin.settings.authType)
					.onChange(async (value) => {
						this.plugin.settings.authType = value as
							| 'pat'
							| 'basic';
						await this.plugin.saveData(this.plugin.settings);
						this.renderAuthFields();
					}),
			);

		this.authContainerEl = containerEl.createDiv();
		this.renderAuthFields();
	}

	private addCredentialStoreSettings(containerEl: HTMLElement): void {
		const { settings } = this.plugin;
		const onePassword = settings.credentialStore === '1password';
		new Setting(containerEl)
			.setName('Credential storage')
			.setDesc(onePassword
				? 'Credentials stay in 1Password and are read with the 1Password CLI each time you publish.'
				: 'Credentials are kept in the Obsidian Keychain on this device. Other plugins in this vault can read them. On Linux, they are encrypted only if a keyring is available.')
			.addDropdown((dropdown) =>
				dropdown
					.addOption('keychain', 'Obsidian Keychain')
					.addOption('1password', '1Password')
					.setValue(settings.credentialStore)
					.onChange(async (value) => {
						settings.credentialStore = value as CredentialStore;
						await this.plugin.saveData(settings);
						this.display();
					}),
			);
		this.addPlaintextWarning(containerEl);
		if (!onePassword) return;
		const account = new Setting(containerEl).setName('1Password account (optional)');
		const describe = (valid: boolean): void => {
			account.setDesc(valid
				? 'Sign-in address or account ID. Needed only if you use several accounts with the 1Password CLI.'
				: 'Enter a sign-in address such as my.1password.com, or an account ID. This value is not saved.');
		};
		describe(true);
		account
			.addText((text) =>
				text
					.setPlaceholder('my.1password.com')
					.setValue(settings.onePasswordAccount)
					.onChange(async (value) => {
						const entered = value.trim();
						const valid = entered === '' || isOnePasswordAccount(entered);
						describe(valid);
						if (!valid) return;
						settings.onePasswordAccount = entered;
						await this.plugin.saveData(settings);
					}),
			);
	}

	private addPlaintextWarning(containerEl: HTMLElement): void {
		const { settings } = this.plugin;
		const kinds = plaintextSecrets(settings);
		if (kinds.length === 0) return;
		new Setting(containerEl)
			.setName('Unencrypted credentials remain')
			.setDesc(`The plugin settings file still contains: ${kinds.map((kind) => SECRET_LABELS[kind]).join(', ')}. Restart Obsidian to finish moving them to the Keychain, or delete them here if you have them elsewhere.`)
			.addButton((button) =>
				button
					.setButtonText('Delete unencrypted copies')
					.setClass('mod-warning')
					.onClick(async () => {
						for (const kind of kinds) delete (settings as unknown as Record<string, unknown>)[kind];
						await this.plugin.saveData(settings);
						this.display();
					}),
			);
	}

	private addSecretField(containerEl: HTMLElement, kind: SecretKind, name: string, description: string): void {
		const { settings } = this.plugin;
		const location = settings.secrets[kind];
		const setting = new Setting(containerEl).setName(name);
		if (settings.credentialStore === 'keychain') {
			setting
				.setDesc(`${description} Select it from the Keychain, or add it there.`)
				.addComponent((el) => new SecretComponent(this.app, el)
					.setValue(location.keychain)
					.onChange(async (value) => {
						location.keychain = value ?? '';
						await this.plugin.saveData(settings);
					}));
			return;
		}

		const describe = (valid: boolean): void => {
			setting.setDesc(valid
				? `${description} Enter its 1Password secret reference, not the credential itself.`
				: 'Enter a secret reference such as op://Work/Confluence/token, not the credential itself. This value is not saved, and the last valid reference stays in use.');
		};
		describe(true);
		setting
			.addText((text) =>
				text
					.setPlaceholder('op://Work/Confluence/token')
					.setValue(location.onePassword)
					.onChange(async (value) => {
						const reference = value.trim();
						const valid = reference === '' || isSecretReference(reference);
						describe(valid);
						// A credential pasted here by mistake must not reach the settings file.
						if (!valid) return;
						location.onePassword = reference;
						await this.plugin.saveData(settings);
					}),
			)
			.addButton((button) =>
				button.setButtonText('Test').onClick(async () => {
					button.setDisabled(true).setButtonText('Testing…');
					try {
						await readSecret(settings, kind, () => this.app.secretStorage);
						new Notice(`1Password returned your ${SECRET_LABELS[kind]}.`);
					} catch (error) {
						new Notice(error instanceof Error ? error.message : String(error));
					} finally {
						button.setDisabled(false).setButtonText('Test');
					}
				}),
			);
	}

	private renderAuthFields(): void {
		if (!this.authContainerEl) {
			return;
		}
		this.authContainerEl.empty();

		if (this.plugin.settings.authType === 'pat') {
			this.addSecretField(
				this.authContainerEl, 'token', 'Personal Access Token',
				'Generate a PAT in your Confluence profile settings.',
			);
		} else {
			new Setting(this.authContainerEl)
				.setName('Username')
				.setDesc('Your Confluence username')
				.addText((text) =>
					text
						.setPlaceholder('jdoe')
						.setValue(this.plugin.settings.username)
						.onChange(async (value) => {
							this.plugin.settings.username = value;
							await this.plugin.saveData(this.plugin.settings);
						}),
				);

			this.addSecretField(this.authContainerEl, 'password', 'Password', 'Your Confluence password.');
		}
	}

	private renderCloudAuthFields(containerEl: HTMLElement): void {
		this.cloudIdSetting = undefined;
		containerEl.empty();

		new Setting(containerEl)
			.setName('API token type')
			.setDesc('Scoped tokens are sent through the Atlassian API gateway (api.atlassian.com) and need the Cloud ID.')
			.addDropdown((dropdown) =>
				dropdown
					.addOption('classic', 'API token (classic)')
					.addOption('scoped', 'API token with scopes')
					.setValue(this.plugin.settings.cloudTokenType)
					.onChange(async (value) => {
						this.plugin.settings.cloudTokenType = value as CloudTokenType;
						await this.plugin.saveData(this.plugin.settings);
						this.renderCloudAuthFields(containerEl);
					}),
			);

		new Setting(containerEl)
			.setName('Email')
			.setDesc('Email address of your Atlassian account')
			.addText((text) =>
				text
					.setPlaceholder('you@example.com')
					.setValue(this.plugin.settings.cloudEmail)
					.onChange(async (value) => {
						this.plugin.settings.cloudEmail = value.trim();
						await this.plugin.saveData(this.plugin.settings);
					}),
			);

		this.addSecretField(
			containerEl, 'cloudApiToken', 'API token',
			'Create one at id.atlassian.com → Security → API tokens.',
		);

		if (this.plugin.settings.cloudTokenType === 'scoped') this.renderCloudIdField(containerEl);
	}

	private updateCloudIdHint(): void {
		const settings = this.plugin.settings;
		const mismatch = settings.cloudId !== '' && settings.cloudIdSite !== cloudSiteOrigin(settings);
		this.cloudIdSetting?.setDesc(mismatch
			? `This Cloud ID was set for ${settings.cloudIdSite || 'another site'}. Press Detect or re-enter it for the URL above.`
			: 'Identifies your site on the API gateway. Detect reads it from the site URL above.');
	}

	private renderCloudIdField(containerEl: HTMLElement): void {
		const settings = this.plugin.settings;
		this.cloudIdSetting = new Setting(containerEl)
			.setName('Cloud ID')
			.addText((text) => {
				text.setPlaceholder('xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx')
					.setValue(settings.cloudId)
					.onChange(async (value) => {
						settings.cloudId = value.trim();
						// A typed Cloud ID belongs to the site configured at the time it was typed.
						settings.cloudIdSite = settings.cloudId === '' ? '' : cloudSiteOrigin(settings);
						this.updateCloudIdHint();
						await this.plugin.saveData(settings);
					});
			})
			.addButton((button) =>
				button.setButtonText('Detect').onClick(async () => {
					button.setDisabled(true).setButtonText('Detecting…');
					try {
						const site = siteBaseUrl(settings);
						const origin = new URL(site).origin;
						const cloudIdBefore = settings.cloudId;
						const cloudId = await detectCloudId(site, undefined, 10_000);
						// Ignore a late answer if the URL or Cloud ID changed while it was pending.
						if (cloudSiteOrigin(settings) !== origin || settings.cloudId !== cloudIdBefore) {
							new Notice('Settings changed while detecting the Cloud ID. Press Detect again.');
							return;
						}
						settings.cloudId = cloudId;
						settings.cloudIdSite = origin;
						await this.plugin.saveData(settings);
						if (containerEl.isConnected) this.renderCloudAuthFields(containerEl);
						new Notice(`Cloud ID detected: ${cloudId}`);
					} catch (error) {
						new Notice(`Unable to detect the Cloud ID: ${error instanceof Error ? error.message : String(error)}`);
					} finally {
						button.setDisabled(false).setButtonText('Detect');
					}
				}),
			);
		this.updateCloudIdHint();
	}

	private addPublishingSection(containerEl: HTMLElement): void {
		containerEl.createEl('h3', { text: 'Publishing' });

		new Setting(containerEl)
			.setName('Strip frontmatter')
			.setDesc(
				'Remove YAML frontmatter from the note before publishing to Confluence',
			)
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.stripFrontmatter)
					.onChange(async (value) => {
						this.plugin.settings.stripFrontmatter = value;
						await this.plugin.saveData(this.plugin.settings);
					}),
			);

		new Setting(containerEl)
			.setName('Title source')
			.setDesc(
				'Determine the Confluence page title from frontmatter "title" field or the filename. A title changed in Confluence is kept.',
			)
			.addDropdown((dropdown) =>
				dropdown
					.addOption('frontmatter', 'Frontmatter "title" field')
					.addOption('filename', 'Note filename')
					.setValue(this.plugin.settings.titleSource)
					.onChange(async (value) => {
						this.plugin.settings.titleSource = value as
							| 'frontmatter'
							| 'filename';
						await this.plugin.saveData(this.plugin.settings);
					}),
			);
	}
}

class RemoveDestinationModal extends Modal {
	constructor(
		app: App,
		private readonly destination: Destination,
		private readonly onConfirm: () => Promise<void>,
	) {
		super(app);
	}

	onOpen(): void {
		const { label, spaceKey, parentPageId } = this.destination;
		this.contentEl.style.overflowWrap = 'anywhere';
		this.contentEl.createEl('strong', { text: label || spaceKey || 'Unnamed destination' });
		this.contentEl.createDiv({
			text: `Space: ${spaceKey || 'Not set'} · Parent page ID: ${parentPageId || 'Not set'}`,
			cls: 'setting-item-description',
		});
		const warning = this.contentEl.createEl('p', {
			text: 'Confluence pages and note metadata will be kept. Adding this destination again creates a new ID, so existing publications will no longer be linked to it.',
		});
		labelDialog(this, 'Remove destination?', warning);
		const buttons = this.contentEl.createDiv({ cls: 'modal-button-container' });
		const cancel = buttons.createEl('button', { text: 'Cancel' });
		cancel.addEventListener('click', () => this.close());
		const remove = buttons.createEl('button', { text: 'Remove destination', cls: 'mod-warning' });
		remove.addEventListener('click', () => {
			this.close();
			void this.onConfirm();
		}, { once: true });
		cancel.focus();
	}
}
