// @ts-check
/**
 * What surrounds the prototype: on a wide screen, a board with a device that folds and a wall of
 * states; on a phone or a Duo, the prototype alone, filling the window and following its real shape.
 */
import { glyph } from "../../packages/web-section/src/draw.js";
import { EXAMPLES, mount, useDirectories } from "./app.js";
import { followDirectories, hostPort } from "./live.js";
import { PRESENTATION_WORDS } from "../../packages/plain-answer/src/reading.js";
import { EXAMPLE_SCREENS, listLines } from "../../packages/plain-answer/src/shots.js";
import { readStatus } from "./lookups.js";
import { PROVIDERS } from "../../packages/compat-core/src/providers/registry.js";
import { readSeenList } from "../../packages/plain-answer/src/sightings.js";

/** @param {string} tag @param {Record<string, any> | null} [props] @param {...(Node | string | null | false)} kids @returns {any} */
function el(tag, props, ...kids) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === "class") node.className = value;
    else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? "" : String(value));
  }
  for (const kid of kids) if (kid) node.append(kid);
  return node;
}

// Screen sizes in points, from Apple's screenshot sizes for iPhone Duo at an assumed 3x scale. The safe
// areas are the ones a Duo reported: a column for vertical bars on the trailing edge and the home indicator.
const DUO_RAIL = { top: 0, right: 84, bottom: 34, left: 0 };
const POSES = {
  outer: { layout: "compact", insets: DUO_RAIL, width: 466, height: 678, label: "Folded" },
  inner: { layout: "regular", insets: DUO_RAIL, width: 951, height: 669, label: "Unfolded" },
};
const SURFACES = { app: "The app", safari: "Safari section", share: "Share Sheet" };
const SCENARIOS = { fresh: "Up to date", loading: "Loading", down: "A source is down", offline: "Offline", first: "First use" };
const SHOTS = ["steps", "pick", "reading", "asking", "back", "live", "review", "offline", "blank", "done", "read"];

const PETIT = 6776621908, NETFLIX = 363590051, NOTION = 1232780281, MCD = 922103212, WHATSAPP = 310633997;
const ABSENT = EXAMPLES.find((example) => example.label.includes("Nothing known"))?.id ?? PETIT;
// A made-up library for the board: a few of the sample's apps, and one no directory lists.
const MINE = new Set([PETIT, NETFLIX, NOTION, MCD, WHATSAPP, ABSENT]);

/**
 * Drawn stand-ins for app icons, so the board and a photograph can show where icons go without
 * showing anyone's icon. Real icons come from the app and are never part of this page.
 * @type {import("./icons.js").AskIcons}
 */
const standInIcons = async (ids) => ({ icons: Object.fromEntries(ids.map((id) => [id, `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">`
  + `<stop offset="0" stop-color="hsl(${id % 360} 72% 64%)"/><stop offset="1" stop-color="hsl(${(id % 360) + 40} 72% 40%)"/></linearGradient></defs>`
  + `<rect width="100" height="100" fill="url(#g)"/><circle cx="${32 + (id % 36)}" cy="${34 + (id % 31)}" r="20" fill="#fff" fill-opacity=".88"/>`
  + `<rect x="18" y="${58 + (id % 14)}" width="64" height="11" rx="5.5" fill="#fff" fill-opacity=".55"/></svg>`)}`])) });

const WALL = [
  { title: "Folded: an inferred answer", note: "Petit Planet. Hollow mark: build metadata, nobody tested it.", pose: "outer", opts: { appId: PETIT, detail: true } },
  { title: "Unfolded: the list joins the answer", note: "Netflix. Two directories, one Apple announcement behind both.", pose: "inner", opts: { appId: NETFLIX } },
  { title: "Sources disagree", note: "Notion. Both sides shown, neither picked.", pose: "inner", opts: { appId: NOTION } },
  { title: "The one device test", note: "McDonald's. Solid mark.", pose: "outer", opts: { appId: MCD, detail: true } },
  { title: "Nothing known", note: "An app no directory lists. Unknown, not broken.", pose: "outer", opts: { appId: ABSENT, detail: true } },
  { title: "Reporting", note: "Routes by what you want to say. A correction goes to its source.", pose: "outer", opts: { appId: PETIT, detail: true, report: "tried" } },
  { title: "Look Up, first use", note: "Three ways in, and the honest count.", pose: "outer", opts: { appId: PETIT, scenario: "first" } },
  { title: "Communities", note: "Owner communities first. Attribution and the default report site.", pose: "inner", opts: { appId: PETIT, tab: "communities" } },
  { title: "Library", note: "Your apps, each with its answer, and what you saw yourself.", pose: "outer", opts: { appId: PETIT, tab: "library", saved: MINE } },
  { title: "Library, empty", note: "Nothing yet, and the two ways to fill it.", pose: "outer", opts: { appId: PETIT, tab: "library", saved: new Set() } },
  { title: "From screenshots: the steps", note: "Leading to the list of apps in Settings is steps. The button opens the one page an app may open.", pose: "outer", opts: { appId: PETIT, tab: "library", shotsAt: "steps" } },
  { title: "From screenshots: what was found", note: "Unfolded, beside the library. What needs a look comes first: the first app is chosen and marked as a guess.", pose: "inner", opts: { appId: PETIT, tab: "library", shotsAt: "review" } },
  { title: "From screenshots: found, folded", note: "Names no directory has were looked up in the App Store on the way. Apple's own apps have a section.", pose: "outer", opts: { appId: PETIT, tab: "library", shotsAt: "review" } },
  { title: "From screenshots: asking the App Store", note: "A long list takes minutes at Apple's pace. It counts what the directories placed and what Apple found, says how long the rest takes, and what happens if you leave.", pose: "outer", opts: { appId: PETIT, tab: "library", shotsAt: "asking" } },
  { title: "From screenshots: back after leaving", note: "The app kept asking while you were elsewhere, and says how far it got.", pose: "outer", opts: { appId: PETIT, tab: "library", shotsAt: "back" } },
  { title: "From screenshots: found so far, still asking", note: "What's found shows while the asking goes on. New finds come in below without moving what you're looking at.", pose: "outer", opts: { appId: PETIT, tab: "library", shotsAt: "live" } },
  { title: "From screenshots: the App Store can't be reached", note: "What the directories know is still found. The other names wait, and say so.", pose: "outer", opts: { appId: PETIT, tab: "library", shotsAt: "review", storeDown: true } },
  { title: "From screenshots: nothing readable", note: "Says what reads best, and offers to choose again.", pose: "outer", opts: { appId: PETIT, tab: "library", shotsAt: "blank" } },
  { title: "Loading", note: "One directory in, one still coming. The answer says which.", pose: "outer", opts: { appId: WHATSAPP, detail: true, scenario: "loading", hold: true } },
  { title: "A source is down", note: "It says it couldn't check, and offers to try again.", pose: "outer", opts: { appId: WHATSAPP, detail: true, scenario: "down" } },
  { title: "With app icons", note: "Stand-ins here. In the app, Apple's badge sits under the name and opens the store page.", pose: "outer", opts: { appId: NOTION, detail: true, onIcons: standInIcons } },
  { title: "Using the Share Sheet", note: "The way on the Duo. Nothing to switch on, so the button opens an app to try it on.", pose: "outer", opts: { appId: PETIT, tab: "settings", selected: { type: "guide", id: "share" } } },
  { title: "Turning on Safari", note: "Says first that it does nothing on the Duo by default, then the steps for an iPad.", pose: "outer", opts: { appId: PETIT, tab: "settings", selected: { type: "guide", id: "safari" } } },
  { title: "Safari: collapsed", note: "One line under the app's name. Marked as community data.", pose: "outer", opts: { surface: "safari", appId: PETIT } },
  { title: "Safari: open", note: "The same rows as the app, inside the page.", pose: "inner", opts: { surface: "safari", appId: NOTION, sectionOpen: true } },
  { title: "Share Sheet", note: "The whole answer without leaving the App Store.", pose: "outer", opts: { surface: "share", appId: NETFLIX } },
  { title: "Share Sheet, unfolded", note: "An app no directory lists. Unknown, not broken.", pose: "inner", opts: { surface: "share", appId: ABSENT } },
  { title: "Share Sheet: reporting", note: "The same routes as in the app. A form that cannot open is copied, and the sheet says so.", pose: "outer", opts: { surface: "share", appId: NETFLIX, report: "tried" } },
  { title: "Share Sheet: not an app", note: "Any link can be shared to it. It says plainly when there is nothing to check.", pose: "outer", opts: { surface: "share", appId: PETIT, sharedOther: "example.com" } },
  { title: "Dark", note: "Same hierarchy, same marks.", pose: "outer", opts: { appId: NOTION, detail: true, theme: "dark" } },
];

const ASKS = [
  ["The words.", "Designed for Duo · Fills the display · Letterboxed · Mixed · Support mentioned · Nothing known yet. “Designed for Duo” avoids Apple's “made for” badge wording; “Built for Duo” is DuoKits' own label. Say which words feel wrong in your mouth."],
  ["The picture as the answer.", "Every answer is a small drawing of the unfolded display. Solid means someone ran it on a device; hollow means it was said or inferred. No tiers, no medals, no score. Is that enough at a glance?"],
  ["Never picking a side.", "When sources differ the headline is “Sources disagree”, even if one side has the stronger basis. The alternative leads with the stronger side and notes the other."],
  ["Reports before sources.", "“Has anyone tried it on a Duo?” sits above the per-source list, because the lived evidence is the part that is missing. Too forward, or right?"],
  ["Unfolding adds, never rearranges.", "The answer keeps its place and size on the trailing half; the list arrives beside it, split on the hinge. Half-folded changes nothing."],
  ["Four places.", "Look Up, Library, Communities, Settings. Communities is a destination of its own, not a page inside Settings."],
  ["App icons.", "Lettered tiles here, real icons in the app: from Apple, beside Apple's badge in an answer. Say if the icon in a row and the badge under the name sit right."],
  ["Temperature.", "Calm neutral surfaces, one colour per kind of answer, glass only on controls. Say if you want more character than this."],
];

/** @param {Record<string, string>} options @param {string} value @param {(value: string) => void} onpick */
function segmented(options, value, onpick) {
  const seg = el("div", { class: "seg" });
  for (const [id, label] of Object.entries(options)) {
    seg.append(el("button", { "aria-pressed": String(id === value), onclick: () => {
      for (const button of seg.children) button.setAttribute("aria-pressed", String(button === seg.children[Object.keys(options).indexOf(id)]));
      onpick(id);
    } }, label));
  }
  return seg;
}
/** @param {string} label @param {Node} control */
const control = (label, control) => el("label", { class: "ctl" }, el("span", {}, label), control);

function appSelect(/** @type {number} */ value, /** @type {(id: number) => void} */ onpick) {
  const select = el("select", { "aria-label": "Example app" });
  for (const example of EXAMPLES) select.append(el("option", { value: example.id, selected: example.id === value }, example.label));
  select.addEventListener("change", () => onpick(Number(select.value)));
  return select;
}

function board() {
  const view = { surface: "app", pose: "outer", appId: PETIT, scenario: "fresh", theme: "light", text: "default", motion: "full", glass: "glass", saved: MINE };
  const screen = el("div", { class: "screen" });
  const device = el("div", { class: "device", "data-pose": view.pose }, screen, el("div", { class: "cam" }), el("div", { class: "crease" }));
  /** @type {ReturnType<typeof mount>} */ let live;

  /** @param {Record<string, any>} [extra] */
  function remount(extra = {}) {
    live?.destroy();
    const pose = POSES[/** @type {keyof typeof POSES} */ (view.pose)];
    live = mount(screen, { ...view, layout: pose.layout, insets: pose.insets, status: true, detail: true, ...extra });
  }
  /** @param {string} pose */
  function fold(pose) {
    view.pose = pose;
    device.dataset.pose = pose;
    const shape = POSES[/** @type {keyof typeof POSES} */ (pose)];
    live.set({ layout: shape.layout, insets: shape.insets });
    rebuildControls();
  }

  const controls = el("div", { class: "controls" });
  function rebuildControls() {
    controls.replaceChildren(
      control("Surface", segmented(SURFACES, view.surface, (surface) => { view.surface = surface; remount(); })),
      control("Device", segmented({ outer: "Folded", inner: "Unfolded" }, view.pose, fold)),
      control("App", appSelect(view.appId, (appId) => { view.appId = appId; live.set({ appId, picked: true, view: "detail" }); })),
      control("Situation", segmented(SCENARIOS, view.scenario, (scenario) => { view.scenario = scenario; live.set({ scenario }); })),
      control("Appearance", segmented({ light: "Light", dark: "Dark" }, view.theme, (theme) => { view.theme = theme; live.set({ theme }); })),
      control("Text", segmented({ default: "Default", large: "Larger" }, view.text, (text) => { view.text = text; live.set({ text }); })),
      control("Motion", segmented({ full: "Full", reduced: "Reduced" }, view.motion, (motion) => { view.motion = motion; live.set({ motion }); })),
      control("Glass", segmented({ glass: "Glass", solid: "Reduced transparency" }, view.glass, (glass) => { view.glass = glass; live.set({ glass }); })));
  }

  const wall = el("div", { class: "gallery" });
  for (const item of WALL) {
    const pose = POSES[/** @type {keyof typeof POSES} */ (item.pose)];
    const scale = 0.5;
    const holder = el("div", { class: "thumb-scale", style: `width:${pose.width}px;height:${pose.height}px;transform:scale(${scale})`, inert: true });
    mount(holder, { layout: pose.layout, insets: pose.insets, status: true, hold: true, motion: "reduced", saved: MINE, ...item.opts });
    wall.append(el("button", { class: "thumb", onclick: () => {
      Object.assign(view, { surface: "app", scenario: "fresh", theme: "light", saved: MINE }, item.opts, { pose: item.pose });
      device.dataset.pose = item.pose;
      remount({ ...item.opts, hold: false });
      rebuildControls();
      device.scrollIntoView({ behavior: "smooth", block: "center" });
    } },
    el("div", { class: "thumb-frame", style: `width:${pose.width * scale}px;height:${pose.height * scale}px` }, holder),
    el("b", {}, item.title), el("small", {}, item.note)));
  }

  const words = el("div", { class: "words" });
  for (const kind of ["duo-specific", "fills-display", "letterboxed", "partial", "mentioned", "listed", "nothing", "disagree"]) {
    const card = el("div", { class: "app", "data-theme": "dark" });
    card.append(el("div", { class: `w-top k-${kind}` }, glyph(kind, false), el("span", { style: "color:var(--label)" }, PRESENTATION_WORDS[kind].word)),
      el("p", { class: "foot", style: "margin-top:8px" }, PRESENTATION_WORDS[kind].gloss));
    words.append(card);
  }

  remount();
  rebuildControls();
  document.body.replaceChildren(el("main", { class: "board" },
    el("span", { class: "tag" }, "Proposed · not ratified"),
    el("h1", {}, "Experience direction"),
    el("p", {}, "A compatibility companion for iPhone Duo: the app, the section on App Store pages in Safari, and the Share Sheet lookup. Every screen below is drawn from the real provider specimens through the real core. Fold and unfold the device, tap through it, then tell me what is wrong."),
    el("p", {}, el("a", { href: "#solo", style: "color:#7fb2ff;font-weight:600", onclick: () => setTimeout(start) }, "Open it as the app, filling this window"), " — do that on the Duo itself and fold it for real."),
    controls,
    el("div", { class: "stage" }, el("div", {}, device, el("p", { class: "stage-cap" }, "It is live: tap rows, open evidence, report, switch tabs, then fold it. Selection, scroll position and open evidence stay put."))),
    el("h2", {}, "The wall"),
    el("p", {}, "The same prototype in the states that matter. Tap one to put it on the device above."),
    wall,
    el("h2", {}, "The words, and the picture"),
    el("p", {}, "The picture is the unfolded display and how the app sits on it. It is drawn solid only when a source says a physical Duo was used; everything said or inferred is hollow. Today nearly everything is hollow, and the design says so without apologising for it."),
    words,
    el("h2", {}, "Where I want your taste"),
    el("ul", { class: "asks" }, ...ASKS.map(([title, body]) => el("li", {}, el("b", {}, title + " "), body)))));
}

const TAB_IDS = ["lookup", "library", "communities", "settings"];

/**
 * Reads a scene from the address, as in `#solo?tab=library&theme=dark`, so one screen can be opened
 * directly: by a link, or by the iOS shell when a build is photographed. Anything it does not know is ignored.
 */
function scene() {
  const asked = new URLSearchParams(location.hash.split("?")[1] ?? "");
  /** @param {string} key @param {readonly string[]} allowed */
  const one = (key, allowed) => { const value = asked.get(key) ?? ""; return allowed.includes(value) ? { [key]: value } : {}; };
  const app = Number(asked.get("app"));
  // A desktop browser has no safe areas. `inset=0,84,34,0` (top, right, bottom, left) previews a Duo's.
  const inset = (asked.get("inset") ?? "").split(",").map(Number);
  return {
    view: { ...one("surface", Object.keys(SURFACES)), ...one("scenario", Object.keys(SCENARIOS)), ...one("theme", ["light", "dark"]),
      // `colour=none` draws every drawing in ink, as with the colour code turned off.
      ...one("text", ["default", "large"]), ...one("colour", ["light", "none"]), ...(Number.isSafeInteger(app) && app > 0 ? { appId: app } : {}),
      // `icons=1` draws stand-in icons, for a photograph. Inside the app with real data, the app's own win.
      ...(asked.get("icons") === "1" ? { onIcons: standInIcons } : {}),
      // `shared=other` shows the Share Sheet lookup's answer to a link that is not an app's page.
      ...(asked.get("shared") === "other" ? { sharedOther: "example.com" } : {}) },
    first: { ...one("tab", TAB_IDS), ...one("report", ["tried", "wrong", "missing"]),
      // `shots=<stage>` opens adding from screenshots at that stage, and `shots=read` has whoever hosts the page
      // read the made-up screens; `part=seen` shows the Library's other half; `have=none` empties the library.
      ...(SHOTS.includes(asked.get("shots") ?? "") ? { tab: "library", shotsAt: asked.get("shots") === "offline" ? "review" : asked.get("shots"), storeDown: asked.get("shots") === "offline" } : {}),
      ...(asked.get("part") === "seen" ? { part: "seen" } : {}), ...(asked.get("have") === "none" ? { saved: new Set() } : {}),
      ...(asked.get("detail") === "1" ? { detail: true } : {}), ...(asked.get("open") === "1" ? { sectionOpen: true } : {}),
      // `guide=safari`, `guide=share` or `guide=siri` opens that setup screen.
      ...(["safari", "share", "siri"].includes(asked.get("guide") ?? "") ? { selected: { type: "guide", id: asked.get("guide") } } : {}),
      // `diag=1` opens Settings' "Version and diagnostics".
      ...(asked.get("diag") === "1" ? { selected: { type: "diagnostics" } } : {}),
      // `guide=look` opens Appearance: the app's icon and the answer colours.
      ...(asked.get("guide") === "look" ? { selected: { type: "look" } } : {}),
      // `guide=privacy` opens Privacy: what leaves the device and what stays.
      ...(asked.get("guide") === "privacy" ? { selected: { type: "privacy" } } : {}),
      // `source=<provider id>` opens that community's own page.
      ...(PROVIDERS.some((provider) => provider.id === asked.get("source")) ? { selected: { type: "provider", id: asked.get("source") } } : {}),
      // `seen=add` opens the "What do you see?" sheet over the app.
      ...(asked.get("seen") === "add" ? { seenSheet: true } : {}),
      // `myreport=<source id>` opens "Your report" over the app's kept observation; `as=json` shows it as JSON.
      ...(asked.has("myreport") ? { myReport: { source: (asked.get("myreport") ?? "").slice(0, 40), form: asked.get("as") === "json" ? "json" : "text" } } : {}),
      // `pick=<words>` opens the sheet that chooses the app first, with the words typed.
      ...(asked.has("pick") ? { seenPick: (asked.get("pick") ?? "").replace(/_/g, " ").slice(0, 60) } : {}) },
    end: asked.get("end") === "1",
    insets: inset.length === 4 && inset.every((value) => value >= 0 && value < 400) ? { top: inset[0], right: inset[1], bottom: inset[2], left: inset[3] } : null,
  };
}

/**
 * @param {{ sample: boolean, extensions?: unknown, seen?: unknown, version?: unknown, build?: unknown, system?: unknown, device?: unknown, icon?: unknown, kept: { saved?: unknown, names?: unknown, defaultSite?: unknown, intro?: unknown, colour?: unknown } } | null} [host]
 *   What the app said when asked, or nothing in a browser.
 */
function solo(host = null) {
  const asked = scene();
  // Inside the app, with the real directories, the prototype's example app and its made-up library give
  // way to what the person kept. With the bundled sample, and in a browser, the examples stay.
  const port = hostPort(), ports = /** @type {any} */ (globalThis).webkit?.messageHandlers, keeper = ports?.settings, system = ports?.system;
  const real = Boolean(port && host && !host.sample);
  // One function for the life of the page, so the icons already fetched survive every redraw. The app
  // sends Apple's badge with the icons, and no icon while it has no badge.
  /** @type {import("./icons.js").AskIcons | null} */
  const askIcons = ports?.icons ? (ids, size) => ports.icons.postMessage({ ids, size }) : null;
  const kept = {
    saved: Array.isArray(host?.kept.saved) ? host.kept.saved.filter((id) => Number.isSafeInteger(id) && id > 0) : [],
    // The name and maker of each kept app that no directory lists. The page checks them as input when it takes them.
    names: Array.isArray(host?.kept.names) ? host.kept.names : [],
    defaultSite: typeof host?.kept.defaultSite === "string" ? host.kept.defaultSite : null,
    intro: host?.kept.intro !== false,
    // The colour code on drawings stays on unless the person turned it off.
    colour: host?.kept.colour === "none" ? "none" : "light",
  };
  // The app's own icon, as the app says it is now. The app changes it; the page only asks.
  const ICONS = ["night", "gold", "paper"];
  const iconNow = (/** @type {unknown} */ id) => typeof id === "string" && ICONS.includes(id) ? id : null;
  /** @type {ReturnType<typeof followDirectories> | null} */ let directories = null;
  // What the person saw themselves is kept by the app. An action can add to it while the page is not
  // looking, so the page asks again each time it comes back into view.
  const mine = real ? ports?.mine : null;
  // Which build of the app this is, as the app says it. A browser has none.
  const about = typeof host?.version === "string" && host.version.length < 40
    ? { version: host.version, build: typeof host.build === "string" && host.build.length < 40 ? host.build : null } : null;
  // The system and the model, as the app says them. Short plain strings, or not known.
  const plain = (/** @type {unknown} */ value) => typeof value === "string" && value.length > 0 && value.length < 40 ? value : null;
  const device = host ? { system: plain(host.system), model: plain(host.device) } : null;
  let seen = readSeenList(host?.seen);
  /** @returns {Record<string, any>} */
  let chosen = 0;
  // Apple's App Store search, through the app, for an app no directory lists. Its answer is input like any other.
  const store = {
    ...(ports?.store ? { onStore: (/** @type {string} */ name) => ports.store.postMessage({ name }).then(readStore) } : {}),
    // The pictures a person chooses, read by the app on the device: what comes back is each picture's lines of
    // text with their places, and never a picture. Which lines are the list is decided here. A sample launch
    // has no person to choose, so the app draws the made-up screens and reads those back the same way.
    ...(ports?.shots ? { onShots: () => ports.shots.postMessage(host?.sample ? { draw: EXAMPLE_SCREENS } : { choose: true })
      // Each choice numbers its pictures apart from the ones before it, since more can be added to a review.
      .then((/** @type {any} */ reply) => {
        if (!Array.isArray(reply?.pictures)) return null;
        chosen += 1;
        return listLines(reply.pictures.map((/** @type {any} */ picture, /** @type {number} */ index) => ({ ...picture, id: `${chosen}.${index + 1}` })));
      }) } : {}),
    // The system's share sheet, through the app, for the person's own report. Asked only when they tap Share.
    ...(ports?.share ? { onShare: (/** @type {object} */ what) => ports.share.postMessage(what) } : {}),
  };
  const realOptions = () => !real ? store : {
    ...store,
    saved: new Set(kept.saved), names: kept.names, defaultSite: kept.defaultSite, intro: kept.intro, colour: kept.colour,
    // The names of a person's screenshots that no directory has, looked up by the app at the pace Apple states.
    // The app keeps them and Apple's answers, and goes on when the person leaves; the page asks how far it is.
    ...(ports?.lookups ? { onNames: lookupsThrough(ports.lookups) } : {}),
    appIcon: iconNow(host?.icon) ?? "night",
    onAppIcon: (/** @type {string} */ id) => keeper?.postMessage({ icon: id }).then((/** @type {any} */ reply) => iconNow(reply?.icon)) ?? Promise.resolve(null),
    onRefresh: () => directories?.refresh(),
    onKeep: (/** @type {typeof kept} */ next) => { Object.assign(kept, next); keeper?.postMessage({ save: JSON.stringify(next) }).catch(() => {}); },
    built: Array.isArray(host?.extensions) ? host.extensions.filter((id) => typeof id === "string") : [],
    onOpen: (/** @type {string} */ place) => system?.postMessage({ open: place }) ?? Promise.resolve("none"),
    onIcons: askIcons,
    // With the real directories the list is the person's own, even when it is empty: never the examples.
    seen,
    ...(mine ? { onSeen: (/** @type {object} */ change) => mine.postMessage(change).then(readMine).then((/** @type {any[]} */ list) => (seen = list)) } : {}),
  };
  const dark = matchMedia("(prefers-color-scheme: dark)");
  const view = { surface: "app", appId: PETIT, scenario: "fresh", theme: dark.matches ? "dark" : "light", text: "default",
    // A made-up library wherever the sample shows: a few of its apps, and one no directory lists.
    ...(real ? {} : { saved: MINE }), ...asked.view };
  const holder = el("div", { class: "solo" });
  // The app fills the display and is told where the system draws over it. Each probe measures two safe areas.
  const lead = el("div", { class: "solo-probe is-lead" }), trail = el("div", { class: "solo-probe is-trail" });
  const insets = () => asked.insets ?? { top: lead.offsetHeight, right: trail.offsetWidth, bottom: trail.offsetHeight, left: lead.offsetWidth };
  // The page behind the app takes the app's background, so nothing of another colour shows at an edge.
  const paint = () => { document.body.style.background = getComputedStyle(/** @type {Element} */ (holder.firstElementChild)).getPropertyValue("--bg"); };
  const panel = el("div", { class: "solo-panel", hidden: true });
  // The app's own Settings opens the prototype's controls. The stand-in host pages have no Settings, so
  // only there the round button shows.
  const button = el("button", { class: "solo-btn", "aria-label": "Prototype controls", onclick: () => { panel.hidden = !panel.hidden; } });
  button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>';
  /** @type {ReturnType<typeof mount>} */ let live;
  /** @param {Record<string, any>} [extra] */
  const remount = (extra = {}) => {
    live?.destroy();
    live = mount(holder, { ...view, ...(real && view.surface === "app" ? { appId: 0 } : {}), auto: true, insets: insets(), status: Boolean(asked.insets),
      onPrototype: () => { panel.hidden = false; }, about, device,
      // One question about the system, through the app: whether the Safari section is on.
      ...(system ? { onAsk: (/** @type {string} */ what) => system.postMessage({ ask: what }) } : {}),
      // A sample launch says which extensions the build carries too, so the diagnostics can be photographed.
      ...(host?.sample && Array.isArray(host.extensions) ? { built: host.extensions.filter((id) => typeof id === "string") } : {}),
      ...realOptions(), ...extra });
    button.hidden = view.surface === "app";
    paint();
  };
  panel.append(
    control("Surface", segmented(SURFACES, view.surface, (surface) => { view.surface = surface; remount(); })),
    control("App", appSelect(view.appId, (appId) => { view.appId = appId; live.set({ appId, picked: true, view: "detail" }); })),
    control("Situation", segmented(SCENARIOS, view.scenario, (scenario) => { view.scenario = scenario; live.set({ scenario }); })),
    control("Appearance", segmented({ light: "Light", dark: "Dark" }, view.theme, (theme) => { view.theme = theme; live.set({ theme }); paint(); })),
    control("Text", segmented({ default: "Default", large: "Larger" }, view.text, (text) => { view.text = text; live.set({ text }); })),
    el("div", { style: "display:flex;gap:18px;align-items:center;justify-content:space-between" },
      el("a", { href: "#board", style: "color:#7fb2ff;font-weight:600", onclick: () => setTimeout(start) }, "Show the board instead"),
      el("button", { style: "font-weight:650;padding:8px 16px;border-radius:12px;background:#f4f4f6;color:#101014", onclick: () => { panel.hidden = true; } }, "Done")));
  document.body.replaceChildren(holder, button, panel, lead, trail);
  if (port) {
    // Whatever is mounted redraws as each directory arrives. Until the first one does, nothing is loaded.
    directories = followDirectories(port, useDirectories);
    useDirectories(directories.held);
  }
  remount(asked.first);
  // `end=1` shows the end of the screen instead of its start, for a photograph of what sits last.
  if (asked.end) setTimeout(() => holder.querySelector(".pane-inner")?.lastElementChild?.scrollIntoView({ block: "end" }), 300);
  // The safe areas can arrive after the page has started, and change when the device turns, with no resize.
  const watch = new ResizeObserver(() => live.set({ insets: insets() }));
  watch.observe(lead);
  watch.observe(trail);
  // Without a scene that names one, the appearance follows the system's.
  const follow = () => { if (!asked.view.theme) { view.theme = dark.matches ? "dark" : "light"; live.set({ theme: view.theme }); paint(); } };
  dark.addEventListener("change", follow);
  const back = () => {
    if (!mine || document.visibilityState !== "visible") return;
    mine.postMessage({ list: true }).then(readMine).then((/** @type {any[]} */ list) => { seen = list; live.set({ seen }); }, () => {});
  };
  document.addEventListener("visibilitychange", back);
  leave = () => { watch.disconnect(); dark.removeEventListener("change", follow); document.removeEventListener("visibilitychange", back); document.body.style.background = ""; };
}

/**
 * The app's looking up of names, as the page asks for it. Every answer is read as input.
 * @param {{ postMessage(message: object): Promise<unknown> }} port
 * @returns {import("./lookups.js").Lookups}
 */
function lookupsThrough(port) {
  /** @param {object} message */
  const ask = (message) => port.postMessage(message).then(readStatus);
  return {
    start: (names, review) => ask({ start: names, review }),
    status: (from) => ask({ status: from }),
    kept: () => ask({ kept: true }),
    save: (review) => port.postMessage({ review }),
    go: () => ask({ go: true }),
    stop: () => ask({ stop: true }),
    end: () => port.postMessage({ end: true }),
  };
}

/** The app's answer about the person's own observations: the whole list, as text. @param {any} reply */
function readMine(reply) {
  try { return readSeenList(JSON.parse(reply?.text ?? "[]")); } catch { return []; }
}

/**
 * The app's answer from Apple's App Store search: apps by App Store ID, with the name and maker to show.
 * @param {any} reply
 * @returns {{ id: number, name: string, developer: string | null }[]}
 */
function readStore(reply) {
  const apps = Array.isArray(reply?.apps) ? reply.apps : [];
  return apps.filter((/** @type {any} */ app) => Number.isSafeInteger(app?.id) && app.id > 0 && typeof app.name === "string" && app.name.trim() !== "")
    .slice(0, 8).map((/** @type {any} */ app) => ({ id: app.id, name: app.name.slice(0, 120), developer: typeof app.developer === "string" ? app.developer.slice(0, 120) : null }));
}

/** Undoes what the current view did to the page before the other one takes over. */
let leave = () => {};

function start() {
  leave();
  leave = () => {};
  const mode = location.hash.slice(1).split("?")[0];
  const wantSolo = mode === "solo" || (mode !== "board" && window.innerWidth < 1000);
  if (!wantSolo) return board();
  const keeper = /** @type {any} */ (globalThis).webkit?.messageHandlers?.settings;
  if (!hostPort() || !keeper) return solo();
  // Inside the app: ask once what it holds for the person before drawing anything.
  keeper.postMessage({ load: true }).then((/** @type {any} */ reply) => {
    let saved = {};
    try { saved = JSON.parse(reply?.kept ?? "{}") ?? {}; } catch { /* nothing usable was kept */ }
    const host = { sample: reply?.sample === true, extensions: reply?.extensions, kept: typeof saved === "object" ? saved : {}, version: reply?.version, build: reply?.build, system: reply?.system, device: reply?.device, icon: reply?.icon };
    const mine = /** @type {any} */ (globalThis).webkit?.messageHandlers?.mine;
    if (!mine || host.sample) return solo(host);
    // And what they saw themselves, which the app keeps apart from everything else.
    mine.postMessage({ list: true }).then(readMine, () => []).then((/** @type {any[]} */ seen) => solo({ ...host, seen }));
  }, () => solo());
}
start();
