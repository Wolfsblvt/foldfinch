// @ts-check
/**
 * The section shown on an app's App Store page: one bar that says how the app sits on an iPhone Duo,
 * which opens to what each community says and where to report.
 *
 * It draws inside a closed shadow root, so the page's styles do not reach it and its own do not leak
 * out. It reads nothing from the page it sits in: which app it is about is handed in, by App Store ID.
 * It loads no code, image or font from anywhere.
 *
 * Provider text only ever reaches the page through `textContent`.
 */
import { PROVIDERS, providerById } from "../../compat-core/src/providers/registry.js";
import { BASIS_WORDS, PRESENTATION_WORDS, deviceLine, readApp } from "../../../design/direction/reading.js";
import { answerBlocks, appName, storeUrl } from "./answer.js";
import { glyph, h, icon } from "./draw.js";

/** @typedef {import("../../../design/direction/library.js").App} App */
/**
 * What the person did with the section. Kept by the caller, so it survives a redraw.
 * @typedef {object} SectionState
 * @property {boolean} open      The bar is opened.
 * @property {boolean} hidden    The person hid the section on this page.
 * @property {"tried" | "wrong" | "missing" | null} report  The report routes are shown, with this intent first.
 * @property {Set<string>} discs  Which lists of sources are opened.
 *
 * What the section shows now.
 * @typedef {object} SectionView
 * @property {App} app
 * @property {(providerId: string) => "pending" | "ok" | "failed"} status
 * @property {() => void} retry
 */

/** The section's stylesheet, put in by whichever build bundles this module. */
const CSS = /** @type {string} */ (/** @type {any} */ (globalThis).SECTION_CSS ?? "");

/** @returns {SectionState} */
export function sectionState() {
  return { open: false, hidden: false, report: null, discs: new Set() };
}

/**
 * @param {HTMLElement} host  An empty element at the place the section belongs.
 * @param {object} [options]
 * @param {string} [options.label]                  What the product calls itself.
 * @param {"light" | "dark" | null} [options.theme]  A fixed appearance. Without one it follows the system's.
 * @param {string} [options.text]                   `large` for the larger text size.
 * @param {string} [options.motion]                 `reduced` to draw without movement.
 * @param {string} [options.colour]                 `none` to draw every drawing in ink, without the colour code.
 * @param {SectionState} [options.state]
 * @returns {{ show(view: SectionView): void, remove(): void }}
 */
export function mountSection(host, options = {}) {
  const label = options.label ?? "Foldfinch";
  const state = options.state ?? sectionState();
  /** @type {SectionView | null} */ let view = null;

  const shadow = host.attachShadow({ mode: "closed" });
  try {
    // A constructed sheet is not an inline style, so a page's content policy has no say over it.
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(CSS);
    shadow.adoptedStyleSheets = [sheet];
  } catch {
    shadow.append(h("style", {}, CSS));
  }
  const root = h("div", { class: "app ff" });
  if (options.text) root.dataset.text = options.text;
  if (options.motion) root.dataset.motion = options.motion;
  if (options.colour) root.dataset.colour = options.colour;
  shadow.append(root);

  const dark = options.theme ? null : globalThis.matchMedia?.("(prefers-color-scheme: dark)") ?? null;
  const applyTheme = () => { root.dataset.theme = options.theme ?? (dark?.matches ? "dark" : "light"); };
  applyTheme();
  dark?.addEventListener("change", applyTheme);

  const blocks = answerBlocks({
    status: (id) => view?.status(id) ?? "pending",
    retry: () => view?.retry(),
    report: (_app, focus) => { state.report = focus; draw(); },
    open: state.discs,
    appLabel: label,
  });
  const feeds = PROVIDERS.filter((provider) => provider.feed);

  /** The link is for pasting into a community's form. @param {App} app */
  function copyLink(app) {
    navigator.clipboard?.writeText(storeUrl(app)).catch(() => {});
  }

  /** @param {App} app */
  function reportPanel(app) {
    const close = h("button", { class: "btn btn-plain", onclick: () => { state.report = null; draw(); } }, "Done");
    const panel = h("section", { class: "sec-report", "aria-label": `Report on ${appName(app)}` },
      h("div", { class: "sec-report-head" }, h("h3", {}, `Report on ${appName(app)}`), close),
      h("p", { class: "foot" }, "Reports go to the communities, on their own sites."));
    panel.append(blocks.reportBody(app, /** @type {any} */ (state.report), { copyLink }));
    return panel;
  }

  function draw() {
    if (!view) return;
    const { app } = view;
    if (state.hidden) {
      root.replaceChildren(h("div", { class: "sec-hidden" }, icon("mark", "mark"), h("p", { class: "cap" }, "Duo compatibility is hidden on this page."),
        h("button", { class: "btn btn-plain", onclick: () => { state.hidden = false; draw(); } }, "Show")));
      return;
    }
    const shown = blocks.visible(app);
    const reading = readApp(shown);
    // Until a directory has answered, and when none could be reached, an empty result is not "nothing known".
    const checking = !shown.length && feeds.some((provider) => view?.status(provider.id) === "pending");
    const unreached = !shown.length && !checking && feeds.some((provider) => view?.status(provider.id) === "failed");
    const sub = checking ? "Loading…" : unreached ? "Couldn't reach a directory." : reading.kind === "disagree" ? "Open to see both."
      : reading.lead ? `${deviceLine(reading.lead)} · ${BASIS_WORDS[reading.lead.basis].short} · ${providerById(reading.lead.provider)?.name}` : "No reports yet.";

    const wrap = h("section", { class: "sec disc", "data-open": String(state.open), "aria-label": "Duo compatibility, from community data" });
    const bar = h("button", { class: `sec-bar disc-toggle k-${reading.kind}`, "aria-expanded": String(state.open) },
      glyph(reading.kind, reading.tested),
      h("span", { class: "sec-main" }, h("span", { class: "eyebrow", style: "display:block" }, "On iPhone Duo · community data"),
        h("span", { class: "sec-word", style: "display:block;color:var(--label)" }, checking ? "Checking" : unreached ? "Couldn't check" : PRESENTATION_WORDS[reading.kind].word),
        h("span", { class: "foot" }, sub)),
      h("span", { class: "chev" }, icon("chevron")));
    if (checking) bar.setAttribute("aria-busy", "true");
    bar.addEventListener("click", () => {
      state.open = !state.open;
      wrap.dataset.open = String(state.open);
      bar.setAttribute("aria-expanded", String(state.open));
    });
    wrap.append(bar, h("div", { class: "disc-body" }, h("div", {}, h("div", { class: "sec-body" },
      h("p", { class: "foot", style: "margin-bottom:10px" }, checking ? "Loading the directories." : unreached ? "Try again in a moment." : PRESENTATION_WORDS[reading.kind].gloss),
      state.report ? reportPanel(app) : blocks.ownersBlock(app), h("div", { style: "height:12px" }), blocks.sources(app),
      h("div", { class: "credit cap" }, ...feeds.map((provider) => h("p", {}, /** @type {any} */ (provider.feed).attribution)))))),
      h("div", { class: "sec-foot" }, icon("mark", "mark"), h("p", { class: "cap" }, `Added by ${label}, from community data. Not from Apple.`),
        h("button", { class: "btn btn-plain", onclick: () => { state.hidden = true; draw(); } }, "Hide")));
    root.replaceChildren(wrap);
  }

  return {
    show(next) { view = next; draw(); },
    remove() {
      dark?.removeEventListener("change", applyTheme);
      host.remove();
    },
  };
}
