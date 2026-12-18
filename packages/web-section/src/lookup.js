// @ts-check
/**
 * The lookup shown from the Share Sheet: the whole answer for one shared app, or a plain line when what
 * was shared is not an app's App Store page.
 *
 * The prototype's Share Sheet scene draws it. The app's own action draws the same lookup with system
 * views, in `products/ios/Foldfinch/Answer/Lookup.swift`, and both take its words from `plain-answer`.
 * It draws inside a closed shadow root with its own stylesheet, like the section, and loads no code,
 * image or font from anywhere. Provider text only ever reaches the page through `textContent`.
 */
import { PROVIDERS } from "../../compat-core/src/providers/registry.js";
import { answerBlocks, appName, storeUrl } from "./answer.js";
import { h, plate } from "./draw.js";
import { LOOKUP_WORDS } from "../../plain-answer/src/shared.js";

/** @typedef {import("../../plain-answer/src/library.js").App} App */
/**
 * What the person opened in the lookup. Kept by the caller, so it survives a redraw.
 * @typedef {object} LookupState
 * @property {Set<string>} discs  Which lists of sources are opened.
 * @property {"tried" | "wrong" | "missing" | null} report  The report routes are shown, with this intent first.
 *
 * What the lookup shows now: an app's answer, or that nothing shared names an app.
 * @typedef {object} LookupView
 * @property {App | null} app
 * @property {string | null} [sharedHost]  With no app: the site the shared link goes to, if a link was shared.
 * @property {(providerId: string) => "pending" | "ok" | "failed"} [status]
 * @property {() => void} [retry]
 */

/** The lookup's stylesheet, put in by whichever build bundles this module. */
const CSS = /** @type {string} */ (/** @type {any} */ (globalThis).LOOKUP_CSS ?? "");

/** @returns {LookupState} */
export function lookupState() {
  return { discs: new Set(), report: null };
}

/**
 * @param {HTMLElement} host  An empty element the lookup fills.
 * @param {object} [options]
 * @param {string} [options.label]                  What the product calls itself.
 * @param {"light" | "dark" | null} [options.theme]  A fixed appearance. Without one it follows the system's.
 * @param {string} [options.text]                   `large` for the larger text size.
 * @param {string} [options.motion]                 `reduced` to draw without movement.
 * @param {string} [options.colour]                 `none` to draw every drawing in ink, without the colour code.
 * @param {LookupState} [options.state]
 * @param {(() => void) | null} [options.done]      Closes the lookup, where it draws its own way out.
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
  if (options.colour) root.dataset.colour = options.colour;
  const body = h("div", { class: "lk-body" });
  root.append(
    h("div", { class: "lk-top" }, h("h1", { class: "eyebrow" }, LOOKUP_WORDS.title),
      options.done ? h("button", { class: "btn btn-plain", onclick: options.done }, LOOKUP_WORDS.done) : null),
    body);
  shadow.append(root);

  const dark = options.theme ? null : globalThis.matchMedia?.("(prefers-color-scheme: dark)") ?? null;
  const applyTheme = () => { root.dataset.theme = options.theme ?? (dark?.matches ? "dark" : "light"); };
  applyTheme();
  dark?.addEventListener("change", applyTheme);

  const blocks = answerBlocks({
    status: (id) => view?.status?.(id) ?? "pending",
    retry: () => view?.retry?.(),
    report: (_app, focus) => {
      state.report = focus;
      draw();
      body.querySelector(".lk-report")?.scrollIntoView({ block: "nearest" });
    },
    open: state.discs,
    appLabel: label,
  });
  const feeds = PROVIDERS.filter((provider) => provider.feed);

  /** Where a report can go, in place of what owners say. @param {App} app */
  function reportPanel(app) {
    const close = h("button", { class: "btn btn-plain", onclick: () => { state.report = null; draw(); } }, LOOKUP_WORDS.close);
    const panel = h("section", { class: "lk-report", "aria-label": `Report on ${appName(app)}` },
      h("div", { class: "lk-report-head" }, h("h3", {}, `Report on ${appName(app)}`), close),
      h("p", { class: "foot" }, "Reports go to the communities, on their own sites."));
    panel.append(blocks.reportBody(app, /** @type {any} */ (state.report), {
      copyLink: () => void navigator.clipboard?.writeText(storeUrl(app)).catch(() => {}),
    }));
    return panel;
  }

  function draw() {
    if (!view) return;
    const { app } = view;
    if (!app) {
      body.replaceChildren(h("section", { class: "reading k-nothing" },
        h("div", { class: "reading-top" }, plate("nothing", false, { named: false, cls: "hero" }),
          h("div", {}, h("p", { class: "reading-word" }, LOOKUP_WORDS.nothing),
            h("p", { class: "reading-gloss" }, LOOKUP_WORDS.nothingGloss))),
        h("p", { class: "foot", style: "margin-top:12px" }, LOOKUP_WORDS.wentTo(view.sharedHost))));
      return;
    }
    body.replaceChildren(
      h("header", { class: "app-head" }, h("div", {},
        h("h2", { class: "app-name" }, app.name ?? `App Store ID ${app.id}`),
        app.name ? h("p", { class: "cap" }, `App Store ID ${app.id}`) : null)),
      blocks.readingBlock(app), state.report ? reportPanel(app) : blocks.ownersBlock(app),
      h("h3", { class: "section-title" }, "What each source says"), blocks.sources(app),
      h("div", { class: "credit cap" }, ...feeds.map((provider) => h("p", {}, /** @type {any} */ (provider.feed).attribution))),
      h("p", { class: "cap lk-from" }, LOOKUP_WORDS.from(label)));
  }

  return { show(next) { view = next; draw(); } };
}
