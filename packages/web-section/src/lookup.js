// @ts-check
/**
 * The lookup shown from the Share Sheet: the whole answer for one shared app, or a plain line when what
 * was shared is not an app's App Store page.
 *
 * It draws inside a closed shadow root with its own stylesheet, like the section, so the prototype and
 * the extension show the same thing from the same code. It loads no code, image or font from anywhere.
 *
 * Which app was shared is read from the shared link, by numeric App Store ID, and from nothing else.
 * Provider text only ever reaches the page through `textContent`.
 */
import { findAppStoreListing, parseAppStoreUrl } from "../../compat-core/src/app-store-url.js";
import { PROVIDERS } from "../../compat-core/src/providers/registry.js";
import { answerBlocks } from "./answer.js";
import { glyph, h } from "./draw.js";
import { followApp } from "./follow.js";

/** @typedef {import("../../../design/direction/library.js").App} App */
/** @typedef {import("../../compat-core/src/app-store-url.js").AppStoreListing} AppStoreListing */
/**
 * What the person opened in the lookup. Kept by the caller, so it survives a redraw.
 * @typedef {object} LookupState
 * @property {Set<string>} discs  Which lists of sources are opened.
 *
 * What the lookup shows now: an app's answer, or that nothing shared names an app.
 * @typedef {object} LookupView
 * @property {App | null} app
 * @property {string | null} [sharedHost]  With no app: the site the shared link goes to, if a link was shared.
 * @property {(providerId: string) => "pending" | "ok" | "failed"} [status]
 * @property {() => void} [retry]
 *
 * Where a link went when the lookup was asked to take it out.
 * @typedef {"opened" | "copied" | "none"} Went
 */

/** The lookup's stylesheet, put in by whichever build bundles this module. */
const CSS = /** @type {string} */ (/** @type {any} */ (globalThis).LOOKUP_CSS ?? "");

/** How much of what was shared is looked at. A share is one app, not a document. */
const MOST = 8;
const LONGEST = 4096;

/** @returns {LookupState} */
export function lookupState() {
  return { discs: new Set() };
}

/** @param {unknown} list @returns {string[]} */
function strings(list) {
  return Array.isArray(list) ? list.filter((item) => typeof item === "string").slice(0, MOST).map((item) => item.slice(0, LONGEST)) : [];
}

/**
 * Finds the App Store app in what a share handed over: its links first, then any text.
 *
 * @param {{ urls?: unknown, texts?: unknown } | null | undefined} shared
 * @returns {{ listing: AppStoreListing, link: string | null } | { listing: null, host: string | null }}
 *   With a listing: the link it was found in, for showing a name. Without: the site the first shared link goes to.
 */
export function readShared(shared) {
  const urls = strings(shared?.urls);
  const texts = strings(shared?.texts);
  for (const url of urls) {
    const listing = parseAppStoreUrl(url);
    if (listing) return { listing, link: url };
  }
  for (const text of [...texts, ...urls]) {
    const listing = findAppStoreListing(text);
    // The text may hold more than one link. The name is only taken from the one that carries this ID.
    if (listing) return { listing, link: new RegExp(`https?://\\S*?/id${listing.appId}(?!\\d)`, "i").exec(text)?.[0] ?? null };
  }
  for (const candidate of [...urls, ...texts.flatMap((text) => text.match(/https?:\/\/[^\s<>"']+/gi) ?? [])]) {
    try {
      const url = new URL(candidate);
      if (url.protocol === "https:" || url.protocol === "http:") return { listing: null, host: url.host.replace(/^www\./, "") };
    } catch { /* not a link */ }
  }
  return { listing: null, host: null };
}

/**
 * @param {HTMLElement} host  An empty element the lookup fills.
 * @param {object} [options]
 * @param {string} [options.label]                  What the product calls itself.
 * @param {"light" | "dark" | null} [options.theme]  A fixed appearance. Without one it follows the system's.
 * @param {string} [options.text]                   `large` for the larger text size.
 * @param {string} [options.motion]                 `reduced` to draw without movement.
 * @param {LookupState} [options.state]
 * @param {(() => void) | null} [options.done]      Closes the lookup, where it draws its own way out.
 * @param {((url: string) => Promise<Went>) | null} [options.open]
 *   Takes a link out, where the page cannot follow one itself. Without it, links are ordinary links.
 * @returns {{ show(view: LookupView): void }}
 */
export function mountLookup(host, options = {}) {
  const label = options.label ?? "Foldfinch";
  const state = options.state ?? lookupState();
  /** @type {LookupView | null} */ let view = null;

  const shadow = host.attachShadow({ mode: "closed" });
  try {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(CSS);
    shadow.adoptedStyleSheets = [sheet];
  } catch {
    shadow.append(h("style", {}, CSS));
  }
  const root = h("div", { class: "app ff lk" });
  if (options.text) root.dataset.text = options.text;
  if (options.motion) root.dataset.motion = options.motion;
  const body = h("div", { class: "lk-body" });
  const toast = h("p", { class: "lk-toast", role: "status" });
  root.append(
    h("div", { class: "lk-top" }, h("h1", { class: "eyebrow" }, "Check Duo compatibility"),
      options.done ? h("button", { class: "btn btn-plain", onclick: options.done }, "Done") : null),
    body, toast);
  shadow.append(root);

  const dark = options.theme ? null : globalThis.matchMedia?.("(prefers-color-scheme: dark)") ?? null;
  const applyTheme = () => { root.dataset.theme = options.theme ?? (dark?.matches ? "dark" : "light"); };
  applyTheme();
  dark?.addEventListener("change", applyTheme);

  let hide = 0;
  /** @param {string} message */
  function say(message) {
    toast.textContent = message;
    toast.classList.add("is-on");
    clearTimeout(hide);
    hide = /** @type {any} */ (setTimeout(() => toast.classList.remove("is-on"), 2600));
  }

  // An extension in the Share Sheet is not promised that it may open a link. Where the host has to be
  // asked, a link that could not leave is copied instead, and the lookup says which happened.
  const open = options.open;
  if (open) {
    root.addEventListener("click", (/** @type {any} */ event) => {
      const link = event.target?.closest?.("a[href]");
      if (!link) return;
      event.preventDefault();
      open(link.href).catch(() => "none").then((went) => {
        if (went === "copied") say("Links can't open from the Share Sheet. Link copied.");
        else if (went !== "opened") say("Links can't open from the Share Sheet.");
      });
    });
  }

  // A report ends on a community's own site, which a lookup in the Share Sheet cannot reach. No report
  // action is drawn here.
  const blocks = answerBlocks({
    status: (id) => view?.status?.(id) ?? "pending",
    retry: () => view?.retry?.(),
    report: null,
    open: state.discs,
    appLabel: label,
  });
  const feeds = PROVIDERS.filter((provider) => provider.feed);

  function draw() {
    if (!view) return;
    const { app } = view;
    if (!app) {
      const mark = glyph("nothing", false, "hero");
      mark.removeAttribute("role");
      mark.removeAttribute("aria-label");
      mark.setAttribute("aria-hidden", "true");
      body.replaceChildren(h("section", { class: "reading k-nothing" },
        h("div", { class: "reading-top" }, mark,
          h("div", {}, h("p", { class: "reading-word" }, "Nothing to check here"),
            h("p", { class: "reading-gloss" }, "This isn't an app's App Store page. Share an app from the App Store to check it."))),
        h("p", { class: "foot", style: "margin-top:12px" }, view.sharedHost ? `The shared link goes to ${view.sharedHost}.` : "No link was shared.")));
      return;
    }
    body.replaceChildren(
      h("header", { class: "app-head" }, h("div", {},
        h("h2", { class: "app-name" }, app.name ?? `App Store ID ${app.id}`),
        app.name ? h("p", { class: "cap" }, `App Store ID ${app.id}`) : null)),
      blocks.readingBlock(app), blocks.ownersBlock(app),
      h("h3", { class: "section-title" }, "What each source says"), blocks.sources(app),
      h("div", { class: "credit cap" }, ...feeds.map((provider) => h("p", {}, /** @type {any} */ (provider.feed).attribution))),
      h("p", { class: "cap lk-from" }, `${label} shows community data. It is not from Apple. To report how this app runs, look it up in ${label}.`));
  }

  return { show(next) { view = next; draw(); } };
}

/**
 * Looks up whatever the Share Sheet handed over, and keeps the answer drawn as the directories arrive.
 *
 * @param {object} how
 * @param {HTMLElement} how.host
 * @param {() => Promise<{ urls?: unknown, texts?: unknown } | null | undefined>} how.shared  What was shared, as plain strings.
 * @param {(question: { feed: string, want: "saved" | "current" | "fresh", have: string | null, app: number }) => Promise<any>} how.ask
 *   Asks whatever holds the directories' files for one provider's records about one app.
 * @param {(() => void) | null} [how.done]
 * @param {((url: string) => Promise<Went>) | null} [how.open]
 */
export function lookUpShared({ host, shared, ask, done = null, open = null }) {
  const lookup = mountLookup(host, { done, open });
  Promise.resolve().then(shared).catch(() => null).then((handed) => {
    const found = readShared(handed);
    if (!found.listing) {
      lookup.show({ app: null, sharedHost: found.host });
      return;
    }
    followApp({ id: found.listing.appId, storefront: found.listing.storefront, link: found.link, ask }, (view) => lookup.show(view));
  });
}
