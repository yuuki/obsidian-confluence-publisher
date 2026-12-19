var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __typeError = (msg) => {
  throw TypeError(msg);
};
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);
var __accessCheck = (obj, member, msg) => member.has(obj) || __typeError("Cannot " + msg);
var __privateGet = (obj, member, getter) => (__accessCheck(obj, member, "read from private field"), getter ? getter.call(obj) : member.get(obj));
var __privateAdd = (obj, member, value) => member.has(obj) ? __typeError("Cannot add the same private member more than once") : member instanceof WeakSet ? member.add(obj) : member.set(obj, value);
var __privateSet = (obj, member, value, setter) => (__accessCheck(obj, member, "write to private field"), setter ? setter.call(obj, value) : member.set(obj, value), value);
var __privateMethod = (obj, member, method) => (__accessCheck(obj, member, "access private method"), method);
var __privateWrapper = (obj, member, setter, getter) => ({
  set _(value) {
    __privateSet(obj, member, value, setter);
  },
  get _() {
    return __privateGet(obj, member, getter);
  }
});

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => ConfluencePublisherPlugin
});
module.exports = __toCommonJS(main_exports);
var import_crypto5 = require("crypto");
var import_obsidian8 = require("obsidian");

// src/ui/dialog.ts
var import_crypto = require("crypto");
function labelDialog(modal, title, description) {
  const { modalEl, titleEl } = modal;
  titleEl.textContent = title;
  titleEl.id || (titleEl.id = (0, import_crypto.randomUUID)());
  modalEl.setAttribute("role", "dialog");
  modalEl.setAttribute("aria-modal", "true");
  modalEl.setAttribute("aria-labelledby", titleEl.id);
  if (description) {
    description.id || (description.id = (0, import_crypto.randomUUID)());
    modalEl.setAttribute("aria-describedby", description.id);
  }
}

// src/settings.ts
var import_crypto2 = require("crypto");
var import_obsidian = require("obsidian");

// src/domain/connection.ts
var ATLASSIAN_API_GATEWAY = "https://api.atlassian.com";
var ATLASSIAN_API_GATEWAY_HOST = new URL(ATLASSIAN_API_GATEWAY).hostname;
function siteBaseUrl(settings) {
  const url = effectiveBaseUrl(settings);
  if (settings.deployment === "cloud" && hostnameOf(url) === ATLASSIAN_API_GATEWAY_HOST) {
    throw new Error(
      "Use your site URL (https://<site>.atlassian.net) as the Confluence URL, not the api.atlassian.com gateway URL."
    );
  }
  return url;
}
function cloudSiteOrigin(settings) {
  try {
    return new URL(siteBaseUrl(settings)).origin;
  } catch (e) {
    return "";
  }
}
function apiBaseUrl(settings) {
  const site = siteBaseUrl(settings);
  if (settings.deployment !== "cloud" || settings.cloudTokenType !== "scoped") return site;
  const cloudId = settings.cloudId.trim();
  if (cloudId.length === 0) {
    throw new Error("Please set the Cloud ID in settings to use a scoped API token.");
  }
  if (!isValidCloudId(cloudId)) {
    throw new Error("Cloud ID may contain only letters, digits, and hyphens.");
  }
  const origin = cloudSiteOrigin(settings);
  if (settings.cloudIdSite !== origin) {
    throw new Error(
      `The Cloud ID was set for ${settings.cloudIdSite || "another site"}, not ${origin || "the configured URL"}. Press Detect or re-enter the Cloud ID.`
    );
  }
  return `${ATLASSIAN_API_GATEWAY}/ex/confluence/${cloudId}/wiki`;
}
function hostnameOf(value) {
  try {
    return new URL(value).hostname.toLowerCase();
  } catch (e) {
    return "";
  }
}
function isValidCloudId(value) {
  return /^[A-Za-z0-9-]+$/.test(value);
}
function effectiveBaseUrl(settings) {
  const trimmed = settings.confluenceUrl.trim().replace(/\/+$/, "");
  if (settings.deployment !== "cloud") return trimmed;
  let url;
  try {
    url = new URL(trimmed);
  } catch (e) {
    return trimmed;
  }
  if (url.username || url.password || url.search || url.hash || url.origin === "null") return trimmed;
  return `${url.origin}/wiki`;
}
function requiredSecret(settings) {
  if (settings.deployment === "cloud") {
    if (settings.cloudEmail.trim() === "") {
      throw new Error("Please set your Atlassian account email in settings.");
    }
    return "cloudApiToken";
  }
  if (settings.authType === "pat") return "token";
  if (settings.username === "") throw new Error("Please set your username in settings.");
  return "password";
}
function authorizationHeader(settings, secret) {
  const kind = requiredSecret(settings);
  const value = kind === "password" ? secret : secret.trim();
  if (value === "") throw new Error("The stored credential is empty.");
  if (kind === "token") return `Bearer ${value}`;
  return basic(kind === "cloudApiToken" ? settings.cloudEmail.trim() : settings.username, value);
}
function basic(username, password) {
  return `Basic ${Buffer.from(`${username}:${password}`).toString("base64")}`;
}

// src/confluence/transport.ts
var nodeHttp = __toESM(require("http"));
var nodeHttps = __toESM(require("https"));
var TransportError = class extends Error {
  constructor(code, message, status = null) {
    super(message);
    this.code = code;
    this.status = status;
    this.name = "TransportError";
  }
};
var DEFAULT_TIMEOUT_MS = 3e4;
var DEFAULT_MAX_RESPONSE_BYTES = 10 * 1024 * 1024;
function validateConfluenceBaseUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch (e) {
    throw new TransportError("invalid-url", "Confluence URL is invalid.");
  }
  const loopback = url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "[::1]" || url.hostname === "::1";
  if (url.protocol !== "https:" && !(url.protocol === "http:" && loopback)) {
    throw new TransportError(
      "invalid-url",
      "Confluence URL must use HTTPS unless it targets loopback."
    );
  }
  if (url.username || url.password || url.search || url.hash) {
    throw new TransportError(
      "invalid-url",
      "Confluence URL must not contain credentials, a query, or a fragment."
    );
  }
  return url;
}
var NodeHttpTransport = class {
  constructor(options) {
    var _a4, _b;
    this.baseUrl = validateConfluenceBaseUrl(options.baseUrl);
    this.headers = { ...options.headers };
    this.timeoutMs = (_a4 = options.timeoutMs) != null ? _a4 : DEFAULT_TIMEOUT_MS;
    this.maxResponseBytes = (_b = options.maxResponseBytes) != null ? _b : DEFAULT_MAX_RESPONSE_BYTES;
    if (!Number.isSafeInteger(this.maxResponseBytes) || this.maxResponseBytes <= 0) {
      throw new TransportError(
        "invalid-options",
        "Confluence response byte limit must be a positive safe integer."
      );
    }
  }
  requestJson(request) {
    return this.request(request, true);
  }
  requestEmpty(request) {
    return this.request(request, false);
  }
  request(request, expectJson) {
    var _a4;
    if ((_a4 = request.signal) == null ? void 0 : _a4.aborted) {
      return Promise.reject(new TransportError("aborted", "Confluence request was cancelled."));
    }
    let url;
    try {
      url = joinRequestUrl(this.baseUrl, request.path);
    } catch (error) {
      return Promise.reject(error);
    }
    const transport = url.protocol === "https:" ? nodeHttps : nodeHttp;
    const headers = { ...this.headers, ...request.headers };
    if (request.body !== void 0 && !hasHeader(headers, "content-length") && !hasHeader(headers, "transfer-encoding")) {
      headers["Content-Length"] = String(
        typeof request.body === "string" ? Buffer.byteLength(request.body) : request.body.byteLength
      );
    }
    return new Promise((resolve, reject) => {
      var _a5;
      let settled = false;
      let timer;
      const cleanup = () => {
        var _a6;
        if (timer !== void 0) clearTimeout(timer);
        (_a6 = request.signal) == null ? void 0 : _a6.removeEventListener("abort", abort);
      };
      const succeed = (value) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(value);
      };
      const fail = (error) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(error);
      };
      const abort = () => {
        fail(new TransportError("aborted", "Confluence request was cancelled."));
        req.destroy();
      };
      const req = transport.request({
        protocol: url.protocol,
        hostname: unbracketHostname(url.hostname),
        port: url.port || void 0,
        path: `${url.pathname}${url.search}`,
        method: request.method,
        headers
      }, (response) => {
        var _a6;
        const chunks = [];
        const status = (_a6 = response.statusCode) != null ? _a6 : 0;
        let receivedBytes = 0;
        const failResponseTooLarge = () => {
          if (settled) return;
          fail(new TransportError(
            "response-too-large",
            "Confluence response exceeded the configured byte limit.",
            status
          ));
          response.destroy();
          req.destroy();
        };
        response.on("data", (chunk) => {
          const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          receivedBytes += buffer.byteLength;
          if (receivedBytes > this.maxResponseBytes) {
            failResponseTooLarge();
            return;
          }
          chunks.push(buffer);
        });
        response.once("aborted", () => {
          fail(new TransportError("network", "Confluence response was interrupted."));
        });
        response.once("error", () => {
          fail(new TransportError("network", "Confluence response failed."));
        });
        const contentLength = parseContentLength(response.headers["content-length"]);
        if (contentLength !== null && contentLength > this.maxResponseBytes) {
          failResponseTooLarge();
          return;
        }
        response.once("end", () => {
          var _a7;
          if (settled) return;
          const body = Buffer.concat(chunks).toString("utf8");
          if (status >= 300 && status < 400) {
            const rawLocation = safeRedirectLocation(response.headers.location, url);
            const location = rawLocation === null ? null : sanitizeDiagnostic(rawLocation, headers);
            fail(new TransportError(
              "redirect",
              location ? `Confluence redirected the request to ${location}. Check the configured URL and authentication.` : "Confluence redirected the request. Check the configured URL and authentication.",
              status
            ));
            return;
          }
          if (status < 200 || status >= 300) {
            fail(new TransportError(
              "http",
              `Confluence request failed (${status}): ${sanitizeDiagnostic(body, headers).slice(0, 300)}`,
              status
            ));
            return;
          }
          if (!expectJson) {
            succeed(void 0);
            return;
          }
          const contentType = String((_a7 = response.headers["content-type"]) != null ? _a7 : "");
          if (!isJsonContentType(contentType)) {
            fail(new TransportError(
              "content-type",
              "Confluence returned a successful response that was not JSON.",
              status
            ));
            return;
          }
          try {
            succeed(JSON.parse(body));
          } catch (e) {
            fail(new TransportError(
              "json",
              "Confluence returned malformed JSON.",
              status
            ));
          }
        });
      });
      req.once("error", () => {
        fail(new TransportError("network", "Confluence request failed at the network layer."));
      });
      (_a5 = request.signal) == null ? void 0 : _a5.addEventListener("abort", abort, { once: true });
      timer = setTimeout(() => {
        fail(new TransportError("timeout", "Confluence request timed out."));
        req.destroy();
      }, this.timeoutMs);
      if (request.body !== void 0) req.write(request.body);
      req.end();
    });
  }
};
function joinRequestUrl(baseUrl, path) {
  const url = new URL(baseUrl.toString());
  const question = path.indexOf("?");
  const pathname = question === -1 ? path : path.slice(0, question);
  const search = question === -1 ? "" : path.slice(question);
  if (/%(?:2f|5c)/i.test(pathname)) {
    throw new TransportError(
      "invalid-url",
      "Confluence request pathname must not contain encoded path separators."
    );
  }
  const contextPath = url.pathname.replace(/\/+$/, "");
  const requestPath = pathname.replace(/^\/+/, "");
  url.pathname = `${contextPath}/${requestPath}` || "/";
  url.search = search;
  url.hash = "";
  if (contextPath !== "" && url.pathname !== contextPath && !url.pathname.startsWith(`${contextPath}/`)) {
    throw new TransportError(
      "invalid-url",
      "Confluence request path must stay within the configured context path."
    );
  }
  return url;
}
function isJsonContentType(contentType) {
  return /^application\/(?:[A-Za-z0-9!#$&^_.+-]+\+)?json(?:\s*;|\s*$)/i.test(contentType);
}
function parseContentLength(value) {
  if (value === void 0 || !/^\d+$/.test(value)) return null;
  const length = Number(value);
  return Number.isSafeInteger(length) ? length : null;
}
function hasHeader(headers, expectedName) {
  return Object.keys(headers).some((name) => name.toLowerCase() === expectedName);
}
function unbracketHostname(hostname) {
  return hostname.startsWith("[") && hostname.endsWith("]") ? hostname.slice(1, -1) : hostname;
}
function safeRedirectLocation(location, requestUrl) {
  if (!location) return null;
  try {
    const url = new URL(location, requestUrl);
    return location.startsWith("/") ? url.pathname : `${url.origin}${url.pathname}`;
  } catch (e) {
    return null;
  }
}
function sanitizeDiagnostic(value, headers) {
  const secrets = collectCredentialSecrets(headers).flatMap(credentialVariants).filter((secret, index, values) => secret.length > 0 && values.indexOf(secret) === index).sort((left, right) => right.length - left.length);
  return secrets.reduce(
    (sanitized, secret) => sanitized.replace(
      new RegExp(escapeRegExp(secret), "gi"),
      "[REDACTED]"
    ),
    value
  );
}
function collectCredentialSecrets(headers) {
  var _a4, _b;
  const secrets = [];
  for (const [name, value] of Object.entries(headers)) {
    const lowerName = name.toLowerCase();
    if (lowerName === "cookie") {
      secrets.push(value);
      for (const pair of value.split(";")) {
        const trimmed = pair.trim();
        if (trimmed.length === 0) continue;
        secrets.push(trimmed);
        const equals = trimmed.indexOf("=");
        if (equals !== -1) secrets.push(unquote(trimmed.slice(equals + 1).trim()));
      }
      continue;
    }
    if (lowerName !== "authorization" && lowerName !== "proxy-authorization") continue;
    secrets.push(value);
    const match = /^\s*(\S+)(?:\s+([\s\S]+))?$/.exec(value);
    const scheme = (_a4 = match == null ? void 0 : match[1]) == null ? void 0 : _a4.toLowerCase();
    const credential = (_b = match == null ? void 0 : match[2]) == null ? void 0 : _b.trim();
    if (!credential) continue;
    secrets.push(credential);
    if (scheme === "basic") {
      const decoded = Buffer.from(credential, "base64").toString("utf8");
      if (decoded.length > 0) secrets.push(decoded);
      const colon = decoded.indexOf(":");
      if (colon !== -1) secrets.push(decoded.slice(colon + 1));
    }
  }
  return secrets;
}
function credentialVariants(secret) {
  const variants = [secret, encodeURIComponent(secret)];
  try {
    const decoded = decodeURIComponent(secret);
    if (decoded !== secret) variants.push(decoded, encodeURIComponent(decoded));
  } catch (e) {
  }
  return variants;
}
function unquote(value) {
  return value.length >= 2 && value.startsWith('"') && value.endsWith('"') ? value.slice(1, -1) : value;
}
function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// src/confluence/cloud-id.ts
async function detectCloudId(siteBaseUrl2, signal, timeoutMs) {
  const transport = new NodeHttpTransport({
    baseUrl: new URL(siteBaseUrl2).origin,
    headers: { Accept: "application/json" },
    timeoutMs
  });
  const origin = new URL(siteBaseUrl2).origin;
  let response;
  try {
    response = await transport.requestJson({
      method: "GET",
      path: "/_edge/tenant_info",
      signal
    });
  } catch (error) {
    throw new Error(describeTenantInfoError(error, origin));
  }
  const cloudId = typeof response === "object" && response !== null && "cloudId" in response ? response.cloudId : void 0;
  if (typeof cloudId !== "string" || !isValidCloudId(cloudId)) {
    throw new Error("The site did not return a valid Cloud ID.");
  }
  return cloudId;
}
function describeTenantInfoError(error, origin) {
  if (!(error instanceof TransportError)) {
    return error instanceof Error ? error.message : String(error);
  }
  switch (error.code) {
    case "http":
      return error.status === 404 ? `No Atlassian Cloud site was found at ${origin}.` : `${origin} answered the Cloud ID lookup with HTTP ${error.status}.`;
    case "redirect":
      return `${origin} redirected the Cloud ID lookup. Check that the URL is your atlassian.net site.`;
    case "content-type":
    case "json":
      return `${origin} did not return Cloud ID information. Check that the URL is your atlassian.net site.`;
    default:
      return error.message;
  }
}

// src/credentials/one-password.ts
var import_child_process = require("child_process");

// src/domain/credentials.ts
var SECRET_KINDS = ["token", "password", "cloudApiToken"];
var KEYCHAIN_NAMES = {
  token: "confluence-publisher-token",
  password: "confluence-publisher-password",
  cloudApiToken: "confluence-publisher-cloud-api-token"
};
function emptySecretLocations() {
  return {
    token: { keychain: "", onePassword: "" },
    password: { keychain: "", onePassword: "" },
    cloudApiToken: { keychain: "", onePassword: "" }
  };
}
function isSecretReference(value) {
  return /^op:\/\/[^/\s][^/]*(?:\/[^/]+){2,3}$/.test(value) && !/[\x00-\x1f\x7f]/.test(value);
}
function isOnePasswordAccount(value) {
  return /^(?:https:\/\/)?[a-z0-9-]+(?:\.[a-z0-9-]+)+\/?$/i.test(value) || /^[A-Z0-9]{26}$/.test(value);
}
function plaintextSecrets(settings) {
  const source = settings;
  return SECRET_KINDS.filter((kind) => typeof source[kind] === "string" && source[kind] !== "");
}
function movePlaintextSecrets(settings, keychain, written) {
  const source = settings;
  const result = { changed: false, failed: [], pending: [], conflicts: [] };
  const plaintext = plaintextSecrets(settings);
  for (const kind of SECRET_KINDS) {
    if (!(kind in source)) continue;
    if (plaintext.includes(kind)) {
      const location = settings.secrets[kind];
      try {
        const store = keychain();
        const name = storeSecret(store, location.keychain, KEYCHAIN_NAMES[kind], source[kind], written);
        const selectedExists = location.keychain !== "" && Boolean(store.getSecret(location.keychain));
        if (!selectedExists) {
          location.keychain = name;
          result.changed = true;
        }
        if (written.has(name)) {
          result.pending.push(kind);
          continue;
        }
        if (location.keychain !== name) result.conflicts.push({ kind, name });
      } catch (e) {
        result.failed.push(kind);
        continue;
      }
    }
    delete source[kind];
    result.changed = true;
  }
  return result;
}
function storeSecret(keychain, selected, defaultName, value, written) {
  const names = selected === "" ? [] : [selected];
  for (let suffix = 1; suffix <= 100; suffix++) {
    names.push(suffix === 1 ? defaultName : `${defaultName}-${suffix}`);
  }
  for (const name of names) {
    const existing = keychain.getSecret(name);
    if (existing === value) return name;
    if (existing) continue;
    written.add(name);
    keychain.setSecret(name, value);
    if (keychain.getSecret(name) !== value) throw new Error("The Keychain did not accept the secret.");
    return name;
  }
  throw new Error("No free Keychain name was found.");
}

// src/credentials/one-password.ts
var TIMEOUT_MS = 6e4;
var MAX_OUTPUT_BYTES = 64 * 1024;
var EXTRA_PATHS = ["/opt/homebrew/bin", "/usr/local/bin", "/home/linuxbrew/.linuxbrew/bin"];
function readOnePassword(reference, account, signal, run = import_child_process.execFile) {
  if (!isSecretReference(reference)) {
    return Promise.reject(new Error("The 1Password reference must look like op://vault/item/field."));
  }
  if (account !== "" && !isOnePasswordAccount(account)) {
    return Promise.reject(new Error("The 1Password account must be a sign-in address or an account ID."));
  }
  const args = ["read", "--no-newline", ...account === "" ? [] : [`--account=${account}`], reference];
  return new Promise((resolve, reject) => {
    var _a4;
    const child = run("op", args, {
      env: commandEnvironment(),
      timeout: TIMEOUT_MS,
      maxBuffer: MAX_OUTPUT_BYTES,
      windowsHide: true,
      ...signal === void 0 ? {} : { signal }
    }, (error, stdout, stderr) => {
      if (error !== null) reject(new Error(describeFailure(error, stderr)));
      else if (stdout === "") reject(new Error("1Password returned an empty value for the reference."));
      else resolve(stdout);
    });
    (_a4 = child.stdin) == null ? void 0 : _a4.end();
  });
}
function commandEnvironment() {
  if (process.platform === "win32") return process.env;
  const path = [process.env.PATH, ...EXTRA_PATHS].filter(Boolean).join(":");
  return { ...process.env, PATH: path };
}
function describeFailure(error, stderr) {
  if (error.code === "ENOENT") {
    return 'The 1Password CLI (op) was not found. Install it and turn on "Integrate with 1Password CLI" in the 1Password app.';
  }
  if (error.name === "AbortError") return "Reading from 1Password was canceled.";
  if (error.code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER") return "The value returned by 1Password is too large.";
  if (error.killed) return "1Password did not respond in time. Approve the 1Password prompt and try again.";
  const detail = stderr.trim().split("\n")[0].slice(0, 300);
  return `1Password could not read the secret${detail ? `: ${detail}` : "."}`;
}

// src/credentials/secret-reader.ts
var SECRET_LABELS = {
  token: "Personal Access Token",
  password: "password",
  cloudApiToken: "API token"
};
async function readSecret(settings, kind, keychain, signal, fromOnePassword = readOnePassword) {
  const label = SECRET_LABELS[kind];
  const location = settings.secrets[kind];
  if (settings.credentialStore === "1password") {
    if (location.onePassword === "") {
      throw new Error(`Please set the 1Password reference for your ${label} in settings.`);
    }
    return fromOnePassword(location.onePassword, settings.onePasswordAccount, signal);
  }
  if (location.keychain === "") throw new Error(`Please select your ${label} in settings.`);
  const secret = keychain().getSecret(location.keychain);
  if (!secret) {
    throw new Error(
      `The secret "${location.keychain}" is not in the Obsidian Keychain on this device. Add it in Settings \u2192 Keychain, or select another one.`
    );
  }
  return secret;
}

// src/domain/validation.ts
function validateDestination(destination) {
  const value = isRecord(destination) ? destination : {};
  const errors = [];
  if (!isNonEmptyString(value.id)) errors.push("Destination ID is required.");
  if (!isNonEmptyString(value.spaceKey)) errors.push("Space key is required.");
  if (!isNonEmptyString(value.parentPageId)) errors.push("Parent page ID is required.");
  return errors;
}
function validatePublishFiles(files) {
  if (files.length === 0) return ["Select at least one Markdown file."];
  return files.filter((file) => file.extension.toLowerCase() !== "md").map((file) => `${file.path} is not a Markdown file.`);
}
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

// src/domain/settings.ts
var DEFAULT_SETTINGS = {
  deployment: "datacenter",
  confluenceUrl: "",
  destinations: [],
  authType: "pat",
  username: "",
  cloudEmail: "",
  credentialStore: "keychain",
  secrets: emptySecretLocations(),
  onePasswordAccount: "",
  cloudTokenType: "classic",
  cloudId: "",
  cloudIdSite: "",
  stripFrontmatter: true,
  titleSource: "frontmatter"
};
function migrateSettings(data, createId) {
  const validSource = isRecord2(data);
  const source = validSource ? data : {};
  let changed = !validSource;
  let rawDestinations = Array.isArray(source.destinations) ? source.destinations : [];
  if (!Array.isArray(source.destinations)) changed = true;
  const hasValidatedLegacyPair = typeof source.spaceKey === "string" && typeof source.parentPageId === "string";
  if (rawDestinations.length === 0 && hasValidatedLegacyPair) {
    rawDestinations = [{
      id: createId(),
      label: source.spaceKey,
      spaceKey: source.spaceKey,
      parentPageId: source.parentPageId
    }];
    changed = true;
  }
  const destinations = rawDestinations.map((value) => {
    const destination = isRecord2(value) ? value : {};
    const id = typeof destination.id === "string" && destination.id.trim().length > 0 ? destination.id : createId();
    const label = typeof destination.label === "string" ? destination.label : "";
    const spaceKey = typeof destination.spaceKey === "string" ? destination.spaceKey : "";
    const parentPageId = typeof destination.parentPageId === "string" ? destination.parentPageId : "";
    if (!isRecord2(value) || destination.id !== id || destination.label !== label || destination.spaceKey !== spaceKey || destination.parentPageId !== parentPageId) {
      changed = true;
    }
    return { ...destination, id, label, spaceKey, parentPageId };
  });
  if (hasValidatedLegacyPair) changed = true;
  const deployment = source.deployment === "datacenter" || source.deployment === "cloud" ? source.deployment : DEFAULT_SETTINGS.deployment;
  const confluenceUrl = normalizeStringSetting(source.confluenceUrl, DEFAULT_SETTINGS.confluenceUrl);
  const username = normalizeStringSetting(source.username, DEFAULT_SETTINGS.username);
  const cloudEmail = normalizeStringSetting(source.cloudEmail, DEFAULT_SETTINGS.cloudEmail);
  const credentialStore = source.credentialStore === "keychain" || source.credentialStore === "1password" ? source.credentialStore : DEFAULT_SETTINGS.credentialStore;
  const onePasswordAccount = normalizeStringSetting(source.onePasswordAccount, DEFAULT_SETTINGS.onePasswordAccount);
  const secrets = normalizeSecretLocations(source.secrets);
  const cloudTokenType = source.cloudTokenType === "classic" || source.cloudTokenType === "scoped" ? source.cloudTokenType : DEFAULT_SETTINGS.cloudTokenType;
  const cloudId = normalizeStringSetting(source.cloudId, DEFAULT_SETTINGS.cloudId);
  const cloudIdSite = normalizeStringSetting(source.cloudIdSite, DEFAULT_SETTINGS.cloudIdSite);
  const authType = source.authType === "pat" || source.authType === "basic" ? source.authType : DEFAULT_SETTINGS.authType;
  const stripFrontmatter = typeof source.stripFrontmatter === "boolean" ? source.stripFrontmatter : DEFAULT_SETTINGS.stripFrontmatter;
  const titleSource = source.titleSource === "frontmatter" || source.titleSource === "filename" ? source.titleSource : DEFAULT_SETTINGS.titleSource;
  if (source.deployment !== deployment || source.confluenceUrl !== confluenceUrl || source.authType !== authType || source.username !== username || source.cloudEmail !== cloudEmail || source.credentialStore !== credentialStore || source.onePasswordAccount !== onePasswordAccount || JSON.stringify(source.secrets) !== JSON.stringify(secrets) || source.cloudTokenType !== cloudTokenType || source.cloudId !== cloudId || source.cloudIdSite !== cloudIdSite || source.stripFrontmatter !== stripFrontmatter || source.titleSource !== titleSource) {
    changed = true;
  }
  const settings = {
    ...source,
    deployment,
    confluenceUrl,
    destinations,
    authType,
    username,
    cloudEmail,
    credentialStore,
    secrets,
    onePasswordAccount,
    cloudTokenType,
    cloudId,
    cloudIdSite,
    stripFrontmatter,
    titleSource
  };
  if (hasValidatedLegacyPair) {
    delete settings.spaceKey;
    delete settings.parentPageId;
  }
  return { settings, changed };
}
async function loadMigratedSettings(data, createId, save, keychain, writtenSecrets) {
  const { settings, changed } = migrateSettings(data, createId);
  const migration = movePlaintextSecrets(settings, keychain, writtenSecrets);
  if (changed || migration.changed) await save(settings);
  return { settings, migration };
}
function normalizeSecretLocations(value) {
  const source = isRecord2(value) ? value : {};
  const locations = emptySecretLocations();
  for (const kind of SECRET_KINDS) {
    const location = isRecord2(source[kind]) ? source[kind] : {};
    locations[kind].keychain = normalizeStringSetting(location.keychain, "");
    locations[kind].onePassword = normalizeStringSetting(location.onePassword, "");
  }
  return locations;
}
function isRecord2(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function normalizeStringSetting(value, fallback) {
  return typeof value === "string" ? value : fallback;
}

// src/settings.ts
var ConfluenceSettingTab = class extends import_obsidian.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.authContainerEl = null;
    this.destinationsContainerEl = null;
    this.plugin = plugin;
  }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    this.cloudIdSetting = void 0;
    containerEl.createEl("h2", { text: "Confluence Publisher Settings" });
    this.addConnectionSection(containerEl);
    this.addDestinationsSection(containerEl);
    this.addAuthSection(containerEl);
    this.addPublishingSection(containerEl);
  }
  addConnectionSection(containerEl) {
    containerEl.createEl("h3", { text: "Connection" });
    new import_obsidian.Setting(containerEl).setName("Deployment").setDesc("Confluence Cloud uses REST API v2 and API token authentication.").addDropdown(
      (dropdown) => dropdown.addOption("datacenter", "Server / Data Center").addOption("cloud", "Cloud (atlassian.net)").setValue(this.plugin.settings.deployment).onChange(async (value) => {
        this.plugin.settings.deployment = value;
        await this.plugin.saveData(this.plugin.settings);
        this.display();
      })
    );
    const cloud = this.plugin.settings.deployment === "cloud";
    const placeholder = cloud ? "https://your-site.atlassian.net/wiki" : "https://confluence.example.com";
    new import_obsidian.Setting(containerEl).setName("Confluence URL").setDesc(
      cloud ? 'Your Atlassian site URL (e.g. https://your-site.atlassian.net). Any path is replaced by "/wiki".' : "Base URL of your Confluence Server/DC instance, including its context path if any"
    ).addText(
      (text) => text.setPlaceholder(placeholder).setValue(this.plugin.settings.confluenceUrl).onChange(async (value) => {
        this.plugin.settings.confluenceUrl = value.replace(
          /\/+$/,
          ""
        );
        this.updateCloudIdHint();
        await this.plugin.saveData(this.plugin.settings);
      })
    );
  }
  addDestinationsSection(containerEl) {
    containerEl.createEl("h3", { text: "Destinations" });
    containerEl.createEl("p", {
      text: "Add a destination for each space and parent page. To change where notes are published, add a new destination so existing records stay linked.",
      cls: "setting-item-description"
    });
    this.destinationsContainerEl = containerEl.createDiv();
    this.renderDestinations();
    new import_obsidian.Setting(containerEl).addButton(
      (btn) => btn.setButtonText("Add destination").setCta().onClick(async () => {
        var _a4, _b, _c;
        this.plugin.settings.destinations.push({
          id: (0, import_crypto2.randomUUID)(),
          label: "",
          spaceKey: "",
          parentPageId: ""
        });
        await this.plugin.saveData(this.plugin.settings);
        this.renderDestinations();
        (_c = (_b = (_a4 = this.destinationsContainerEl) == null ? void 0 : _a4.lastElementChild) == null ? void 0 : _b.querySelector("input")) == null ? void 0 : _c.focus();
      })
    );
  }
  renderDestinations() {
    if (!this.destinationsContainerEl) return;
    this.destinationsContainerEl.empty();
    const dests = this.plugin.settings.destinations;
    for (const dest of dests) {
      const row = this.destinationsContainerEl.createDiv({
        cls: "confluence-destination-row"
      });
      row.style.border = "1px solid var(--background-modifier-border)";
      row.style.borderRadius = "6px";
      row.style.padding = "8px 12px";
      row.style.marginBottom = "8px";
      const validationEl = row.createDiv({ cls: "setting-item-description" });
      validationEl.setAttribute("role", "status");
      const updateValidation = () => {
        const errors = validateDestination(dest);
        validationEl.textContent = errors.join(" ");
        validationEl.style.color = errors.length > 0 ? "var(--text-error)" : "";
      };
      updateValidation();
      new import_obsidian.Setting(row).setName("Label (optional)").addText(
        (text) => text.setPlaceholder("e.g. Research Space").setValue(dest.label).onChange(async (value) => {
          dest.label = value.trim();
          await this.plugin.saveData(this.plugin.settings);
        })
      );
      new import_obsidian.Setting(row).setName("Space key").addText(
        (text) => text.setPlaceholder("RESEARCH").setValue(dest.spaceKey).onChange(async (value) => {
          dest.spaceKey = value.trim();
          updateValidation();
          await this.plugin.saveData(this.plugin.settings);
        })
      );
      new import_obsidian.Setting(row).setName("Parent page ID").setDesc(this.plugin.settings.deployment === "cloud" ? "In /spaces/TEAM/pages/12345/\u2026, the space key is TEAM and the parent ID is 12345." : "Open the parent page and look for the number after pageId= in its URL.").addText(
        (text) => text.setPlaceholder("12345").setValue(dest.parentPageId).onChange(async (value) => {
          dest.parentPageId = value.trim();
          updateValidation();
          await this.plugin.saveData(this.plugin.settings);
        })
      );
      new import_obsidian.Setting(row).addButton(
        (btn) => btn.setButtonText("Remove destination").onClick(() => {
          new RemoveDestinationModal(this.app, dest, async () => {
            const index = dests.indexOf(dest);
            if (index < 0) return;
            dests.splice(index, 1);
            try {
              await this.plugin.saveData(this.plugin.settings);
            } catch (e) {
              dests.splice(index, 0, dest);
              new import_obsidian.Notice("Could not save settings. The destination was kept.");
            }
            this.renderDestinations();
          }).open();
        })
      );
    }
  }
  addAuthSection(containerEl) {
    containerEl.createEl("h3", { text: "Authentication" });
    this.addCredentialStoreSettings(containerEl);
    if (this.plugin.settings.deployment === "cloud") {
      this.authContainerEl = containerEl.createDiv();
      this.renderCloudAuthFields(this.authContainerEl);
      return;
    }
    new import_obsidian.Setting(containerEl).setName("Authentication type").setDesc("Choose between Personal Access Token or Basic Auth").addDropdown(
      (dropdown) => dropdown.addOption("pat", "Personal Access Token").addOption("basic", "Basic Auth (username/password)").setValue(this.plugin.settings.authType).onChange(async (value) => {
        this.plugin.settings.authType = value;
        await this.plugin.saveData(this.plugin.settings);
        this.renderAuthFields();
      })
    );
    this.authContainerEl = containerEl.createDiv();
    this.renderAuthFields();
  }
  addCredentialStoreSettings(containerEl) {
    const { settings } = this.plugin;
    const onePassword = settings.credentialStore === "1password";
    new import_obsidian.Setting(containerEl).setName("Credential storage").setDesc(onePassword ? "Credentials stay in 1Password and are read with the 1Password CLI each time you publish." : "Credentials are kept in the Obsidian Keychain on this device. Other plugins in this vault can read them. On Linux, they are encrypted only if a keyring is available.").addDropdown(
      (dropdown) => dropdown.addOption("keychain", "Obsidian Keychain").addOption("1password", "1Password").setValue(settings.credentialStore).onChange(async (value) => {
        settings.credentialStore = value;
        await this.plugin.saveData(settings);
        this.display();
      })
    );
    this.addPlaintextWarning(containerEl);
    if (!onePassword) return;
    const account = new import_obsidian.Setting(containerEl).setName("1Password account (optional)");
    const describe = (valid) => {
      account.setDesc(valid ? "Sign-in address or account ID. Needed only if you use several accounts with the 1Password CLI." : "Enter a sign-in address such as my.1password.com, or an account ID. This value is not saved.");
    };
    describe(true);
    account.addText(
      (text) => text.setPlaceholder("my.1password.com").setValue(settings.onePasswordAccount).onChange(async (value) => {
        const entered = value.trim();
        const valid = entered === "" || isOnePasswordAccount(entered);
        describe(valid);
        if (!valid) return;
        settings.onePasswordAccount = entered;
        await this.plugin.saveData(settings);
      })
    );
  }
  addPlaintextWarning(containerEl) {
    const { settings } = this.plugin;
    const kinds = plaintextSecrets(settings);
    if (kinds.length === 0) return;
    new import_obsidian.Setting(containerEl).setName("Unencrypted credentials remain").setDesc(`The plugin settings file still contains: ${kinds.map((kind) => SECRET_LABELS[kind]).join(", ")}. Restart Obsidian to finish moving them to the Keychain, or delete them here if you have them elsewhere.`).addButton(
      (button) => button.setButtonText("Delete unencrypted copies").setClass("mod-warning").onClick(async () => {
        for (const kind of kinds) delete settings[kind];
        await this.plugin.saveData(settings);
        this.display();
      })
    );
  }
  addSecretField(containerEl, kind, name, description) {
    const { settings } = this.plugin;
    const location = settings.secrets[kind];
    const setting = new import_obsidian.Setting(containerEl).setName(name);
    if (settings.credentialStore === "keychain") {
      setting.setDesc(`${description} Select it from the Keychain, or add it there.`).addComponent((el) => new import_obsidian.SecretComponent(this.app, el).setValue(location.keychain).onChange(async (value) => {
        location.keychain = value != null ? value : "";
        await this.plugin.saveData(settings);
      }));
      return;
    }
    const describe = (valid) => {
      setting.setDesc(valid ? `${description} Enter its 1Password secret reference, not the credential itself.` : "Enter a secret reference such as op://Work/Confluence/token, not the credential itself. This value is not saved, and the last valid reference stays in use.");
    };
    describe(true);
    setting.addText(
      (text) => text.setPlaceholder("op://Work/Confluence/token").setValue(location.onePassword).onChange(async (value) => {
        const reference = value.trim();
        const valid = reference === "" || isSecretReference(reference);
        describe(valid);
        if (!valid) return;
        location.onePassword = reference;
        await this.plugin.saveData(settings);
      })
    ).addButton(
      (button) => button.setButtonText("Test").onClick(async () => {
        button.setDisabled(true).setButtonText("Testing\u2026");
        try {
          await readSecret(settings, kind, () => this.app.secretStorage);
          new import_obsidian.Notice(`1Password returned your ${SECRET_LABELS[kind]}.`);
        } catch (error) {
          new import_obsidian.Notice(error instanceof Error ? error.message : String(error));
        } finally {
          button.setDisabled(false).setButtonText("Test");
        }
      })
    );
  }
  renderAuthFields() {
    if (!this.authContainerEl) {
      return;
    }
    this.authContainerEl.empty();
    if (this.plugin.settings.authType === "pat") {
      this.addSecretField(
        this.authContainerEl,
        "token",
        "Personal Access Token",
        "Generate a PAT in your Confluence profile settings."
      );
    } else {
      new import_obsidian.Setting(this.authContainerEl).setName("Username").setDesc("Your Confluence username").addText(
        (text) => text.setPlaceholder("jdoe").setValue(this.plugin.settings.username).onChange(async (value) => {
          this.plugin.settings.username = value;
          await this.plugin.saveData(this.plugin.settings);
        })
      );
      this.addSecretField(this.authContainerEl, "password", "Password", "Your Confluence password.");
    }
  }
  renderCloudAuthFields(containerEl) {
    this.cloudIdSetting = void 0;
    containerEl.empty();
    new import_obsidian.Setting(containerEl).setName("API token type").setDesc("Scoped tokens are sent through the Atlassian API gateway (api.atlassian.com) and need the Cloud ID.").addDropdown(
      (dropdown) => dropdown.addOption("classic", "API token (classic)").addOption("scoped", "API token with scopes").setValue(this.plugin.settings.cloudTokenType).onChange(async (value) => {
        this.plugin.settings.cloudTokenType = value;
        await this.plugin.saveData(this.plugin.settings);
        this.renderCloudAuthFields(containerEl);
      })
    );
    new import_obsidian.Setting(containerEl).setName("Email").setDesc("Email address of your Atlassian account").addText(
      (text) => text.setPlaceholder("you@example.com").setValue(this.plugin.settings.cloudEmail).onChange(async (value) => {
        this.plugin.settings.cloudEmail = value.trim();
        await this.plugin.saveData(this.plugin.settings);
      })
    );
    this.addSecretField(
      containerEl,
      "cloudApiToken",
      "API token",
      "Create one at id.atlassian.com \u2192 Security \u2192 API tokens."
    );
    if (this.plugin.settings.cloudTokenType === "scoped") this.renderCloudIdField(containerEl);
  }
  updateCloudIdHint() {
    var _a4;
    const settings = this.plugin.settings;
    const mismatch = settings.cloudId !== "" && settings.cloudIdSite !== cloudSiteOrigin(settings);
    (_a4 = this.cloudIdSetting) == null ? void 0 : _a4.setDesc(mismatch ? `This Cloud ID was set for ${settings.cloudIdSite || "another site"}. Press Detect or re-enter it for the URL above.` : "Identifies your site on the API gateway. Detect reads it from the site URL above.");
  }
  renderCloudIdField(containerEl) {
    const settings = this.plugin.settings;
    this.cloudIdSetting = new import_obsidian.Setting(containerEl).setName("Cloud ID").addText((text) => {
      text.setPlaceholder("xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx").setValue(settings.cloudId).onChange(async (value) => {
        settings.cloudId = value.trim();
        settings.cloudIdSite = settings.cloudId === "" ? "" : cloudSiteOrigin(settings);
        this.updateCloudIdHint();
        await this.plugin.saveData(settings);
      });
    }).addButton(
      (button) => button.setButtonText("Detect").onClick(async () => {
        button.setDisabled(true).setButtonText("Detecting\u2026");
        try {
          const site = siteBaseUrl(settings);
          const origin = new URL(site).origin;
          const cloudIdBefore = settings.cloudId;
          const cloudId = await detectCloudId(site, void 0, 1e4);
          if (cloudSiteOrigin(settings) !== origin || settings.cloudId !== cloudIdBefore) {
            new import_obsidian.Notice("Settings changed while detecting the Cloud ID. Press Detect again.");
            return;
          }
          settings.cloudId = cloudId;
          settings.cloudIdSite = origin;
          await this.plugin.saveData(settings);
          if (containerEl.isConnected) this.renderCloudAuthFields(containerEl);
          new import_obsidian.Notice(`Cloud ID detected: ${cloudId}`);
        } catch (error) {
          new import_obsidian.Notice(`Unable to detect the Cloud ID: ${error instanceof Error ? error.message : String(error)}`);
        } finally {
          button.setDisabled(false).setButtonText("Detect");
        }
      })
    );
    this.updateCloudIdHint();
  }
  addPublishingSection(containerEl) {
    containerEl.createEl("h3", { text: "Publishing" });
    new import_obsidian.Setting(containerEl).setName("Strip frontmatter").setDesc(
      "Remove YAML frontmatter from the note before publishing to Confluence"
    ).addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.stripFrontmatter).onChange(async (value) => {
        this.plugin.settings.stripFrontmatter = value;
        await this.plugin.saveData(this.plugin.settings);
      })
    );
    new import_obsidian.Setting(containerEl).setName("Title source").setDesc(
      'Determine the Confluence page title from frontmatter "title" field or the filename. A title changed in Confluence is kept.'
    ).addDropdown(
      (dropdown) => dropdown.addOption("frontmatter", 'Frontmatter "title" field').addOption("filename", "Note filename").setValue(this.plugin.settings.titleSource).onChange(async (value) => {
        this.plugin.settings.titleSource = value;
        await this.plugin.saveData(this.plugin.settings);
      })
    );
  }
};
var RemoveDestinationModal = class extends import_obsidian.Modal {
  constructor(app, destination, onConfirm) {
    super(app);
    this.destination = destination;
    this.onConfirm = onConfirm;
  }
  onOpen() {
    const { label, spaceKey, parentPageId } = this.destination;
    this.contentEl.style.overflowWrap = "anywhere";
    this.contentEl.createEl("strong", { text: label || spaceKey || "Unnamed destination" });
    this.contentEl.createDiv({
      text: `Space: ${spaceKey || "Not set"} \xB7 Parent page ID: ${parentPageId || "Not set"}`,
      cls: "setting-item-description"
    });
    const warning = this.contentEl.createEl("p", {
      text: "Confluence pages and note metadata will be kept. Adding this destination again creates a new ID, so existing publications will no longer be linked to it."
    });
    labelDialog(this, "Remove destination?", warning);
    const buttons = this.contentEl.createDiv({ cls: "modal-button-container" });
    const cancel = buttons.createEl("button", { text: "Cancel" });
    cancel.addEventListener("click", () => this.close());
    const remove = buttons.createEl("button", { text: "Remove destination", cls: "mod-warning" });
    remove.addEventListener("click", () => {
      this.close();
      void this.onConfirm();
    }, { once: true });
    cancel.focus();
  }
};

// src/domain/publication.ts
var PAGE_OWNERSHIP_PROPERTY = "obsidian-confluence-publisher";
function publicationTitle(note, page) {
  var _a4;
  const lastTitle = ((_a4 = note.publication) == null ? void 0 : _a4.pageId) === page.id ? note.publication.pageTitle : void 0;
  return page.title === lastTitle ? note.title : page.title;
}
function normalizeBaseUrl(value) {
  return value.trim().replace(/\/+$/, "");
}
function destinationSnapshot(baseUrl, destination) {
  return {
    destinationId: destination.id,
    baseUrl: normalizeBaseUrl(baseUrl),
    spaceKey: destination.spaceKey.trim(),
    parentPageId: destination.parentPageId.trim()
  };
}
function isSamePublicationDestination(record, destination) {
  var _a4;
  return record.destinationId === destination.destinationId && normalizeBaseUrl(record.baseUrl) === normalizeBaseUrl(destination.baseUrl) && record.spaceKey === destination.spaceKey && ((_a4 = record.destinationParentPageId) != null ? _a4 : record.parentPageId) === destination.parentPageId;
}

// src/domain/publication-planner.ts
async function buildPublicationPlan(input) {
  var _a4;
  const { snapshot, issues: localIssues } = validatePublicationPlanInput(input.baseUrl, input.destination, input.notes);
  const parentPageId = (_a4 = input.parentPageId) != null ? _a4 : snapshot.parentPageId;
  if (localIssues.length > 0) return { ok: false, issues: localIssues };
  const pages = [];
  const remoteIssues = [];
  for (const note of input.notes) {
    input.signal.throwIfAborted();
    const resolution = await resolveNote(snapshot, parentPageId, note, input.repository, input.signal);
    if ("issue" in resolution) remoteIssues.push(resolution.issue);
    else pages.push(resolution.page);
  }
  remoteIssues.push(...duplicateTitles(pages));
  return remoteIssues.length > 0 ? { ok: false, issues: remoteIssues } : { ok: true, snapshot, pages };
}
function validatePublicationPlanInput(baseUrl, destination, notes) {
  const snapshot = destinationSnapshot(baseUrl, destination);
  return { snapshot, issues: validateLocalInput(snapshot, notes) };
}
function validateLocalInput(snapshot, notes) {
  var _a4;
  const issues = [];
  if (snapshot.spaceKey === "" || snapshot.parentPageId === "") {
    issues.push({
      code: "invalid-destination",
      path: null,
      message: "Please enter the destination space key and parent page ID."
    });
  }
  issues.push(...duplicateTitles(notes.filter((note) => savedPageId(note) === null).map((note) => ({ note, title: note.title }))));
  issues.push(...collectDuplicates(
    notes,
    (note) => {
      var _a5;
      return (_a5 = savedPageId(note)) != null ? _a5 : "";
    },
    "duplicate-page-id",
    "Duplicate Confluence page ID"
  ));
  for (const note of notes) {
    for (const image of note.images) {
      if (image.resolvedPath === null) {
        issues.push({
          code: "unresolved-image",
          path: note.path,
          message: `Unable to resolve image "${image.sourcePath}". Check the linked file.`
        });
      }
    }
    if (note.publication !== null && !isSamePublicationDestination(note.publication, snapshot)) {
      issues.push({
        code: "destination-mismatch",
        path: note.path,
        message: "The saved publication destination does not match the selected destination."
      });
    }
    const legacyPageUrl = (_a4 = note.legacyPublication) == null ? void 0 : _a4.pageUrl;
    if (legacyPageUrl !== null && legacyPageUrl !== void 0 && !isUrlWithinBase(legacyPageUrl, snapshot.baseUrl)) {
      issues.push({
        code: "destination-mismatch",
        path: note.path,
        message: "The legacy Confluence URL does not match the selected base URL."
      });
    }
  }
  return issues;
}
function savedPageId(note) {
  var _a4, _b, _c, _d;
  return (_d = (_c = (_a4 = note.publication) == null ? void 0 : _a4.pageId) != null ? _c : (_b = note.legacyPublication) == null ? void 0 : _b.pageId) != null ? _d : null;
}
function duplicateTitles(pages) {
  const titles = new Map(pages.map(({ note, title }) => [note, title.trim()]));
  return collectDuplicates(
    [...titles.keys()],
    (note) => {
      var _a4;
      return (_a4 = titles.get(note)) != null ? _a4 : "";
    },
    "duplicate-title",
    "Duplicate publication title"
  );
}
function collectDuplicates(notes, valueOf, code, description) {
  const groups = /* @__PURE__ */ new Map();
  for (const note of notes) {
    const value = valueOf(note);
    if (value === "") continue;
    const group = groups.get(value);
    if (group === void 0) groups.set(value, [note]);
    else group.push(note);
  }
  const issues = [];
  for (const [value, group] of groups) {
    if (group.length < 2) continue;
    const paths = group.map((note) => note.path).join(", ");
    for (const note of group) {
      issues.push({
        code,
        path: note.path,
        message: `${description} "${value}" is duplicated: ${paths}`
      });
    }
  }
  return issues;
}
function isUrlWithinBase(pageUrl2, baseUrl) {
  try {
    const page = new URL(pageUrl2);
    const base = new URL(baseUrl);
    if (page.origin !== base.origin) return false;
    const basePath = base.pathname.replace(/\/+$/, "");
    return page.pathname === basePath || page.pathname.startsWith(`${basePath}/`);
  } catch (e) {
    return false;
  }
}
async function resolveNote(snapshot, parentPageId, note, repository, signal) {
  const isLegacy = note.publication === null && note.legacyPublication !== null;
  const savedId = savedPageId(note);
  if (savedId !== null) {
    const savedPage = await repository.getPage(savedId, signal);
    signal.throwIfAborted();
    if (savedPage !== null) return resolveSavedPage(snapshot, parentPageId, note, savedPage, isLegacy);
  }
  signal.throwIfAborted();
  const candidates = await repository.findPagesByTitle(snapshot.spaceKey, note.title, signal);
  signal.throwIfAborted();
  if (candidates.length === 0) {
    return {
      page: {
        note,
        title: note.title,
        ...parentPageId === snapshot.parentPageId ? {} : { parentPageId },
        pageId: null,
        operation: "create",
        migrateLegacy: isLegacy,
        claimOwnership: false
      }
    };
  }
  const candidate = candidates[0];
  if (candidates.length !== 1 || !isExactOwnedPage(candidate, snapshot, parentPageId, note.path)) {
    return {
      issue: {
        code: "ambiguous-page",
        path: note.path,
        message: `Unable to safely identify a unique existing page for title "${note.title}". Verify the destination and ownership information. To replace a page that this plugin did not create, use "Overwrite existing Confluence page with current note".`
      }
    };
  }
  return {
    page: {
      note,
      title: publicationTitle(note, candidate),
      ...parentPageId === snapshot.parentPageId ? {} : { parentPageId },
      pageId: candidate.id,
      operation: "update",
      migrateLegacy: isLegacy,
      claimOwnership: false
    }
  };
}
function resolveSavedPage(snapshot, parentPageId, note, page, isLegacy) {
  const exactLocation = page.spaceKey === snapshot.spaceKey && page.parentPageId === parentPageId;
  const exactOwnership = isExpectedOwnership(page.ownership, snapshot.destinationId, note.path);
  const acceptableLegacyOwnership = isLegacy && page.ownership === null;
  if (!exactLocation || !exactOwnership && !acceptableLegacyOwnership) {
    return {
      issue: {
        code: "destination-mismatch",
        path: note.path,
        message: `Saved page ID "${page.id}" does not match the destination or ownership information.`
      }
    };
  }
  return {
    page: {
      note,
      title: publicationTitle(note, page),
      ...parentPageId === snapshot.parentPageId ? {} : { parentPageId },
      pageId: page.id,
      operation: "update",
      migrateLegacy: isLegacy,
      claimOwnership: acceptableLegacyOwnership
    }
  };
}
function isExactOwnedPage(page, snapshot, parentPageId, sourcePath) {
  return page.spaceKey === snapshot.spaceKey && page.parentPageId === parentPageId && isExpectedOwnership(page.ownership, snapshot.destinationId, sourcePath);
}
function isExpectedOwnership(ownership, destinationId, sourcePath) {
  return (ownership == null ? void 0 : ownership.schemaVersion) === 1 && ownership.destinationId === destinationId && ownership.sourcePath === sourcePath;
}

// src/domain/overwrite-target.ts
function parsePageReference(input, siteUrl) {
  var _a4, _b;
  const value = input.trim();
  if (/^\d+$/.test(value)) return { pageId: value };
  let url;
  try {
    url = new URL(value);
  } catch (e) {
    throw new Error("Enter a Confluence page URL or a numeric page ID.");
  }
  if (!isUrlWithinBase(value, siteUrl)) {
    throw new Error(`The page URL must belong to ${siteUrl}.`);
  }
  const path = url.pathname.slice(new URL(siteUrl).pathname.replace(/\/+$/, "").length);
  const pageId = (_b = url.searchParams.get("pageId")) != null ? _b : (_a4 = /^\/spaces\/[^/]+\/pages\/(?:edit(?:-v2)?\/)?(\d+)(?:\/|$)/.exec(path)) == null ? void 0 : _a4[1];
  if (pageId && /^\d+$/.test(pageId)) return { pageId };
  const display = /^\/display\/([^/]+)\/([^/]+)\/?$/.exec(path);
  const spaceKey = display ? decodeSegment(display[1]) : url.searchParams.get("spaceKey");
  const title = display ? decodeSegment(display[2]) : url.searchParams.get("title");
  if (spaceKey && title) return { spaceKey, title };
  throw new Error("No page ID was found in the URL. Enter the numeric page ID instead.");
}
async function planOverwrite(input) {
  var _a4, _b, _c;
  const { note, repository, signal } = input;
  const { snapshot, issues } = validatePublicationPlanInput(input.baseUrl, input.destination, [note]);
  if (issues.length > 0) throw new Error(issues.map((issue) => issue.message).join("\n"));
  const page = await findTarget(input.reference, snapshot.spaceKey, repository, signal);
  signal.throwIfAborted();
  if (page.spaceKey !== snapshot.spaceKey) {
    throw new Error(
      `Page "${page.title}" is in space ${page.spaceKey || "(unknown)"}, but the destination uses ${snapshot.spaceKey}. Choose or add a destination for that space.`
    );
  }
  if (page.parentPageId === null) {
    throw new Error(`Page "${page.title}" has no parent page. Space home pages and other top-level pages cannot be overwritten.`);
  }
  const { ownership } = page;
  if (ownership !== null && (ownership.destinationId !== snapshot.destinationId || ownership.sourcePath !== note.path)) {
    throw new Error(`Page "${page.title}" is already managed by the note "${ownership.sourcePath}".`);
  }
  if (input.expectedVersion !== void 0 && page.version !== input.expectedVersion) {
    throw new Error(`Page "${page.title}" was edited after you reviewed it. Review the page again.`);
  }
  const savedPageId2 = (_c = (_a4 = note.publication) == null ? void 0 : _a4.pageId) != null ? _c : (_b = note.legacyPublication) == null ? void 0 : _b.pageId;
  if (savedPageId2 !== void 0 && savedPageId2 !== page.id && await repository.getPage(savedPageId2, signal) !== null) {
    throw new Error(`This note is already published to page ${savedPageId2} at this destination. Overwriting another page would leave that page unmanaged.`);
  }
  signal.throwIfAborted();
  const planned = {
    note,
    title: page.title,
    ...page.parentPageId === snapshot.parentPageId ? {} : { parentPageId: page.parentPageId },
    pageId: page.id,
    operation: "update",
    migrateLegacy: note.publication === null && note.legacyPublication !== null,
    claimOwnership: ownership === null
  };
  return { page, plan: { ok: true, snapshot, pages: [planned] } };
}
async function findTarget(reference, destinationSpaceKey, repository, signal) {
  if ("pageId" in reference) {
    const page = await repository.getPage(reference.pageId, signal);
    if (page === null) {
      throw new Error(`Page ${reference.pageId} was not found or is not visible to this account.`);
    }
    return page;
  }
  if (reference.spaceKey !== destinationSpaceKey) {
    throw new Error(
      `The page URL is in space ${reference.spaceKey}, but the destination uses ${destinationSpaceKey}. Choose or add a destination for that space.`
    );
  }
  const pages = await repository.findPagesByTitle(reference.spaceKey, reference.title, signal);
  if (pages.length !== 1) {
    throw new Error(`Unable to find a unique page titled "${reference.title}". Enter the numeric page ID instead.`);
  }
  return pages[0];
}
function decodeSegment(value) {
  try {
    return decodeURIComponent(value.replace(/\+/g, " "));
  } catch (e) {
    return "";
  }
}

// src/ui/file-select-modal.ts
var import_obsidian2 = require("obsidian");

// src/ui/note-selection.ts
function groupNotes(current, outgoing, backlinks) {
  const seen = /* @__PURE__ */ new Set();
  function unique(files) {
    return files.filter((file) => {
      if (file.extension.toLowerCase() !== "md" || seen.has(file.path)) return false;
      seen.add(file.path);
      return true;
    });
  }
  return {
    current: unique(current ? [current] : []),
    outgoing: unique(outgoing),
    backlinks: unique(backlinks)
  };
}
function selectedChildren(current, outgoing, selected) {
  if (!current || !selected.has(current)) return /* @__PURE__ */ new Set();
  return new Set(outgoing.filter((file) => selected.has(file)).map((file) => file.path));
}
function noteCount(count) {
  return `${count} note${count === 1 ? "" : "s"}`;
}

// src/ui/file-select-modal.ts
var STYLES = `
.confluence-file-select .confluence-search-input {
	width: 100%;
	margin-bottom: 12px;
}
.confluence-file-list {
	max-height: min(400px, 43vh);
	overflow-y: auto;
	border: 1px solid var(--background-modifier-border);
	border-radius: 6px;
}
.confluence-section-header, .confluence-file-item, .confluence-child-pages-option {
	display: flex;
	align-items: center;
	gap: 8px;
	padding: 7px 12px;
	font-size: var(--font-ui-small);
}
.confluence-section-header {
	padding-block: 2px;
	background: var(--background-secondary);
}
.confluence-section-header button {
	flex: 1;
	display: flex;
	justify-content: space-between;
	padding: 0;
	font-weight: 600;
	background: transparent;
	box-shadow: none;
}
.confluence-section-header button:hover, .confluence-file-item:hover {
	background: var(--background-modifier-hover);
}
.confluence-file-select input[type="checkbox"] {
	margin: 0;
	flex-shrink: 0;
}
.confluence-file-select :focus-visible {
	outline: 2px solid var(--interactive-accent);
	outline-offset: 1px;
}
.confluence-file-item {
	cursor: pointer;
	padding-left: 20px;
}
.confluence-file-name, .confluence-file-path {
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}
.confluence-file-name { flex: 1; }
.confluence-file-path { max-width: 45%; }
.confluence-file-path, .confluence-section-count, .confluence-selection-status,
.confluence-empty-state {
	color: var(--text-muted);
	font-size: var(--font-ui-smaller);
}
.confluence-empty-state { padding: 20px; text-align: center; }
.confluence-child-pages-option { padding: 12px 0 0; }
.confluence-child-pages-option:has(:disabled) { color: var(--text-muted); }
.confluence-selection-footer {
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 8px;
	margin-top: 16px;
}
.confluence-selection-status { flex: 1 1 auto; }
.confluence-file-select [hidden] { display: none; }
`;
var FileSelectModal = class extends import_obsidian2.Modal {
  constructor(app, onSubmit) {
    super(app);
    this.onSubmit = onSubmit;
  }
  onOpen() {
    var _a4;
    const { contentEl } = this;
    labelDialog(this, "Select notes to publish");
    contentEl.addClass("confluence-file-select");
    contentEl.createEl("style", { text: STYLES });
    const { current, outgoing, backlinks } = this.getNotes();
    const mainFile = (_a4 = current[0]) != null ? _a4 : null;
    const selected = new Set(current);
    const search = contentEl.createEl("input", {
      type: "search",
      cls: "confluence-search-input",
      placeholder: "Filter current and linked notes by name or path"
    });
    search.setAttribute("aria-label", search.placeholder);
    const list = contentEl.createDiv({ cls: "confluence-file-list" });
    const sections = [
      this.renderSection(list, "Current note", current, selected, refresh),
      this.renderSection(list, "Outgoing links", outgoing, selected, refresh),
      this.renderSection(list, "Backlinks", backlinks, selected, refresh)
    ];
    const empty = list.createDiv({ cls: "confluence-empty-state" });
    const option = contentEl.createEl("label", { cls: "confluence-child-pages-option" });
    option.hidden = !mainFile || !outgoing.length;
    const childPages = option.createEl("input", { type: "checkbox" });
    option.appendText("Publish selected outgoing links as child pages of the current note");
    option.title = "Select the current note and at least one outgoing link to use this option.";
    const footer = contentEl.createDiv({ cls: "confluence-selection-footer" });
    const summary = footer.createSpan({ cls: "confluence-selection-status" });
    summary.setAttribute("role", "status");
    const clear = footer.createEl("button", { text: "Clear filter" });
    const submit = footer.createEl("button", { cls: "mod-cta", text: "Review" });
    function refresh() {
      const query = search.value.trim().toLowerCase();
      const counts = sections.map((update) => update(query));
      empty.hidden = counts.some((count) => count.matched > 0);
      empty.textContent = query ? "No matching notes. Clear the filter to see all linked notes." : "Open a Markdown note to select it and its linked notes.";
      const hidden = selected.size - counts.reduce((n, count) => n + count.visibleSelected, 0);
      summary.textContent = `${noteCount(selected.size)} selected` + (hidden ? ` \xB7 ${hidden} hidden` : "");
      clear.hidden = !query;
      submit.disabled = selected.size === 0;
      childPages.disabled = selectedChildren(mainFile, outgoing, selected).size === 0;
      if (childPages.disabled) childPages.checked = false;
    }
    search.addEventListener("input", refresh);
    clear.addEventListener("click", () => {
      search.value = "";
      refresh();
      search.focus();
    });
    submit.addEventListener("click", () => {
      if (!selected.size) return;
      this.onSubmit({
        files: Array.from(selected),
        mainFile,
        outgoingChildPaths: childPages.checked ? selectedChildren(mainFile, outgoing, selected) : /* @__PURE__ */ new Set()
      });
    });
    refresh();
    search.focus();
  }
  // Snapshot the graph once so search, selection and child placement use the same links.
  getNotes() {
    var _a4;
    const active = this.app.workspace.getActiveFile();
    const links = this.app.metadataCache.resolvedLinks;
    const resolve = (paths) => paths.map((path) => this.app.vault.getAbstractFileByPath(path)).filter((file) => file instanceof import_obsidian2.TFile);
    return groupNotes(
      active,
      active ? resolve(Object.keys((_a4 = links[active.path]) != null ? _a4 : {})) : [],
      active ? resolve(Object.keys(links).filter((path) => active.path in links[path])) : []
    );
  }
  renderSection(list, label, files, selected, refresh) {
    const section = list.createDiv();
    const header = section.createDiv({ cls: "confluence-section-header" });
    const bulk = header.createEl("input", { type: "checkbox" });
    bulk.setAttribute("aria-label", `Select all matching notes in ${label}`);
    const toggle = header.createEl("button", { text: label });
    const count = toggle.createSpan({ cls: "confluence-section-count" });
    const items = section.createDiv();
    let collapsed = false;
    const rows = files.map((file) => {
      const row = items.createEl("label", { cls: "confluence-file-item", title: file.path });
      const checkbox = row.createEl("input", { type: "checkbox" });
      checkbox.setAttribute("aria-label", `Select ${file.path}`);
      checkbox.addEventListener("change", () => {
        if (checkbox.checked) selected.add(file);
        else selected.delete(file);
        refresh();
      });
      row.createSpan({ cls: "confluence-file-name", text: file.basename });
      if (file.parent && file.parent.path !== "/") {
        row.createSpan({ cls: "confluence-file-path", text: file.parent.path });
      }
      return { row, checkbox, file, path: file.path.toLowerCase() };
    });
    toggle.addEventListener("click", () => {
      collapsed = !collapsed;
      refresh();
    });
    bulk.addEventListener("change", () => {
      for (const { row, file } of rows) {
        if (row.hidden) continue;
        if (bulk.checked) selected.add(file);
        else selected.delete(file);
      }
      refresh();
    });
    let lastQuery = "";
    return (query) => {
      const filterChanged = query !== lastQuery;
      if (filterChanged) collapsed = false;
      lastQuery = query;
      let matched = 0;
      let checked = 0;
      for (const { row, checkbox, file, path } of rows) {
        if (filterChanged) row.hidden = !path.includes(query);
        if (row.hidden) continue;
        matched++;
        checkbox.checked = selected.has(file);
        if (checkbox.checked) checked++;
      }
      section.hidden = !matched;
      items.hidden = collapsed;
      toggle.setAttribute("aria-expanded", String(!collapsed));
      count.textContent = `${checked} / ${matched}  ${collapsed ? "\u25B8" : "\u25BE"}`;
      bulk.checked = checked === matched && matched > 0;
      bulk.indeterminate = checked > 0 && checked < matched;
      bulk.dataset.indeterminate = String(bulk.indeterminate);
      return { matched, visibleSelected: collapsed ? 0 : checked };
    };
  }
  onClose() {
    this.contentEl.empty();
  }
};

// src/ui/destination-select-modal.ts
var import_obsidian3 = require("obsidian");
var DestinationSelectModal = class extends import_obsidian3.SuggestModal {
  constructor(app, destinations, onChoose) {
    super(app);
    this.destinations = destinations;
    this.onChoose_ = onChoose;
    this.setPlaceholder("Find by label, space key or parent page ID");
  }
  getSuggestions(query) {
    const lower = query.trim().toLowerCase();
    const valid = this.destinations.filter(
      (destination) => validateDestination(destination).length === 0
    );
    if (!lower) return valid;
    return valid.filter(
      (d) => d.label.toLowerCase().includes(lower) || d.spaceKey.toLowerCase().includes(lower) || d.parentPageId.toLowerCase().includes(lower)
    );
  }
  renderSuggestion(dest, el) {
    const label = dest.label || dest.spaceKey;
    el.createEl("div", { text: label, cls: "suggestion-title" });
    el.createEl("small", {
      text: `Space: ${dest.spaceKey}  /  Parent ID: ${dest.parentPageId}`,
      cls: "suggestion-note"
    });
  }
  onChooseSuggestion(dest) {
    this.onChoose_(dest);
  }
};

// src/ui/progress-modal.ts
var import_obsidian4 = require("obsidian");

// src/ui/progress-state.ts
function initialProgressState() {
  return {
    totalPages: 0,
    completedPages: 0,
    unsavedRecords: 0,
    succeeded: 0,
    failed: 0,
    done: false,
    cancelled: false,
    label: "Checking notes and destination\u2026"
  };
}
function createCancelHandler(onCancel) {
  let cancelled = false;
  return () => {
    if (cancelled) return;
    cancelled = true;
    onCancel();
  };
}
function reduceProgress(state, event) {
  if (state.done) return state;
  switch (event.type) {
    case "planned":
      return runningState(state, { totalPages: event.total });
    case "page-updated":
    case "failed":
      if (event.type === "failed" && event.phase !== "content-update" && event.phase !== "metadata-write") return state;
      return runningState(state, {
        completedPages: Math.min(state.completedPages + 1, state.totalPages),
        unsavedRecords: state.unsavedRecords + (event.type === "failed" && event.phase === "metadata-write" ? 1 : 0)
      });
    case "cancelled":
    case "complete":
      return {
        ...state,
        succeeded: event.succeeded,
        failed: event.failed,
        done: true,
        cancelled: event.type === "cancelled",
        label: resultLabel(event, state.unsavedRecords)
      };
    case "page-created":
    case "attachment-created":
    case "attachment-updated":
      return state;
  }
}
function runningState(state, changes) {
  const next = { ...state, ...changes };
  return {
    ...next,
    label: `Publishing ${next.completedPages} / ${next.totalPages} pages...`
  };
}
function resultLabel(event, unsaved) {
  const published = event.succeeded + unsaved;
  const failed = event.failed - unsaved;
  const cancelled = event.type === "cancelled";
  if (cancelled && !published && !failed) return "Cancelled before any pages finished.";
  if (!cancelled && !event.failed) return `${published} page${published === 1 ? "" : "s"} published`;
  const summary = `${published} published, ${failed} failed`;
  const warning = unsaved ? ` \xB7 ${unsaved} local record${unsaved === 1 ? "" : "s"} not saved` : "";
  return (cancelled ? "Cancelled \xB7 " : "") + summary + warning;
}

// src/ui/progress-modal.ts
var ProgressModal = class extends import_obsidian4.Modal {
  constructor(app, onCancel) {
    super(app);
    this.state = initialProgressState();
    this.cancel = createCancelHandler(onCancel);
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.addClass("confluence-progress");
    labelDialog(this, "Publishing to Confluence");
    this.statusEl = contentEl.createDiv({ cls: "confluence-progress-status", text: this.state.label });
    this.statusEl.setAttribute("role", "status");
    this.progressBar = contentEl.createEl("progress", { cls: "confluence-progress-bar" });
    this.progressBar.setAttribute("aria-label", "Pages processed");
    this.progressBar.style.width = "100%";
    this.logEl = contentEl.createDiv({ cls: "confluence-progress-log" });
    this.logEl.style.cssText = "max-height:40vh;overflow-y:auto;overflow-wrap:anywhere;margin-top:12px;font-size:var(--font-ui-small);user-select:text";
    const buttons = contentEl.createDiv({ cls: "modal-button-container" });
    this.actionBtn = buttons.createEl("button", { text: "Cancel" });
    this.actionBtn.addEventListener("click", () => {
      if (this.state.done) {
        this.close();
        return;
      }
      this.actionBtn.disabled = true;
      this.actionBtn.textContent = "Cancelling\u2026";
      this.statusEl.textContent = "Waiting for the current operation to stop\u2026";
      this.cancel();
    });
  }
  handleEvent(event) {
    if (this.state.done) return;
    const previous = this.state;
    this.state = reduceProgress(previous, event);
    this.appendEvent(event);
    if (this.state === previous) return;
    if (this.state.totalPages > 0) {
      this.progressBar.max = this.state.totalPages;
      this.progressBar.value = this.state.completedPages;
    }
    if (this.state.done) {
      this.titleEl.textContent = "Confluence publish results";
      this.progressBar.hidden = this.state.totalPages === 0;
      this.actionBtn.disabled = false;
      this.actionBtn.textContent = "Close";
      this.actionBtn.addClass("mod-cta");
      const error = this.logEl.querySelector(".confluence-log-error");
      if (error) error.scrollIntoView({ block: "nearest" });
    }
    if (!this.actionBtn.disabled) this.statusEl.textContent = this.state.label;
  }
  appendEvent(event) {
    if (event.type === "planned" || event.type === "cancelled" || event.type === "complete") return;
    const { logEl } = this;
    const atBottom = logEl.scrollHeight - logEl.clientHeight - logEl.scrollTop < 2;
    const line = logEl.createDiv({ cls: "confluence-log-line" });
    line.style.padding = "4px 0";
    switch (event.type) {
      case "page-created":
        line.textContent = `Placeholder created \xB7 ${event.title}`;
        break;
      case "attachment-created":
      case "attachment-updated":
        line.textContent = `Image uploaded \xB7 ${event.filename}`;
        break;
      case "page-updated":
        line.appendText("Published \xB7 ");
        line.createEl("a", { text: event.title, href: event.pageUrl, cls: "external-link" });
        break;
      case "failed":
        line.addClass("confluence-log-error");
        line.style.color = "var(--text-error)";
        const message = event.phase === "metadata-write" ? `Published to Confluence, but the local record could not be saved. ${event.error}` : event.error;
        line.textContent = event.title ? `${event.title}: ${message}` : message;
        break;
    }
    if (atBottom) logEl.scrollTop = logEl.scrollHeight;
  }
  onClose() {
    if (!this.state.done) this.cancel();
    this.contentEl.empty();
  }
};

// src/ui/overwrite-target-modal.ts
var import_obsidian5 = require("obsidian");
var OverwriteTargetModal = class extends import_obsidian5.Modal {
  constructor(app, notePath, destination, onSubmit) {
    super(app);
    this.notePath = notePath;
    this.destination = destination;
    this.onSubmit = onSubmit;
    this.lookup = new AbortController();
  }
  onOpen() {
    const { contentEl, destination } = this;
    contentEl.style.overflowWrap = "anywhere";
    const description = contentEl.createDiv({
      text: `Choose the page in ${destination.label || destination.spaceKey} (space ${destination.spaceKey}) to replace with ${this.notePath}. You can review the page before anything changes.`
    });
    labelDialog(this, "Overwrite existing page", description);
    const form = contentEl.createEl("form");
    form.style.marginTop = "16px";
    const label = form.createEl("label", { text: "Page URL or page ID" });
    const input = label.createEl("input", { type: "text" });
    input.style.cssText = "display:block;width:100%;margin-top:4px";
    input.autocomplete = "off";
    const error = form.createDiv();
    error.setAttribute("role", "alert");
    error.style.cssText = "margin-top:8px;color:var(--text-error);white-space:pre-line";
    const buttons = form.createDiv({ cls: "modal-button-container" });
    const cancel = buttons.createEl("button", { text: "Cancel", type: "button" });
    cancel.addEventListener("click", () => this.close());
    const review = buttons.createEl("button", { cls: "mod-cta", text: "Review", type: "submit" });
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (review.disabled) return;
      error.textContent = "";
      review.disabled = true;
      review.textContent = "Checking page\u2026";
      this.onSubmit(input.value, this.lookup.signal).catch((caught) => {
        error.textContent = caught instanceof Error ? caught.message : String(caught);
      }).finally(() => {
        review.disabled = false;
        review.textContent = "Review";
      });
    });
    input.focus();
  }
  onClose() {
    this.lookup.abort();
  }
};

// src/ui/publish-review-modal.ts
var import_obsidian6 = require("obsidian");
var PublishReviewModal = class extends import_obsidian6.Modal {
  constructor(app, review, onConfirm) {
    super(app);
    this.review = review;
    this.onConfirm = onConfirm;
  }
  onOpen() {
    var _a4;
    const { contentEl } = this;
    const { site, destination, files, options, canGoBack, overwrite } = this.review;
    contentEl.style.overflowWrap = "anywhere";
    const target = contentEl.createDiv();
    target.createEl("strong", { text: destination.label || destination.spaceKey });
    target.createDiv({ text: site, cls: "setting-item-description" });
    target.createDiv({
      text: overwrite ? `Space: ${destination.spaceKey}` : `Space: ${destination.spaceKey} \xB7 Destination parent ID: ${destination.parentPageId}`
    });
    if (overwrite) this.renderOverwrite(target, overwrite);
    labelDialog(this, overwrite ? "Review before overwriting" : "Review before publishing", target);
    const list = contentEl.createDiv({ cls: "confluence-review-list" });
    list.style.cssText = "margin-top:16px;max-height:40vh;overflow-y:auto";
    list.setAttribute("role", "list");
    list.setAttribute("aria-label", "Notes to publish");
    for (const file of files) {
      const row = list.createDiv({ text: file.path });
      row.setAttribute("role", "listitem");
      row.style.cssText = "padding:6px 0;border-top:1px solid var(--background-modifier-border)";
      if ((_a4 = options.outgoingChildPaths) == null ? void 0 : _a4.has(file.path)) {
        row.createDiv({ cls: "setting-item-description", text: `Child of ${options.mainPath}` });
      } else if (!overwrite && file.savedParentPageId) {
        row.createDiv({ cls: "setting-item-description", text: `Keeps parent page ID: ${file.savedParentPageId}` });
      }
    }
    const buttons = contentEl.createDiv({ cls: "modal-button-container" });
    const cancel = buttons.createEl("button", { text: canGoBack ? "Back" : "Cancel" });
    cancel.addEventListener("click", () => this.close());
    const publish = buttons.createEl("button", overwrite ? { cls: "mod-warning", text: "Overwrite page" } : { cls: "mod-cta", text: `Publish ${noteCount(files.length)}` });
    publish.addEventListener("click", () => {
      this.close();
      this.onConfirm();
    }, { once: true });
    cancel.focus();
  }
  renderOverwrite(target, overwrite) {
    const { title, pageId, pageUrl: pageUrl2, version } = overwrite;
    const page = target.createDiv();
    page.style.marginTop = "12px";
    page.appendText("Page to overwrite: ");
    page.createEl("a", { text: title, href: pageUrl2 });
    page.appendText(` (ID ${pageId}, version ${version})`);
    const warning = target.createDiv({
      text: "The note below replaces the entire page body. The page title is kept, and the current body stays available in the Confluence page history."
    });
    warning.style.color = "var(--text-error)";
  }
};

// node_modules/marked/lib/marked.esm.js
function ne() {
  return { async: false, breaks: false, extensions: null, gfm: true, hooks: null, pedantic: false, renderer: null, silent: false, tokenizer: null, walkTokens: null };
}
var E = ne();
function Se(a2) {
  E = a2;
}
var J = { exec: () => null };
function V(a2) {
  let e = [];
  return (t) => {
    let n = Math.max(0, Math.min(3, t - 1)), r = e[n];
    return r || (r = a2(n), e[n] = r), r;
  };
}
function g(a2, e = "") {
  let t = typeof a2 == "string" ? a2 : a2.source, n = { replace: (r, s) => {
    let i = typeof s == "string" ? s : s.source;
    return i = i.replace(O.caret, "$1"), t = t.replace(r, i), n;
  }, getRegex: () => new RegExp(t, e) };
  return n;
}
var _e = ((a2 = "") => {
  try {
    return !!new RegExp("(?<=1)(?<!1)" + a2);
  } catch (e) {
    return false;
  }
})();
var Ve = "^ *([^\\n ].*)\\n {0,3}((?:\\| *)?:?-+:? *(?:\\| *:?-+:? *)*(?:\\| *)?)";
var O = { codeRemoveIndent: /^(?: {0,3}\t| {1,4})/gm, listInterruptsParagraph: /^ {0,3}(?:[*+-]|0{0,8}1[.)])[ \t]+[^ \t\n]/, indentCodeCompensation: /^( {1,3})(?:`{3}|~{3})/, beginningSpace: /^[ \t]{1,3}/, endingHash: /#$/, startingSpaceChar: /^ /, endingSpaceChar: / $/, endingSpaceTabChar: /[ \t]$/, nonSpaceChar: /[^ ]/, newLineCharGlobal: /\n/g, tabCharGlobal: /\t/g, leadingSpaceTab: /^[ \t]+/, leadingSpaceTabGlobal: /^[ \t]+/gm, multipleSpaceGlobal: /\s+/g, multipleSpaceTabGlobal: /[ \t\r\n]+/g, blankLine: /^[ \t]*$/, doubleBlankLine: /\n[ \t]*\n[ \t]*$/, textIndentedContinuation: /^(?:\n(?: {4}| {0,3}\t)[ \t]*[^ \t\n][^\n]*)+/, blockquoteStart: /^ {0,3}>/, blockquoteSetextReplace: /\n {0,3}((?:=+|-+)[ \t]*)(?=\n|$)/g, blockquoteSetextReplace2: /^ {0,3}>[ \t]?/gm, blockquoteMarkerWhitespace: /^( {0,3}>)(\t[ \t]*)/gm, blockquoteFenceOpen: /^ {0,3}(`{3,}(?=[^`]*$)|~{3,})/, blockquoteFenceClose: /^ {0,3}(`{3,}|~{3,})[ \t]*$/, blockquoteListItemStart: /^ {0,3}(?:[*+-]|\d{1,9}[.)])(?:[ \t]|$)/, nestedBlockMarker: /^ {0,3}(?:(?:[*+-]|\d{1,9}[.)])(?: |$)|> ?)/, listSetextUnderline: /^ {0,3}(?:=+|-+)[ \t]*$/, setextContinuationIndent: /\n[ \t]+/g, listReplaceNesting: /^ {1,4}(?=( {4})*[^ ])/g, listIsTask: /^\[[ xX]\][ \t]+\S/, listReplaceTask: /^\[[ xX]\][ \t]+/, listTaskCheckbox: /\[[ xX]\]/, anyLine: /\n.*\n/, hrefBrackets: /^<(.*)>$/, tableHeader: new RegExp(Ve + "(?:\\n|$)"), tableDelimiter: /[:|]/, tableContent: /[^ \t\r\n]/, tableAlignChars: /^\||\| *$/g, tableRowBlankLine: /\n[ \t]*$/, tableAlignRight: /^ *-+: *$/, tableAlignCenter: /^ *:-+: *$/, tableAlignLeft: /^ *:-+ *$/, startATag: /^<a /i, endATag: /^<\/a>/i, startPreScriptTag: /^<(pre|code|kbd|script)(\s|>)/i, endPreScriptTag: /^<\/(pre|code|kbd|script)(\s|>)/i, startAngleBracket: /^</, endAngleBracket: />$/, pedanticHrefTitle: /^([^'"]*[^\s])\s+(['"])(.*)\2/, unicodeAlphaNumeric: /[\p{L}\p{N}]/u, numericCharacterReference: /&#(?:(\d{1,7})|[Xx]([A-Fa-f0-9]{1,6}));/, numericCharacterReferenceOrAmpersand: /&#(?:(\d{1,7})|[Xx]([A-Fa-f0-9]{1,6}));|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/g, escapeTest: /[&<>"']/, escapeReplace: /[&<>"']/g, escapeTestNoEncode: /[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/, escapeReplaceNoEncode: /[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/g, caret: /(^|[^\[])\^/g, percentDecode: /%25/g, findPipe: /\|/g, splitPipe: / \|/, slashPipe: /\\\|/g, carriageReturn: /\r\n|\r/g, spaceLine: /^ +$/gm, notSpaceStart: /^\S*/, endingNewline: /\n$/, listItemRegex: (a2) => new RegExp(`^( {0,3}${a2})((?:[	 ][^\\n]*)?(?:\\n|$))`), nextBulletRegex: V((a2) => new RegExp(`^ {0,${a2}}(?:[*+-]|\\d{1,9}[.)])((?:[ 	][^\\n]*)?(?:\\n|$))`)), hrRegex: V((a2) => new RegExp(`^ {0,${a2}}((?:-[ 	]*){3,}|(?:_[ 	]*){3,}|(?:\\*[ 	]*){3,})(?:\\n+|$)`)), fencesBeginRegex: V((a2) => new RegExp(`^ {0,${a2}}(?:\`{3,}(?=[^\`\\n]*(?:\\n|$))|~~~)`)), headingBeginRegex: V((a2) => new RegExp(`^ {0,${a2}}#{1,6}(?:[ \\t\\n]|$)`)), pedanticHeadingBeginRegex: V((a2) => new RegExp(`^ {0,${a2}}#`)), htmlBeginRegex: V((a2) => new RegExp(`^ {0,${a2}}(?:</?(?:${$e})(?:[ \\t]+|\\n|$|/?>)|<(?:(?:script|pre|style|textarea)(?:[\\s>]|$)|!--)|<\\?|<![A-Za-z]|<!\\[CDATA\\[)`, "i")), blockquoteBeginRegex: V((a2) => new RegExp(`^ {0,${a2}}>`)), nestedContainerMarkers: /^(?: {0,3}(?:(?:[*+-]|\d{1,9}[.)])[ \t]+|>[ \t]?))+/, listTextInterrupt: /^(?:[><]|#{1,6}(?:[ \t]|$)|```|~~~|(?:[*+-]|\d{1,9}[.)])(?:[ \t]|$)|(?:=+|-+)[ \t]*$|(?:[-*_][ \t]*){3,}$)|\|/ };
var Tt = /^(?:[ \t]*(?:\n|$))+/;
var wt = /^((?: {4}| {0,3}\t)[^\n]+(?:\n(?:[ \t]*(?:\n|$))*)?)+/;
var Pt = /^ {0,3}(`{3,}(?=[^`\n]*(?:\n|$))|~{3,})([^\n]*)(?:\n|$)(?:|([\s\S]*?)(?:\n|$))(?: {0,3}(?:(?=`)\1`*|(?=~)\1~*)[ \t]*(?=\n|$)|$)/;
var ce = /^ {0,3}((?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/;
var yt = /^ {0,3}(#{1,6})(?=[ \t\n]|$)(.*)(?:\n+|$)/;
var he = / {0,3}#{1,6}(?:[ \t\n]|$)/;
var Ce = / {0,3}(?:[*+-]|\d{1,9}[.)])/;
var $e = "address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|meta|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul";
var de = g(" {0,3}(?:</?(?:tag)(?:[ \\t]+|\\n|/?>)|<(?:(?:script|pre|style|textarea)(?:[\\s>]|$)|!--)|<\\?|<![A-Za-z]|<!\\[CDATA\\[)").replace("tag", $e).getRegex();
var Je = /^(?!bull |blockCode|fences|blockquote|heading|html|table)((?:.|\n(?![ \t]*\n|listInterrupt|fences|blockquote|heading|hr|html|table))+?)\n {0,3}(=+|-+)[ \t]*(?:\n+|$)/;
var Ye = (a2, e = O.listInterruptsParagraph) => g(Je).replace("listInterrupt", e).replace(/bull/g, Ce).replace(/blockCode/g, /(?: {4}| {0,3}\t)/).replace(/fences/g, / {0,3}(?:`{3,}(?=[^`\n]*(?:\n|$))|~{3,})/).replace(/blockquote/g, / {0,3}>/).replace(/heading/g, a2).replace(/hr/g, / {0,3}(?:(?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/).replace(/\|table/g, "").replace(/html/g, de).getRegex();
var Qe = Ye(he);
var Ue = g(Je).replace("listInterrupt", O.listInterruptsParagraph).replace(/bull/g, Ce).replace(/blockCode/g, /(?: {4}| {0,3}\t)/).replace(/fences/g, / {0,3}(?:`{3,}(?=[^`\n]*(?:\n|$))|~{3,})/).replace(/blockquote/g, / {0,3}>/).replace(/heading/g, he).replace(/hr/g, / {0,3}(?:(?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/).replace(/table/g, / {0,3}\|?(?:[:\- ]*\|)+[\:\- ]*\n/).replace(/html/g, de).getRegex();
var Le = /^([^\n]+(?:\n(?!hr|heading|lheading|blockquote|fences|list|html|table|[ \t]+\n)[^\n]+)*)/;
var St = /^[^\n]+/;
var Ae = /(?!\s*\])(?:\\[\s\S]|[^\[\]\\\n]|\n(?![ \t]*\n))+/;
var _t = g(/^ {0,3}\[(label)\]: *(?:\n[ \t]*)?([^<\s][^\s]*|<(?:\\.|[^\n<>\\])*>)(?:(?: +(?:\n[ \t]*)?| *\n[ \t]*)(title))? *(?:\n+|$)/).replace("label", Ae).replace("title", /(?:"(?:\\[^\n]|\\(?=\n)|[^"\\\n]|\n(?![ \t]*\n))*"|'(?:\\[^\n]|\\(?=\n)|[^'\\\n]|\n(?![ \t]*\n))*'|\((?:\\[^\n]|\\(?=\n)|[^()\\\n]|\n(?![ \t]*\n))*\))/).getRegex();
var It = g(/^(bull)([ \t][^\n]*?)?(?:\n|$)/).replace(/bull/g, Ce).getRegex();
var Ee = /<!--(?:-?>|[\s\S]*?(?:-->|$))/;
var Ct = g("^ {0,3}(?:<(script|pre|style|textarea)(?:[\\s>]|$)[\\s\\S]*?(?:</(?:script|pre|style|textarea)>[^\\n]*\\n*|$)|comment[^\\n]*(\\n+|$)|<(?=\\?)[\\s\\S]*?(?:\\?>[^\\n]*\\n*|$)|<![A-Z][\\s\\S]*?(?:>[^\\n]*\\n*|$)|<!\\[CDATA\\[[\\s\\S]*?(?:\\]\\]>[^\\n]*\\n*|$)|</?(tag)(?:[ \\t]+|\\n|/?>|$)[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|<(?!(?:script|pre|style|textarea)(?![a-z0-9-]))([a-z][a-z0-9-]*)(?:attribute)*?[ \\t]*/?>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|</[a-z][a-z0-9-]*[ \\t]*>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$))", "i").replace("comment", Ee).replace("tag", $e).replace("attribute", /[ \t]+[a-zA-Z:_][\w.:-]*(?:[ \t]*=[ \t]*"[^"\n]*"|[ \t]*=[ \t]*'[^'\n]*'|[ \t]*=[ \t]*[^\s"'=<>`]+)?/).getRegex();
var ze = (a2, e = he) => g(Le).replace("hr", ce).replace("heading", e).replace("|lheading", "").replace("|table", "").replace("blockquote", " {0,3}>").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*(?:\\n|$))|~~~)[^\\n]*(?:\\n|$)").replace("list", a2).replace("html", de).getRegex();
var $t = ze(O.listInterruptsParagraph);
var Me = / {0,3}(?:[*+-]|\d{1,9}[.)])(?:[ \t]|\n|$)/;
var Lt = ze(Me);
var Ke = / {0,3}> ?(?:(?!blank)(paragraph)|[^\n]*)(?:\n|$)/;
var et = (a2) => g(/^(first)(?:next)*/).replace("first", g(Ke).replace("blank", /[ \t]*(?:\n|$)| {4}/).getRegex()).replace("next", g(Ke).replace("blank", /[ \t]*(?:\n|$)/).getRegex()).replace(/paragraph/g, a2).getRegex();
var At = et(Lt);
var Be = { blockquote: At, code: wt, def: _t, fences: Pt, heading: yt, hr: ce, html: Ct, lheading: Qe, lheadingAfterDef: g(Qe).replace("(?: {4}| {0,3}\\t)|", "").getRegex(), list: It, newline: Tt, paragraph: $t, table: J, text: St };
var Et = g(Ve + "(?:\\n((?:(?! *\\n|hr|heading|blockquote|code|fences|list|html).*(?:\\n|$))*)\\n*|$)").replace("hr", ce).replace("heading", he).replace("blockquote", " {0,3}>").replace("code", "(?: {4}| {0,3}	)[^\\n]").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*(?:\\n|$))|~~~)[^\\n]*(?:\\n|$)").replace("list", Me).replace("html", de).getRegex();
var zt = { ...Be, lheading: Ue, lheadingAfterDef: g(Ue).replace("(?: {4}| {0,3}\\t)|", "").getRegex(), table: Et, paragraph: g(Le).replace("hr", ce).replace("heading", he).replace("|lheading", "").replace("table", O.tableHeader).replace("blockquote", " {0,3}>").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*(?:\\n|$))|~~~)[^\\n]*(?:\\n|$)").replace("list", O.listInterruptsParagraph).replace("html", de).getRegex() };
var tt = / {0,3}#{1,6}(?:\s|$)/;
var Mt = Ye(tt, /bull /);
var Bt = { ...Be, blockquote: et(ze(Me, tt)), html: g(`^ *(?:comment(?: *\\n|\\s*$)|<(tag)[\\s\\S]+?</\\1>(?: *\\n{2,}|\\s*$)|<tag(?:"[^"]*"|'[^']*'|\\s[^'"/>\\s]*)*?/?>(?: *\\n{2,}|\\s*$))`).replace("comment", Ee).replace(/tag/g, "(?!(?:a|em|strong|small|s|cite|q|dfn|abbr|data|time|code|var|samp|kbd|sub|sup|i|b|u|mark|ruby|rt|rp|bdi|bdo|span|br|wbr|ins|del|img)\\b)\\w+(?!:|[^\\w\\s@]*@)\\b").getRegex(), def: /^ *\[([^\]]+)\]: *<?([^\s>]+)>?(?: +(["(][^\n]+[")]))? *(?:\n+|$)/, heading: /^(#{1,6})(.*)(?:\n+|$)/, fences: J, lheading: /^(.+?)\n {0,3}(=+|-+) *(?:\n+|$)/, paragraph: g(Le).replace("hr", ce).replace("heading", ` *#{1,6} *[^
]`).replace("|table", "").replace("blockquote", " {0,3}>").replace("|fences", "").replace("|list", "").replace("|html", "").replace("lheading", Mt).getRegex() };
var Dt = /^\\([!"#$%&'()*+,\-./:;<=>?@\[\]\\^_`{|}~])/;
var qt = /^(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/;
var nt = /^( {2,}|\\)\n(?!\s*$)[ \t]*/;
var Ht = /^(`+|[^`])(?:(?= {2,}\n)|[\s\S]*?(?:(?=[\\<!\[`*_]|\b_|$)|[^ ](?= {2,}\n)))/;
var W = /[\p{P}\p{S}]/u;
var re = /[\s\p{P}\p{S}]/u;
var se = /[^\s\p{P}\p{S}]/u;
var jt = g(/^((?![*_])punctSpace)/, "u").replace(/punctSpace/g, re).getRegex();
var Nt = /[\p{Pi}\p{Ps}"']/u;
var rt = /(?!~)[\p{P}\p{S}]/u;
var Zt = /(?!~)[\s\p{P}\p{S}]/u;
var vt = /(?:[^\s\p{P}\p{S}]|~)/u;
var Wt = g(/link|precode-code|html/, "g").replace("link", /\[(?:[^\[\]`]|(?<a>`+)[^`]+\k<a>(?!`))*?\]\((?:\\[\s\S]|[^\\\(\)]|\((?:\\[\s\S]|[^\\\(\)])*\))*\)/).replace("precode-", _e ? "(?<!`)()" : "(^^|[^`])").replace("code", /(?<b>`+)[^`]+\k<b>(?!`)/).replace("html", /<(?! )(?:[^<>]*?>|(?=[^<>]*<))/).getRegex();
var st = /^(?:\*+(?:((?!\*)punct)|([^\s*]))?)|^_+(?:((?!_)punct)|([^\s_]))?/;
var Ft = g(st, "u").replace(/punct/g, W).getRegex();
var Gt = g(st, "u").replace(/punct/g, rt).getRegex();
var Qt = /^(?:\*+(?:((?!\*)(?!openQuote)punct)|([^\s*]))?)|^_+(?:((?!_)(?!openQuote)punct)|([^\s_]))?/;
var Ut = g(Qt, "u").replace(/openQuote/g, Nt).replace(/punct/g, W).getRegex();
var it = "^[^_*]*?__[^_*]*?\\*[^_*]*?(?=__)|[^*]+(?=[^*])|(?!\\*)punct(\\*+)(?=[\\s]|$)|notPunctSpace(\\*+)(?!\\*)(?=punctSpace|$)|(?!\\*)punctSpace(\\*+)(?=notPunctSpace)|[\\s](\\*+)(?!\\*)(?=punct)|(?!\\*)punct(\\*+)(?!\\*)(?=punct)|notPunctSpace(\\*+)(?=notPunctSpace)";
var Kt = g(it, "gu").replace(/notPunctSpace/g, se).replace(/punctSpace/g, re).replace(/punct/g, W).getRegex();
var Xt = g(it, "gu").replace(/\(\?=\[\\s\]\|\$\)/g, "(?=~*(?:[\\s]|$))").replace(/\(\?=punctSpace\|\$\)/g, "(?=~*(?:punctSpace|$))").replace(/\(\?=notPunctSpace\)/g, `(?=~*${se.source})`).replace(/\(\?=punct\)/g, "(?=~*punct)").replace(/notPunctSpace/g, vt).replace(/punctSpace/g, Zt).replace(/punct/g, rt).getRegex();
var Vt = "^[^_*]*?__[^_*]*?\\*[^_*]*?(?=__)|[^*]+(?=[^*])|(?!\\*)punct(\\*+)(?=[\\s]|$)|notPunctSpace(\\*+)(?!\\*)(?=punctSpace|$)|(?!\\*)[\\s](\\*+)(?=notPunctSpace)|[\\s](\\*+)(?!\\*)(?=punct)|(?!\\*)punct(\\*+)(?!\\*)(?=punct)|(?:(?!\\*)punct|notPunctSpace)(\\*+)(?!\\*)(?=notPunctSpace)";
var Jt = g(Vt, "gu").replace(/notPunctSpace/g, se).replace(/punctSpace/g, re).replace(/punct/g, W).getRegex();
var Yt = g("^[^_*]*?\\*\\*[^_*]*?_[^_*]*?(?=\\*\\*)|[^_]+(?=[^_])|(?!_)punct(_+)(?=[\\s]|$)|notPunctSpace(_+)(?!_)(?=punctSpace|$)|(?!_)punctSpace(_+)(?=notPunctSpace)|[\\s](_+)(?!_)(?=punct)|(?!_)punct(_+)(?!_)(?=punct)", "gu").replace(/notPunctSpace/g, se).replace(/punctSpace/g, re).replace(/punct/g, W).getRegex();
var en = "^[^_*]*?\\*\\*[^_*]*?_[^_*]*?(?=\\*\\*)|[^_]+(?=[^_])|(?!_)punct(_+)(?=[\\s]|$)|notPunctSpace(_+)(?!_)(?=punctSpace|$)|(?!_)[\\s](_+)(?=notPunctSpace)|[\\s](_+)(?!_)(?=punct)|(?!_)punct(_+)(?!_)(?=punct)|(?:(?!_)punct|notPunctSpace)(_+)(?!_)(?=notPunctSpace)";
var tn = g(en, "gu").replace(/notPunctSpace/g, se).replace(/punctSpace/g, re).replace(/punct/g, W).getRegex();
var nn = g(/^~~?(?:((?!~)punct)|[^\s~])/, "u").replace(/punct/g, W).getRegex();
var rn = "^[^~]+(?=[^~])|(?!~)punct(~~?)(?=[\\s]|$)|notPunctSpace(~~?)(?!~)(?=punctSpace|$)|(?!~)punctSpace(~~?)(?=notPunctSpace)|[\\s](~~?)(?!~)(?=punct)|(?!~)punct(~~?)(?!~)(?=punct)|notPunctSpace(~~?)(?=notPunctSpace)";
var sn = g(rn, "gu").replace(/notPunctSpace/g, se).replace(/punctSpace/g, re).replace(/punct/g, W).getRegex();
var on = /\\([!"#$%&'()*+,\-./:;<=>?@\[\]\\^_`{|}~])/g;
var an = g(/(`+)(?:[^`]|[^`][\s\S]*?[^`])\1(?!`)|`+|\\(punct)/, "gu").replace(/punct/g, W).getRegex();
var ln = g(/^<(scheme:[^ \x00-\x1f<>]*|email)>/).replace("scheme", /[a-zA-Z][a-zA-Z0-9+.-]{1,31}/).replace("email", /[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+(@)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+(?![-_])/).getRegex();
var un = g(Ee).replace("(?:-->|$)", "-->").getRegex();
var pn = g("^comment|^</[a-zA-Z][a-zA-Z0-9-]*\\s*>|^<[a-zA-Z][a-zA-Z0-9-]*(?:attribute)*?\\s*/?>|^<\\?[\\s\\S]*?\\?>|^<![a-zA-Z]+\\s[\\s\\S]*?>|^<!\\[CDATA\\[[\\s\\S]*?\\]\\]>").replace("comment", un).replace("attribute", /\s+[a-zA-Z:_][\w.:-]*(?:\s*=\s*"[^"]*"|\s*=\s*'[^']*'|\s*=\s*[^\s"'=<>`]+)?/).getRegex();
var ot = /\[(?:\\[\s\S]|[^\[\]\\])*\]/;
var ke = g(/(?:\[(?:brackets|\\[\s\S]|[^\[\]\\])*\]|\\[\s\S]|`+(?!`)[^`]*?`+(?!`)|``+(?=\])|[^\[\]\\`])*?/).replace("brackets", ot).getRegex();
var xe = /\\[^ \t\n\x00-\x1f]|\\(?=[ \t\n])|[^ \t\n\x00-\x1f\\()]/;
var cn = g(/\((?:char)*\)/).replace("char", xe).getRegex();
var hn = g(/\((?:char|p1)*\)/).replace("char", xe).replace("p1", cn).getRegex();
var dn = g(/\((?:char|p2)*\)/).replace("char", xe).replace("p2", hn).getRegex();
var gn = g(/(?!<)(?:char|p3)+/).replace("char", xe).replace("p3", dn).getRegex();
var fn = g(/^!?\[(label)\]\([ \t\n]*(href)(?:(?:[ \t]+(?:\n[ \t]*)?|\n[ \t]*)(title))?[ \t\n]*\)/).replace("label", ke).replace("href", g(/<(?:\\.|[^\n<>\\])*>|bareHref|(?=\))/).replace("bareHref", gn).getRegex()).replace("title", /"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\((?:\\[\s\S]|[^()\\])*\)/).getRegex();
var kn = g(/^!?\[(label)\]\[(ref)\]/).replace("label", ke).replace("ref", Ae).getRegex();
var xn = g(/^!?\[(ref)\](?:\[\])?/).replace("ref", Ae).getRegex();
var Xe = /(?!\s*\])(?:\\[\s\S]|[^\[\]\\]){1,999}/;
var mn = g(/(?:[^\[\]\\`]*(?:\[(?:brackets|\\[\s\S]|[^\[\]\\])*\]|\\[\s\S]|`+(?!`)[^`]*?`+(?!`)|``+(?=\]))){0,999}?[^\[\]\\`]*?/).replace("brackets", ot).getRegex();
var bn = g("reflink|nolink(?!\\()", "g").replace("reflink", g(/^!?\[(label)\]\[(ref)\]/).replace("label", mn).replace("ref", Xe).getRegex()).replace("nolink", g(/^!?\[(ref)\](?:\[\])?/).replace("ref", Xe).getRegex()).getRegex();
var De = /[hH][tT][tT][pP][sS]?|[fF][tT][pP]/;
var at = /[a-zA-Z0-9-_]+(?:\.[a-zA-Z0-9-_]*[a-zA-Z0-9])+(?![\w-])/;
var lt = g(/[A-Za-z0-9._+-]+@domain/).replace("domain", at).getRegex();
var Rn = g(/(?:mailto:email|xmpp:email(?:\/[A-Za-z0-9@.]+)?)/).replace(/email/g, lt).getRegex();
var qe = { _backpedal: J, anyPunctuation: on, anyPunctuationOutsideCode: an, autolink: ln, blockSkip: Wt, br: nt, code: qt, del: J, delLDelim: J, delRDelim: J, emStrongLDelim: Ft, emStrongRDelimAst: Kt, emStrongRDelimUnd: Yt, escape: Dt, link: fn, nolink: xn, punctuation: jt, reflink: kn, reflinkSearch: bn, tag: pn, text: Ht, url: J };
var On = { ...qe, emStrongLDelim: Ut, emStrongRDelimAst: Jt, emStrongRDelimUnd: tn, link: g(/^!?\[(label)\]\((.*?)\)/).replace("label", ke).getRegex(), reflink: g(/^!?\[(label)\]\s*\[([^\]]*)\]/).replace("label", ke).getRegex() };
function ut(a2) {
  return g(/^(?:emailHead[^a-zA-Z0-9](?=emailProtocol)|(`+|~+|[^`~])(?:(?=[`~])|(?= {2,}\n)|emailAhead[\s\S]*?(?:(?=[\\<!\[`*~_]|\b_|protocolStart(?:protocol):\/\/|wwwStart|$)|[^ ](?= {2,}\n)|[^a-zA-Z0-9](?=emailProtocol)emailTail)))/).replace("emailHead", a2 ? /[A-Za-z0-9.+-]+(?=@)|/ : "").replace("emailAhead", a2 ? /(?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)|/ : "").replace("emailTail", a2 ? /|[^a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-](?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)/ : "").replace("protocolStart", _e ? "(?<![a-zA-Z])" : "").replace("protocol", De).replace(/emailProtocol/g, /(?:mailto|xmpp):/).replace("wwwStart", _e ? "(?<![^\\s*_~(])www\\." : "www\\.").getRegex();
}
function pt(a2) {
  return g(a2).replace("\\b_", "\\b_| {2,}\\n").replace(/\{2,\}/g, "*").getRegex();
}
var pe = { ...qe, emStrongRDelimAst: Xt, emStrongLDelim: Gt, delLDelim: nn, delRDelim: sn, url: g(/^emailProtocol|^((?:protocol):\/\/|www\.)(?:[a-zA-Z0-9\-]+\.?)+[^\s<]*|^email/).replace("emailProtocol", Rn).replace("protocol", De).replace("email", g(lt).replace("@", "(@)").getRegex()).getRegex(), _backpedal: /(?:[^?!.,:;*_'"~()&]+|\([^)]*\)|&(?![a-zA-Z0-9]+;$)|[?!.,:;*_'"~)]+(?!$))+/, del: /^(~~?)(?=[^\s~])((?:\\[\s\S]|[^\\])*?(?:\\[\s\S]|[^\s~\\]))\1(?=[^~]|$)/, text: ut(true) };
var ct = { ...pe, br: g(nt).replace("{2,}", "*").getRegex(), text: pt(pe.text) };
var Ie = { bare: g(/(^|[^A-Za-z0-9._+-])[A-Za-z0-9._+-]+(?=@domain)/, "g").replace("domain", at).getRegex(), urlStart: g(/^(?:(?:protocol):\/\/|www\.[a-zA-Z0-9-]|(?:mailto|xmpp):)/).replace("protocol", De).getRegex(), text: ut(false) };
var Tn = { ...Ie, text: pt(Ie.text) };
function ht(a2) {
  if (a2.url === pe.url) {
    if (a2.text === pe.text) return Ie;
    if (a2.text === ct.text) return Tn;
  }
}
var ge = { normal: Be, gfm: zt, pedantic: Bt };
var ie = { normal: qe, gfm: pe, breaks: ct, pedantic: On };
var wn = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
var dt = (a2) => wn[a2];
function S(a2, e) {
  if (e) {
    if (O.escapeTest.test(a2)) return a2.replace(O.escapeReplace, dt);
  } else if (O.escapeTestNoEncode.test(a2)) return a2.replace(O.escapeReplaceNoEncode, dt);
  return a2;
}
function ft(a2) {
  return O.numericCharacterReference.test(a2) ? a2.replace(O.numericCharacterReferenceOrAmpersand, (e, t, n) => {
    if (t === void 0 && n === void 0) return "&amp;";
    let r = t === void 0 ? Number.parseInt(n, 16) : Number.parseInt(t, 10);
    return r === 0 || r > 1114111 || r >= 55296 && r <= 57343 ? "\uFFFD" : r === 38 ? "&amp;" : String.fromCodePoint(r);
  }) : a2;
}
function He(a2) {
  try {
    a2 = encodeURI(a2).replace(O.percentDecode, "%");
  } catch (e) {
    return null;
  }
  return a2;
}
function me(a2, e) {
  let n = a2.replace(O.findPipe, (r, s, i) => {
    let o = false, l = s;
    for (; --l >= 0 && i[l] === "\\"; ) o = !o;
    return o ? "|" : " |";
  }).split(O.splitPipe);
  if (O.tableContent.test(n[0]) || n.shift(), n.length > 0 && !O.tableContent.test(n[n.length - 1]) && n.pop(), e) if (n.length > e) n.splice(e);
  else for (; n.length < e; ) n.push("");
  for (let r = 0; r < n.length; r++) {
    let s = n[r], i = s.search(O.tableContent);
    if (i === -1) {
      n[r] = "";
      continue;
    }
    let o = s.length;
    for (; !O.tableContent.test(s[o - 1]); ) o--;
    n[r] = s.slice(i, o).replace(O.slashPipe, "|");
  }
  return n;
}
function H(a2, e, t) {
  let n = a2.length;
  if (n === 0) return "";
  let r = 0;
  for (; r < n; ) {
    let s = a2.charAt(n - r - 1);
    if (s === e && !t) r++;
    else if (s !== e && t) r++;
    else break;
  }
  return a2.slice(0, n - r);
}
function be(a2) {
  let e = a2.length;
  for (; e > 0; ) {
    let t = a2.charCodeAt(e - 1);
    if (t !== 32 && t !== 9 && t !== 10) break;
    e--;
  }
  return a2.slice(0, e);
}
function je(a2) {
  let e = a2.split(`
`), t = e.length - 1;
  for (; t >= 0 && O.blankLine.test(e[t]); ) t--;
  return e.length - t <= 2 ? a2 : e.slice(0, t + 1).join(`
`);
}
function ae(a2, e = false) {
  let t = e ? O.multipleSpaceGlobal : O.multipleSpaceTabGlobal;
  return a2.trim().replace(t, " ").toLowerCase().toUpperCase().toLowerCase();
}
function Ne(a2, e) {
  if (a2.indexOf(e[0]) === -1 && a2.indexOf(e[1]) === -1) return -1;
  let t = 0;
  for (let n = 0; n < a2.length; n++) if (a2[n] === "\\") n++;
  else if (a2[n] === e[0]) t++;
  else if (a2[n] === e[1] && (t--, t < 0)) return n;
  return t > 0 ? -2 : -1;
}
var oe = /* @__PURE__ */ new WeakMap();
function Ze(a2) {
  let e = { "*": -1, _: -1 }, t = -1, n = a2.length;
  for (let r = 0; r < n; r++) {
    let s = a2[r];
    if (s !== "*" && s !== "_" && s !== "~") continue;
    let i = r === 0 ? `
` : a2[r - 1], o = r + 1;
    for (; o < n && a2[o] === s; ) o++;
    i !== " " && i !== "	" && i !== `
` && i !== "\r" && i !== "\f" && (s === "~" ? t = r : e[s] = r), r = o - 1;
  }
  return { maskedSrc: a2, lastPossibleEmStrongCloserIndex: e, lastPossibleDelCloserIndex: t };
}
function kt(a2, e) {
  let t = Ze(e), n = oe.get(a2);
  n ? n.push(t) : oe.set(a2, [t]);
}
function xt(a2) {
  let e = oe.get(a2);
  e && (e.pop(), e.length === 0 && oe.delete(a2));
}
function Re(a2, e, t) {
  var _a4;
  let n = (_a4 = oe.get(a2)) == null ? void 0 : _a4.at(-1);
  return n && n.maskedSrc === e ? n.lastPossibleEmStrongCloserIndex[t] : Ze(e).lastPossibleEmStrongCloserIndex[t];
}
function Oe(a2, e) {
  var _a4;
  let t = (_a4 = oe.get(a2)) == null ? void 0 : _a4.at(-1);
  return t && t.maskedSrc === e ? t.lastPossibleDelCloserIndex : Ze(e).lastPossibleDelCloserIndex;
}
function Y(a2, e = 0) {
  let t = e, n = "";
  for (let r of a2) if (r === "	") {
    let s = 4 - t % 4;
    n += " ".repeat(s), t += s;
  } else n += r, t++;
  return n;
}
function mt(a2) {
  let e, t = false;
  return a2.map((n) => {
    var _a4, _b, _c;
    if (t) return n;
    let { depth: r, expanded: s, keptIndent: i, content: o } = Pn(n, (_a4 = e == null ? void 0 : e.depth) != null ? _a4 : 1 / 0);
    if ((e == null ? void 0 : e.depth) !== r && (e = void 0), e) {
      let c = (_b = O.blockquoteFenceClose.exec(o)) == null ? void 0 : _b[1];
      return !c || c[0] !== e.marker[0] || c.length < e.marker.length ? i : (e = void 0, s);
    }
    if (t = O.blockquoteListItemStart.test(o), t) return n;
    let l = (_c = O.blockquoteFenceOpen.exec(o)) == null ? void 0 : _c[1];
    return l && (e = { marker: l, depth: r }), s;
  }).join(`
`);
}
function Pn(a2, e) {
  let t = 0, n = 0, r = 0, s = 0, i = "";
  for (; r < e; ) {
    let p = t, u = n;
    for (; a2[p] === " " || a2[p] === "	"; ) u += gt(a2[p], u), p++;
    if (a2[p] !== ">" || u - s > 3) break;
    i += " ".repeat(u - n) + ">", r++, t = p + 1, n = u + 1, s = a2[t] === " " || a2[t] === "	" ? n + 1 : n;
  }
  if (r === 0) return { depth: r, expanded: a2, keptIndent: a2, content: a2 };
  let o = "", l = "";
  for (; (a2[t] === " " || a2[t] === "	") && n < s + 4; ) {
    let p = gt(a2[t], n);
    o += " ".repeat(p), l += n < s && p > 1 ? " ".repeat(p) : a2[t], n += p, t++;
  }
  let c = a2.slice(t);
  return { depth: r, expanded: i + o + c, keptIndent: i + l + c, content: " ".repeat(Math.max(0, n - s)) + c };
}
function gt(a2, e) {
  return a2 === "	" ? 4 - e % 4 : 1;
}
function yn(a2, e) {
  let t = "";
  for (let n = 0; n < a2.length; n++) {
    if (a2[n] === "`") {
      let r = e.inline.code.exec(a2.slice(n));
      if (r) {
        t += r[0], n += r[0].length - 1;
        continue;
      }
    }
    if (a2[n] === "\\" && (a2[n + 1] === "[" || a2[n + 1] === "]")) {
      t += a2[n + 1], n++;
      continue;
    }
    t += a2[n];
  }
  return t;
}
function bt(a2, e, t, n, r) {
  let s = e.href, i = e.title || null, o = yn(a2[1], r), l = a2[0].charAt(0) === "!", c = n.state.inLink, p = n.state.linkEmitted, u = n.state.inRawBlock;
  n.state.inLink = true, n.state.linkEmitted = false;
  let x = n.inlineTokens(a2[1]), b = n.state.linkEmitted;
  if (n.state.linkEmitted = p, n.state.inLink = c, !l) {
    if (b) {
      n.state.inRawBlock = u;
      return;
    }
    n.state.linkEmitted = true;
  }
  return { type: l ? "image" : "link", raw: t, href: s, title: i, text: o, tokens: x };
}
function Sn(a2, e, t, n) {
  let r = t.other.indentCodeCompensation.exec(a2);
  if (r === null) return e;
  let s = r[1].length;
  return e.split(`
`).map((i) => {
    let o = t.other.beginningSpace.exec(i);
    if (o === null) return i;
    let [l] = o, c = l.indexOf("	");
    if (c !== -1 && c < s) {
      if (n) return " ".repeat(4 - s) + i.slice(c + 1);
      if (a2[s] === "~") return i;
    }
    return i.slice(Math.min(l.length, s));
  }).join(`
`);
}
function _n(a2, e, t) {
  var _a4, _b;
  if (a2 === "?") return a2;
  if (a2) {
    let r = t.other.blockquoteFenceClose.exec(e);
    return r && r[1][0] === a2[0] && r[1].length >= a2.length ? "" : a2;
  }
  let n = 0;
  for (; n < 3 && e[n] === " "; ) n++;
  return e[n] === "<" || t.other.blockquoteStart.test(e) || t.other.blockquoteListItemStart.test(e) ? "?" : e[n] !== "`" && e[n] !== "~" ? "" : (_b = (_a4 = t.other.blockquoteFenceOpen.exec(e)) == null ? void 0 : _a4[1]) != null ? _b : "";
}
function Rt(a2, e, t) {
  let n = a2, r;
  for (; !e.test(n) && (r = t.other.nestedBlockMarker.exec(n)); ) n = n.slice(r[0].length);
  return n;
}
function Ot(a2, e, t, n) {
  if (!e.includes("<")) return false;
  for (let r = 0; r < e.length; r++) {
    if (e[r] === "\\") {
      r++;
      continue;
    }
    if (e[r] === "`") {
      let o = n.inline.code.exec(e.slice(r));
      if (o) {
        r += o[0].length - 1;
        continue;
      }
    }
    if (e[r] !== "<") continue;
    let s = a2.slice(t + r), i = n.inline.tag.exec(s) || n.inline.autolink.exec(s);
    if (i) {
      if (i[0].length > e.length - r) return true;
      r += i[0].length - 1;
    }
  }
  return false;
}
var L = class {
  constructor(e) {
    __publicField(this, "options");
    __publicField(this, "rules");
    __publicField(this, "lexer");
    this.options = e || E;
  }
  space(e) {
    let t = this.rules.block.newline.exec(e);
    if (t && t[0].length > 0) return { type: "space", raw: t[0] };
  }
  code(e) {
    var _a4, _b;
    if (!this.options.pedantic && ((_b = (_a4 = this.lexer) == null ? void 0 : _a4.state.lastToken) == null ? void 0 : _b.type) === "def") return;
    let t = this.rules.block.code.exec(e);
    if (t) {
      let n = this.options.pedantic ? t[0] : je(t[0]), r = n.replace(this.rules.other.codeRemoveIndent, "");
      return { type: "code", raw: n, codeBlockStyle: "indented", text: r };
    }
  }
  fences(e) {
    let t = this.rules.block.fences.exec(e);
    if (t) {
      let n = t[0], r = Sn(n, t[3] || "", this.rules, this.lexer.state.top && !this.lexer.state.inBlockquote);
      t[3] !== void 0 && (r === "" || r.endsWith(`
`)) && (r += `
`);
      let s = t[2];
      if (s) {
        let i = 0, o = s.length;
        for (; i < o && (s[i] === " " || s[i] === "	"); ) i++;
        for (; o > i && (s[o - 1] === " " || s[o - 1] === "	"); ) o--;
        s = s.slice(i, o).replace(this.rules.inline.anyPunctuation, "$1");
      }
      return { type: "code", raw: n, lang: s, text: r };
    }
  }
  heading(e) {
    let t = this.rules.block.heading.exec(e);
    if (t) {
      let n = t[2].trim();
      if (this.rules.other.endingHash.test(n)) {
        let r = H(n, "#");
        (this.options.pedantic || !r || this.rules.other.endingSpaceTabChar.test(r)) && (n = r.trim());
      }
      return { type: "heading", raw: H(t[0], `
`), depth: t[1].length, text: n, tokens: this.lexer.inline(n) };
    }
  }
  hr(e) {
    let t = this.rules.block.hr.exec(e);
    if (t) return { type: "hr", raw: H(t[0], `
`) };
  }
  blockquote(e) {
    let t = this.rules.block.blockquote.exec(e);
    if (t) {
      let n = H(t[0], `
`).split(`
`), r = "", s = "", i = [];
      for (; n.length > 0; ) {
        let o = false, l = [], c;
        for (c = 0; c < n.length; c++) if (this.rules.other.blockquoteStart.test(n[c])) l.push(n[c]), o = true;
        else if (!o) l.push(n[c]);
        else break;
        n = n.slice(c);
        let p = l.join(`
`), x = (this.lexer.state.top && !this.lexer.state.inBlockquote && p.includes("	") ? mt(l) : p).replace(this.rules.other.blockquoteMarkerWhitespace, (m, w, T) => T.startsWith(" ") ? w + " " + T.slice(1) : w + Y(T, w.length)).replace(this.rules.other.blockquoteSetextReplace, `
    $1`).replace(this.rules.other.blockquoteSetextReplace2, "");
        r = r ? `${r}
${p}` : p, s = s ? `${s}
${x}` : x;
        let b = this.lexer.state.top, f = this.lexer.state.inBlockquote, k = this.lexer.state.lastToken;
        if (this.lexer.state.top = true, this.lexer.state.inBlockquote = true, this.lexer.blockTokens(x, i, true), this.lexer.state.top = b, this.lexer.state.inBlockquote = f, n.length === 0) break;
        let h = i.length - 1;
        for (; !this.options.pedantic && h >= 0 && i[h].type === "space"; ) h--;
        let R = i[h], d = i.slice(h + 1).map((m) => m.raw).join("");
        if ((R == null ? void 0 : R.type) === "code" || (R == null ? void 0 : R.type) === "heading" || (R == null ? void 0 : R.type) === "hr" || (R == null ? void 0 : R.type) === "html" || (R == null ? void 0 : R.type) === "table") break;
        if ((R == null ? void 0 : R.type) === "blockquote") {
          let m = R, w = n.join(`
`), T = m.raw + d + `
` + w.replace(this.rules.other.blockquoteSetextReplace2, "");
          this.lexer.state.inBlockquote = true, this.lexer.state.lastToken = i[h - 1];
          let z = this.blockquote(T);
          this.lexer.state.inBlockquote = f, this.lexer.state.lastToken = k, i.splice(h, i.length - h, z);
          let M = T.slice(z.raw.length), A = M.startsWith(`
`) ? M.slice(1) : M, $ = A ? A.split(`
`).length : 0, q = $ ? n.slice(0, -$) : n;
          if (q.length > 0 && (r = `${r}
${q.join(`
`)}`), s = s.substring(0, s.length - d.length - m.text.length) + z.text, n = n.slice(q.length), n.length > 0 && this.rules.other.blockquoteStart.test(n[0])) continue;
          break;
        } else if ((R == null ? void 0 : R.type) === "list") {
          let m = R, w = ($) => ($.includes("	") ? $.replace(this.rules.other.blockquoteMarkerWhitespace, (le, G, C) => C.startsWith(" ") ? G + " " + C.slice(1) : G + Y(C, G.length)) : $).replace(this.rules.other.blockquoteSetextReplace2, ""), T = m.raw + d + `
` + w(n.join(`
`));
          this.lexer.state.inBlockquote = true, this.lexer.state.lastToken = i[h - 1];
          let z = this.list(T);
          this.lexer.state.top = b, this.lexer.state.inBlockquote = f, this.lexer.state.lastToken = k, i.splice(h, i.length - h, z);
          let M = m.raw.length + d.length, A = z.raw.length > M ? T.slice(M + 1, z.raw.length).split(`
`).length : 0;
          if (A > 0) {
            let $ = n.slice(0, A).join(`
`);
            r = `${r}
${$}`, s = `${s}
${w($)}`;
          }
          if (n = n.slice(A), n.length > 0 && !this.rules.other.blockquoteStart.test(n[0])) break;
          continue;
        }
      }
      return { type: "blockquote", raw: r, tokens: i, text: s };
    }
  }
  list(e) {
    var _a4;
    let t = this.rules.block.list.exec(e);
    if (t) {
      if (!this.options.pedantic && ((_a4 = this.lexer.state.lastToken) == null ? void 0 : _a4.type) === "text" && !this.rules.other.listInterruptsParagraph.test(e)) return;
      let n = e, r = () => n.length - e.length, s = t[1].trim(), i = s.length > 1, o = { type: "list", raw: "", ordered: i, start: i ? +s.slice(0, -1) : "", loose: false, items: [] };
      s = i ? `\\d{1,9}\\${s.slice(-1)}` : `\\${s}`, this.options.pedantic && (s = i ? s : "[*+-]");
      let l = this.rules.other.listItemRegex(s), c = false;
      for (; e; ) {
        let b = false, f = "";
        if (!(t = l.exec(e)) || this.rules.block.hr.test(e)) break;
        let k = r();
        e = e.substring(t[0].length);
        let h = t[2].split(`
`, 1)[0], R = t[1].length, d = this.options.pedantic ? Y(h, R) : h.replace(this.rules.other.leadingSpaceTab, (M) => Y(M, R)), m = e.split(`
`, 1)[0], w = this.rules.other.blankLine.test(d), T = 0;
        if (this.options.pedantic ? (T = 2, f = d.replace(this.rules.other.leadingSpaceTab, "")) : w ? T = R + 1 : (T = d.search(this.rules.other.nonSpaceChar), T = T > 4 ? 1 : T, f = d.slice(T), d = f, T += R), w && this.rules.other.blankLine.test(m)) {
          do
            e = e.substring(m.length + 1), m = e.split(`
`, 1)[0];
          while (e && this.rules.other.blankLine.test(m));
          b = true;
        }
        if (!b) {
          let M = this.rules.other.nextBulletRegex(T), A = this.rules.other.hrRegex(T), $ = this.rules.other.fencesBeginRegex(T), q = this.options.pedantic ? this.rules.other.pedanticHeadingBeginRegex(T) : this.rules.other.headingBeginRegex(T), le = this.rules.other.htmlBeginRegex(T), G = this.rules.other.blockquoteBeginRegex(T), C = false, D = this.options.pedantic ? -2 : -1, Q = 0, U = 0, K = "", Te = 0;
          for (; e; ) {
            let Fe = e.split(`
`, 1)[0], N;
            if (m = Fe, this.options.pedantic ? (m = m.replace(this.rules.other.listReplaceNesting, "  "), N = m) : N = m.replace(this.rules.other.leadingSpaceTab, (Z) => Y(Z)), $.test(m) || q.test(m) || le.test(m) || G.test(m) || M.test(m) || A.test(m)) break;
            if (N.search(this.rules.other.nonSpaceChar) >= T || this.rules.other.blankLine.test(m)) f += `
` + N.slice(T), C = false;
            else {
              if (w) break;
              if (!this.options.pedantic && !C && K !== "?") {
                for (let y of f.slice(Te).split(`
`)) K = _n(K, y, this.rules);
                if (Te = f.length + 1, K && K !== "?") break;
              }
              if (D > -2 && U <= f.length) {
                for (let y of f.slice(U).split(`
`)) {
                  let te = y.search(this.rules.other.nonSpaceChar);
                  if (D >= 0 && te >= 0 && (te >= D + 4 || !this.rules.other.listTextInterrupt.test(y.slice(te)))) continue;
                  D = -1;
                  let v = y.includes("	") ? y : Rt(y, A, this.rules), ue = v.search(this.rules.other.nonSpaceChar);
                  if (ue < 0 || ue > 3) continue;
                  let ye = v.slice(ue);
                  if (!this.rules.other.listTextInterrupt.test(ye)) D = y.length - ye.length, Q = v === y ? D + 4 : 0;
                  else if ("`~<".includes(ye[0])) {
                    D = -2;
                    break;
                  }
                }
                U = f.length + 1;
              }
              let Z = d;
              if (!this.options.pedantic && !f.includes(`
`) && !d.includes("	") && (Z = Rt(d, A, this.rules), this.rules.other.blankLine.test(Z))) break;
              let we = !C && Z.replace(this.rules.other.tabCharGlobal, "    ").search(this.rules.other.nonSpaceChar) >= 4;
              if (!C) {
                if (we && D < 0 || $.test(Z) || q.test(Z) || le.test(Z) || A.test(Z)) break;
                if (!this.options.pedantic) {
                  let y = d.replace(this.rules.other.nestedContainerMarkers, "");
                  if (this.rules.block.fences.test(y) || this.rules.block.heading.test(y) || this.rules.block.hr.test(y)) break;
                }
              }
              let Ge = !this.options.pedantic && this.rules.other.listSetextUnderline.test(m) && (we || C || !m.includes("	") && this.rules.block.lheading.test(`${d}
${m}`)) ? " ".repeat(we ? Q : D >= 0 && !Q ? 0 : 4) + m.trimStart() : m, Pe = !this.options.pedantic && !C && N.startsWith("    ") ? this.rules.block.list.exec(d) : null;
              if (Pe == null ? void 0 : Pe[2]) {
                let y = Pe[1].length, te = Pe[2].replace(this.rules.other.leadingSpaceTab, (ue) => Y(ue, y)), v = te.search(this.rules.other.nonSpaceChar);
                v > 0 && v <= 4 && !this.rules.other.nestedBlockMarker.test(te.slice(v)) && N.search(this.rules.other.nonSpaceChar) >= y + v && this.rules.other.listInterruptsParagraph.test(N.slice(y + v)) && (Ge = `    ${N}`);
              }
              f += `
` + Ge, U = f.length + 1, Te = U, C = true;
            }
            w = this.rules.other.blankLine.test(m), e = e.substring(Fe.length + 1), d = N.slice(T);
          }
        }
        let z = n.slice(k, r());
        o.loose || (c ? o.loose = true : this.rules.other.doubleBlankLine.test(z) && (c = true)), o.items.push({ type: "list_item", raw: z, task: !!this.options.gfm && this.rules.other.listIsTask.test(f), loose: false, text: f, tokens: [] });
      }
      let p = o.items.at(-1);
      if (p) p.raw = be(p.raw), p.text = be(p.text);
      else return;
      o.raw = be(n.slice(0, r()));
      let u = [], x = this.lexer.state.top;
      for (let b of o.items) if (this.lexer.state.top = false, u.push(this.lexer.inlineQueue.length), b.tokens = this.lexer.blockTokens(b.text, []), !o.loose) {
        let f = b.tokens.filter((h) => h.type === "space"), k = f.length > 0 && f.some((h) => this.rules.other.anyLine.test(h.raw));
        o.loose = k;
      }
      this.lexer.state.top = x;
      for (let b = 0; b < o.items.length; b++) {
        let f = o.items[b], k = f.tokens[0];
        if (f.task && ((k == null ? void 0 : k.type) === "text" || (k == null ? void 0 : k.type) === "paragraph")) {
          f.text = f.text.replace(this.rules.other.listReplaceTask, ""), k.raw = k.raw.replace(this.rules.other.listReplaceTask, ""), k.text = k.text.replace(this.rules.other.listReplaceTask, "");
          let h = this.lexer.inlineQueue;
          for (let d = u[b]; d < h.length; d++) if (h[d].tokens === k.tokens) {
            h[d].src = h[d].src.replace(this.rules.other.listReplaceTask, "");
            break;
          }
          let R = this.rules.other.listTaskCheckbox.exec(f.raw);
          if (R) {
            let d = { type: "checkbox", raw: R[0] + " ", checked: R[0] !== "[ ]" };
            f.checked = d.checked, o.loose ? k.tokens ? (k.raw = d.raw + k.raw, k.text = d.raw + k.text, k.tokens.unshift(d)) : f.tokens.unshift({ type: "paragraph", raw: d.raw, text: d.raw, tokens: [d] }) : f.tokens.unshift(d);
          }
        } else f.task && (f.task = false);
      }
      if (o.loose) for (let b of o.items) {
        b.loose = true;
        for (let f of b.tokens) f.type === "text" && (f.type = "paragraph");
      }
      return o;
    }
  }
  html(e) {
    var _a4;
    let t = this.rules.block.html.exec(e);
    if (t) {
      let n = (_a4 = this.lexer.state.lastToken) == null ? void 0 : _a4.type;
      if (!this.options.pedantic && (n === "paragraph" || n === "text") && !this.rules.other.htmlBeginRegex(4).test(e)) return;
      let r = je(t[0]);
      return { type: "html", block: true, raw: r, pre: t[1] === "pre" || t[1] === "script" || t[1] === "style", text: r };
    }
  }
  def(e) {
    let t = this.rules.block.def.exec(e);
    if (t) {
      if (!this.rules.other.startAngleBracket.test(t[2]) && Ne(t[2], "()") !== -1) return;
      let n = ae(t[1], this.options.pedantic), r = t[2] ? t[2].replace(this.rules.other.hrefBrackets, "$1").replace(this.rules.inline.anyPunctuation, "$1") : "", s = t[3] ? t[3].substring(1, t[3].length - 1).replace(this.rules.inline.anyPunctuation, "$1") : t[3];
      return { type: "def", tag: n, raw: H(t[0], `
`), href: r, title: s };
    }
  }
  table(e) {
    var _a4;
    let t, n;
    if (this.options.gfm && !this.options.pedantic) {
      let o = this.rules.other.tableHeader.exec(e);
      if (!o || !this.rules.other.tableDelimiter.test(o[2]) || (t = me(o[1]), n = o[2].replace(this.rules.other.tableAlignChars, "").split("|"), t.length !== n.length)) return;
    }
    let r = this.rules.block.table.exec(e);
    if (!r || !this.rules.other.tableDelimiter.test(r[2])) return;
    t != null ? t : t = me(r[1]), n != null ? n : n = r[2].replace(this.rules.other.tableAlignChars, "").split("|");
    let s = this.rules.other.tableContent.test((_a4 = r[3]) != null ? _a4 : "") ? r[3].replace(this.rules.other.tableRowBlankLine, "").split(`
`) : [], i = { type: "table", raw: H(r[0], `
`), header: [], align: [], rows: [] };
    if (t.length === n.length) {
      for (let o of n) this.rules.other.tableAlignRight.test(o) ? i.align.push("right") : this.rules.other.tableAlignCenter.test(o) ? i.align.push("center") : this.rules.other.tableAlignLeft.test(o) ? i.align.push("left") : i.align.push(null);
      for (let o = 0; o < t.length; o++) i.header.push({ text: t[o], tokens: this.lexer.inline(t[o]), header: true, align: i.align[o] });
      for (let o of s) i.rows.push(me(o, i.header.length).map((l, c) => ({ text: l, tokens: this.lexer.inline(l), header: false, align: i.align[c] })));
      return i;
    }
  }
  lheading(e) {
    var _a4, _b;
    let n = (!this.options.pedantic && ((_b = (_a4 = this.lexer) == null ? void 0 : _a4.state.lastToken) == null ? void 0 : _b.type) === "def" ? this.rules.block.lheadingAfterDef : this.rules.block.lheading).exec(e);
    if (n) {
      let r = n[1].trim();
      return !this.options.pedantic && r.includes(`
`) && (r = r.replace(this.rules.other.setextContinuationIndent, `
`)), { type: "heading", raw: H(n[0], `
`), depth: n[2].charAt(0) === "=" ? 1 : 2, text: r, tokens: this.lexer.inline(r) };
    }
  }
  paragraph(e) {
    let t = this.rules.block.paragraph.exec(e);
    if (t) {
      let n = t[1].charAt(t[1].length - 1) === `
` ? t[1].slice(0, -1) : t[1], r = n.indexOf(`
`) === -1 && n.charCodeAt(0) > 32 ? n : n.replace(this.rules.other.leadingSpaceTabGlobal, "");
      return { type: "paragraph", raw: t[0], text: r, tokens: this.lexer.inline(r) };
    }
  }
  text(e) {
    let t = this.rules.block.text.exec(e);
    if (t) {
      let n = t[0], r = t[0], s = this.rules.other.textIndentedContinuation.exec(e.slice(n.length));
      return s && (n += s[0], r += s[0].replace(this.rules.other.codeRemoveIndent, "")), { type: "text", raw: n, text: r, tokens: this.lexer.inline(r) };
    }
  }
  escape(e) {
    if (e.charCodeAt(0) !== 92) return;
    let t = this.rules.inline.escape.exec(e);
    if (t) return { type: "escape", raw: t[0], text: t[1] };
  }
  tag(e) {
    if (e.charCodeAt(0) !== 60) return;
    let t = this.rules.inline.tag.exec(e);
    if (t) return !this.lexer.state.inLink && this.rules.other.startATag.test(t[0]) ? this.lexer.state.inLink = true : this.lexer.state.inLink && this.rules.other.endATag.test(t[0]) && (this.lexer.state.inLink = false), !this.lexer.state.inRawBlock && this.rules.other.startPreScriptTag.test(t[0]) ? this.lexer.state.inRawBlock = true : this.lexer.state.inRawBlock && this.rules.other.endPreScriptTag.test(t[0]) && (this.lexer.state.inRawBlock = false), { type: "html", raw: t[0], inLink: this.lexer.state.inLink, inRawBlock: this.lexer.state.inRawBlock, block: false, text: t[0] };
  }
  link(e) {
    if (this.lexer.state.linkParenPossible === false) return;
    let t = e.charCodeAt(0);
    if (t !== 91 && t !== 33) return;
    let n = this.rules.inline.link.exec(e);
    if (n) {
      let r = n[0].charAt(0) === "!" ? 2 : 1;
      if (!this.options.pedantic && Ot(e, n[1], r, this.rules)) return;
      let s = n[2].trim();
      if (!this.options.pedantic && this.rules.other.startAngleBracket.test(s)) {
        if (!this.rules.other.endAngleBracket.test(s)) return;
        let c = H(s.slice(0, -1), "\\");
        if ((s.length - c.length) % 2 === 0) return;
      } else {
        let c = Ne(n[2], "()");
        if (c === -2) return;
        if (c > -1) {
          let u = (n[0].charAt(0) === "!" ? 5 : 4) + n[1].length + c;
          n[2] = n[2].substring(0, c), n[0] = n[0].substring(0, u).trim(), n[3] = "";
        }
      }
      let i = H(n[0].slice(0, -1), "\\");
      if ((n[0].length - i.length) % 2 === 0) return;
      let o = n[2], l = "";
      if (this.options.pedantic) {
        let c = this.rules.other.pedanticHrefTitle.exec(o);
        c && (o = c[1], l = c[3]);
      } else l = n[3] ? n[3].slice(1, -1) : "";
      return this.options.pedantic && (o = o.trim()), this.rules.other.startAngleBracket.test(o) && (this.options.pedantic && !this.rules.other.endAngleBracket.test(s) ? o = o.slice(1) : o = o.slice(1, -1)), bt(n, { href: o && o.replace(this.rules.inline.anyPunctuation, "$1"), title: l && l.replace(this.rules.inline.anyPunctuation, "$1") }, n[0], this.lexer, this.rules);
    }
  }
  reflink(e, t) {
    let n = e.charCodeAt(0);
    if (n !== 91 && n !== 33) return;
    let r;
    if ((r = this.rules.inline.reflink.exec(e)) || (r = this.rules.inline.nolink.exec(e))) {
      let s = r[0].charAt(0) === "!" ? 2 : 1;
      if (!this.options.pedantic && Ot(e, r[1], s, this.rules)) return;
      let i = t[ae(r[2] || r[1], this.options.pedantic)];
      if (!i) {
        let o = r[0].charAt(0);
        return { type: "text", raw: o, text: o };
      }
      return bt(r, i, r[0], this.lexer, this.rules);
    }
  }
  emStrong(e, t, n = "") {
    var _a4;
    let r = this.rules.inline.emStrongLDelim.exec(e);
    if (!r || !r[1] && !r[2] && !r[3] && !r[4]) return;
    let s = r[0][0], i = n === s, o = t.length - e.length, l = o;
    for (; !this.options.pedantic && l > 0 && t[l - 1] === s; ) l--;
    let c = (_a4 = [...t.slice(Math.max(0, l - 2), l)].at(-1)) != null ? _a4 : "", p = c === "*" || c === "_" || this.rules.inline.punctuation.test(c);
    l < o && (n = c);
    let u = l < o ? p : n === "*" || n === "_" || this.rules.inline.punctuation.test(n);
    if (r[4] && this.rules.other.unicodeAlphaNumeric.test(n)) return;
    let x = r[1] || r[3] || "";
    if (!x || !n || u) {
      let b = [...r[0]].length - 1, f, k, h = b, R = 0, d = 0, m = 0, w = 0, T = s === "*" ? "_" : "*", z = o - l + b, M = !this.options.pedantic && !!c.trim() && (!!x || s === "*" && !p);
      if (s !== "*" && s !== "_") return;
      let A = s === "*" ? this.rules.inline.emStrongRDelimAst : this.rules.inline.emStrongRDelimUnd, $ = Re(this, t, s), q = t.length - e.length + b;
      if ($ < q) return;
      t = t.slice(-1 * e.length + b);
      let le = $ - q;
      for (A.lastIndex = 0; (r = A.exec(t)) !== null && !(r.index > le); ) {
        if (f = r[1] || r[2] || r[3] || r[4] || r[5] || r[6], !f) continue;
        k = [...f].length;
        let G = k > h - b, C = k <= d && !!((m + k) % 3 || !(m % 3 || k % 3));
        if (C) {
          for (; w < r.index && t[w] !== T; ) w++;
          C = w >= r.index;
        }
        if (r[3] || r[4]) {
          h += k;
          continue;
        } else if ((r[5] || r[6] || M && G) && z % 3 && !((z + k) % 3)) {
          if (i && (r[5] || r[6])) break;
          C ? (R -= k, d -= k) : (R += k, !this.options.pedantic && (r[5] || r[6]) && (d += k, m = k));
          continue;
        }
        if (C && h <= k) break;
        if (h -= k, G && (d = 0), h > 0) continue;
        k = Math.min(k, k + h + R);
        let D = [...r[0]][0].length, Q = e.slice(0, b + r.index + D + k);
        if (Math.min(b, k) % 2) {
          let K = Q.slice(1, -1);
          return { type: "em", raw: Q, text: K, tokens: this.lexer.inlineTokens(K) };
        }
        let U = Q.slice(2, -2);
        return { type: "strong", raw: Q, text: U, tokens: this.lexer.inlineTokens(U) };
      }
    }
  }
  codespan(e) {
    if (e.charCodeAt(0) !== 96) return;
    let t = this.rules.inline.code.exec(e);
    if (t) {
      let n = t[2].replace(this.rules.other.newLineCharGlobal, " "), r = this.rules.other.nonSpaceChar.test(n), s = this.rules.other.startingSpaceChar.test(n) && this.rules.other.endingSpaceChar.test(n);
      return r && s && (n = n.substring(1, n.length - 1)), { type: "codespan", raw: t[0], text: n };
    }
  }
  br(e) {
    let t = e.charCodeAt(0);
    if (t !== 32 && t !== 92 && t !== 10) return;
    let n = this.rules.inline.br.exec(e);
    if (n) return { type: "br", raw: n[0] };
  }
  del(e, t, n = "") {
    if (e.charCodeAt(0) !== 126) return;
    let r = this.rules.inline.delLDelim.exec(e);
    if (!r) return;
    if (!(r[1] || "") || !n || this.rules.inline.punctuation.test(n)) {
      let i = [...r[0]].length - 1, o, l, c = i, p = this.rules.inline.delRDelim, u = Oe(this, t), x = t.length - e.length + i;
      if (u < x) return;
      t = t.slice(-1 * e.length + i);
      let b = u - x;
      for (p.lastIndex = 0; (r = p.exec(t)) !== null && !(r.index > b); ) {
        if (o = r[1] || r[2] || r[3] || r[4] || r[5] || r[6], !o || (l = [...o].length, l !== i)) continue;
        if (r[3] || r[4]) {
          c += l;
          continue;
        }
        if (c -= l, c > 0) continue;
        l = Math.min(l, l + c);
        let f = [...r[0]][0].length, k = e.slice(0, i + r.index + f + l), h = k.slice(i, -i);
        return { type: "del", raw: k, text: h, tokens: this.lexer.inlineTokens(h) };
      }
    }
  }
  autolink(e) {
    if (e.charCodeAt(0) !== 60) return;
    let t = this.rules.inline.autolink.exec(e);
    if (t) {
      let n, r;
      return t[2] === "@" ? (n = t[1], r = "mailto:" + n) : (n = t[1], r = n), { type: "link", raw: t[0], text: n, href: r, autolink: true, tokens: [{ type: "text", raw: n, text: n }] };
    }
  }
  url(e) {
    var _a4, _b;
    let t;
    if (t = this.rules.inline.url.exec(e)) {
      let n, r;
      if (t[2] === "@") n = t[0], r = "mailto:" + n;
      else {
        let s;
        do
          s = t[0], t[0] = (_b = (_a4 = this.rules.inline._backpedal.exec(t[0])) == null ? void 0 : _a4[0]) != null ? _b : "";
        while (s !== t[0]);
        n = t[0], t[1] === "www." ? r = "http://" + t[0] : r = t[0];
      }
      return { type: "link", raw: t[0], text: n, href: r, autolink: true, tokens: [{ type: "text", raw: n, text: n }] };
    }
  }
  inlineText(e) {
    return ve(e, this.rules.inline.text, this.lexer.state.inRawBlock);
  }
};
function ve(a2, e, t) {
  let n = e.exec(a2);
  if (n) return { type: "text", raw: n[0], text: t ? n[0] : ft(n[0]), escaped: t };
}
var _a_instances, e_fn, t_fn, n_fn, s_fn, i_fn, r_fn, _a;
var _ = (_a = class {
  constructor(e) {
    __privateAdd(this, _a_instances);
    __publicField(this, "tokens");
    __publicField(this, "options");
    __publicField(this, "state");
    __publicField(this, "inlineQueue");
    __publicField(this, "tokenizer");
    this.tokens = [], this.tokens.links = /* @__PURE__ */ Object.create(null), this.options = e || E, this.options.tokenizer = this.options.tokenizer || new L(), this.tokenizer = this.options.tokenizer, this.tokenizer.options = this.options, this.tokenizer.lexer = this, this.inlineQueue = [], this.state = { inLink: false, inRawBlock: false, linkEmitted: false, linkParenPossible: true, top: true, inBlockquote: false };
    let t = { other: O, block: ge.normal, inline: ie.normal };
    this.options.pedantic ? (t.block = ge.pedantic, t.inline = ie.pedantic) : this.options.gfm && (t.block = ge.gfm, this.options.breaks ? t.inline = ie.breaks : t.inline = ie.gfm), this.tokenizer.rules = t;
  }
  static get rules() {
    return { block: ge, inline: ie };
  }
  static lex(e, t) {
    return new _a(t).lex(e);
  }
  static lexInline(e, t) {
    let n = new _a(t);
    return e.includes("\r") && (e = e.replace(O.carriageReturn, `
`)), n.inlineTokens(e);
  }
  lex(e) {
    e = e.replace(O.carriageReturn, `
`), this.blockTokens(e, this.tokens);
    for (let t = 0; t < this.inlineQueue.length; t++) {
      let n = this.inlineQueue[t];
      this.state.inRawBlock = false, this.inlineTokens(n.src, n.tokens);
    }
    return this.inlineQueue = [], this.tokens;
  }
  blockTokens(e, t = [], n = false) {
    var _a4, _b, _c;
    this.tokenizer.lexer = this;
    let r = this.state.lastToken;
    this.options.pedantic && (e = e.replace(O.tabCharGlobal, "    ").replace(O.spaceLine, ""));
    let s = 1 / 0, i, o = this.options.gfm && !this.options.pedantic && this.tokenizer.paragraph === L.prototype.paragraph;
    for (; e; ) {
      if (e.length < s) s = e.length;
      else {
        __privateMethod(this, _a_instances, r_fn).call(this, e.charCodeAt(0));
        break;
      }
      this.state.lastToken = t.at(-1);
      let l;
      if ((_b = (_a4 = this.options.extensions) == null ? void 0 : _a4.block) == null ? void 0 : _b.some((p) => (l = p.call({ lexer: this }, e, t)) ? (e = e.substring(l.raw.length), t.push(l), true) : false)) continue;
      if (l = this.tokenizer.space(e)) {
        e = e.substring(l.raw.length);
        let p = t.at(-1);
        l.raw.length === 1 && p !== void 0 ? p.raw += `
` : t.push(l);
        continue;
      }
      if (l = this.tokenizer.code(e)) {
        e = e.substring(l.raw.length);
        let p = t.at(-1);
        (p == null ? void 0 : p.type) === "paragraph" || (p == null ? void 0 : p.type) === "text" ? (p.raw += (p.raw.endsWith(`
`) ? "" : `
`) + l.raw, p.text += `
` + l.text, this.inlineQueue.at(-1).src = p.text) : t.push(l);
        continue;
      }
      if (l = this.tokenizer.fences(e)) {
        e = e.substring(l.raw.length), t.push(l);
        continue;
      }
      if (l = this.tokenizer.heading(e)) {
        e = e.substring(l.raw.length), t.push(l);
        continue;
      }
      if (l = this.tokenizer.hr(e)) {
        e = e.substring(l.raw.length), t.push(l);
        continue;
      }
      if (l = this.tokenizer.blockquote(e)) {
        e = e.substring(l.raw.length), t.push(l);
        continue;
      }
      if (l = this.tokenizer.list(e)) {
        e = e.substring(l.raw.length), t.push(l);
        continue;
      }
      if (l = this.tokenizer.html(e)) {
        e = e.substring(l.raw.length), t.push(l);
        continue;
      }
      if (l = this.tokenizer.def(e)) {
        e = e.substring(l.raw.length);
        let p = t.at(-1);
        (p == null ? void 0 : p.type) === "paragraph" || (p == null ? void 0 : p.type) === "text" ? (p.raw += (p.raw.endsWith(`
`) ? "" : `
`) + l.raw, p.text += `
` + l.raw, this.inlineQueue.at(-1).src = p.text) : (this.tokens.links[l.tag] || (this.tokens.links[l.tag] = { href: l.href, title: l.title }), t.push(l));
        continue;
      }
      if (l = this.tokenizer.table(e)) {
        e = e.substring(l.raw.length), t.push(l);
        continue;
      }
      if (l = this.tokenizer.lheading(e)) {
        e = e.substring(l.raw.length), t.push(l);
        continue;
      }
      let c = e;
      if ((_c = this.options.extensions) == null ? void 0 : _c.startBlock) {
        let p = 1 / 0, u = e.slice(1), x;
        this.options.extensions.startBlock.forEach((b) => {
          x = b.call({ lexer: this }, u), typeof x == "number" && x >= 0 && (p = Math.min(p, x));
        }), p < 1 / 0 && p >= 0 && (c = e.substring(0, p + 1));
      }
      if (this.state.top && (l = this.tokenizer.paragraph(c))) {
        let p = t.at(-1);
        (n || p === i && o) && (p == null ? void 0 : p.type) === "paragraph" ? (p.raw += (p.raw.endsWith(`
`) ? "" : `
`) + l.raw, p.text += `
` + l.text, this.inlineQueue.pop(), this.inlineQueue.at(-1).src = p.text, i = p) : (t.push(l), i = l), n = c.length !== e.length, e = e.substring(l.raw.length);
        continue;
      }
      if (l = this.tokenizer.text(e)) {
        e = e.substring(l.raw.length);
        let p = t.at(-1);
        (p == null ? void 0 : p.type) === "text" ? (p.raw += (p.raw.endsWith(`
`) ? "" : `
`) + l.raw, p.text += `
` + l.text, this.inlineQueue.pop(), this.inlineQueue.at(-1).src = p.text) : t.push(l);
        continue;
      }
      if (e) {
        __privateMethod(this, _a_instances, r_fn).call(this, e.charCodeAt(0));
        break;
      }
    }
    return this.state.top = true, this.state.lastToken = r, t;
  }
  inline(e, t = []) {
    return this.inlineQueue.push({ src: e, tokens: t }), t;
  }
  inlineTokens(e, t = []) {
    this.tokenizer.lexer = this;
    let n = this.state.linkParenPossible;
    this.state.linkParenPossible = e.includes(")");
    try {
      return __privateMethod(this, _a_instances, t_fn).call(this, e, t);
    } finally {
      this.state.linkParenPossible = n;
    }
  }
}, _a_instances = new WeakSet(), e_fn = function(e) {
  if (!e.includes("[")) return false;
  let t = this.tokenizer.rules.inline.link;
  for (let n of e.matchAll(this.tokenizer.rules.inline.blockSkip)) if (t.test(n[0]) && e.charAt(n.index - 1) !== "!") return true;
  for (let n of e.matchAll(this.tokenizer.rules.inline.reflinkSearch)) {
    let r = n[0], s = r.lastIndexOf("[");
    if (!(r.charAt(0) === "!" || !Object.hasOwn(this.tokens.links, ae(r.slice(s + 1, -1), this.options.pedantic))) && !(s > 1 && __privateMethod(this, _a_instances, e_fn).call(this, r.slice(1, s - 1)))) return true;
  }
  return false;
}, t_fn = function(e, t) {
  var _a4;
  let n = e.includes("*") || e.includes("_") || e.includes("~"), r = n || ((_a4 = this.options.hooks) == null ? void 0 : _a4.emStrongMask) || this.tokenizer.emStrong !== L.prototype.emStrong || this.tokenizer.del !== L.prototype.del ? __privateMethod(this, _a_instances, i_fn).call(this, e) : e;
  if (!n) return __privateMethod(this, _a_instances, n_fn).call(this, e, r, t);
  kt(this.tokenizer, r);
  try {
    return __privateMethod(this, _a_instances, n_fn).call(this, e, r, t);
  } finally {
    xt(this.tokenizer);
  }
}, n_fn = function(e, t, n) {
  var _a4, _b, _c;
  let r = this.tokenizer.url === L.prototype.url && this.tokenizer.inlineText === L.prototype.inlineText && ht(this.tokenizer.rules.inline), s = e.length, i = r && e.includes("@") ? e.matchAll(r.bare) : void 0, o = i == null ? void 0 : i.next().value, l = false, c = "", p = 1 / 0;
  for (; e; ) {
    if (e.length < p) p = e.length;
    else {
      __privateMethod(this, _a_instances, r_fn).call(this, e.charCodeAt(0));
      break;
    }
    l || (c = ""), l = false;
    let u;
    if ((_b = (_a4 = this.options.extensions) == null ? void 0 : _a4.inline) == null ? void 0 : _b.some((h) => (u = h.call({ lexer: this }, e, n)) ? (e = e.substring(u.raw.length), n.push(u), true) : false)) continue;
    if (u = this.tokenizer.escape(e)) {
      e = e.substring(u.raw.length), n.push(u);
      continue;
    }
    if (u = this.tokenizer.tag(e)) {
      e = e.substring(u.raw.length), n.push(u);
      continue;
    }
    if (u = this.tokenizer.link(e)) {
      e = e.substring(u.raw.length), n.push(u);
      continue;
    }
    if (u = this.tokenizer.reflink(e, this.tokens.links)) {
      e = e.substring(u.raw.length);
      let h = n.at(-1);
      u.type === "text" && (h == null ? void 0 : h.type) === "text" ? (h.raw += u.raw, h.text += u.text) : n.push(u);
      continue;
    }
    let x = e[0];
    if (x === "*" || x === "_") {
      let h = t.length - e.length;
      if (Re(this.tokenizer, t, x) <= h) {
        let d = 1;
        for (; d < e.length && e.charCodeAt(d) === x.charCodeAt(0); ) d++;
        let m = e.substring(0, d), w = n.at(-1);
        (w == null ? void 0 : w.type) === "text" && !!w.escaped === this.state.inRawBlock ? (w.raw += m, w.text += m) : n.push({ type: "text", raw: m, text: m, escaped: this.state.inRawBlock }), e = e.substring(d), c = x, l = true;
        continue;
      }
    } else if (x === "~") {
      let h = t.length - e.length;
      if (Oe(this.tokenizer, t) <= h) {
        let d = 1;
        for (; d < e.length && e.charCodeAt(d) === 126; ) d++;
        let m = e.substring(0, d), w = n.at(-1);
        (w == null ? void 0 : w.type) === "text" && !!w.escaped === this.state.inRawBlock ? (w.raw += m, w.text += m) : n.push({ type: "text", raw: m, text: m, escaped: this.state.inRawBlock }), e = e.substring(d), c = x, l = true;
        continue;
      }
    }
    if (u = this.tokenizer.emStrong(e, t, c)) {
      e = e.substring(u.raw.length), n.push(u);
      continue;
    }
    if (u = this.tokenizer.codespan(e)) {
      e = e.substring(u.raw.length), n.push(u);
      continue;
    }
    if (u = this.tokenizer.br(e)) {
      e = e.substring(u.raw.length), n.push(u);
      continue;
    }
    if (u = this.tokenizer.del(e, t, c)) {
      e = e.substring(u.raw.length), n.push(u);
      continue;
    }
    if (u = this.tokenizer.autolink(e)) {
      e = e.substring(u.raw.length), n.push(u);
      continue;
    }
    let b = 1 / 0, f = 1 / 0;
    if (i && !this.state.inLink) {
      let h = s - e.length;
      for (; o && o.index + o[0].length <= h; ) o = i.next().value;
      o && (b = o.index + o[1].length - h, f = o.index + o[0].length - h);
    }
    if (!this.state.inLink && (!r || b <= 0 || r.urlStart.test(e)) && (u = this.tokenizer.url(e))) {
      e = e.substring(u.raw.length), n.push(u);
      continue;
    }
    let k = e;
    if ((_c = this.options.extensions) == null ? void 0 : _c.startInline) {
      let h = 1 / 0, R = e.slice(1), d;
      this.options.extensions.startInline.forEach((m) => {
        d = m.call({ lexer: this }, R), typeof d == "number" && d >= 0 && (h = Math.min(h, d));
      }), h < 1 / 0 && h >= 0 && (k = e.substring(0, h + 1));
    }
    if (b > 0 && f < k.length && (k = k.slice(0, b)), u = r ? ve(k, r.text, this.state.inRawBlock) : this.tokenizer.inlineText(k), u) {
      if (e = e.substring(u.raw.length), u.raw.slice(-1) !== "_") {
        let R = u.raw, d = R.charCodeAt(R.length - 1);
        c = d >= 56320 && d <= 57343 && R.length >= 2 && R.charCodeAt(R.length - 2) >= 55296 && R.charCodeAt(R.length - 2) <= 56319 ? R.slice(-2) : R.slice(-1);
      }
      l = true;
      let h = n.at(-1);
      (h == null ? void 0 : h.type) === "text" ? (h.raw += u.raw, h.text += u.text) : n.push(u);
      continue;
    }
    if (e) {
      __privateMethod(this, _a_instances, r_fn).call(this, e.charCodeAt(0));
      break;
    }
  }
  return n;
}, s_fn = function(e, t) {
  let { blockSkip: n, tag: r, autolink: s } = this.tokenizer.rules.inline, i = "", o = 0, l, c = t.lastIndexOf(">"), p;
  for (n.lastIndex = 0; l = n.exec(e); ) {
    let u = l.index + (l[2] ? l[2].length : 0), x = l.index + l[0].length;
    if (e.charAt(u) === "<") {
      if (l[0] === "<" && (p != null ? p : p = [t.lastIndexOf("-->"), t.lastIndexOf("?>"), t.lastIndexOf("]]>")]), u > c || p && l[0] === "<" && (t.startsWith("<!--", u) && p[0] < u || t.startsWith("<?", u) && p[1] < u || t.startsWith("<![CDATA[", u) && p[2] < u)) {
        n.lastIndex = u + 1;
        continue;
      }
      let b = t.slice(u), f = r.exec(b) || s.exec(b);
      if (!f) {
        n.lastIndex = u + 1;
        continue;
      }
      x = u + f[0].length, n.lastIndex = x;
    }
    i += e.slice(o, u) + "[" + "a".repeat(x - u - 2) + "]", o = x;
  }
  return i + e.slice(o);
}, i_fn = function(e) {
  var _a4, _b, _c;
  let t = e;
  if (this.tokens.links && e.includes("[")) {
    let n = this.tokenizer.rules.inline.reflinkSearch, r = (s) => {
      let i = s.lastIndexOf("[");
      if (!Object.hasOwn(this.tokens.links, ae(s.slice(i + 1, -1), this.options.pedantic))) return s;
      if (i > 1 && s.charAt(0) !== "!") {
        let o = s.slice(1, i - 1);
        if (__privateMethod(this, _a_instances, e_fn).call(this, o)) return "[" + o.replace(n, r) + "][" + "a".repeat(s.length - i - 2) + "]";
      }
      return "[" + "a".repeat(s.length - 2) + "]";
    };
    t = t.replace(n, r);
  }
  return t = t.replace(this.tokenizer.rules.inline.anyPunctuationOutsideCode, (n, r, s) => s ? "+".repeat(n.length) : r ? r + n.slice(r.length, -r.length).replaceAll("`", "+") + r : n), t = __privateMethod(this, _a_instances, s_fn).call(this, t, e), t = (_c = (_b = (_a4 = this.options.hooks) == null ? void 0 : _a4.emStrongMask) == null ? void 0 : _b.call({ lexer: this }, t)) != null ? _c : t, t;
}, r_fn = function(e) {
  let t = "Infinite loop on byte: " + e;
  if (this.options.silent) console.error(t);
  else throw new Error(t);
}, _a);
function We(a2, e = false) {
  let t;
  for (let n = 0; n < a2.length; n++) {
    let r = a2[n], s = r;
    if (r.type === "codespan" || r.type === "escape" || e && r.type === "text") {
      let i = S(r.text, true);
      i !== r.text && (s = { ...r, text: i });
    } else if (r.type === "link" && r.autolink) {
      let i = S(r.text, true), o = r.tokens, l = o && (o.length === 1 && o[0].type === "text" && o[0].text === r.text ? i !== r.text ? [{ ...o[0], text: i }] : o : We(o, true));
      (i !== r.text || l !== o) && (s = l !== o ? { ...r, text: i, tokens: l } : { ...r, text: i });
    } else if ("tokens" in r && r.tokens) {
      let i = We(r.tokens, e);
      i !== r.tokens && (s = { ...r, tokens: i });
    }
    s !== r ? (t || (t = a2.slice(0, n)), t.push(s)) : t && t.push(r);
  }
  return t || a2;
}
var j = class {
  constructor(e) {
    __publicField(this, "options");
    __publicField(this, "parser");
    this.options = e || E;
  }
  space(e) {
    return "";
  }
  code({ text: e, lang: t, escaped: n }) {
    var _a4;
    let r = (_a4 = (t || "").trim().match(O.notSpaceStart)) == null ? void 0 : _a4[0], s = e ? e.replace(O.endingNewline, "") + `
` : "";
    return r ? '<pre><code class="language-' + S(r) + '">' + (n ? s : S(s, true)) + `</code></pre>
` : "<pre><code>" + (n ? s : S(s, true)) + `</code></pre>
`;
  }
  blockquote({ tokens: e }) {
    return `<blockquote>
${this.parser.parse(e)}</blockquote>
`;
  }
  html({ text: e }) {
    return e;
  }
  def(e) {
    return "";
  }
  heading({ tokens: e, depth: t }) {
    return `<h${t}>${this.parser.parseInline(e)}</h${t}>
`;
  }
  hr(e) {
    return `<hr>
`;
  }
  list(e) {
    let t = e.ordered, n = e.start, r = "";
    for (let o = 0; o < e.items.length; o++) {
      let l = e.items[o];
      r += this.listitem(l);
    }
    let s = t ? "ol" : "ul", i = t && n !== 1 ? ' start="' + n + '"' : "";
    return "<" + s + i + `>
` + r + "</" + s + `>
`;
  }
  listitem(e) {
    return `<li>${this.parser.parse(e.tokens)}</li>
`;
  }
  checkbox({ checked: e }) {
    return "<input " + (e ? 'checked="" ' : "") + 'disabled="" type="checkbox"> ';
  }
  paragraph({ tokens: e }) {
    return `<p>${this.parser.parseInline(e)}</p>
`;
  }
  table(e) {
    let t = "", n = "";
    for (let s = 0; s < e.header.length; s++) n += this.tablecell(e.header[s]);
    t += this.tablerow({ text: n });
    let r = "";
    for (let s = 0; s < e.rows.length; s++) {
      let i = e.rows[s];
      n = "";
      for (let o = 0; o < i.length; o++) n += this.tablecell(i[o]);
      r += this.tablerow({ text: n });
    }
    return r && (r = `<tbody>${r}</tbody>`), `<table>
<thead>
` + t + `</thead>
` + r + `</table>
`;
  }
  tablerow({ text: e }) {
    return `<tr>
${e}</tr>
`;
  }
  tablecell(e) {
    let t = this.parser.parseInline(e.tokens), n = e.header ? "th" : "td";
    return (e.align ? `<${n} align="${e.align}">` : `<${n}>`) + t + `</${n}>
`;
  }
  strong({ tokens: e }) {
    return `<strong>${this.parser.parseInline(e)}</strong>`;
  }
  em({ tokens: e }) {
    return `<em>${this.parser.parseInline(e)}</em>`;
  }
  codespan({ text: e }) {
    return `<code>${S(e, true)}</code>`;
  }
  br(e) {
    return "<br>";
  }
  del({ tokens: e }) {
    return `<del>${this.parser.parseInline(e)}</del>`;
  }
  link({ href: e, title: t, text: n, tokens: r, autolink: s }) {
    let i = s ? S(n, true) : this.parser.parseInline(r), o = He(e);
    if (o === null) return i;
    e = S(o, s);
    let l = '<a href="' + e + '"';
    return t && (l += ' title="' + S(t) + '"'), l += ">" + i + "</a>", l;
  }
  image({ href: e, title: t, text: n, tokens: r }) {
    r && (n = this.parser.parseInline(We(r), this.parser.textRenderer));
    let s = He(e);
    if (s === null) return S(n);
    e = s;
    let i = `<img src="${S(e)}" alt="${S(n)}"`;
    return t && (i += ` title="${S(t)}"`), i += ">", i;
  }
  text(e) {
    return "tokens" in e && e.tokens ? this.parser.parseInline(e.tokens) : "escaped" in e && e.escaped ? e.text : S(e.text);
  }
};
var F = class {
  constructor() {
    __publicField(this, "parser");
  }
  strong({ text: e, tokens: t }) {
    return t ? this.parser.parseInline(t, this) : e;
  }
  em({ text: e, tokens: t }) {
    return t ? this.parser.parseInline(t, this) : e;
  }
  codespan({ text: e }) {
    return e;
  }
  del({ text: e, tokens: t }) {
    return t ? this.parser.parseInline(t, this) : e;
  }
  html({ text: e }) {
    return e;
  }
  text({ text: e }) {
    return e;
  }
  link({ text: e, tokens: t }) {
    return t ? this.parser.parseInline(t, this) : e;
  }
  image({ text: e, tokens: t }) {
    return t ? this.parser.parseInline(t, this) : e;
  }
  br() {
    return `
`;
  }
  checkbox({ raw: e }) {
    return e;
  }
};
var I = class a {
  constructor(e) {
    __publicField(this, "options");
    __publicField(this, "renderer");
    __publicField(this, "textRenderer");
    this.options = e || E, this.options.renderer = this.options.renderer || new j(), this.renderer = this.options.renderer, this.renderer.options = this.options, this.renderer.parser = this, this.textRenderer = new F(), this.textRenderer.parser = this;
  }
  static parse(e, t) {
    return new a(t).parse(e);
  }
  static parseInline(e, t) {
    return new a(t).parseInline(e);
  }
  parse(e) {
    var _a4;
    this.renderer.parser = this;
    let t = "";
    for (let n = 0; n < e.length; n++) {
      let r = e[n], s = (_a4 = this.options.extensions) == null ? void 0 : _a4.renderers;
      if (s && Object.hasOwn(s, r.type) && s[r.type]) {
        let o = r, l = s[o.type].call({ parser: this }, o);
        if (l !== false || !["space", "hr", "heading", "code", "table", "blockquote", "list", "checkbox", "html", "def", "paragraph", "text"].includes(o.type)) {
          t += l === false ? "" : l != null ? l : "";
          continue;
        }
      }
      let i = r;
      switch (i.type) {
        case "space": {
          t += this.renderer.space(i);
          break;
        }
        case "hr": {
          t += this.renderer.hr(i);
          break;
        }
        case "heading": {
          t += this.renderer.heading(i);
          break;
        }
        case "code": {
          t += this.renderer.code(i);
          break;
        }
        case "table": {
          t += this.renderer.table(i);
          break;
        }
        case "blockquote": {
          t += this.renderer.blockquote(i);
          break;
        }
        case "list": {
          t += this.renderer.list(i);
          break;
        }
        case "checkbox": {
          t += this.renderer.checkbox(i);
          break;
        }
        case "html": {
          t += this.renderer.html(i);
          break;
        }
        case "def": {
          t += this.renderer.def(i);
          break;
        }
        case "paragraph": {
          t += this.renderer.paragraph(i);
          break;
        }
        case "text": {
          t += this.renderer.text(i);
          break;
        }
        default: {
          let o = 'Token with "' + i.type + '" type was not found.';
          if (this.options.silent) return console.error(o), "";
          throw new Error(o);
        }
      }
    }
    return t;
  }
  parseInline(e, t = this.renderer) {
    var _a4;
    t.parser = this;
    let n = "";
    for (let r = 0; r < e.length; r++) {
      let s = e[r], i = (_a4 = this.options.extensions) == null ? void 0 : _a4.renderers;
      if (i && Object.hasOwn(i, s.type) && i[s.type]) {
        let l = i[s.type].call({ parser: this }, s);
        if (l !== false || !["escape", "html", "link", "image", "checkbox", "strong", "em", "codespan", "br", "del", "text"].includes(s.type)) {
          n += l === false ? "" : l != null ? l : "";
          continue;
        }
      }
      let o = s;
      switch (o.type) {
        case "escape": {
          n += t.text(o);
          break;
        }
        case "html": {
          n += t.html(o);
          break;
        }
        case "link": {
          n += t.link(o);
          break;
        }
        case "image": {
          n += t.image(o);
          break;
        }
        case "checkbox": {
          n += t.checkbox(o);
          break;
        }
        case "strong": {
          n += t.strong(o);
          break;
        }
        case "em": {
          n += t.em(o);
          break;
        }
        case "codespan": {
          n += t.codespan(o);
          break;
        }
        case "br": {
          n += t.br(o);
          break;
        }
        case "del": {
          n += t.del(o);
          break;
        }
        case "text": {
          n += t.text(o);
          break;
        }
        default: {
          let l = 'Token with "' + o.type + '" type was not found.';
          if (this.options.silent) return console.error(l), "";
          throw new Error(l);
        }
      }
    }
    return n;
  }
};
var _a2;
var B = (_a2 = class {
  constructor(e) {
    __publicField(this, "options");
    __publicField(this, "block");
    this.options = e || E;
  }
  preprocess(e) {
    return e;
  }
  postprocess(e) {
    return e;
  }
  processAllTokens(e) {
    return e;
  }
  emStrongMask(e) {
    return e;
  }
  provideLexer(e = this.block) {
    return e ? _.lex : _.lexInline;
  }
  provideParser(e = this.block) {
    return e ? I.parse : I.parseInline;
  }
}, __publicField(_a2, "passThroughHooks", /* @__PURE__ */ new Set(["preprocess", "postprocess", "processAllTokens", "emStrongMask"])), __publicField(_a2, "passThroughHooksRespectAsync", /* @__PURE__ */ new Set(["preprocess", "postprocess", "processAllTokens"])), _a2);
var In = /* @__PURE__ */ new Set(["options", "parser"]);
var Cn = /* @__PURE__ */ new Set(["options", "rules", "lexer"]);
var $n = /* @__PURE__ */ new Set(["options", "block"]);
function X(a2, e) {
  if (Array.isArray(e)) for (let t = 0; t < e.length; t++) a2.push(e[t]);
  else a2.push(e);
}
var _e2, _fe_instances, t_fn2, n_fn2, _a3;
var fe = (_a3 = class {
  constructor(...e) {
    __privateAdd(this, _fe_instances);
    __privateAdd(this, _e2, 0);
    __publicField(this, "defaults", ne());
    __publicField(this, "options", this.setOptions);
    __publicField(this, "parse", __privateMethod(this, _fe_instances, t_fn2).call(this, true));
    __publicField(this, "parseInline", __privateMethod(this, _fe_instances, t_fn2).call(this, false));
    __publicField(this, "Parser", I);
    __publicField(this, "Renderer", j);
    __publicField(this, "TextRenderer", F);
    __publicField(this, "Lexer", _);
    __publicField(this, "Tokenizer", L);
    __publicField(this, "Hooks", B);
    this.use(...e);
  }
  walkTokens(e, t) {
    return this.walkTokensWithExtensions(e, t, this.defaults.extensions);
  }
  walkTokensWithExtensions(e, t, n) {
    let r = [];
    for (let s of e) switch (X(r, t.call(this, s)), s.type) {
      case "table": {
        let i = s;
        for (let o of i.header) X(r, this.walkTokensWithExtensions(o.tokens, t, n));
        for (let o of i.rows) for (let l of o) X(r, this.walkTokensWithExtensions(l.tokens, t, n));
        break;
      }
      case "list": {
        let i = s;
        X(r, this.walkTokensWithExtensions(i.items, t, n));
        break;
      }
      default: {
        let i = s, o = (n == null ? void 0 : n.childTokens) && Object.hasOwn(n.childTokens, i.type) ? n.childTokens[i.type] : void 0;
        o ? o.forEach((l) => {
          if (i[l]) {
            let c = i[l].flat(1 / 0);
            X(r, this.walkTokensWithExtensions(c, t, n));
          }
        }) : i.tokens && X(r, this.walkTokensWithExtensions(i.tokens, t, n));
      }
    }
    return r;
  }
  use(...e) {
    let t = this.defaults.extensions || { renderers: /* @__PURE__ */ Object.create(null), childTokens: /* @__PURE__ */ Object.create(null) };
    return e.forEach((n) => {
      let r = { ...n };
      if (r.async = this.defaults.async || r.async || false, n.extensions && (n.extensions.forEach((s) => {
        if (!s.name) throw new Error("extension name required");
        if ("renderer" in s && s.renderer) {
          let i = s.renderer, o = t.renderers[s.name];
          o ? t.renderers[s.name] = function(...l) {
            let c = i.apply(this, l);
            return c === false && (c = o.apply(this, l)), c;
          } : t.renderers[s.name] = i;
        }
        if ("tokenizer" in s && s.tokenizer) {
          if (!s.level || s.level !== "block" && s.level !== "inline") throw new Error("extension level must be 'block' or 'inline'");
          let i = t[s.level];
          i ? i.unshift(s.tokenizer) : t[s.level] = [s.tokenizer], s.start && (s.level === "block" ? t.startBlock ? t.startBlock.push(s.start) : t.startBlock = [s.start] : s.level === "inline" && (t.startInline ? t.startInline.push(s.start) : t.startInline = [s.start]));
        }
        "childTokens" in s && s.childTokens && (t.childTokens[s.name] = s.childTokens);
      }), r.extensions = t), n.renderer) {
        let s = this.defaults.renderer || new j(this.defaults);
        for (let i in n.renderer) {
          if (!(i in s) || i in Object.prototype) throw new Error(`renderer '${i}' does not exist`);
          if (In.has(i)) continue;
          let o = i, l = n.renderer[o];
          if (l === void 0) continue;
          let c = s[o];
          s[o] = (...p) => {
            let u = l.apply(s, p);
            return u === false && (u = c.apply(s, p)), u === false ? "" : u != null ? u : "";
          };
        }
        r.renderer = s;
      }
      if (n.tokenizer) {
        let s = this.defaults.tokenizer || new L(this.defaults);
        for (let i in n.tokenizer) {
          if (!(i in s) || i in Object.prototype) throw new Error(`tokenizer '${i}' does not exist`);
          if (Cn.has(i)) continue;
          let o = i, l = n.tokenizer[o];
          if (l === void 0) continue;
          let c = s[o];
          s[o] = (...p) => {
            let u = l.apply(s, p);
            return u === false && (u = c.apply(s, p)), u;
          };
        }
        r.tokenizer = s;
      }
      if (n.hooks) {
        let s = this.defaults.hooks || new B();
        for (let i in n.hooks) {
          if (!(i in s) || i in Object.prototype) throw new Error(`hook '${i}' does not exist`);
          if ($n.has(i)) continue;
          let o = i, l = n.hooks[o];
          if (l === void 0) continue;
          let c = s[o];
          if (B.passThroughHooks.has(i)) {
            let p = B.passThroughHooksRespectAsync.has(i);
            s[o] = function(u) {
              var _a4, _b, _c;
              let x = (_c = this && typeof this == "object" ? "options" in this && this.options ? this : "lexer" in this ? (_b = (_a4 = this.lexer) == null ? void 0 : _a4.options) == null ? void 0 : _b.hooks : void 0 : void 0) != null ? _c : s;
              if (p && x.options.async) return (async () => {
                let f = await l.call(x, u);
                return c.call(x, f);
              })();
              let b = l.call(x, u);
              return c.call(x, b);
            };
          } else s[o] = function(...p) {
            let u = this && typeof this == "object" && this.options ? this : s;
            if (u.options.async) return (async () => {
              let b = await l.apply(u, p);
              return b === false && (b = await c.apply(u, p)), b;
            })();
            let x = l.apply(u, p);
            return x === false && (x = c.apply(u, p)), x;
          };
        }
        r.hooks = s;
      }
      if (n.walkTokens) {
        let s = this.defaults.walkTokens, i = n.walkTokens;
        r.walkTokens = function(o) {
          let l = [];
          return X(l, i.call(this, o)), s && X(l, s.call(this, o)), l;
        };
      }
      this.defaults = { ...this.defaults, ...r };
    }), this;
  }
  setOptions(e) {
    return this.defaults = { ...this.defaults, ...e }, this;
  }
  lexer(e, t) {
    return _.lex(e, t != null ? t : this.defaults);
  }
  parser(e, t) {
    return I.parse(e, t != null ? t : this.defaults);
  }
}, _e2 = new WeakMap(), _fe_instances = new WeakSet(), t_fn2 = function(e) {
  return (n, r) => {
    let s = { ...r }, i = { ...this.defaults, ...s }, o = __privateMethod(this, _fe_instances, n_fn2).call(this, !!i.silent, !!i.async);
    if (this.defaults.async === true && s.async === false) return o(new Error("marked(): The async option was set to true by an extension. Remove async: false from the parse options object to return a Promise."));
    if (typeof n > "u" || n === null) return o(new Error("marked(): input parameter is undefined or null"));
    if (typeof n != "string") return o(new Error("marked(): input parameter is of type " + Object.prototype.toString.call(n) + ", string expected"));
    if (i.hooks && ((i.async || __privateGet(this, _e2) || i.hooks !== this.defaults.hooks) && Object.getPrototypeOf(i.hooks) === B.prototype && (i.hooks = Object.assign(Object.create(B.prototype), i.hooks)), i.hooks.options = i, i.hooks.block = e), i.async) return (async () => {
      let c = i.hooks ? await i.hooks.preprocess(n) : n, u = await (i.hooks ? await i.hooks.provideLexer(e) : e ? _.lex : _.lexInline)(c, i), x = i.hooks ? await i.hooks.processAllTokens(u) : u;
      i.walkTokens && await Promise.all(this.walkTokensWithExtensions(x, i.walkTokens, i.extensions));
      let f = await (i.hooks ? await i.hooks.provideParser(e) : e ? I.parse : I.parseInline)(x, i);
      return i.hooks ? await i.hooks.postprocess(f) : f;
    })().catch(o);
    let l = i.hooks;
    try {
      l && (__privateWrapper(this, _e2)._++, n = l.preprocess(n));
      let p = (i.hooks ? i.hooks.provideLexer(e) : e ? _.lex : _.lexInline)(n, i);
      i.hooks && (p = i.hooks.processAllTokens(p)), i.walkTokens && this.walkTokensWithExtensions(p, i.walkTokens, i.extensions);
      let x = (i.hooks ? i.hooks.provideParser(e) : e ? I.parse : I.parseInline)(p, i);
      return i.hooks && (x = i.hooks.postprocess(x)), x;
    } catch (c) {
      return o(c);
    } finally {
      l && __privateWrapper(this, _e2)._--;
    }
  };
}, n_fn2 = function(e, t) {
  return (n) => {
    let r = n instanceof Error ? n : new Error(String(n)), s = r.message + `
Please report this to https://github.com/markedjs/marked.`;
    if (e) {
      let i = "<p>An error occurred:</p><pre>" + S(s, true) + "</pre>";
      return t ? Promise.resolve(i) : i;
    }
    try {
      r.message = s;
    } catch (e2) {
    }
    if (t) return Promise.reject(r);
    throw r;
  };
}, _a3);
var ee = new fe();
function P(a2, e) {
  return ee.parse(a2, e);
}
function Ln(a2, e) {
  return ee.parseInline(a2, e);
}
P.options = P.setOptions = function(a2) {
  return ee.setOptions(a2), P.defaults = ee.defaults, Se(P.defaults), P;
};
P.getDefaults = ne;
P.defaults = E;
function An(...a2) {
  return ee.use(...a2), P.defaults = ee.defaults, Se(P.defaults), P;
}
P.use = An;
P.walkTokens = function(a2, e) {
  return ee.walkTokens(a2, e);
};
P.parseInline = Ln;
P.Parser = I;
P.parser = I.parse;
P.Renderer = j;
P.TextRenderer = F;
P.Lexer = _;
P.lexer = _.lex;
P.Tokenizer = L;
P.Hooks = B;
P.parse = P;
var Tr = P.options;
var wr = P.setOptions;
var Pr = P.walkTokens;
var yr = P.parseInline;
var _r = I.parse;
var Ir = _.lex;

// src/converter/attachment-name.ts
var import_crypto3 = require("crypto");
function attachmentNameForPath(vaultPath) {
  const normalizedPath = vaultPath.replace(/\\/g, "/");
  const basename = normalizedPath.slice(normalizedPath.lastIndexOf("/") + 1);
  const dot = basename.lastIndexOf(".");
  const stem = dot > 0 ? basename.slice(0, dot) : basename;
  const safeExtension = dot > 0 ? basename.slice(dot + 1).toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "") : "";
  const extension = safeExtension ? `.${safeExtension}` : "";
  const safeStem = stem.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") || "attachment";
  const digest2 = (0, import_crypto3.createHash)("sha256").update(normalizedPath).digest("hex").slice(0, 12);
  return `${safeStem}-${digest2}${extension}`;
}

// src/converter/obsidian-marked-extension.ts
var IMAGE_EXTENSION = /\.(?:png|jpe?g|gif|svg|webp|bmp)$/i;
var CALLOUT_START = /^>[ \t]?\[!(\w+)\]([+-])?[ \t]*(.*?)(\r?\n|$)/;
var NEXT_CALLOUT = /^>[ \t]?\[!\w+\]/;
function nullablePart(value) {
  return value ? value : null;
}
function splitAlias(body) {
  const separator = body.indexOf("|");
  if (separator === -1) {
    return { target: body, alias: null };
  }
  return {
    target: body.slice(0, separator),
    alias: nullablePart(body.slice(separator + 1))
  };
}
function isImageTarget(target) {
  return IMAGE_EXTENSION.test(target);
}
function openingFence(line) {
  const match = /^ {0,3}(`{3,}|~{3,})([^\n]*)$/.exec(line);
  if (!match || match[1][0] === "`" && match[2].includes("`")) {
    return null;
  }
  return { delimiter: match[1] };
}
function closesFence(line, fence) {
  const match = /^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(line);
  return match !== null && match[1].startsWith(fence.delimiter);
}
var calloutExtension = {
  name: "obsidian-callout",
  level: "block",
  start(src) {
    return src.search(/^>[ \t]?\[!\w+\]/m);
  },
  tokenizer(src) {
    const header = CALLOUT_START.exec(src);
    if (!header) {
      return void 0;
    }
    let raw = header[0];
    let body = "";
    let offset = raw.length;
    let fence = null;
    while (offset < src.length) {
      const remaining = src.slice(offset);
      if (!remaining.startsWith(">")) {
        break;
      }
      const newline = remaining.indexOf("\n");
      const lineLength = newline === -1 ? remaining.length : newline + 1;
      const line = remaining.slice(0, lineLength);
      const bodyLine = line.replace(/^>[ \t]?/, "");
      const bodyLineWithoutEnding = bodyLine.replace(/\r?\n$/, "");
      if (fence === null && NEXT_CALLOUT.test(remaining)) {
        break;
      }
      raw += line;
      body += bodyLine;
      offset += lineLength;
      if (fence === null) {
        fence = openingFence(bodyLineWithoutEnding);
      } else if (closesFence(bodyLineWithoutEnding, fence)) {
        fence = null;
      }
    }
    const marker = header[2];
    const token = {
      type: "obsidian-callout",
      raw,
      calloutType: header[1],
      title: nullablePart(header[3].trim()),
      folded: marker === "-" ? true : marker === "+" ? false : null,
      tokens: body ? this.lexer.blockTokens(body) : []
    };
    return token;
  },
  childTokens: ["tokens"]
};
var imageExtension = {
  name: "obsidian-image",
  level: "inline",
  start(src) {
    return src.indexOf("![[");
  },
  tokenizer(src) {
    const match = /^!\[\[([^\]\r\n]*)\]\]/.exec(src);
    if (!match) {
      return void 0;
    }
    const body = match[1];
    if (!body || body.includes("[[")) {
      return void 0;
    }
    const { target, alias } = splitAlias(body);
    if (!isImageTarget(target)) {
      return void 0;
    }
    const numericWidth = alias !== null && /^\d+$/.test(alias) ? Number(alias) : null;
    const hasWidth = numericWidth !== null && Number.isFinite(numericWidth);
    const token = {
      type: "obsidian-image",
      raw: match[0],
      target,
      width: hasWidth ? numericWidth : null,
      alt: hasWidth ? null : alias
    };
    return token;
  }
};
var wikiLinkExtension = {
  name: "obsidian-wikilink",
  level: "inline",
  start(src) {
    return src.search(/!?\[\[/);
  },
  tokenizer(src) {
    const match = /^(!?)\[\[([^\]\r\n]*)\]\]/.exec(src);
    if (!match) {
      return void 0;
    }
    const body = match[2];
    if (!body || body.includes("[[")) {
      return void 0;
    }
    const embed = match[1] === "!";
    const { target: targetWithHeading, alias } = splitAlias(body);
    if (embed && isImageTarget(targetWithHeading)) {
      return void 0;
    }
    const headingSeparator = targetWithHeading.indexOf("#");
    const target = headingSeparator === -1 ? targetWithHeading : targetWithHeading.slice(0, headingSeparator);
    const heading = headingSeparator === -1 ? null : nullablePart(targetWithHeading.slice(headingSeparator + 1));
    if (!target && !heading) {
      return void 0;
    }
    const token = {
      type: "obsidian-wikilink",
      raw: match[0],
      target,
      heading,
      alias,
      embed
    };
    return token;
  }
};
function createMarked() {
  return new fe({
    extensions: [calloutExtension, imageExtension, wikiLinkExtension]
  });
}
function walkObsidianTokens(tokens) {
  const wikilinks = [];
  const images = [];
  const callouts = [];
  createMarked().walkTokens(tokens, (token) => {
    switch (token.type) {
      case "obsidian-wikilink":
        wikilinks.push(token);
        break;
      case "obsidian-image":
        images.push(token);
        break;
      case "obsidian-callout":
        callouts.push(token);
        break;
    }
  });
  return { wikilinks, images, callouts };
}
function parseObsidianMarkdown(markdown) {
  const tokens = createMarked().lexer(markdown);
  return {
    tokens,
    imageTokens: walkObsidianTokens(tokens).images
  };
}

// src/converter/storage-renderer.ts
function isXmlCharacter(codePoint) {
  return codePoint === 9 || codePoint === 10 || codePoint === 13 || codePoint >= 32 && codePoint <= 55295 || codePoint >= 57344 && codePoint <= 65533 || codePoint >= 65536 && codePoint <= 1114111;
}
function xmlCharacters(value) {
  return Array.from(
    value,
    (character) => {
      var _a4;
      return isXmlCharacter((_a4 = character.codePointAt(0)) != null ? _a4 : 0) ? character : "\uFFFD";
    }
  ).join("");
}
function escapeXml(value) {
  return xmlCharacters(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}
function markedText(value) {
  return escapeXml(value).replace(/&amp;(amp|lt|gt|quot|apos);/g, "&$1;");
}
function hasOnlyXmlEntities(value) {
  return xmlCharacters(value) === value && !/&(?!(?:amp|lt|gt|quot|apos);)/.test(value);
}
function hasSafeCharacterData(value) {
  return !value.includes("]]>") && hasOnlyXmlEntities(value);
}
function hasSafeAttributes(value) {
  let remaining = value;
  const names = /* @__PURE__ */ new Set();
  const attribute = /^\s+([A-Za-z_][\w.:-]*)\s*=\s*("[^"]*"|'[^']*')/;
  while (remaining.trim()) {
    const match = attribute.exec(remaining);
    if (!match) return false;
    const name = match[1];
    const attributeValue = match[2].slice(1, -1);
    if (name.includes(":") || names.has(name)) return false;
    if (attributeValue.includes("<") || !hasOnlyXmlEntities(attributeValue)) {
      return false;
    }
    names.add(name);
    remaining = remaining.slice(match[0].length);
  }
  return true;
}
function scanXmlFragment(value, stack) {
  var _a4;
  const markup = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<[^>]*>/g;
  let offset = 0;
  for (const match of value.matchAll(markup)) {
    const text = value.slice(offset, match.index);
    if (text.includes("<") || !hasSafeCharacterData(text)) return false;
    const tag = match[0];
    offset = ((_a4 = match.index) != null ? _a4 : 0) + tag.length;
    if (tag.startsWith("<!--")) {
      const comment = tag.slice(4, -3);
      if (comment.includes("--") || comment.endsWith("-") || xmlCharacters(comment) !== comment) return false;
      continue;
    }
    if (tag.startsWith("<![CDATA[")) {
      const cdata = tag.slice(9, -3);
      if (xmlCharacters(cdata) !== cdata) return false;
      continue;
    }
    const closing = /^<\/([A-Za-z_][\w.:-]*)\s*>$/.exec(tag);
    if (closing) {
      if (stack.pop() !== closing[1]) return false;
      continue;
    }
    const opening = /^<([A-Za-z_][\w.:-]*)([\s\S]*?)(\/?)>$/.exec(tag);
    if (!opening || opening[1].includes(":") || !hasSafeAttributes(opening[2])) {
      return false;
    }
    if (!opening[3]) stack.push(opening[1]);
  }
  const tail = value.slice(offset);
  return !tail.includes("<") && hasSafeCharacterData(tail);
}
function markSafeHtml(tokens, safeTokens) {
  const inlineHtml = tokens.filter(
    (token) => token.type === "html" && !token.block
  );
  if (inlineHtml.length > 0) {
    const stack = [];
    if (inlineHtml.every((token) => scanXmlFragment(token.text, stack)) && stack.length === 0) {
      inlineHtml.forEach((token) => safeTokens.add(token));
    }
  }
  for (const token of tokens) {
    if (token.type === "html" && token.block) {
      const stack = [];
      if (scanXmlFragment(token.text, stack) && stack.length === 0) {
        safeTokens.add(token);
      }
    }
    if ("tokens" in token && Array.isArray(token.tokens)) {
      markSafeHtml(token.tokens, safeTokens);
    }
    if (token.type === "list") {
      for (const item of token.items) markSafeHtml(item.tokens, safeTokens);
    }
    if (token.type === "table") {
      for (const cell of token.header) markSafeHtml(cell.tokens, safeTokens);
      for (const row of token.rows) {
        for (const cell of row) markSafeHtml(cell.tokens, safeTokens);
      }
    }
  }
}
function displayText(token) {
  var _a4;
  if (token.alias !== null) return token.alias;
  if (!token.target) return (_a4 = token.heading) != null ? _a4 : "";
  return token.heading === null ? token.target : `${token.target}#${token.heading}`;
}
function calloutMacroName(type) {
  switch (type.toUpperCase()) {
    case "WARNING":
    case "CAUTION":
      return "warning";
    case "TIP":
    case "HINT":
      return "tip";
    case "IMPORTANT":
      return "note";
    default:
      return "info";
  }
}
function convertMarkdown(markdown, context) {
  const renderedImages = [];
  const issues = [];
  const safeHtmlTokens = /* @__PURE__ */ new WeakSet();
  let taskId = 0;
  const renderer = new j();
  renderer.heading = function(token) {
    return `<h${token.depth}>${this.parser.parseInline(token.tokens)}</h${token.depth}>
`;
  };
  renderer.code = function(token) {
    const language = token.lang ? `<ac:parameter ac:name="language">${escapeXml(token.lang)}</ac:parameter>` : "";
    const body = xmlCharacters(token.text).replace(/]]>/g, "]]]]><![CDATA[>");
    return `<ac:structured-macro ac:name="code">${language}<ac:plain-text-body><![CDATA[${body}]]></ac:plain-text-body></ac:structured-macro>
`;
  };
  renderer.blockquote = function(token) {
    return `<blockquote>${this.parser.parse(token.tokens)}</blockquote>
`;
  };
  renderer.hr = function() {
    return "<hr/>\n";
  };
  renderer.checkbox = () => "";
  renderer.list = function(token) {
    const normalTag = token.ordered ? "ol" : "ul";
    let output = "";
    let index = 0;
    while (index < token.items.length) {
      const segmentIndex = index;
      const taskSegment = token.items[index].task;
      const segment = [];
      while (index < token.items.length && token.items[index].task === taskSegment) {
        segment.push(token.items[index]);
        index++;
      }
      if (taskSegment) {
        const tasks = segment.map((item) => {
          const status = item.checked ? "complete" : "incomplete";
          const id = ++taskId;
          return `<ac:task><ac:task-id>${id}</ac:task-id><ac:task-status>${status}</ac:task-status><ac:task-body>${this.parser.parse(item.tokens)}</ac:task-body></ac:task>`;
        }).join("\n");
        output += `<ac:task-list>${tasks}</ac:task-list>
`;
      } else {
        const start = token.ordered ? (token.start || 1) + segmentIndex : 1;
        const startAttribute = token.ordered && start !== 1 ? ` start="${start}"` : "";
        const items = segment.map((item) => `<li>${this.parser.parse(item.tokens)}</li>`).join("\n");
        output += `<${normalTag}${startAttribute}>${items}</${normalTag}>
`;
      }
    }
    return output;
  };
  renderer.listitem = function(item) {
    return `<li>${this.parser.parse(item.tokens)}</li>
`;
  };
  renderer.paragraph = function(token) {
    return `<p>${this.parser.parseInline(token.tokens)}</p>
`;
  };
  renderer.table = function(token) {
    const header = token.header.map((cell) => `<th>${this.parser.parseInline(cell.tokens)}</th>`).join("\n");
    const rows = token.rows.map((row) => {
      const cells = row.map((cell) => `<td>${this.parser.parseInline(cell.tokens)}</td>`).join("\n");
      return `<tr>${cells}</tr>`;
    }).join("\n");
    return `<table><tbody><tr>${header}</tr>${rows}</tbody></table>
`;
  };
  renderer.html = function(token) {
    return safeHtmlTokens.has(token) ? token.text : escapeXml(token.text);
  };
  renderer.strong = function(token) {
    return `<strong>${this.parser.parseInline(token.tokens)}</strong>`;
  };
  renderer.em = function(token) {
    return `<em>${this.parser.parseInline(token.tokens)}</em>`;
  };
  renderer.codespan = function(token) {
    return `<code>${escapeXml(token.text)}</code>`;
  };
  renderer.br = function() {
    return "<br/>";
  };
  renderer.del = function(token) {
    return `<del>${this.parser.parseInline(token.tokens)}</del>`;
  };
  renderer.link = function(token) {
    const title = token.title ? ` title="${markedText(token.title)}"` : "";
    return `<a href="${escapeXml(token.href)}"${title}>${this.parser.parseInline(token.tokens)}</a>`;
  };
  renderer.image = function(token) {
    const alt = markedText(token.text || token.title || "");
    const altAttribute = alt ? ` ac:alt="${alt}"` : "";
    return `<ac:image${altAttribute}><ri:url ri:value="${escapeXml(token.href)}"/></ac:image>`;
  };
  renderer.text = function(token) {
    var _a4;
    if ("tokens" in token && ((_a4 = token.tokens) == null ? void 0 : _a4.length)) {
      return this.parser.parseInline(token.tokens);
    }
    return markedText(token.text);
  };
  renderer.space = function() {
    return "";
  };
  const wikiLinkRenderer = {
    name: "obsidian-wikilink",
    renderer(genericToken) {
      const token = genericToken;
      const display = escapeXml(displayText(token));
      const anchor = token.heading === null ? "" : ` ac:anchor="${escapeXml(token.heading)}"`;
      if (!token.target && token.heading !== null) {
        return `<ac:link${anchor}><ac:link-body>${display}</ac:link-body></ac:link>`;
      }
      const resolvedPath = context.resolveLink(token.target, context.sourcePath);
      const title = resolvedPath === null ? void 0 : context.pageTitles.get(resolvedPath);
      if (title !== void 0) {
        return `<ac:link${anchor}><ri:page ri:content-title="${escapeXml(title)}" ri:space-key="${escapeXml(context.spaceKey)}"/><ac:link-body>${display}</ac:link-body></ac:link>`;
      }
      return token.embed ? `<em>(see: ${display})</em>` : display;
    }
  };
  const imageRenderer = {
    name: "obsidian-image",
    renderer(genericToken) {
      var _a4;
      const token = genericToken;
      const resolvedPath = context.resolveLink(token.target, context.sourcePath);
      if (resolvedPath === null) {
        issues.push({ code: "unresolved-image", target: token.target });
        return escapeXml((_a4 = token.alt) != null ? _a4 : token.target);
      }
      const attachmentName = attachmentNameForPath(resolvedPath);
      renderedImages.push({
        sourcePath: token.target,
        resolvedPath,
        attachmentName,
        width: token.width
      });
      const width = token.width !== null && Number.isFinite(token.width) ? ` ac:width="${token.width}"` : "";
      const alt = token.alt === null ? "" : ` ac:alt="${escapeXml(token.alt)}"`;
      return `<ac:image${width}${alt}><ri:attachment ri:filename="${escapeXml(attachmentName)}"/></ac:image>`;
    }
  };
  const calloutRenderer = {
    name: "obsidian-callout",
    renderer(genericToken) {
      const token = genericToken;
      const title = token.title === null ? "" : `<ac:parameter ac:name="title">${escapeXml(token.title)}</ac:parameter>`;
      const body = this.parser.parse(token.tokens);
      return `<ac:structured-macro ac:name="${calloutMacroName(token.calloutType)}">${title}<ac:rich-text-body>${body}</ac:rich-text-body></ac:structured-macro>
`;
    }
  };
  const marked = new fe({
    renderer,
    extensions: [wikiLinkRenderer, imageRenderer, calloutRenderer]
  });
  const parsed = parseObsidianMarkdown(markdown);
  markSafeHtml(parsed.tokens, safeHtmlTokens);
  const storage = marked.parser(parsed.tokens);
  const images = renderedImages.filter(
    (image, index, all) => all.findIndex(
      (candidate) => candidate.resolvedPath === image.resolvedPath && candidate.attachmentName === image.attachmentName
    ) === index
  );
  return { storage, images, issues };
}

// src/domain/publication-metadata.ts
var PUBLICATIONS_KEY = "confluence-publications";
function readPublication(frontmatter, destinationId) {
  const publications = frontmatter[PUBLICATIONS_KEY];
  if (!isRecord3(publications)) return null;
  const value = publications[destinationId];
  if (!isRecord3(value)) return null;
  const required = ["base-url", "space-key", "parent-page-id", "page-id", "page-url"];
  if (required.some((key) => typeof value[key] !== "string" || value[key].length === 0)) return null;
  const destinationParentPageId = value["destination-parent-page-id"];
  if (destinationParentPageId !== void 0 && (typeof destinationParentPageId !== "string" || destinationParentPageId.length === 0)) return null;
  return {
    destinationId,
    baseUrl: value["base-url"],
    spaceKey: value["space-key"],
    parentPageId: value["parent-page-id"],
    pageId: value["page-id"],
    pageUrl: value["page-url"],
    ...destinationParentPageId === void 0 ? {} : { destinationParentPageId },
    ...typeof value["page-title"] === "string" ? { pageTitle: value["page-title"] } : {}
  };
}
function readLegacyPublication(frontmatter) {
  const pageId = frontmatter["confluence-page-id"];
  if (typeof pageId !== "string" || pageId.length === 0) return null;
  const pageUrl2 = frontmatter["confluence-url"];
  return { pageId, pageUrl: typeof pageUrl2 === "string" ? pageUrl2 : null };
}
function writePublication(frontmatter, record) {
  const current = isRecord3(frontmatter[PUBLICATIONS_KEY]) ? { ...frontmatter[PUBLICATIONS_KEY] } : {};
  current[record.destinationId] = {
    "base-url": record.baseUrl,
    "space-key": record.spaceKey,
    "parent-page-id": record.parentPageId,
    "page-id": record.pageId,
    "page-url": record.pageUrl,
    ...record.destinationParentPageId === void 0 ? {} : { "destination-parent-page-id": record.destinationParentPageId },
    ...record.pageTitle === void 0 ? {} : { "page-title": record.pageTitle }
  };
  const next = { ...frontmatter, [PUBLICATIONS_KEY]: current };
  delete next["confluence-page-id"];
  delete next["confluence-url"];
  return next;
}
function isRecord3(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// src/obsidian/note-repository.ts
var import_crypto4 = require("crypto");
var import_obsidian7 = require("obsidian");
var FRONTMATTER_START_RE = /^---\r?\n/;
var FRONTMATTER_RE = /^---\r?\n([\s\S]*?)^---[ \t]*(?:\r?\n|$)/m;
var InvalidFrontmatterError = class extends Error {
  constructor(path, message) {
    super(`Invalid YAML frontmatter in ${path}.${message ? ` ${message}` : ""}`);
    this.path = path;
    this.name = "InvalidFrontmatterError";
  }
};
function parseNoteSource(path, basename, raw) {
  if (FRONTMATTER_START_RE.test(raw) && !FRONTMATTER_RE.test(raw)) {
    throw new InvalidFrontmatterError(path);
  }
  const match = FRONTMATTER_RE.exec(raw);
  if (match === null) return { path, basename, raw, frontmatter: {}, body: raw };
  let parsed;
  try {
    parsed = (0, import_obsidian7.parseYaml)(match[1]);
  } catch (error) {
    throw new InvalidFrontmatterError(path, error instanceof Error ? error.message : void 0);
  }
  if (parsed !== null && (typeof parsed !== "object" || Array.isArray(parsed))) {
    throw new InvalidFrontmatterError(path, "Frontmatter must be an object.");
  }
  return {
    path,
    basename,
    raw,
    frontmatter: parsed != null ? parsed : {},
    body: raw.slice(match[0].length)
  };
}
function selectPublishContent(note, stripFrontmatter) {
  return stripFrontmatter ? note.body : note.raw;
}
function resolveNoteTitle(note, titleSource) {
  const title = note.frontmatter.title;
  return titleSource === "frontmatter" && typeof title === "string" && title.trim() ? title.trim() : note.basename;
}
var ObsidianNoteRepository = class {
  constructor(app) {
    this.app = app;
    // One repository per review and publish. A vault path can be reused by a different note.
    this.reviewed = /* @__PURE__ */ new Map();
  }
  async read(file) {
    const obsidianFile = this.getFile(file.path);
    const raw = await this.app.vault.cachedRead(obsidianFile);
    const expected = this.reviewed.get(file.path);
    if (expected && (this.getFile(file.path) !== obsidianFile || digest(raw) !== expected.digest)) {
      throw changedNote(file.path);
    }
    return parseNoteSource(file.path, file.basename, raw);
  }
  listMarkdownFiles() {
    return this.app.vault.getMarkdownFiles().map(toFileRef);
  }
  async listPublished(destination, titleSource) {
    const published = [];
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
  async findNotesForPage(pageId, destination) {
    const paths = [];
    for (const file of this.listMarkdownFiles()) {
      const note = await this.readForVaultScan(file);
      if (note === null) continue;
      const record = readPublication(note.frontmatter, destination.destinationId);
      const legacy = record === null ? readLegacyPublication(note.frontmatter) : null;
      const matches = record !== null ? record.pageId === pageId : (legacy == null ? void 0 : legacy.pageId) === pageId && (legacy.pageUrl === null || isUrlWithinBase(legacy.pageUrl, destination.baseUrl));
      if (matches) paths.push(note.path);
    }
    return paths;
  }
  async prepareReview(destinationId, selection) {
    const files = (selection != null ? selection : this.app.vault.getMarkdownFiles()).map((file) => ({
      file,
      ref: toFileRef(file)
    }));
    const candidates = [];
    for (const { file, ref } of files) {
      if (this.getFile(ref.path) !== file) throw changedNote(ref.path);
      const note = selection ? await this.read(ref) : await this.readForVaultScan(ref);
      if (!note) continue;
      const record = readPublication(note.frontmatter, destinationId);
      if (!selection && !record && !readLegacyPublication(note.frontmatter)) continue;
      if (this.getFile(ref.path) !== file) throw changedNote(ref.path);
      this.reviewed.set(ref.path, { file, digest: digest(note.raw) });
      const child = (record == null ? void 0 : record.destinationParentPageId) !== void 0 && record.parentPageId !== record.destinationParentPageId;
      candidates.push(child ? { ...ref, savedParentPageId: record.parentPageId } : ref);
    }
    return candidates;
  }
  resolveLink(target, sourcePath) {
    var _a4, _b;
    return (_b = (_a4 = this.app.metadataCache.getFirstLinkpathDest(target, sourcePath)) == null ? void 0 : _a4.path) != null ? _b : null;
  }
  async readBinary(path) {
    return this.app.vault.readBinary(this.getFile(path));
  }
  async writePublication(file, record) {
    if (this.reviewed.has(file.path)) await this.read(file);
    const obsidianFile = this.getFile(file.path);
    await this.app.fileManager.processFrontMatter(obsidianFile, (frontmatter) => {
      if (this.getFile(file.path) !== obsidianFile) throw changedNote(file.path);
      const next = writePublication(frontmatter, record);
      for (const key of Object.keys(frontmatter)) delete frontmatter[key];
      Object.assign(frontmatter, next);
    });
  }
  getFile(path) {
    const file = this.app.vault.getAbstractFileByPath(path);
    const expected = this.reviewed.get(path);
    if (expected && (file !== expected.file || expected.file.path !== path)) throw changedNote(path);
    if (file === null || !("extension" in file)) {
      throw new Error(`Vault file not found: ${path}`);
    }
    return file;
  }
  async readForVaultScan(file) {
    try {
      return await this.read(file);
    } catch (error) {
      if (error instanceof InvalidFrontmatterError) return null;
      throw error;
    }
  }
};
function toFileRef(file) {
  return { path: file.path, basename: file.basename, extension: file.extension };
}
function digest(raw) {
  return (0, import_crypto4.createHash)("sha256").update(raw).digest("hex");
}
function changedNote(path) {
  return new Error(`Note changed or moved: ${path}. Review the selection again.`);
}

// src/publisher.ts
var PLACEHOLDER_BODY = "<p>Importing from Obsidian...</p>";
var CLEANUP_TIMEOUT_MS = 5e3;
var Publisher = class {
  constructor(dependencies) {
    this.dependencies = dependencies;
  }
  /** Resolves and checks the page a user wants to overwrite. Performs no remote writes. */
  async inspectOverwrite(file, destination, reference, signal) {
    const prepared = await this.prepareCandidates([file], destination, signal);
    if ("failures" in prepared) throw new Error(prepared.failures.map((failure) => failure.error).join("\n"));
    const [note] = prepared.candidates;
    const baseUrl = this.dependencies.settings.confluenceUrl;
    const { page } = await this.planOverwrite(note, destination, reference, signal);
    return {
      pageId: page.id,
      version: page.version,
      title: page.title,
      pageUrl: pageUrl(baseUrl, page.id, page.webui)
    };
  }
  async *publish(files, destination, signal, options = {}) {
    var _a4, _b, _c, _d, _e3, _f;
    let succeeded = 0;
    let failed = 0;
    let claim = null;
    try {
      signal.throwIfAborted();
      const inputErrors = validateInput(files, destination, this.dependencies.settings.confluenceUrl);
      if (inputErrors.length > 0) {
        for (const error of inputErrors) {
          yield { type: "failed", title: error.title, phase: "preflight", error: error.message };
        }
        yield completeEvent(files.length, 0);
        return;
      }
      const prepared = await this.prepareCandidates(files, destination, signal);
      if ("failures" in prepared) {
        for (const failure of prepared.failures) yield failure;
        yield completeEvent(files.length, 0);
        return;
      }
      const { overwrite } = options;
      if (overwrite !== void 0 && prepared.candidates.length !== 1) {
        throw new Error("Select exactly one note to overwrite a page.");
      }
      const childPaths = (_a4 = overwrite ? void 0 : options.outgoingChildPaths) != null ? _a4 : /* @__PURE__ */ new Set();
      const childCandidates = prepared.candidates.filter((candidate) => childPaths.has(candidate.path));
      const preservedChildCandidates = prepared.candidates.filter(
        (candidate) => {
          var _a5;
          return overwrite === void 0 && !childPaths.has(candidate.path) && ((_a5 = candidate.publication) == null ? void 0 : _a5.destinationParentPageId) !== void 0 && candidate.publication.parentPageId !== candidate.publication.destinationParentPageId;
        }
      );
      const initialCandidates = prepared.candidates.filter(
        (candidate) => !childPaths.has(candidate.path) && !preservedChildCandidates.includes(candidate)
      );
      if (childCandidates.length > 0 && (options.mainPath === void 0 || childPaths.has(options.mainPath) || !prepared.filesByPath.has(options.mainPath))) {
        yield { type: "failed", title: null, phase: "preflight", error: "Child-page publishing requires the selected current note." };
        yield completeEvent(files.length, 0);
        return;
      }
      const childPreflight = validatePublicationPlanInput(
        this.dependencies.settings.confluenceUrl,
        destination,
        childCandidates
      );
      if (childPreflight.issues.length > 0) {
        for (const issue of childPreflight.issues) yield { type: "failed", title: issue.path, phase: "preflight", error: issue.message };
        yield completeEvent(files.length, 0);
        return;
      }
      const plan = overwrite !== void 0 ? (await this.planOverwrite(
        initialCandidates[0],
        destination,
        { pageId: overwrite.pageId },
        signal,
        overwrite.version
      )).plan : await buildPublicationPlan({
        baseUrl: this.dependencies.settings.confluenceUrl,
        destination,
        notes: initialCandidates,
        repository: this.dependencies.repository,
        signal
      });
      if (!plan.ok) {
        for (const issue of plan.issues) {
          yield {
            type: "failed",
            title: issue.path,
            phase: "preflight",
            error: issue.message
          };
        }
        yield completeEvent(files.length, 0);
        return;
      }
      for (const child of preservedChildCandidates) {
        const childPlan = await this.buildChildPlan(
          [child],
          destination,
          plan.snapshot,
          child.publication.parentPageId,
          signal
        );
        if (!childPlan.ok) {
          for (const issue of childPlan.issues) yield { type: "failed", title: issue.path, phase: "preflight", error: issue.message };
          yield completeEvent(files.length, 0);
          return;
        }
        plan.pages.push(...childPlan.pages);
      }
      const mainPage = plan.pages.find((page) => page.note.path === options.mainPath);
      const misplaced = await this.findMisplacedChildren(childCandidates, (_b = mainPage == null ? void 0 : mainPage.pageId) != null ? _b : null, signal);
      if (misplaced.length > 0) {
        for (const child of misplaced) {
          yield {
            type: "failed",
            title: child.path,
            phase: "preflight",
            error: "This note is already published under another parent page. Publish it without the child-page option to update it in place."
          };
        }
        yield completeEvent(files.length, 0);
        return;
      }
      const pageTitles = await this.loadPublishedPageTitles(
        plan.snapshot,
        new Set(prepared.candidates.map((candidate) => candidate.path)),
        signal
      );
      yield { type: "planned", total: prepared.candidates.length };
      const resolved = [];
      const plannedPages = [...plan.pages];
      let childrenPlanned = false;
      for (let index = 0; index < plannedPages.length; index++) {
        const planned = plannedPages[index];
        signal.throwIfAborted();
        const file = prepared.filesByPath.get(planned.note.path);
        if (file === void 0) throw new Error(`Prepared note is missing: ${planned.note.path}`);
        const ownership = pageOwnership(destination, planned.note.path);
        if (planned.operation === "create") {
          let page;
          try {
            page = await this.dependencies.repository.createPage(
              plan.snapshot.spaceKey,
              (_c = planned.parentPageId) != null ? _c : plan.snapshot.parentPageId,
              planned.note.title,
              PLACEHOLDER_BODY,
              signal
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
                type: "failed",
                title: planned.note.title,
                phase: "page-resolution",
                error: orphanedPageError(page, ownershipError, cleanupError, plan.snapshot.baseUrl)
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
          yield { type: "page-created", title: planned.note.title };
          resolved.push({ file, planned, pageId: page.id, webui: page.webui });
          if (planned.note.path === options.mainPath && !childrenPlanned) {
            const childPlan = await this.buildChildPlan(childCandidates, destination, plan.snapshot, page.id, signal);
            if (!childPlan.ok) {
              for (const issue of childPlan.issues) yield { type: "failed", title: issue.path, phase: "preflight", error: issue.message };
              yield completeEvent(files.length, succeeded);
              return;
            }
            plannedPages.push(...childPlan.pages);
            childrenPlanned = true;
          }
          continue;
        }
        const pageId = planned.pageId;
        if (planned.claimOwnership) {
          try {
            signal.throwIfAborted();
            if (overwrite !== void 0) claim = { pageId, ownership };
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
            for (const issue of childPlan.issues) yield { type: "failed", title: issue.path, phase: "preflight", error: issue.message };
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
              resolveLink: (target, sourcePath) => this.dependencies.notes.resolveLink(target, sourcePath)
            }
          );
          if (conversion.issues.length > 0) {
            throw new Error(`Unresolved image attachments: ${conversion.issues.map((issue) => issue.target).join(", ")}`);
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
              signal
            );
            yield {
              type: result === "created" ? "attachment-created" : "attachment-updated",
              title: item.planned.note.title,
              filename: image.attachmentName
            };
          }
          signal.throwIfAborted();
          const current = await this.dependencies.repository.getPage(item.pageId, signal);
          if (current === null) throw new Error(`Page ${item.pageId} disappeared.`);
          if (overwrite !== void 0) assertStillReviewed(current, overwrite, item.planned, plan.snapshot);
          signal.throwIfAborted();
          const { note } = item.planned;
          const title = overwrite !== void 0 ? current.title : publicationTitle(note, current);
          await this.dependencies.repository.updatePage(
            item.pageId,
            title,
            conversion.storage,
            current.version,
            signal
          );
          claim = null;
          const record = {
            ...plan.snapshot,
            parentPageId: (_d = item.planned.parentPageId) != null ? _d : plan.snapshot.parentPageId,
            destinationParentPageId: plan.snapshot.parentPageId,
            pageId: item.pageId,
            // A title-based webui link from before a rename can point to the wrong page.
            pageUrl: pageUrl(
              plan.snapshot.baseUrl,
              item.pageId,
              current.title === title ? (_e3 = current.webui) != null ? _e3 : item.webui : null
            ),
            // For a kept Confluence title, keep the old value so the rename stays detectable.
            // An overwrite drops it: a stale value could match and rename the page next time.
            pageTitle: title === note.title ? title : overwrite !== void 0 ? void 0 : (_f = note.publication) == null ? void 0 : _f.pageTitle
          };
          try {
            await this.dependencies.notes.writePublication(item.file, record);
          } catch (error) {
            failed++;
            yield {
              type: "failed",
              title: item.planned.note.title,
              phase: "metadata-write",
              error: errorMessage(error)
            };
            continue;
          }
          succeeded++;
          yield { type: "page-updated", title, pageUrl: record.pageUrl };
        } catch (error) {
          if (isAbort(error)) throw error;
          const remaining = claim === null ? null : await this.releaseClaim(claim);
          claim = null;
          failed++;
          yield {
            type: "failed",
            title: item.planned.note.title,
            phase: "content-update",
            error: errorMessage(withRemainingClaim(error, remaining))
          };
        }
      }
      yield completeEvent(files.length, succeeded);
    } catch (error) {
      const remaining = claim === null ? null : await this.releaseClaim(claim);
      if (remaining !== null) {
        failed++;
        yield { type: "failed", title: null, phase: "page-resolution", error: remaining };
      }
      if (isAbort(error)) {
        yield { type: "cancelled", succeeded, failed };
        return;
      }
      failed++;
      yield { type: "failed", title: null, phase: "preflight", error: errorMessage(error) };
      yield completeEvent(files.length, succeeded);
    }
  }
  async planOverwrite(note, destination, reference, signal, expectedVersion) {
    const result = await planOverwrite({
      baseUrl: this.dependencies.settings.confluenceUrl,
      destination,
      note,
      reference,
      signal,
      expectedVersion,
      repository: this.dependencies.repository
    });
    const others = (await this.dependencies.notes.findNotesForPage(result.page.id, result.plan.snapshot)).filter((path) => path !== note.path);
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
  async findMisplacedChildren(children, mainPageId, signal) {
    var _a4, _b, _c;
    const misplaced = [];
    for (const child of children) {
      const savedPageId2 = (_c = (_a4 = child.publication) == null ? void 0 : _a4.pageId) != null ? _c : (_b = child.legacyPublication) == null ? void 0 : _b.pageId;
      if (savedPageId2 === void 0) continue;
      signal.throwIfAborted();
      const page = await this.dependencies.repository.getPage(savedPageId2, signal);
      if (page !== null && page.parentPageId !== mainPageId) misplaced.push(child);
    }
    return misplaced;
  }
  /**
   * Undoes the claim of an overwrite that did not replace the page body, so the page is not
   * left managed by a note that has no record of it. Returns a message if the claim remains.
   */
  async releaseClaim(claim) {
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
  async buildChildPlan(children, destination, snapshot, parentPageId, signal) {
    if (children.length === 0) return { ok: true, snapshot, pages: [] };
    return buildPublicationPlan({
      baseUrl: snapshot.baseUrl,
      destination,
      notes: children,
      repository: this.dependencies.repository,
      signal,
      parentPageId
    });
  }
  async prepareCandidates(files, destination, signal) {
    const candidates = [];
    const filesByPath = /* @__PURE__ */ new Map();
    const failures = [];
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
            pageTitles: /* @__PURE__ */ new Map(),
            resolveLink: (target, sourcePath) => this.dependencies.notes.resolveLink(target, sourcePath)
          }
        );
        candidates.push({
          ...note,
          title,
          publication: readPublication(note.frontmatter, destination.id),
          legacyPublication: readLegacyPublication(note.frontmatter),
          images: [
            ...conversion.images,
            ...conversion.issues.map((issue) => ({ sourcePath: issue.target, resolvedPath: null }))
          ]
        });
        filesByPath.set(note.path, file);
      } catch (error) {
        if (isAbort(error)) throw error;
        failures.push({
          type: "failed",
          title: file.path,
          phase: "preflight",
          error: errorMessage(error)
        });
      }
    }
    return failures.length > 0 ? { failures } : { candidates, filesByPath };
  }
  async loadPublishedPageTitles(destination, selectedPaths, signal) {
    signal.throwIfAborted();
    const pageTitles = /* @__PURE__ */ new Map();
    for (const published of await this.dependencies.notes.listPublished(
      destination,
      this.dependencies.settings.titleSource
    )) {
      if (selectedPaths.has(published.path) || !isSamePublicationDestination(published.record, destination)) continue;
      signal.throwIfAborted();
      const page = await this.dependencies.repository.getPage(published.record.pageId, signal);
      if (page !== null && isPublishedPage(published.path, published.record, page, destination)) {
        pageTitles.set(published.path, page.title);
      }
    }
    signal.throwIfAborted();
    return pageTitles;
  }
  async rollbackCreatedPage(pageId) {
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
};
function assertStillReviewed(page, reviewed, planned, snapshot) {
  var _a4;
  if (page.version !== reviewed.version || page.spaceKey !== snapshot.spaceKey || page.parentPageId !== ((_a4 = planned.parentPageId) != null ? _a4 : snapshot.parentPageId) || !sameOwnership(page.ownership, {
    schemaVersion: 1,
    destinationId: snapshot.destinationId,
    sourcePath: planned.note.path
  })) {
    throw new Error(`Page "${page.title}" was edited or moved while publishing. Its body was not replaced. Review the page again.`);
  }
}
function sameOwnership(left, right) {
  return (left == null ? void 0 : left.schemaVersion) === right.schemaVersion && left.destinationId === right.destinationId && left.sourcePath === right.sourcePath;
}
function withRemainingClaim(error, remaining) {
  return remaining === null ? error : new Error(`${errorMessage(error)} ${remaining}`);
}
function isPublishedPage(sourcePath, record, page, destination) {
  var _a4;
  return page.id === record.pageId && page.spaceKey === destination.spaceKey && page.parentPageId === record.parentPageId && ((_a4 = page.ownership) == null ? void 0 : _a4.schemaVersion) === 1 && page.ownership.destinationId === destination.destinationId && page.ownership.sourcePath === sourcePath;
}
function createCleanupSignal() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CLEANUP_TIMEOUT_MS);
  return {
    signal: controller.signal,
    dispose: () => clearTimeout(timer)
  };
}
function validateInput(files, destination, baseUrl) {
  const failures = [];
  if (!destination.id.trim() || !destination.spaceKey.trim() || !destination.parentPageId.trim()) {
    failures.push({ title: null, message: "Destination is incomplete." });
  }
  try {
    const url = new URL(normalizeBaseUrl(baseUrl));
    if (!url.protocol || !url.host) throw new Error("invalid");
  } catch (e) {
    failures.push({ title: null, message: "Confluence base URL is invalid." });
  }
  for (const file of files) {
    if (file.extension.toLowerCase() !== "md") {
      failures.push({ title: file.path, message: `${file.path} is not a Markdown file.` });
    }
  }
  return failures;
}
function pageOwnership(destination, sourcePath) {
  return { schemaVersion: 1, destinationId: destination.id, sourcePath };
}
function resolutionFailure(title, error) {
  return { type: "failed", title, phase: "page-resolution", error: errorMessage(error) };
}
function orphanedPageError(page, ownershipError, cleanupError, baseUrl) {
  return [
    `Ownership creation failed: ${errorMessage(ownershipError)}.`,
    `Rollback failed: ${errorMessage(cleanupError)}.`,
    `Orphan page ${page.id}: ${pageUrl(baseUrl, page.id, page.webui)}`
  ].join(" ");
}
function pageUrl(baseUrl, pageId, webui) {
  const normalized = normalizeBaseUrl(baseUrl);
  const base = new URL(normalized);
  if (webui !== null) {
    if (/^[a-z][a-z\d+.-]*:\/\//i.test(webui)) {
      try {
        const candidate = new URL(webui);
        if (candidate.origin === base.origin && candidate.username === "" && candidate.password === "") return candidate.toString();
      } catch (e) {
      }
    } else if (!webui.startsWith("//")) {
      const basePath = base.pathname.replace(/\/+$/, "");
      const relativePath = webui.startsWith(`${basePath}/`) ? webui.slice(basePath.length) : webui;
      try {
        const candidate = new URL(`${normalized}/${relativePath.replace(/^\/+/, "")}`);
        const withinBasePath = basePath === "" || candidate.pathname === basePath || candidate.pathname.startsWith(`${basePath}/`);
        if (candidate.origin === base.origin && withinBasePath) return candidate.toString();
      } catch (e) {
      }
    }
  }
  return `${normalized}/pages/viewpage.action?pageId=${encodeURIComponent(pageId)}`;
}
function mimeTypeForPath(path) {
  var _a4;
  const extension = path.slice(path.lastIndexOf(".") + 1).toLowerCase();
  return (_a4 = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    svg: "image/svg+xml",
    webp: "image/webp"
  }[extension]) != null ? _a4 : "application/octet-stream";
}
function isAbort(error) {
  if (error instanceof DOMException && error.name === "AbortError") return true;
  return typeof error === "object" && error !== null && "code" in error && error.code === "aborted";
}
function completeEvent(total, succeeded) {
  return { type: "complete", succeeded, failed: Math.max(0, total - succeeded) };
}
function errorMessage(error) {
  return error instanceof Error ? error.message : String(error);
}

// src/confluence/repository.ts
var PAGE_EXPAND = "version,ancestors,space";
var ATTACHMENT_LIMIT = 100;
var ConfluenceRepository = class {
  constructor(transport) {
    this.transport = transport;
    this.attachmentCache = /* @__PURE__ */ new Map();
    this.uploadedAttachmentAliases = /* @__PURE__ */ new Map();
  }
  async getPage(pageId, signal) {
    let response;
    try {
      response = await this.transport.requestJson({
        method: "GET",
        path: `/rest/api/content/${encodeURIComponent(pageId)}?expand=${encodeURIComponent(PAGE_EXPAND)}`,
        signal
      });
    } catch (error) {
      if (error instanceof TransportError && error.status === 404) return null;
      throw error;
    }
    if (!isPageResponse(response)) throw new Error("Confluence returned an invalid page response.");
    if (response.type !== void 0 && response.type !== "page") {
      throw new Error(`Confluence content ${pageId} is a ${response.type}, not a page.`);
    }
    const ownership = await this.fetchOwnership(pageId, signal);
    return resolvePage(response, ownership);
  }
  async fetchOwnership(pageId, signal) {
    let response;
    try {
      response = await this.transport.requestJson({
        method: "GET",
        path: `/rest/api/content/${encodeURIComponent(pageId)}/property/${encodeURIComponent(PAGE_OWNERSHIP_PROPERTY)}`,
        signal
      });
    } catch (error) {
      if (error instanceof TransportError && error.status === 404) return null;
      throw error;
    }
    return parseOwnershipProperty(pageId, response);
  }
  async findPagesByTitle(spaceKey, title, signal) {
    var _a4;
    const query = new URLSearchParams({
      type: "page",
      spaceKey,
      title,
      expand: PAGE_EXPAND,
      limit: String(ATTACHMENT_LIMIT)
    });
    let path = `/rest/api/content?${query.toString()}`;
    const visited = /* @__PURE__ */ new Set();
    const pages = [];
    while (path !== void 0) {
      assertUnvisited(path, visited, "page search");
      const collection = pageCollection(await this.transport.requestJson({
        method: "GET",
        path,
        signal
      }), isPageResponse, "page");
      for (const page of collection.results) {
        const ownership = await this.fetchOwnership(page.id, signal);
        pages.push(resolvePage(page, ownership));
      }
      path = (_a4 = collection._links) == null ? void 0 : _a4.next;
    }
    return pages;
  }
  async createPage(spaceKey, parentId, title, body, signal) {
    const page = await this.transport.requestJson({
      method: "POST",
      path: "/rest/api/content",
      body: JSON.stringify({
        type: "page",
        title,
        space: { key: spaceKey },
        ancestors: [{ id: parentId }],
        body: { storage: { value: body, representation: "storage" } }
      }),
      headers: { "Content-Type": "application/json" },
      signal
    });
    if (!isPageResponse(page)) throw new Error("Confluence returned an invalid page response.");
    return resolvePage(page, null, { spaceKey, parentPageId: parentId });
  }
  async setPageOwnership(pageId, ownership, signal) {
    await this.transport.requestJson({
      method: "POST",
      path: `/rest/api/content/${encodeURIComponent(pageId)}/property`,
      body: JSON.stringify({ key: PAGE_OWNERSHIP_PROPERTY, value: ownership }),
      headers: { "Content-Type": "application/json" },
      signal
    });
  }
  async deletePageOwnership(pageId, signal) {
    await this.transport.requestEmpty({
      method: "DELETE",
      path: `/rest/api/content/${encodeURIComponent(pageId)}/property/${encodeURIComponent(PAGE_OWNERSHIP_PROPERTY)}`,
      signal
    });
  }
  async deletePage(pageId, signal) {
    await this.transport.requestEmpty({
      method: "DELETE",
      path: `/rest/api/content/${encodeURIComponent(pageId)}`,
      signal
    });
  }
  async updatePage(pageId, title, body, currentVersion, signal) {
    await this.transport.requestEmpty({
      method: "PUT",
      path: `/rest/api/content/${encodeURIComponent(pageId)}`,
      body: JSON.stringify({
        type: "page",
        title,
        version: { number: currentVersion + 1 },
        body: { storage: { value: body, representation: "storage" } }
      }),
      headers: { "Content-Type": "application/json" },
      signal
    });
  }
  async listAttachments(pageId, signal) {
    const cached = this.attachmentCache.get(pageId);
    if (cached !== void 0) return cached;
    const attachments = await this.fetchAttachments(pageId, signal);
    this.attachmentCache.set(pageId, attachments);
    return attachments;
  }
  async fetchAttachments(pageId, signal) {
    var _a4;
    let path = `/rest/api/content/${encodeURIComponent(pageId)}/child/attachment?limit=${ATTACHMENT_LIMIT}&expand=metadata`;
    const visited = /* @__PURE__ */ new Set();
    const attachments = /* @__PURE__ */ new Map();
    while (path !== void 0) {
      assertUnvisited(path, visited, "attachment listing");
      const collection = pageCollection(await this.transport.requestJson({
        method: "GET",
        path,
        signal
      }), isAttachmentResponse, "attachment");
      for (const attachment of collection.results) {
        attachments.set(attachment.title, attachment);
      }
      path = (_a4 = collection._links) == null ? void 0 : _a4.next;
    }
    return attachments;
  }
  async putAttachment(pageId, filename, data, mimeType, signal) {
    var _a4, _b;
    const multipart = buildMultipart(filename, data, mimeType);
    const attachments = await this.listAttachments(pageId, signal);
    const existing = (_b = attachments.get(filename)) != null ? _b : (_a4 = this.uploadedAttachmentAliases.get(pageId)) == null ? void 0 : _a4.get(filename);
    const encodedPageId = encodeURIComponent(pageId);
    const path = existing === void 0 ? `/rest/api/content/${encodedPageId}/child/attachment` : `/rest/api/content/${encodedPageId}/child/attachment/${encodeURIComponent(existing.id)}/data`;
    const response = await this.transport.requestJson({
      method: "POST",
      path,
      body: multipart.body,
      headers: {
        "Content-Type": `multipart/form-data; boundary=${multipart.boundary}`,
        "X-Atlassian-Token": "nocheck"
      },
      signal
    });
    const returned = attachmentFromUpload(response);
    if (existing !== void 0) {
      attachments.delete(filename);
      attachments.delete(existing.title);
    }
    attachments.set(returned.title, returned);
    let aliases = this.uploadedAttachmentAliases.get(pageId);
    if (aliases === void 0) {
      aliases = /* @__PURE__ */ new Map();
      this.uploadedAttachmentAliases.set(pageId, aliases);
    }
    aliases.set(filename, returned);
    return existing === void 0 ? "created" : "updated";
  }
};
function resolvePage(page, ownership, fallback) {
  var _a4, _b, _c, _d, _e3, _f, _g, _h, _i;
  const ancestors = (_a4 = page.ancestors) != null ? _a4 : [];
  return {
    id: page.id,
    title: page.title,
    spaceKey: (_d = (_c = (_b = page.space) == null ? void 0 : _b.key) != null ? _c : fallback == null ? void 0 : fallback.spaceKey) != null ? _d : "",
    parentPageId: ancestors.length === 0 ? (_e3 = fallback == null ? void 0 : fallback.parentPageId) != null ? _e3 : null : (_g = (_f = ancestors[ancestors.length - 1]) == null ? void 0 : _f.id) != null ? _g : null,
    version: page.version.number,
    webui: (_i = (_h = page._links) == null ? void 0 : _h.webui) != null ? _i : null,
    ownership
  };
}
function parseOwnershipProperty(pageId, response) {
  const value = isRecord4(response) ? response.value : void 0;
  if (typeof value !== "object" || value === null || !("schemaVersion" in value) || value.schemaVersion !== 1 || !("destinationId" in value) || typeof value.destinationId !== "string" || value.destinationId.length === 0 || !("sourcePath" in value) || typeof value.sourcePath !== "string" || value.sourcePath.length === 0) {
    throw new Error(`Confluence page ${pageId} has invalid ownership property data.`);
  }
  return {
    schemaVersion: 1,
    destinationId: value.destinationId,
    sourcePath: value.sourcePath
  };
}
function assertUnvisited(path, visited, operation) {
  if (visited.has(path)) throw new Error(`Confluence returned a pagination cycle during ${operation}.`);
  visited.add(path);
}
function attachmentFromUpload(response) {
  const attachment = isRecord4(response) && "results" in response ? pageCollection(response, isAttachmentResponse, "attachment").results[0] : response;
  if (attachment === void 0) throw new Error("Confluence attachment upload returned no attachment.");
  if (!isAttachmentResponse(attachment)) {
    throw new Error("Confluence returned an invalid attachment response.");
  }
  return attachment;
}
function buildMultipart(filename, data, mimeType) {
  const quotedFilename = quoteMultipartFilename(filename);
  if (/[\r\n]/.test(mimeType)) throw new Error("Attachment MIME type contains a line break.");
  if (/[\x00-\x1f\x7f]/.test(mimeType)) {
    throw new Error("Attachment MIME type contains a control character.");
  }
  const fileBytes = new Uint8Array(data);
  let boundary = "----obsidian-confluence-publisher-1";
  while (containsBytes(fileBytes, new TextEncoder().encode(boundary))) boundary += "-1";
  const encoder = new TextEncoder();
  const prefix = encoder.encode(
    `--${boundary}\r
Content-Disposition: form-data; name="file"; filename="${quotedFilename}"\r
Content-Type: ${mimeType}\r
\r
`
  );
  const suffix = encoder.encode(`\r
--${boundary}--\r
`);
  const body = new Uint8Array(prefix.length + fileBytes.length + suffix.length);
  body.set(prefix, 0);
  body.set(fileBytes, prefix.length);
  body.set(suffix, prefix.length + fileBytes.length);
  return { boundary, body };
}
function quoteMultipartFilename(filename) {
  if (/[\r\n]/.test(filename)) throw new Error("Attachment filename contains a line break.");
  if (/[\x00-\x1f\x7f]/.test(filename)) {
    throw new Error("Attachment filename contains a control character.");
  }
  return filename.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}
function pageCollection(value, isItem, itemName) {
  if (!isRecord4(value) || !Array.isArray(value.results) || !value.results.every(isItem) || typeof value.size !== "number") {
    throw new Error(`Confluence returned an invalid ${itemName} collection response.`);
  }
  if (value._links !== void 0 && (!isRecord4(value._links) || value._links.next !== void 0 && typeof value._links.next !== "string")) {
    throw new Error(`Confluence returned an invalid ${itemName} collection response.`);
  }
  return value;
}
function isPageResponse(value) {
  if (!isRecord4(value) || typeof value.id !== "string" || value.id.length === 0 || typeof value.title !== "string" || !isRecord4(value.version) || typeof value.version.number !== "number" || !Number.isSafeInteger(value.version.number)) return false;
  if (value.type !== void 0 && typeof value.type !== "string") return false;
  if (value.space !== void 0 && (!isRecord4(value.space) || typeof value.space.key !== "string")) return false;
  if (value.ancestors !== void 0 && (!Array.isArray(value.ancestors) || !value.ancestors.every((ancestor) => isRecord4(ancestor) && typeof ancestor.id === "string"))) return false;
  return true;
}
function isAttachmentResponse(value) {
  return isRecord4(value) && typeof value.id === "string" && value.id.length > 0 && typeof value.title === "string";
}
function isRecord4(value) {
  return typeof value === "object" && value !== null;
}
function containsBytes(haystack, needle) {
  outer: for (let start = 0; start <= haystack.length - needle.length; start += 1) {
    for (let index = 0; index < needle.length; index += 1) {
      if (haystack[start + index] !== needle[index]) continue outer;
    }
    return true;
  }
  return false;
}

// src/confluence/cloud-repository.ts
var PAGE_LIMIT = 100;
var ConfluenceCloudRepository = class extends ConfluenceRepository {
  constructor(transport, siteBaseUrl2, apiBaseUrl2 = siteBaseUrl2) {
    super(transport);
    this.spaceIdsByKey = /* @__PURE__ */ new Map();
    this.spaceKeysById = /* @__PURE__ */ new Map();
    const site = new URL(siteBaseUrl2);
    const api = new URL(apiBaseUrl2);
    this.origins = /* @__PURE__ */ new Set([site.origin, api.origin]);
    this.viaGateway = site.origin !== api.origin;
    this.contextPaths = [.../* @__PURE__ */ new Set([api.pathname, site.pathname])].map((path) => path.replace(/\/+$/, "")).filter((path) => path !== "").sort((left, right) => right.length - left.length);
  }
  async getPage(pageId, signal) {
    let response;
    try {
      response = await this.transport.requestJson({
        method: "GET",
        path: `/api/v2/pages/${encodeURIComponent(pageId)}?status=current`,
        signal
      });
    } catch (error) {
      if (error instanceof TransportError && error.status === 404) return null;
      throw error;
    }
    if (!isCloudPageResponse(response)) throw new Error("Confluence returned an invalid page response.");
    if (response.status !== void 0 && response.status !== "current") return null;
    const spaceKey = await this.spaceKeyForId(response.spaceId, signal);
    const ownership = await this.fetchCloudOwnership(pageId, signal);
    return resolveCloudPage(response, spaceKey, ownership);
  }
  async findPagesByTitle(spaceKey, title, signal) {
    const spaceId = await this.spaceIdForKey(spaceKey, signal);
    const query = new URLSearchParams({
      "space-id": spaceId,
      title,
      status: "current",
      limit: String(PAGE_LIMIT)
    });
    let path = `/api/v2/pages?${query.toString()}`;
    const visited = /* @__PURE__ */ new Set();
    const pages = [];
    while (path !== void 0) {
      assertUnvisited(path, visited, "page search");
      const collection = cloudCollection(await this.transport.requestJson({
        method: "GET",
        path,
        signal
      }), isCloudPageResponse, "page");
      for (const page of collection.results) {
        const pageSpaceKey = page.spaceId === spaceId ? spaceKey : await this.spaceKeyForId(page.spaceId, signal);
        const ownership = await this.fetchCloudOwnership(page.id, signal);
        pages.push(resolveCloudPage(page, pageSpaceKey, ownership));
      }
      path = this.nextPath(collection);
    }
    return pages;
  }
  async createPage(spaceKey, parentId, title, body, signal) {
    var _a4;
    const spaceId = await this.spaceIdForKey(spaceKey, signal);
    const page = await this.transport.requestJson({
      method: "POST",
      path: "/api/v2/pages",
      body: JSON.stringify({
        spaceId,
        status: "current",
        title,
        parentId,
        body: { representation: "storage", value: body }
      }),
      headers: { "Content-Type": "application/json" },
      signal
    });
    if (!isCloudPageResponse(page)) throw new Error("Confluence returned an invalid page response.");
    return resolveCloudPage({ ...page, parentId: (_a4 = page.parentId) != null ? _a4 : parentId }, spaceKey, null);
  }
  async setPageOwnership(pageId, ownership, signal) {
    await this.transport.requestJson({
      method: "POST",
      path: `/api/v2/pages/${encodeURIComponent(pageId)}/properties`,
      body: JSON.stringify({ key: PAGE_OWNERSHIP_PROPERTY, value: ownership }),
      headers: { "Content-Type": "application/json" },
      signal
    });
  }
  async deletePageOwnership(pageId, signal) {
    const property = await this.fetchOwnershipProperty(pageId, signal);
    if (property === void 0) return;
    if (typeof property.id !== "string" || property.id.length === 0) {
      throw new Error("Confluence returned an invalid content property response.");
    }
    await this.transport.requestEmpty({
      method: "DELETE",
      path: `/api/v2/pages/${encodeURIComponent(pageId)}/properties/${encodeURIComponent(property.id)}`,
      signal
    });
  }
  /**
   * Moves the page to the trash, then tries to purge it so rolled-back placeholders do
   * not accumulate there. Purging needs space admin permission and may hit the rollback
   * deadline, so any purge failure is ignored: the page has already left the published tree.
   */
  async deletePage(pageId, signal) {
    const path = `/api/v2/pages/${encodeURIComponent(pageId)}`;
    await this.transport.requestEmpty({ method: "DELETE", path, signal });
    try {
      await this.transport.requestEmpty({ method: "DELETE", path: `${path}?purge=true`, signal });
    } catch (e) {
    }
  }
  async updatePage(pageId, title, body, currentVersion, signal) {
    await this.transport.requestEmpty({
      method: "PUT",
      path: `/api/v2/pages/${encodeURIComponent(pageId)}`,
      body: JSON.stringify({
        id: pageId,
        status: "current",
        title,
        body: { representation: "storage", value: body },
        version: { number: currentVersion + 1 }
      }),
      headers: { "Content-Type": "application/json" },
      signal
    });
  }
  async fetchAttachments(pageId, signal) {
    let path = `/api/v2/pages/${encodeURIComponent(pageId)}/attachments?limit=${ATTACHMENT_LIMIT}`;
    const visited = /* @__PURE__ */ new Set();
    const attachments = /* @__PURE__ */ new Map();
    while (path !== void 0) {
      assertUnvisited(path, visited, "attachment listing");
      const collection = cloudCollection(await this.transport.requestJson({
        method: "GET",
        path,
        signal
      }), isCloudAttachmentResponse, "attachment");
      for (const attachment of collection.results) {
        attachments.set(attachment.title, {
          id: attachment.id,
          title: attachment.title,
          metadata: typeof attachment.mediaType === "string" ? { mediaType: attachment.mediaType } : void 0
        });
      }
      path = this.nextPath(collection);
    }
    return attachments;
  }
  async fetchCloudOwnership(pageId, signal) {
    const property = await this.fetchOwnershipProperty(pageId, signal);
    return property === void 0 ? null : parseOwnershipProperty(pageId, property);
  }
  async fetchOwnershipProperty(pageId, signal) {
    const query = new URLSearchParams({ key: PAGE_OWNERSHIP_PROPERTY });
    let response;
    try {
      response = await this.transport.requestJson({
        method: "GET",
        path: `/api/v2/pages/${encodeURIComponent(pageId)}/properties?${query.toString()}`,
        signal
      });
    } catch (error) {
      if (error instanceof TransportError && error.status === 404) return void 0;
      throw error;
    }
    const collection = cloudCollection(response, isRecord4, "content property");
    return collection.results.find((item) => item.key === PAGE_OWNERSHIP_PROPERTY);
  }
  async spaceIdForKey(spaceKey, signal) {
    const cached = this.spaceIdsByKey.get(spaceKey);
    if (cached !== void 0) return cached;
    const query = new URLSearchParams({ keys: spaceKey, limit: "1" });
    let response;
    try {
      response = await this.transport.requestJson({
        method: "GET",
        path: `/api/v2/spaces?${query.toString()}`,
        signal
      });
    } catch (error) {
      if (this.viaGateway && error instanceof TransportError && error.status === 404) {
        throw new Error(
          `The Atlassian API gateway returned 404 while looking up space ${spaceKey}. Check the Cloud ID, the API token, and its scopes.`
        );
      }
      throw error;
    }
    const collection = cloudCollection(response, isCloudSpaceResponse, "space");
    const space = collection.results.find((item) => item.key === spaceKey);
    if (space === void 0) {
      const differentCase = collection.results.find(
        (item) => item.key.toLowerCase() === spaceKey.toLowerCase()
      );
      if (differentCase !== void 0) {
        throw new Error(
          `Confluence space key ${spaceKey} does not match ${differentCase.key}; space keys are case-sensitive.`
        );
      }
      throw new Error(this.viaGateway ? `Confluence space ${spaceKey} was not found or is not visible to this account. Check that the scoped API token includes read:space:confluence.` : `Confluence space ${spaceKey} was not found or is not visible to this account.`);
    }
    this.rememberSpace(space);
    return space.id;
  }
  async spaceKeyForId(spaceId, signal) {
    const cached = this.spaceKeysById.get(spaceId);
    if (cached !== void 0) return cached;
    let response;
    try {
      response = await this.transport.requestJson({
        method: "GET",
        path: `/api/v2/spaces/${encodeURIComponent(spaceId)}`,
        signal
      });
    } catch (error) {
      if (error instanceof TransportError && error.status === 404) return "";
      throw error;
    }
    if (!isCloudSpaceResponse(response)) throw new Error("Confluence returned an invalid space response.");
    this.rememberSpace(response);
    return response.key;
  }
  rememberSpace(space) {
    this.spaceIdsByKey.set(space.key, space.id);
    this.spaceKeysById.set(space.id, space.key);
  }
  /**
   * v2 `_links.next` is root-relative and already contains a context path (`/wiki`, or
   * the gateway path), while the transport prefixes every request with the API base path.
   */
  nextPath(collection) {
    var _a4;
    const next = (_a4 = collection._links) == null ? void 0 : _a4.next;
    if (next === void 0) return void 0;
    let path = next;
    if (/^[a-z][a-z\d+.-]*:/i.test(next) || next.startsWith("//")) {
      const url = new URL(next);
      if (!this.origins.has(url.origin)) {
        throw new Error("Confluence returned a pagination link to a different origin.");
      }
      path = `${url.pathname}${url.search}`;
    }
    const contextPath = this.contextPaths.find((prefix) => path.startsWith(`${prefix}/`));
    if (contextPath !== void 0) return path.slice(contextPath.length);
    if (path.startsWith("/ex/")) {
      throw new Error("Confluence returned a pagination link for a different Cloud site.");
    }
    return path;
  }
};
function resolveCloudPage(page, spaceKey, ownership) {
  var _a4, _b, _c;
  return {
    id: page.id,
    title: page.title,
    spaceKey,
    parentPageId: (_a4 = page.parentId) != null ? _a4 : null,
    version: page.version.number,
    webui: (_c = (_b = page._links) == null ? void 0 : _b.webui) != null ? _c : null,
    ownership
  };
}
function cloudCollection(value, isItem, itemName) {
  if (!isRecord4(value) || !Array.isArray(value.results) || !value.results.every(isItem)) {
    throw new Error(`Confluence returned an invalid ${itemName} collection response.`);
  }
  if (value._links !== void 0 && (!isRecord4(value._links) || value._links.next !== void 0 && typeof value._links.next !== "string")) {
    throw new Error(`Confluence returned an invalid ${itemName} collection response.`);
  }
  return value;
}
function isCloudPageResponse(value) {
  if (!isRecord4(value) || typeof value.id !== "string" || value.id.length === 0 || typeof value.title !== "string" || typeof value.spaceId !== "string" || !isRecord4(value.version) || typeof value.version.number !== "number" || !Number.isSafeInteger(value.version.number)) return false;
  if (value.status !== void 0 && typeof value.status !== "string") return false;
  if (value.parentId !== void 0 && value.parentId !== null && typeof value.parentId !== "string") {
    return false;
  }
  if (value._links !== void 0 && (!isRecord4(value._links) || value._links.webui !== void 0 && typeof value._links.webui !== "string")) return false;
  return true;
}
function isCloudAttachmentResponse(value) {
  return isRecord4(value) && typeof value.id === "string" && value.id.length > 0 && typeof value.title === "string";
}
function isCloudSpaceResponse(value) {
  return isRecord4(value) && typeof value.id === "string" && value.id.length > 0 && typeof value.key === "string";
}

// src/confluence/connection-factory.ts
async function createConfluenceConnection(settings, readSecret2, createTransport = (options) => new NodeHttpTransport(options)) {
  const siteUrl = siteBaseUrl(settings);
  const requestUrl = apiBaseUrl(settings);
  validateConfluenceBaseUrl(siteUrl);
  validateConfluenceBaseUrl(requestUrl);
  const authorization = authorizationHeader(settings, await readSecret2(requiredSecret(settings)));
  const transport = createTransport({
    baseUrl: requestUrl,
    headers: { Authorization: authorization, Accept: "application/json" }
  });
  const repository = settings.deployment === "cloud" ? new ConfluenceCloudRepository(transport, siteUrl, requestUrl) : new ConfluenceRepository(transport);
  return { siteUrl, requestUrl, repository };
}

// src/main.ts
var KEYCHAIN_WRITES = /* @__PURE__ */ Symbol.for("confluence-publisher.keychain-writes");
function keychainWrites() {
  var _a4;
  const holder = globalThis;
  return (_a4 = holder[KEYCHAIN_WRITES]) != null ? _a4 : holder[KEYCHAIN_WRITES] = /* @__PURE__ */ new Set();
}
var ConfluencePublisherPlugin = class extends import_obsidian8.Plugin {
  constructor() {
    super(...arguments);
    this.settings = DEFAULT_SETTINGS;
    this.preparingReview = false;
    this.activePublish = null;
  }
  async onload() {
    await this.loadSettings();
    this.addSettingTab(new ConfluenceSettingTab(this.app, this));
    this.addCommand({
      id: "publish-selected",
      name: "Publish selected notes to Confluence",
      callback: () => {
        const picker = new FileSelectModal(
          this.app,
          (selection) => this.selectDestination((dest) => this.reviewPublish(dest, selection, picker))
        );
        picker.open();
      }
    });
    this.addCommand({
      id: "publish-current",
      name: "Publish current note to Confluence",
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (file === null || file.extension.toLowerCase() !== "md") return false;
        if (!checking) this.selectDestination((dest) => this.reviewPublish(dest, {
          files: [file],
          mainFile: file,
          outgoingChildPaths: /* @__PURE__ */ new Set()
        }));
        return true;
      }
    });
    this.addCommand({
      id: "overwrite-existing",
      name: "Overwrite existing Confluence page with current note",
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (file === null || file.extension.toLowerCase() !== "md") return false;
        if (!checking) this.selectDestination((dest) => {
          const picker = new OverwriteTargetModal(this.app, file.path, dest, (reference, signal) => this.reviewOverwrite(dest, file, reference, picker, signal));
          picker.open();
        });
        return true;
      }
    });
    this.addCommand({
      id: "update-published",
      name: "Update already published notes",
      callback: () => this.selectDestination((dest) => this.reviewPublish(dest))
    });
  }
  async loadSettings() {
    const data = await this.loadData();
    const { settings, migration } = await loadMigratedSettings(
      data,
      import_crypto5.randomUUID,
      (settings2) => this.saveData(settings2),
      () => this.app.secretStorage,
      keychainWrites()
    );
    this.settings = settings;
    this.reportMigration(migration);
  }
  reportMigration({ failed, pending, conflicts }) {
    const labels = (kinds) => kinds.map((kind) => SECRET_LABELS[kind]).join(", ");
    if (failed.length > 0) {
      new import_obsidian8.Notice(`Confluence Publisher could not copy these credentials to the Obsidian Keychain: ${labels(failed)}. They remain unencrypted in the plugin settings. Restart Obsidian to try again.`, 0);
    }
    if (pending.length > 0) {
      new import_obsidian8.Notice(`Confluence Publisher copied these credentials to the Obsidian Keychain: ${labels(pending)}. Restart Obsidian to finish. The unencrypted copy is deleted once the Keychain is confirmed to have saved them.`, 0);
    }
    for (const { kind, name } of conflicts) {
      new import_obsidian8.Notice(`The plugin settings contained a different ${SECRET_LABELS[kind]} than the selected Keychain secret. It was saved in the Keychain as "${name}". Check which one is current in the plugin settings.`, 0);
    }
  }
  selectDestination(onChoose) {
    if (this.activePublish !== null) {
      new import_obsidian8.Notice("A Confluence publish is already running.");
      return;
    }
    const destinations = this.settings.destinations.filter(
      (destination) => validateDestination(destination).length === 0
    );
    if (destinations.length === 0) {
      new import_obsidian8.Notice("Please configure a complete Confluence destination in settings.");
      return;
    }
    if (destinations.length === 1) {
      onChoose(destinations[0]);
      return;
    }
    new DestinationSelectModal(this.app, destinations, onChoose).open();
  }
  async reviewPublish(target, selection, picker) {
    var _a4;
    if (this.preparingReview || this.activePublish) {
      new import_obsidian8.Notice("A Confluence publish is already in progress.");
      return;
    }
    this.preparingReview = true;
    try {
      const destination = { ...target };
      const errors = validateDestination(destination);
      if (selection) errors.push(...validatePublishFiles(selection.files));
      if (errors.length) {
        new import_obsidian8.Notice(errors.join("\n"));
        return;
      }
      const { siteUrl, notes, publisher } = await this.createPublisher();
      const options = {
        mainPath: (_a4 = selection == null ? void 0 : selection.mainFile) == null ? void 0 : _a4.path,
        outgoingChildPaths: selection == null ? void 0 : selection.outgoingChildPaths
      };
      const files = await notes.prepareReview(destination.id, selection == null ? void 0 : selection.files);
      if (picker && !picker.containerEl.isConnected) return;
      if (!files.length) {
        new import_obsidian8.Notice("No notes are published to this destination.");
        return;
      }
      const review = { site: siteUrl, destination, files, options, canGoBack: !!picker };
      new PublishReviewModal(this.app, review, () => {
        picker == null ? void 0 : picker.close();
        void this.runPublish(review, publisher);
      }).open();
    } catch (error) {
      new import_obsidian8.Notice(error instanceof Error ? error.message : String(error));
    } finally {
      this.preparingReview = false;
    }
  }
  /** Throws a user-facing error, which the page input dialog shows next to the input. */
  async reviewOverwrite(target, file, input, picker, signal) {
    if (this.preparingReview || this.activePublish) {
      throw new Error("A Confluence publish is already in progress.");
    }
    this.preparingReview = true;
    try {
      const destination = { ...target };
      const reference = parsePageReference(input, siteBaseUrl(this.settings));
      const { siteUrl, notes, publisher } = await this.createPublisher(signal);
      signal.throwIfAborted();
      const files = await notes.prepareReview(destination.id, [file]);
      const overwrite = await publisher.inspectOverwrite(files[0], destination, reference, signal);
      if (signal.aborted) return;
      const options = { overwrite: { pageId: overwrite.pageId, version: overwrite.version } };
      const review = { site: siteUrl, destination, files, options, canGoBack: true, overwrite };
      new PublishReviewModal(this.app, review, () => {
        picker.close();
        void this.runPublish(review, publisher);
      }).open();
    } finally {
      this.preparingReview = false;
    }
  }
  async createPublisher(signal) {
    const settings = structuredClone(this.settings);
    const waiting = settings.credentialStore === "1password" ? new import_obsidian8.Notice("Reading the Confluence credential from 1Password\u2026", 0) : null;
    try {
      const { siteUrl, repository } = await createConfluenceConnection(
        settings,
        (kind) => readSecret(settings, kind, () => this.app.secretStorage, signal)
      );
      const notes = new ObsidianNoteRepository(this.app);
      const publisher = new Publisher({
        notes,
        repository,
        // Publication records and page links use the site URL, never the API gateway.
        settings: { ...settings, confluenceUrl: siteUrl }
      });
      return { siteUrl, notes, publisher };
    } finally {
      waiting == null ? void 0 : waiting.hide();
    }
  }
  async runPublish({ files, destination, options }, publisher) {
    if (this.activePublish !== null) {
      new import_obsidian8.Notice("A Confluence publish is already running.");
      return;
    }
    const controller = new AbortController();
    this.activePublish = controller;
    const progressModal = new ProgressModal(this.app, () => controller.abort());
    progressModal.open();
    try {
      for await (const event of publisher.publish(files, destination, controller.signal, options)) {
        progressModal.handleEvent(event);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      new import_obsidian8.Notice(`Publishing failed: ${message}`);
      progressModal.handleEvent({
        type: "failed",
        title: null,
        phase: "preflight",
        error: message
      });
      progressModal.handleEvent({ type: "complete", succeeded: 0, failed: files.length });
    } finally {
      this.activePublish = null;
    }
  }
};
