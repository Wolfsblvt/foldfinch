// @ts-check
/**
 * The rendered design direction: the app, the Safari section and the Share Sheet lookup, drawn
 * from the real fixtures through the real core. A prototype to look at and react to, not product
 * code. See README.md beside this file.
 *
 * Provider text only ever reaches the page through `textContent`.
 */
import { findAppStoreListing } from "../../packages/compat-core/src/app-store-url.js";
import { PROVIDERS, providerById } from "../../packages/compat-core/src/providers/registry.js";
import { answerBlocks, appName, storeUrl } from "../../packages/web-section/src/answer.js";
import { ext, fmtDate, glyph, h, hostOf, icon, seenGlyph } from "../../packages/web-section/src/draw.js";
import { lookupState, mountLookup } from "../../packages/web-section/src/lookup.js";
import { mountSection, sectionState } from "../../packages/web-section/src/section.js";
import { diagnostics, diagnosticsText } from "../../packages/plain-answer/src/diagnostics.js";
import { shelfFor } from "./icons.js";
import { FILTERS, blankApp, buildLibrary, nameFromLink, searchApps } from "../../packages/plain-answer/src/library.js";
import { BASIS_WORDS, PRESENTATION_WORDS, readApp } from "../../packages/plain-answer/src/reading.js";
import { report, reportJson, reportLines, sourceWords } from "../../packages/plain-answer/src/report.js";
import { NOTE_MAX, SIGHTINGS, readSeenList, seenOn, sightingById } from "../../packages/plain-answer/src/sightings.js";
import { byApple, EXAMPLE_PICTURES, exampleStore, placeNames, placeStoreAnswer, readNames } from "./shots.js";
import { minutesLeft, readReview, reviewText, standInLookups, STORE_PER_MINUTE } from "./lookups.js";

/** @type {any} Injected by build.mjs: the sample, normalized by compat-core from the fixtures. */
const data = /** @type {any} */ (globalThis).DATA;

// ───────────────────────── Small helpers ─────────────────────────

const DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
const TIME = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });
/**
 * When a copy was saved, as the end of a sentence: "today at 14:02", or "on 9 Dec 2026". A provider's
 * own dates are days in UTC; this one is a moment on this device, so it is read in local time.
 * @param {string | null | undefined} iso
 */
function fmtSaved(iso) {
  const time = iso ? Date.parse(iso) : NaN;
  if (Number.isNaN(time)) return "earlier";
  if (/** @type {string} */ (iso).length > 10 && DAY.format(time) === DAY.format(Date.now())) return `today at ${TIME.format(time)}`;
  return `on ${(/** @type {string} */ (iso).length > 10 ? DAY : DATE).format(time)}`;
}
/** @param {string | null} name @param {number} id @param {string} [cls] */
function monogram(name, id, cls = "") {
  const letter = (name ?? "").trim().charAt(0).toUpperCase() || "#";
  return h("div", { class: `mono ${cls}`, style: `background:hsl(${id % 360} 52% 44%)`, "aria-hidden": "true" }, letter);
}

// ───────────────────────── Data ─────────────────────────

/** @typedef {import("../../packages/plain-answer/src/library.js").App} App */
/** @typedef {import("../../packages/plain-answer/src/sightings.js").Seen} Seen */
/**
 * What is known about one provider's file as it is loaded now.
 * @typedef {object} Source
 * @property {"pending" | "ok" | "failed"} state  `failed` only when there is no copy at all.
 * @property {number} records
 * @property {number} deviceTested
 * @property {string | null} providerUpdatedAt  When the provider last changed its data, by its own word.
 * @property {string | null} savedAt            When this copy was downloaded.
 * @property {string | null} problem            Why the last attempt to refresh gave nothing new, if it did not.
 */

/** @param {{ observations: any[], providerUpdatedAt?: string | null } | null | undefined} snapshot */
function facts(snapshot) {
  const observations = snapshot?.observations ?? [];
  return {
    records: observations.length,
    deviceTested: observations.filter((item) => item.deviceTested === true).length,
    providerUpdatedAt: snapshot?.providerUpdatedAt ?? null,
  };
}

// What is loaded. It starts as the sample the build cut from the fixtures. Inside the app the host hands
// over the directories' own files, and `useDirectories` replaces the sample with them.
const SAMPLE = buildLibrary(data.feeds);
const ABSENT = findAppStoreListing(data.absent.url);
/** @param {ReturnType<typeof buildLibrary>} into */
function addAbsent(into) {
  if (ABSENT && !into.apps.has(ABSENT.appId)) into.apps.set(ABSENT.appId, { ...blankApp(ABSENT.appId, data.absent.name), storefront: ABSENT.storefront });
}
addAbsent(SAMPLE);

let library = SAMPLE;
let sample = true;
/** @type {Record<string, Source>} */
let copies = Object.fromEntries(Object.entries(data.feeds).map(([id, feed]) =>
  [id, { state: "ok", ...facts(/** @type {any} */ (feed)), savedAt: data.cutOn, checkedAt: null, problem: null }]));
/** @type {unknown[]} */ let loaded = [];
/** @type {Set<() => void>} */ const watchers = new Set();
/** Names read out of pasted links or found in the App Store, for apps no directory names. Display only. @type {Map<number, string>} */
const named = new Map();
/** Their makers, where whoever found the app said one. Display only. @type {Map<number, string>} */
const makers = new Map();

/**
 * Replaces what is loaded with what the host holds, and redraws whatever is mounted.
 * @param {Record<string, import("./live.js").Held>} held  By provider id.
 */
export function useDirectories(held) {
  const entries = Object.entries(held);
  const snapshots = entries.map(([, entry]) => entry.snapshot);
  sample = entries.some(([, entry]) => entry.sample);
  if (snapshots.length !== loaded.length || snapshots.some((snapshot, index) => snapshot !== loaded[index])) {
    library = buildLibrary(Object.fromEntries(entries.map(([id, entry]) => [id, entry.snapshot])));
    loaded = snapshots;
  }
  if (sample) addAbsent(library);
  copies = Object.fromEntries(entries.map(([id, entry]) =>
    [id, { state: entry.state, ...facts(entry.snapshot), savedAt: entry.savedAt ?? (entry.sample ? data.cutOn : null), checkedAt: entry.checkedAt ?? null, problem: entry.problem }]));
  for (const watcher of watchers) watcher();
}

/**
 * What the person in the prototype saw themselves, so the screens that show a person's own observations
 * have something to show in a browser and in a photograph. Inside the app, with the real directories,
 * the person's own take their place.
 */
const EXAMPLE_SEEN = readSeenList([
  { id: "example-1", appId: 6776621908, name: "Petit Planet", saw: "bars", note: "Only when turned sideways.", at: "2026-12-09T18:20:00", system: "iOS 27.1", device: "iPhone18,4" },
  { id: "example-2", appId: 363590051, name: "Netflix", saw: "fills", at: "2026-12-07T09:05:00", system: "iOS 27.1", device: "iPhone18,4" },
]);

/** @param {number} id @returns {App} */
function getApp(id) {
  return library.apps.get(id) ?? { ...blankApp(id, named.get(id) ?? null), developer: makers.get(id) ?? null };
}
export const EXAMPLES = [6776621908, 363590051, 1232780281, 922103212, ABSENT?.appId ?? 0, 805603214, 310633997, 719972451, 6758072292, 1142110895]
  .filter((id) => SAMPLE.apps.has(id))
  .map((id) => ({ id, label: `${appName(getApp(id))} — ${PRESENTATION_WORDS[getApp(id).reading.kind].word}` }));

// ───────────────────────── One mounted instance ─────────────────────────

// What the app calls itself in its own sentences, and what Settings lists its extensions under.
const APP = "Foldfinch";
/** The privacy page in the public repository: what leaves the device and what stays. */
const PRIVACY_PAGE = "https://github.com/Wolfsblvt/foldfinch/blob/main/docs/PRIVACY-AND-DATA.md";

// The three app icons, as the identity's own drawings. The build hands them in from `brand/bundle/`.
const APP_ICONS = /** @type {Record<string, string>} */ (/** @type {any} */ (globalThis).APP_ICONS ?? {});
// The finch beside the name, as the identity's own drawings: one for a light ground, one for a dark. From `brand/bundle/` too.
const LOCKUPS = /** @type {Record<string, string>} */ (/** @type {any} */ (globalThis).LOCKUPS ?? {});
// Night is the icon the app comes with. The names are the ones the app's own code knows them by.
const APP_ICON_CHOICES = /** @type {const} */ ([{ id: "night", name: "Night" }, { id: "gold", name: "Gold" }, { id: "paper", name: "Paper" }]);
// Whether a drawing's lines take the colour code, or every drawing stays in ink.
const COLOUR_CHOICES = /** @type {const} */ ([
  { id: "light", name: "Light", sub: "The drawing takes a colour. Words stay in ink." },
  { id: "none", name: "None", sub: "Drawings and words in ink." },
]);

const TABS = /** @type {const} */ ([
  { id: "lookup", label: "Look Up", icon: "search" },
  { id: "library", label: "Library", icon: "shelf" },
  { id: "communities", label: "Communities", icon: "people" },
  { id: "settings", label: "Settings", icon: "gear" },
]);

const NO_INSETS = Object.freeze({ top: 0, right: 0, bottom: 0, left: 0 });
// Rows drawn at a time. A directory holds a couple of thousand apps; the rest are drawn as the list is scrolled.
const PAGE = 60;
// Measured on an iPhone Duo: the column for vertical bars is 84 points wide and the top band on the unfolded
// display held upright is 82 points tall. An ordinary notch or status bar is narrower than either threshold.
const RAIL_MIN = 48, BAND_MIN = 70, SHORT_MAX = 520;

/**
 * @param {HTMLElement} container
 * @param {Record<string, any>} [options]
 */
export function mount(container, options = {}) {
  const st = {
    surface: "app", layout: "compact", short: false, insets: NO_INSETS, status: false, theme: "light", text: "default", motion: "full",
    glass: "glass", tab: "lookup", view: "list", selected: /** @type {any} */ (null), picked: false,
    saved: new Set([6776621908, 363590051]), defaultSite: /** @type {string | null} */ (null), scenario: "fresh",
    arrived: new Set(PROVIDERS.map((provider) => provider.id)), open: new Set(), section: sectionState(), lookup: lookupState(),
    query: "", filter: /** @type {string | null} */ (null), shown: PAGE, intro: false,
    auto: false, hold: false, sheet: /** @type {any} */ (null), appId: 6776621908,
    // On the Share Sheet surface: the site of a shared link that is not an app's page, to show that answer.
    sharedOther: /** @type {string | null} */ (null),
    onPrototype: /** @type {(() => void) | null} */ (null),
    // Set by a host that reads the real directories: check them again, and keep what the person chose.
    onRefresh: /** @type {(() => void) | null} */ (null),
    onKeep: /** @type {((kept: { saved: number[], names: (string | number | null)[][], defaultSite: string | null, intro: boolean, colour: string }) => void) | null} */ (null),
    // The colour code on a drawing's lines: "light", or "none" for every drawing in ink. Words are ink either way.
    colour: "light",
    // The app icon the person chose: "night", "gold" or "paper".
    appIcon: "night",
    // Set by a host that can change the app's own icon. Resolves to the icon the app has afterwards.
    onAppIcon: /** @type {((id: string) => Promise<string | null>) | null} */ (null),
    // The extensions this build of the app carries, by bundle identifier. Nothing means a browser or the
    // sample, where the setup screens are shown as they are meant to be.
    built: /** @type {string[] | null} */ (null),
    // Asks the app to open a place in the system's Settings. Resolves to where it went, or "none".
    onOpen: /** @type {((place: string) => Promise<unknown>) | null} */ (null),
    lastApp: /** @type {number | null} */ (null),
    // Asks the app for icons by App Store ID. Without it every app keeps its lettered tile.
    onIcons: /** @type {import("./icons.js").AskIcons | null} */ (null),
    // Which build of the app this is, when a host says: its version, and its build number or null.
    about: /** @type {{ version: string, build: string | null } | null} */ (null),
    // The system and the model, as the app says them, for the diagnostics a tester copies.
    device: /** @type {{ system: string | null, model: string | null } | null} */ (null),
    // Asks the app one thing about the system. "safari-extension" resolves to "on", "off" or "unknown".
    onAsk: /** @type {((what: string) => Promise<unknown>) | null} */ (null),
    // What the person saw themselves, newest first. Theirs, and never part of what a source says.
    seen: EXAMPLE_SEEN,
    // Set by a host that keeps them: adds or removes one, and resolves to the whole list as it is then.
    onSeen: /** @type {((change: { add?: object, remove?: string, note?: { id: string, note: string } }) => Promise<Seen[]>) | null} */ (null),
    // Set by a host that can show the system's share sheet: hands it text, or a named file, from where
    // the button is. Resolves to "shared", "closed" or "none". A browser may have a share sheet of its own.
    onShare: /** @type {((what: { text: string, file: string | null, from: { x: number, y: number, width: number, height: number } }) => Promise<unknown>) | null} */ (null),
    // Set by a host that can ask Apple's App Store search for a name. Asked only when the person says so.
    onStore: /** @type {((name: string) => Promise<{ id: number, name: string, developer: string | null }[]>) | null} */ (null),
    // Which half of the Library shows: the apps, or what the person saw themselves.
    part: /** @type {"apps" | "seen"} */ ("apps"),
    mineFilter: /** @type {string | null} */ (null),
    // Adding apps from screenshots, while that screen is open: where it stands, what was read and what was chosen.
    shots: /** @type {any} */ (null),
    // The review whose names are being looked up, or wait to be added. It lasts until the apps are added or
    // the person starts over, wherever they go meanwhile.
    adding: /** @type {any} */ (null),
    // Set by a host that can show the system's photo picker and read the chosen pictures on the device.
    // Resolves to what it read, or to nothing when the person chose no picture.
    onShots: /** @type {(() => Promise<import("./shots.js").Picture[] | null>) | null} */ (null),
    // Set by a host that looks up the names of a person's screenshots that no directory has, in Apple's App
    // Store search, at the pace Apple states: the screen says so before they choose the pictures. The host
    // keeps the names and the answers, and goes on when the person leaves. See lookups.js.
    onNames: /** @type {import("./lookups.js").Lookups | null} */ (null),
    // A scene of the App Store not answering.
    storeDown: false,
    ...options,
  };
  // A scene can ask for the "What do you see?" sheet already open.
  const openSeenFirst = options.seenSheet === true;
  // Or for "Your report" open over the app's first kept observation, for one source and in one form.
  const myReportFirst = typeof options.myReport === "object" && options.myReport !== null ? options.myReport : null;
  // Or for the sheet that chooses the app first, with this already typed.
  const pickSeenFirst = typeof options.seenPick === "string" ? options.seenPick : null;
  // What the app kept for the apps in the library that no directory lists: each one's App Store ID, name and maker.
  for (const kept of Array.isArray(options.names) ? options.names.slice(0, 2000) : []) {
    const [id, name, maker] = Array.isArray(kept) ? kept : [];
    if (!Number.isSafeInteger(id) || id <= 0 || typeof name !== "string" || !name.trim()) continue;
    named.set(id, name.trim().slice(0, 120));
    if (typeof maker === "string" && maker.trim()) makers.set(id, maker.trim().slice(0, 120));
  }
  // A scene can ask for the page section already opened.
  if (options.sectionOpen) st.section = { ...sectionState(), open: true };
  // On the Share Sheet surface a report is the lookup's own, shown in the sheet.
  if (options.report && st.surface === "share") st.lookup = { ...lookupState(), report: options.report };
  const shelf = st.onIcons ? shelfFor(st.onIcons) : null;
  /** @type {number[]} */ let timers = [];
  /** @type {IntersectionObserver | null} */ let listWatch = null;
  /** Redraws Look Up below its search field, when Look Up is what the list shows. */
  /** @type {(() => void) | null} */ let redrawLookup = null;
  /** Fills the open "Which app?" sheet again: the directories can arrive after it was opened. @type {(() => void) | null} */ let refillPick = null;

  const root = h("div", { class: "app" });
  const listPane = h("div", { class: "pane pane-list" });
  const detailPane = h("div", { class: "pane pane-detail" });
  const toolbar = h("div", { class: "toolbar" });
  const tabbar = h("nav", { class: "tabbar", "aria-label": "Sections" });
  const sheetLayer = h("div", { class: "sheet-layer" });
  const toast = h("div", { class: "toast glass", role: "status" });
  const clock = h("div", { class: "status", "aria-hidden": "true" }, "9:41", icon("wifi"));
  const hostLayer = h("div", {});
  container.replaceChildren(root);

  // ── app icons: decoration that arrives when it arrives, and never moves a row ──
  /** The rows this interface is asking about, and a count that gives each row its place from the top. */
  /** @type {Set<number>} */ const asking = new Set();
  let placed = 0;
  /** A row asks for its icon when it comes on screen, and stops asking when it leaves unanswered. */
  const iconWatch = shelf && "IntersectionObserver" in window ? new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const tile = /** @type {HTMLElement} */ (entry.target);
      const id = Number(tile.dataset.icon?.split(":")[1]);
      if (entry.isIntersecting) {
        asking.add(id);
        shelf.want(id, "row", Number(tile.dataset.place) || 0);
      } else {
        asking.delete(id);
        shelf.drop(id, "row");
      }
    }
  }, { rootMargin: "300px 0px" }) : null;
  /**
   * The rows are about to be drawn afresh or put away. None of them keeps its turn: the rows drawn next
   * ask for themselves, so what is asked about is what is on screen.
   */
  function leaveRows() {
    iconWatch?.disconnect();
    for (const id of asking) shelf?.drop(id, "row");
    asking.clear();
  }

  /** @param {HTMLElement} tile @param {string} image @param {boolean} arriving */
  function putIcon(tile, image, arriving) {
    const img = tile.querySelector("img") ?? tile.appendChild(h("img", { alt: "", decoding: "async", draggable: "false" }));
    img.src = image;
    tile.classList.add("has-icon");
    tile.classList.toggle("is-arriving", arriving);
  }

  /**
   * An app's tile: its letter at once, and its icon over the letter when the host has one.
   * @param {App} app @param {"" | "lg"} [cls]
   */
  function appIcon(app, cls = "") {
    const tile = monogram(app.name, app.id, cls);
    if (!shelf) return tile;
    /** @type {import("./icons.js").IconSize} */ const size = cls === "lg" ? "detail" : "row";
    tile.dataset.icon = `${size}:${app.id}`;
    // The small icon stands in for the large one until that arrives.
    const image = shelf.have(app.id, size) ?? (size === "detail" ? shelf.have(app.id, "row") : null);
    if (image) putIcon(tile, image, false);
    if (shelf.have(app.id, size) !== undefined) return tile;
    if (size === "detail") shelf.want(app.id, size);
    else {
      // Rows are drawn from the top down, so the count is the row's place.
      tile.dataset.place = String(placed += 1);
      iconWatch?.observe(tile);
    }
    return tile;
  }

  /**
   * Apple's badge, linking to the app's store page. It is shown wherever an answer shows an app's icon,
   * and only then: the icon is Apple's promotional material for that app. The host fetches the badge from
   * Apple and sends it with the icons; a host without it sends no icons. Stand-in icons carry no badge.
   * @param {App} app
   */
  function storeBadge(app) {
    if (!shelf) return null;
    const badge = shelf.badge();
    const shown = Boolean(badge && (shelf.have(app.id, "detail") ?? shelf.have(app.id, "row")));
    return h("a", { class: "store-badge", href: storeUrl(app), target: "_blank", rel: "noopener noreferrer", "data-badge": String(app.id), hidden: !shown,
      "aria-label": "Download on the App Store" }, h("img", { ...(badge ? { src: badge } : {}), alt: "", draggable: "false" }));
  }

  const stopIcons = shelf?.listen((id, size, image) => {
    if (!image) return;
    for (const tile of root.querySelectorAll(`[data-icon="${size}:${id}"]`)) {
      iconWatch?.unobserve(tile);
      putIcon(/** @type {HTMLElement} */ (tile), image, true);
    }
    // In an answer the small icon will do until the large one is in.
    if (size === "row" && shelf.have(id, "detail") === undefined) {
      for (const tile of root.querySelectorAll(`[data-icon="detail:${id}"]:not(.has-icon)`)) putIcon(/** @type {HTMLElement} */ (tile), image, true);
    }
    const badge = shelf.badge();
    if (!badge) return;
    for (const link of root.querySelectorAll(`[data-badge="${id}"][hidden]`)) {
      const picture = /** @type {HTMLImageElement | null} */ (link.querySelector("img"));
      if (picture) picture.src = badge;
      /** @type {HTMLElement} */ (link).hidden = false;
      link.classList.add("is-arriving");
    }
  });

  // ── state that never rebuilds the page: the shape of the device ──
  function applyAttrs() {
    root.dataset.layout = st.layout;
    // The system says where its bars go by the room it keeps: a wide inset on one side is its column for
    // vertical bars, and the app's controls move into that column. Without one, bars are horizontal.
    const { top, right, bottom, left } = st.insets;
    const rail = right >= RAIL_MIN ? "right" : left >= RAIL_MIN ? "left" : null;
    root.dataset.bars = rail ? "vertical" : "horizontal";
    if (rail) root.dataset.rail = rail; else delete root.dataset.rail;
    root.toggleAttribute("data-band", !rail && top >= BAND_MIN);
    root.toggleAttribute("data-short", st.short);
    root.toggleAttribute("data-status", st.status);
    for (const [name, value] of [["st", top], ["sr", right], ["sb", bottom], ["sl", left], ["rail", rail ? Math.max(right, left) : 0]]) {
      root.style.setProperty(`--${name}`, `${value}px`);
    }
    root.dataset.view = st.view;
    root.dataset.theme = st.theme;
    root.dataset.colour = st.colour;
    root.dataset.text = st.text;
    root.dataset.motion = st.motion;
    root.dataset.glass = st.glass;
  }

  /** @param {string} providerId */
  function status(providerId) {
    if (st.scenario === "down" && providerId === "duokits") return "failed";
    if (st.scenario === "loading" && !st.arrived.has(providerId)) return "pending";
    return copies[providerId]?.state ?? "ok";
  }
  /** @param {App} app */
  const visible = (app) => app.observations.filter((item) => status(item.provider) === "ok");
  /** The reading of what can be shown now. @param {App} app */
  const readingOf = (app) => { const shown = visible(app); return shown.length === app.observations.length ? app.reading : readApp(shown); };
  const feeds = PROVIDERS.filter((provider) => provider.feed);
  /** Resolves once every directory has answered, with its file or with a failure. @returns {Promise<void>} */
  const directoriesIn = () => new Promise((done) => {
    const check = () => {
      if (feeds.some((provider) => copies[provider.id]?.state === "pending")) return;
      watchers.delete(check);
      done();
    };
    watchers.add(check);
    check();
  });

  function retry() {
    if (!st.onRefresh) return set({ scenario: "loading" });
    say("Checking for newer data");
    st.onRefresh();
  }
  function keep() {
    // An app no directory lists has only the name and maker it was found under, so those are kept with it.
    const names = [...st.saved].filter((id) => !library.apps.has(id) && named.has(id)).map((id) => [id, named.get(id), makers.get(id) ?? null]);
    st.onKeep?.({ saved: [...st.saved], names, defaultSite: st.defaultSite, intro: st.intro, colour: st.colour });
  }
  /** How current one directory's copy is, as a sentence or two. @param {(typeof PROVIDERS)[number]} provider */
  function currentLine(provider) {
    const source = copies[provider.id];
    if (status(provider.id) === "pending") return "Loading…";
    if (status(provider.id) === "failed" || !source) return "Couldn't load it. Try again when you're online.";
    const changed = fmtDate(source.providerUpdatedAt);
    return `${changed ? "Updated " + changed + ", downloaded " : "Downloaded "}${fmtSaved(source.savedAt)}.`;
  }

  function startScenario() {
    timers.forEach(clearTimeout);
    timers = [];
    st.arrived = new Set(PROVIDERS.map((provider) => provider.id));
    if (st.scenario !== "loading") return;
    st.arrived = new Set(st.hold ? ["worksonduo"] : []);
    if (st.hold) return;
    feeds.forEach((provider, index) => {
      timers.push(window.setTimeout(() => { st.arrived.add(provider.id); render(); }, 900 + index * 1300));
    });
  }

  /** @param {string} message */
  function say(message) {
    toast.textContent = message;
    toast.classList.add("is-on");
    timers.push(window.setTimeout(() => toast.classList.remove("is-on"), 1800));
  }
  /** @param {App} app */
  function copyLink(app) {
    navigator.clipboard?.writeText(storeUrl(app)).catch(() => {});
    say("App Store link copied");
  }

  // ───────────── Shared pieces of an answer ─────────────

  const { readingBlock, ownersBlock, sources, reportBody } = answerBlocks({
    status, retry, report: (app, focus) => openReport(app, focus), open: st.open, appLabel: APP,
  });

  function notes() {
    if (st.scenario === "offline") {
      return h("div", { class: "note note-offline", role: "status" }, icon("alert"),
        h("span", {}, `You're offline. This is the data from ${fmtDate(data.cutOn)}.`));
    }
    // A refresh that failed keeps the last good copy. Say so, and say how old it is.
    const behind = feeds.filter((provider) => copies[provider.id]?.problem && copies[provider.id].state === "ok");
    if (!behind.length) return null;
    const oldest = behind.map((provider) => copies[provider.id].savedAt ?? "").sort()[0];
    const offline = behind.every((provider) => copies[provider.id].problem === "offline");
    return h("div", { class: "note note-offline", role: "status" }, icon("alert"),
      h("span", {}, offline
        ? `You're offline. This is the data downloaded ${fmtSaved(oldest)}.`
        : `Couldn't update ${behind.map((provider) => provider.name).join(" and ")}. This is the data downloaded ${fmtSaved(oldest)}.`,
        h("button", { class: "btn btn-plain", onclick: retry }, "Try again")));
  }

  // ───────────── Detail pane ─────────────

  /** @param {App} app */
  function appDetail(app) {
    const inner = h("div", { class: "pane-inner" }, notes(),
      h("header", { class: "app-head" }, appIcon(app, "lg"),
        h("div", {}, h("h2", { class: "app-name" }, appName(app)),
          // An app known only from a pasted link has no developer on record. Its ID is what identifies it.
          h("p", { class: "foot" }, app.developer ?? `App Store ID ${app.id}`), storeBadge(app))),
      readingBlock(app), ownersBlock(app),
      h("h3", { class: "section-title" }, "What each source says"), sources(app),
      // The person's own comes after every source and under its own title, so it is never read as one of them.
      h("h3", { class: "section-title" }, "What you saw"), seenBlock(app));
    // How old each directory's copy is lives in Settings, and a note says so here when a copy is behind.
    inner.append(
      h("div", { class: "credit cap" }, ...feeds.map((provider) => h("p", {}, /** @type {any} */ (provider.feed).attribution))),
      h("button", { class: "btn btn-plain", style: "margin-top:10px", onclick: () => select({ type: "legend" }) }, "How to read an answer"));
    return inner;
  }

  // ───────────── The person's own observations ─────────────

  /** Adds or removes one, or changes one's note. With a host that keeps them, the host's list is the list. @param {{ add?: any, remove?: string, note?: { id: string, note: string } }} change */
  async function changeSeen(change) {
    // An app a person saw is an app they have: with the Library, keeping what they see puts it there too.
    if (change.add && !st.saved.has(change.add.appId)) { st.saved = new Set([...st.saved, change.add.appId]); keep(); }
    if (st.onSeen) {
      const list = await st.onSeen(change).catch(() => null);
      if (!list) return say("Couldn't keep that. Try again.");
      return set({ seen: list });
    }
    // A browser and a photograph keep nothing: the change lasts as long as the page.
    const added = change.add ? readSeenList([{ ...change.add, id: `here-${Date.now()}`, at: new Date().toISOString(), system: null, device: null }]) : [];
    const list = [...added, ...st.seen.filter((item) => item.id !== change.remove)];
    set({ seen: readSeenList(list.map((item) => item.id === change.note?.id ? { ...item, note: change.note.note } : item)) });
  }

  /** @param {Seen} seen */
  const seenLine = (seen) => [seenOn(seen), seen.system].filter(Boolean).join(" · ");

  /**
   * What the person saw of one app, as theirs: what, when, and what they can do with it. A report is
   * theirs to take to a community; nothing here is sent anywhere.
   * @param {App} app
   */
  function seenBlock(app) {
    const mine = st.seen.filter((item) => item.appId === app.id);
    const card = h("div", { class: "card mine" });
    for (const seen of mine) {
      card.append(h("div", { class: "route" },
        h("p", { class: "strong mine-saw" }, seenGlyph(seen.saw), h("span", {}, sightingById(seen.saw)?.word ?? seen.saw, h("span", { class: "badge" }, "Yours"))),
        seen.note ? h("p", { class: "mine-note" }, seen.note) : null,
        h("p", { class: "foot" }, seenLine(seen)),
        h("div", { class: "route-actions" },
          h("button", { class: "btn btn-soft", onclick: () => openMyReport(app, seen) }, icon("flag"), "Your report"),
          h("button", { class: "btn btn-plain", onclick: () => openNote(app, seen) }, seen.note ? "Edit note" : "Add a note"),
          h("button", { class: "btn btn-plain", onclick: () => { changeSeen({ remove: seen.id }); say("Removed"); } }, "Remove"))));
    }
    if (!mine.length) {
      card.append(h("div", { class: "route" },
        h("p", { class: "strong" }, "Seen it on your Duo?"),
        h("p", { class: "foot" }, "Keep what you see. It stays on this device as yours, until you report it yourself.")));
    }
    return h("div", {}, card,
      h("button", { class: "btn btn-soft", style: "margin-top:10px", onclick: () => openSeen(app) }, mine.length ? "Add another" : "Add what you see"));
  }

  /**
   * A note in the person's own words, on an observation they already kept. It is theirs: it is shown
   * as text beside what they saw and goes into their report, never into what a source says.
   * @param {App} app @param {Seen} seen
   */
  function openNote(app, seen) {
    const field = h("textarea", { class: "note-field", rows: "4", maxlength: String(NOTE_MAX), placeholder: "What works, and what doesn't", "aria-label": "Note" });
    field.value = seen.note ?? "";
    const sheet = h("div", { class: "sheet glass", role: "dialog", "aria-modal": "true", "aria-label": `Your note on ${appName(app)}` },
      h("div", { class: "sheet-grab", "aria-hidden": "true" }),
      h("div", { class: "sheet-head" }, h("h2", { class: "sheet-title" }, "Your note"),
        h("button", { class: "tool", style: "background:var(--surface-2)", "aria-label": "Close", onclick: closeSheet }, icon("close"))),
      h("p", { class: "foot", style: "margin:4px 0 0" }, `${appName(app)}: ${sightingById(seen.saw)?.word ?? seen.saw}.`),
      field,
      h("button", { class: "btn btn-primary btn-wide", onclick: () => {
        changeSeen({ note: { id: seen.id, note: field.value } });
        closeSheet();
        say(field.value.trim() ? "Note kept" : "Note removed");
      } }, "Keep"),
      h("p", { class: "cap", style: "margin:10px 4px 0" }, "Your own words. They go into your report when you copy it."));
    showSheet(sheet, { appId: app.id, note: true });
  }

  /**
   * Adding an observation by hand starts with the app. The search is the one Look Up uses: the
   * directories on this device, or an App Store link. An app no directory lists is found through
   * Apple's App Store search, and only when the person asks for that: it is the one step here that
   * sends what was typed anywhere. The rows carry no icons, because Apple's badge is not beside them.
   * @param {string} [typed]
   * @param {((app: App) => void) | null} [onPick]  What choosing an app does. Without it, it leads to "What do you see?".
   */
  function openAddSeen(typed = "", onPick = null) {
    const choose = onPick ?? openSeen;
    const input = h("input", { type: "search", placeholder: "App name or App Store link", "aria-label": "App name or App Store link", value: typed,
      enterkeyhint: "search", autocapitalize: "off", autocorrect: "off", spellcheck: "false" });
    const results = h("div", { class: "pick" });
    /** What Apple answered, and for which words. @type {{ query: string, apps: { id: number, name: string, developer: string | null }[] | null, busy: boolean, failed: boolean }} */
    let store = { query: "", apps: null, busy: false, failed: false };
    /** @param {App} app @param {string} sub */
    const row = (app, sub) => h("button", { class: "row", onclick: () => choose(app) },
      h("span", { class: "row-main" }, h("span", { class: "row-title", style: "display:block" }, appName(app)), h("span", { class: "row-sub" }, sub)),
      h("span", { class: "chev" }, icon("chevron")));
    const askStore = async () => {
      const query = input.value.trim();
      if (!st.onStore || query.length < 3) return;
      store = { query, apps: null, busy: true, failed: false };
      fill();
      const found = await st.onStore(query).catch(() => null);
      if (store.query !== query) return;
      store = { query, apps: found ?? [], busy: false, failed: !found };
      fill();
    };
    const fill = () => {
      const query = input.value.trim();
      const listing = findAppStoreListing(query);
      /** @type {(Node | null)[]} */ const nodes = [];
      const card = h("div", { class: "card" });
      if (listing) {
        const name = library.apps.has(listing.appId) ? null : nameFromLink(query);
        if (name) named.set(listing.appId, name);
        card.append(row(getApp(listing.appId), `From your link · App Store ID ${listing.appId}`));
      } else if (query) {
        for (const app of searchApps(library.listed, query).slice(0, 6)) card.append(row(app, app.developer ?? `App Store ID ${app.id}`));
      }
      if (card.childElementCount) nodes.push(h("h3", { class: "section-title" }, listing ? "From your link" : "In the directories"), card);
      else nodes.push(h("p", { class: "foot", style: "padding:10px 4px 0" }, query ? "Not in the directories." : "Type the app's name, or paste its App Store link."));
      if (!listing && query.length >= 3) {
        if (!st.onStore) {
          nodes.push(h("p", { class: "cap", style: "margin:10px 4px 0" }, "Not listed? Paste its App Store link."));
        } else if (store.query === query && store.apps) {
          const others = store.apps.filter((app) => !library.apps.has(app.id));
          const found = h("div", { class: "card" });
          for (const app of others) {
            found.append(h("button", { class: "row", onclick: () => {
              named.set(app.id, app.name);
              if (app.developer) makers.set(app.id, app.developer);
              choose(getApp(app.id));
            } },
              h("span", { class: "row-main" }, h("span", { class: "row-title", style: "display:block" }, app.name), h("span", { class: "row-sub" }, app.developer ?? `App Store ID ${app.id}`)),
              h("span", { class: "chev" }, icon("chevron"))));
          }
          nodes.push(h("h3", { class: "section-title" }, "From the App Store"),
            others.length ? found : h("p", { class: "foot", style: "padding:4px" },
              store.failed ? "Couldn't ask the App Store just now. Try again, or paste the app's link." : "The App Store has no other app by that name here. Try its App Store link."));
        } else {
          nodes.push(h("button", { class: "btn btn-soft btn-wide", style: "margin-top:12px", disabled: store.busy && store.query === query, onclick: askStore },
            icon("search"), store.busy && store.query === query ? "Asking the App Store" : `Look for “${query.slice(0, 40)}” in the App Store`),
            h("p", { class: "cap", style: "margin:8px 4px 0" }, "For an app no directory lists. This sends the name to Apple, and nothing else."));
        }
      }
      results.replaceChildren(.../** @type {Node[]} */ (nodes.filter(Boolean)));
    };
    input.addEventListener("input", fill);
    input.addEventListener("keydown", (event) => { if (event.key === "Enter") input.blur(); });
    const sheet = h("div", { class: "sheet glass sheet-tall", role: "dialog", "aria-modal": "true", "aria-label": onPick ? "Add an app to your library" : "Add what you see of an app" },
      h("div", { class: "sheet-grab", "aria-hidden": "true" }),
      h("div", { class: "sheet-head" }, h("h2", { class: "sheet-title" }, "Which app?"),
        h("button", { class: "tool", style: "background:var(--surface-2)", "aria-label": "Close", onclick: closeSheet }, icon("close"))),
      h("label", { class: "field", style: "margin-top:12px" }, icon("search"), input), results);
    showSheet(sheet, { seenPick: true });
    refillPick = fill;
    fill();
    if (!typed && !st.hold) setTimeout(() => input.focus(), 350);
  }

  /** The one question, with its short fixed list, and room for a note. @param {App} app */
  function openSeen(app) {
    /** @type {string | null} */ let saw = null;
    const keepButton = h("button", { class: "btn btn-primary btn-wide", disabled: true, onclick: () => {
      if (!saw) return;
      changeSeen({ add: { appId: app.id, name: app.name, developer: app.developer, saw, note: note.value } });
      closeSheet();
      say("Kept as yours");
    } }, "Keep");
    const choices = h("div", { class: "card", role: "radiogroup", "aria-label": "What do you see?" });
    for (const sighting of SIGHTINGS) {
      const choice = h("button", { class: "row choice", role: "radio", "aria-checked": "false", onclick: () => {
        saw = sighting.id;
        for (const other of choices.children) other.setAttribute("aria-checked", String(other === choice));
        keepButton.disabled = false;
      } },
        h("span", { class: "choice-mark", "aria-hidden": "true" }), seenGlyph(sighting.id),
        h("span", { class: "row-main" }, h("span", { class: "row-title", style: "display:block" }, sighting.word), h("span", { class: "row-sub" }, sighting.gloss)));
      choices.append(choice);
    }
    const note = h("textarea", { class: "note-field", rows: "2", maxlength: String(NOTE_MAX), placeholder: "Add a note, if you like", "aria-label": "Note" });
    const sheet = h("div", { class: "sheet glass", role: "dialog", "aria-modal": "true", "aria-label": `What do you see in ${appName(app)}?` },
      h("div", { class: "sheet-grab", "aria-hidden": "true" }),
      h("div", { class: "sheet-head" }, h("h2", { class: "sheet-title" }, "What do you see?"),
        h("button", { class: "tool", style: "background:var(--surface-2)", "aria-label": "Close", onclick: closeSheet }, icon("close"))),
      h("p", { class: "foot", style: "margin:4px 0 12px" }, `${appName(app)}, on your Duo, unfolded.`),
      choices, note, keepButton,
      h("p", { class: "cap", style: "margin:10px 4px 0" }, "Kept on this device as yours. Nothing is sent."));
    showSheet(sheet, { appId: app.id, seen: true });
  }

  function legendDetail() {
    const kinds = h("div", { class: "card legend" });
    for (const kind of ["duo-specific", "fills-display", "mentioned", "letterboxed", "partial", "nothing", "disagree"]) {
      kinds.append(h("div", { class: "row" }, glyph(kind, false),
        h("div", { class: "row-main" }, h("p", { class: "strong" }, PRESENTATION_WORDS[kind].word), h("p", { class: "row-sub" }, PRESENTATION_WORDS[kind].gloss))));
    }
    const marks = h("div", { class: "card legend" },
      h("div", { class: "row" }, glyph("letterboxed", true), h("div", { class: "row-main" }, h("p", { class: "strong" }, "Filled in: tested on a Duo"), h("p", { class: "row-sub" }, "Someone ran the app on the real thing."))),
      h("div", { class: "row" }, glyph("letterboxed", false), h("div", { class: "row-main" }, h("p", { class: "strong" }, "Outline: not tested"), h("p", { class: "row-sub" }, "It comes from the developer, the App Store listing, Apple or the app's build data."))));
    const survey = data.survey;
    const read = feeds.filter((provider) => status(provider.id) === "ok" && copies[provider.id]);
    const stands = sample
      ? `On ${fmtDate(survey.date)}, ${survey.worksonduo.deviceTested} of ${survey.worksonduo.records.toLocaleString("en")} apps in WorksOnDuo and ${survey.duokits.deviceTested} of ${survey.duokits.records.toLocaleString("en")} in DuoKits were tested on a real Duo. Reports from owners are what's missing.`
      : read.length
        ? `Right now ${read.map((provider) => `${copies[provider.id].deviceTested} of ${copies[provider.id].records.toLocaleString("en")} apps in ${provider.name}`).join(" and ")} ${read.length === 1 && copies[read[0].id].deviceTested === 1 ? "was" : "were"} tested on a real Duo. Reports from owners are what's missing.`
        : "The directories haven't loaded yet.";
    return h("div", { class: "pane-inner" }, h("h2", { class: "large-title" }, "How to read an answer"),
      h("p", { class: "foot", style: "margin-top:6px" }, "The little picture is the Duo unfolded, and how the app sits on it."),
      h("h3", { class: "section-title" }, "How it looks unfolded"), kinds,
      h("h3", { class: "section-title" }, "How we know"), marks,
      h("h3", { class: "section-title" }, "How much is tested"),
      h("div", { class: "card" }, h("div", { class: "row" }, h("div", { class: "row-main" },
        h("p", { class: "row-sub" }, stands)))),
      h("button", { class: "btn btn-soft btn-wide", style: "margin-top:12px", onclick: () => set({ tab: "communities" }) }, "Where to report"));
  }

  /** Changes the app's own icon where a host can, and shows the choice either way. @param {string} id */
  async function chooseIcon(id) {
    if (id === st.appIcon) return;
    // A browser and a photograph have no icon to change: the choice only shows.
    if (!st.onAppIcon) return set({ appIcon: id });
    const now = await st.onAppIcon(id).catch(() => null);
    if (!now) return say("Couldn't change the icon. Try again.");
    set({ appIcon: now });
  }

  /** How the app looks, as the person's own choice: which of its three icons, and whether drawings take a colour. */
  function lookDetail() {
    const icons = h("div", { class: "icon-choices", role: "radiogroup", "aria-label": "App icon" });
    for (const choice of APP_ICON_CHOICES) {
      const tile = h("span", { class: "icon-tile", "aria-hidden": "true" });
      tile.innerHTML = APP_ICONS[choice.id] ?? "";
      icons.append(h("button", { class: "icon-choice", role: "radio", "aria-checked": String(st.appIcon === choice.id), onclick: () => chooseIcon(choice.id) },
        tile, h("span", { class: "icon-name" }, choice.name), h("span", { class: "radio", "aria-hidden": "true" })));
    }
    const colours = h("div", { class: "card", role: "radiogroup", "aria-label": "Answer colours" });
    for (const choice of COLOUR_CHOICES) {
      colours.append(h("button", { class: "row", role: "radio", "aria-checked": String(st.colour === choice.id), onclick: () => set({ colour: choice.id }) },
        h("span", { class: "radio", "aria-hidden": "true" }),
        h("span", { class: "row-main" }, h("span", { class: "row-title", style: "display:block" }, choice.name), h("span", { class: "row-sub" }, choice.sub))));
    }
    // One drawing of each colour, so the choice shows what it changes right where it is made.
    const shown = h("div", { class: "tally" });
    for (const kind of ["duo-specific", "fills-display", "letterboxed", "partial"]) shown.append(h("div", {}, glyph(kind, false), PRESENTATION_WORDS[kind].word));
    return h("div", { class: "pane-inner" }, h("h2", { class: "large-title" }, "Appearance"),
      h("h3", { class: "section-title" }, "App icon"), icons,
      h("p", { class: "cap", style: "margin:10px 4px 0" }, `Night is the one ${APP} comes with. iOS confirms a change once.`),
      h("h3", { class: "section-title" }, "Answer colours"), colours, shown,
      h("p", { class: "cap", style: "margin:10px 4px 0" }, "Colour is extra. The drawing and the word always say it too."));
  }

  /**
   * What privacy means here, in full: what is asked of whom, and what stays. Settings says it in one
   * line; this is the rest, and the public page behind it lists every request.
   */
  function privacyDetail() {
    /** @param {string} title @param {string} words */
    const fact = (title, words) => h("div", { class: "row" }, h("div", { class: "row-main" }, h("p", { class: "row-title wrap" }, title), h("p", { class: "row-sub" }, words)));
    const inner = h("div", { class: "pane-inner" }, h("h2", { class: "large-title" }, "Privacy"),
      h("p", { class: "foot", style: "margin:6px 0 0" }, `What you look up is never sent to us. ${APP} has no server, no account and no analytics.`));
    // A browser shows the sample and asks nobody for icons, so only the app has the longer list.
    if (!shelf) {
      inner.append(h("div", { class: "card", style: "margin-top:14px" },
        fact("Lookups stay on your device", `${APP} only downloads the public directories.`)));
    } else {
      inner.append(h("h3", { class: "section-title" }, "What leaves this device"),
        h("div", { class: "card" },
          fact("A request for the directories", "Each one's whole public file, so it says nothing about which app you look up."),
          fact("The IDs of the apps on screen", "To Apple, to show their icons. Apple's App Store badge is asked for too, with nothing else."),
          fact("A name you search for", "To Apple's App Store search, when you ask Siri or Shortcuts about an app the directories don't have, or tap “Look in the App Store” when adding what you see."),
          fact("Names from your screenshots", "To Apple's App Store search, when you add apps from screenshots: only the names no directory has. The pictures themselves are read on this device and go nowhere.")),
        h("h3", { class: "section-title" }, "What stays on this device"),
        h("div", { class: "card" },
          fact("Your library and what you saw", "A report leaves only when you copy or share it."),
          fact("The apps you asked Siri about", "Their names, which Siri is given so it knows them."),
          fact("What you tell Siri in your own words", `${APP} reads your sentence on this device, with Apple's on-device model where the device has one, and sends it nowhere.`)));
    }
    inner.append(h("div", { class: "route-actions", style: "margin-top:14px" }, ext(PRIVACY_PAGE, "Privacy, in full", "btn btn-soft")),
      h("p", { class: "cap", style: "margin:8px 4px 0" }, "Every request and everything kept, on the project's page."));
    return inner;
  }

  function defaultSiteCard() {
    const card = h("div", { class: "card", role: "radiogroup", "aria-label": "My default report site" });
    const choices = [{ id: null, name: "Ask each time", sub: "Pick a site whenever you report." },
      ...PROVIDERS.filter((provider) => provider.ownerReports).map((provider) => ({ id: provider.id, name: provider.name, sub: hostOf(provider.homepage) }))];
    for (const choice of choices) {
      card.append(h("button", { class: "row", role: "radio", "aria-checked": String(st.defaultSite === choice.id), onclick: () => set({ defaultSite: choice.id }) },
        h("span", { class: "radio", "aria-hidden": "true" }),
        h("span", { class: "row-main" }, h("span", { class: "row-title", style: "display:block" }, choice.name), h("span", { class: "row-sub" }, choice.sub))));
    }
    return card;
  }

  /** @param {(typeof PROVIDERS)[number]} provider */
  function providerDetail(provider) {
    const inner = h("div", { class: "pane-inner" },
      h("header", { class: "app-head" }, monogram(provider.name, provider.name.length * 47, "lg"),
        h("div", {}, h("h2", { class: "app-name" }, provider.name), h("p", { class: "foot" }, hostOf(provider.homepage)),
          h("p", { class: "cap" }, provider.ownerReports ? "Owner reports" : "Directory"))),
      h("div", { class: "card", style: "margin-top:16px" }, h("div", { class: "row" }, h("p", { class: "row-main" }, provider.collects))));
    /** One fact about the community: a title, and what there is to say under it. @param {string} title @param {...(Node | string | null)} body */
    const fact = (title, ...body) => h("div", { class: "row" }, h("div", { class: "row-main" }, h("p", { class: "row-title" }, title), ...body));
    /** @param {string} words */
    const line = (words) => h("p", { class: "row-sub" }, words);
    const about = h("div", { class: "card" });
    const feed = provider.feed;
    if (feed) {
      const source = copies[provider.id];
      const ok = status(provider.id) === "ok" && Boolean(source);
      // The sample is a handful of records, so its counts are the survey's of the full file. The real file counts itself.
      const survey = sample ? data.survey[provider.id] : ok ? source : null;
      about.append(
        fact(`What ${APP} reads`, line(provider.reads),
          line(sample && ok
            ? `${source.records} apps in this sample, ${survey.records.toLocaleString("en")} in the full list on ${fmtDate(data.survey.date)}.`
            : ok ? `${source.records.toLocaleString("en")} apps. ${currentLine(provider)}` : currentLine(provider))),
        fact("Tested on a Duo", line(survey
          ? `${survey.deviceTested} of ${survey.records.toLocaleString("en")} apps. The rest comes from listings, developers and build data.`
          : "Not loaded yet.")),
        fact("Licence and credit", line(provider.reuse), line(`Beside every answer from them: “${feed.attribution}”, with a link to their page for the app.`),
          ext(feed.licenseUrl, `Read ${feed.licenseName}`, "btn btn-plain")));
    } else {
      about.append(
        fact(`What ${APP} reads`, line(provider.reads)),
        fact("Licence and credit", line(provider.reuse), line(`So ${APP} shows none of their reports. It sends you to them.`)));
    }
    inner.append(h("div", { style: "height:12px" }), about);

    // Their own words, and what each is shown as here: so a community can check how it is read.
    if (feed) {
      const theirs = h("div", { class: "card" });
      for (const [word, presentation] of Object.entries(feed.words.presentation)) {
        theirs.append(h("div", { class: "row words-row" }, h("code", { class: "their-word" }, word),
          h("span", { class: "row-main" }, PRESENTATION_WORDS[presentation]?.word ?? "No word on the display")));
      }
      inner.append(h("h3", { class: "section-title" }, `Their “${feed.words.field}”, and how ${APP} shows it`), theirs,
        h("p", { class: "cap", style: "margin:8px 4px 0" }, `A word of theirs that ${APP} doesn't know is shown as they wrote it, never as the nearest guess.`));
    }

    // Reporting there: where, what it is like, and what a report from here says in their words.
    const known = sourceWords(provider.id);
    const given = known?.words.filter((item) => item.value) ?? [];
    inner.append(h("h3", { class: "section-title" }, "Reporting there"),
      h("div", { class: "card" },
        provider.reportUrl ? fact(hostOf(provider.reportUrl) + new URL(provider.reportUrl).pathname, line(provider.reportHow ?? "")) : fact("No way to report is known", line("Their site may say more.")),
        fact("Your report there", line(given.length
          ? `Where they have a word for what you saw, your report gives it too: ${given.map((item) => `${item.label} is “${item.value}”`).join(", ")}. Anything else stays in your words.`
          : `It is in your own words. ${provider.name} publishes no list of words to put it in.`),
          line("You take it there yourself. Nothing is sent for you."))),
      h("div", { class: "route-actions", style: "margin-top:14px" },
        provider.reportUrl ? ext(provider.reportUrl, provider.ownerReports ? "Report there" : "Suggest a change", "btn btn-primary") : null,
        ext(provider.homepage, `Visit ${provider.name}`, "btn btn-soft")));
    if (provider.ownerReports) {
      inner.append(h("h3", { class: "section-title" }, "My default report site"), h("div", { class: "card" },
        h("button", { class: "row", role: "switch", "aria-checked": String(st.defaultSite === provider.id), onclick: () => set({ defaultSite: st.defaultSite === provider.id ? null : provider.id }) },
          h("span", { class: "radio", "aria-hidden": "true" }), h("span", { class: "row-main" }, `Use ${provider.name} for my reports`))));
    }
    return inner;
  }

  /** Whether this build carries the Safari section or the Share Sheet action. @param {"safari" | "share"} which */
  const built = (which) => !st.built || st.built.some((id) => id.endsWith(which === "safari" ? ".SafariExtension" : ".ShareExtension"));

  /** Straight to Safari's extension settings where the system allows it. Otherwise the way there is said. */
  async function openSafariSettings() {
    const went = st.onOpen ? await st.onOpen("safari-extensions").catch(() => "none") : "none";
    if (went === "none") say("Settings, then Apps, Safari, Extensions");
  }

  /** An app to try the Share Sheet on: the last one looked at, else a saved one, else any listed one. */
  function tryApp() {
    const id = st.lastApp ?? [...st.saved][0] ?? library.listed[0]?.id;
    return id ? getApp(id) : null;
  }

  /**
   * How to turn on one of the two places outside the app: numbered, one action a step, and a button
   * wherever the app can take the person there itself.
   * @param {"safari" | "share"} which
   */
  function guideDetail(which) {
    /** @param {string} title @param {(Node | null)[]} more */
    const step = (title, ...more) => h("li", {}, h("div", { class: "step" }, h("p", { class: "strong" }, title), ...more));
    /** @param {string} text */
    const hint = (text) => h("p", { class: "row-sub" }, text);
    const soon = built(which) ? null
      : h("div", { class: "note note-soon", role: "status" }, icon("alert"),
        h("span", {}, `This build doesn't have it yet. Here's how ${which === "safari" ? "you'll turn it on" : "it will work"}.`));
    if (which === "share") {
      const app = tryApp();
      return h("div", { class: "pane-inner" }, h("h2", { class: "large-title" }, "Share Sheet"),
        h("p", { class: "foot", style: "margin:6px 0 14px" }, "Check an app without leaving the App Store."), soon,
        h("div", { class: "card" }, h("ol", { class: "steps" },
          step("Open an app in the App Store", app ? ext(storeUrl(app), `Open ${appName(app)}`, "btn btn-soft") : null),
          step("Tap Share"),
          step("Tap Check Duo compatibility", hint("Not in the list? Scroll to the end, tap Edit Actions and add it.")))),
        h("p", { class: "cap", style: "margin:10px 4px 0" }, "There's nothing to switch on in Settings for this one. The answer opens over the App Store. Done, or a swipe down, takes you back."));
    }
    return h("div", { class: "pane-inner" }, h("h2", { class: "large-title" }, "Safari"),
      h("p", { class: "foot", style: "margin:6px 0 14px" }, "The Duo answer on an app's App Store page, where Safari shows that page."), soon,
      // Seen on a Duo on 10 December 2026: App Store links open the App Store app. Safari has no page there.
      h("div", { class: "note note-soon", role: "note" }, icon("alert"),
        h("span", {}, "On an iPhone, the Duo included, this does nothing by default. App Store links open the App Store app, so Safari has no page to put the answer on. Check from the App Store instead.",
          h("button", { class: "btn btn-plain", onclick: () => select({ type: "guide", id: "share" }) }, "Show me how"))),
      h("h3", { class: "section-title" }, "On an iPad"),
      h("div", { class: "card" }, h("ol", { class: "steps" },
        step("Open Safari's extensions",
          h("button", { class: "btn btn-primary", onclick: openSafariSettings }, icon("gear"), "Open Settings"),
          hint("Or go to Settings, Apps, Safari, Extensions.")),
        step(`Tap ${APP} and turn it on`),
        step("Allow it on apps.apple.com", hint("That's the only site it asks for.")),
        step("Open an app's App Store page in Safari", hint("The answer sits under the app's name.")))));
  }

  /** How to check or report from anywhere: what to say, and where the same two actions can be put. */
  function siriDetail() {
    /** @param {string} title @param {(Node | null)[]} more */
    const step = (title, ...more) => h("li", {}, h("div", { class: "step" }, h("p", { class: "strong" }, title), ...more));
    /** @param {string} text */
    const hint = (text) => h("p", { class: "row-sub" }, text);
    /** @param {string} words @param {string} does */
    const phrase = (words, does) => h("div", { class: "route" }, h("p", { class: "strong" }, `“${words}”`), h("p", { class: "foot" }, does));
    const openShortcuts = async () => {
      const went = st.onOpen ? await st.onOpen("shortcuts").catch(() => "none") : "none";
      if (went === "none") say("Open the Shortcuts app");
    };
    return h("div", { class: "pane-inner" }, h("h2", { class: "large-title" }, "Siri and Shortcuts"),
      h("p", { class: "foot", style: "margin:6px 0 14px" }, "Check an app, or keep what you see, from wherever you are. Nothing to switch on."),
      h("h3", { class: "section-title", style: "margin-top:0" }, "Say it"),
      h("div", { class: "card" },
        phrase(`Report an app in ${APP}`, "Says what the sources know, asks what you see, and keeps your answer as yours."),
        phrase(`Check an app with ${APP}`, "Says what the sources know, and stops there."),
        phrase(`Report Netflix in ${APP}`, "One sentence, for an app Siri already knows by name: one you kept or asked about, or one of the best-listed.")),
      h("p", { class: "cap", style: "margin:10px 4px 0" }, `For any other app, Siri asks which one. Say its name. After that it knows the app, and one sentence works. ${APP} can't see which app you have open; iOS doesn't tell it.`),
      h("h3", { class: "section-title" }, "On the Action button"),
      h("div", { class: "card" }, h("ol", { class: "steps" },
        step("Open Settings, then Action Button"),
        step("Swipe to Shortcut"),
        step(`Choose ${APP}, then Report an App`))),
      h("h3", { class: "section-title" }, "In Control Center"),
      h("div", { class: "card" }, h("ol", { class: "steps" },
        step("Open Control Center and hold an empty spot"),
        step("Tap Add a Control, then Shortcut"),
        step("Choose Report an App", hint("It's the Shortcuts app's own control, running our action.")))),
      h("h3", { class: "section-title" }, "In your own shortcuts"),
      h("div", { class: "card" },
        h("div", { class: "route" }, h("p", { class: "strong" }, "Check Duo Compatibility"),
          h("p", { class: "foot" }, "Gives back the answer, with parts a shortcut can branch on: Tested on a Duo, Sources Disagree, the App Store link.")),
        h("div", { class: "route" }, h("p", { class: "strong" }, "Report How an App Runs"),
          h("p", { class: "foot" }, "Gives back your report as text, ready for Copy, Notes or a message.")),
        h("div", { class: "route" }, h("p", { class: "foot" }, "Both take an app's name, its App Store link or its ID, so a shortcut can hand over an exact app."),
          h("div", { class: "route-actions" }, h("button", { class: "btn btn-soft", onclick: openShortcuts }, "Open Shortcuts")))));
  }

  // Whether the Safari section is on, as the system last said. Asked when the diagnostics open.
  /** @type {"on" | "off" | "unknown"} */ let safariOn = "unknown";
  let safariAsked = false;

  /** What a tester sends when something is off. Facts about the app and its data, and nothing about them. */
  function diagnosticsDetail() {
    if (st.onAsk && !safariAsked) {
      safariAsked = true;
      st.onAsk("safari-extension").then((answer) => {
        const next = answer === "on" || answer === "off" ? answer : "unknown";
        if (next !== safariOn) { safariOn = next; if (st.selected?.type === "diagnostics") renderDetail(); }
      }, () => {});
    }
    const rows = diagnostics({
      app: APP, about: st.about, device: st.device, sample,
      directories: feeds.map((provider) => {
        const source = copies[provider.id];
        const state = status(provider.id);
        return {
          name: provider.name, state, records: state === "ok" && source ? source.records : null,
          updated: source?.providerUpdatedAt ?? null, saved: source?.savedAt ?? null, checked: source?.checkedAt ?? null, problem: source?.problem ?? null,
        };
      }),
      built: st.built ? { safari: built("safari"), share: built("share") } : null,
      safariOn,
    });
    const copy = () => { navigator.clipboard?.writeText(diagnosticsText(rows, new Date().toISOString())).catch(() => {}); say("Diagnostics copied"); };
    return h("div", { class: "pane-inner" }, h("h2", { class: "large-title" }, "Version and diagnostics"),
      h("p", { class: "foot", style: "margin:6px 0 14px" }, "When something is off, copy this and send it with what you saw. It says which build and system this is and how fresh the directory data is. Nothing in it is about you or the apps you looked up."),
      h("div", { class: "card" }, ...rows.map((item) => h("div", { class: "row" }, h("div", { class: "row-main" },
        h("p", { class: "row-title" }, item.title), h("p", { class: "row-sub", style: "user-select:text;-webkit-user-select:text" }, item.value))))),
      h("div", { class: "route-actions", style: "margin-top:14px" }, h("button", { class: "btn btn-primary", onclick: copy }, icon("paste"), "Copy diagnostics")),
      h("p", { class: "cap", style: "margin:8px 4px 0" }, "Nothing is sent. Copy puts it on the clipboard, and you choose where it goes."));
  }

  function renderDetail() {
    const top = detailPane.scrollTop;
    const item = st.selected;
    let content;
    if (item?.type === "app") content = appDetail(getApp(item.id));
    else if (item?.type === "provider" && providerById(item.id)) content = providerDetail(/** @type {any} */ (providerById(item.id)));
    else if (item?.type === "guide") content = item.id === "siri" ? siriDetail() : guideDetail(item.id === "share" ? "share" : "safari");
    else if (item?.type === "diagnostics") content = diagnosticsDetail();
    else if (item?.type === "look") content = lookDetail();
    else if (item?.type === "privacy") content = privacyDetail();
    else if (item?.type === "shots") content = shotsDetail();
    else content = legendDetail();
    detailPane.replaceChildren(content);
    detailPane.scrollTop = detailPane.dataset.key === JSON.stringify(item) ? top : 0;
    detailPane.dataset.key = JSON.stringify(item);
  }

  // ───────────── List pane ─────────────

  /** @param {App} app @param {boolean} [mine]  In the Library a row also carries what the person saw of the app themselves. */
  function appRow(app, mine = false) {
    const saw = mine ? st.seen.find((item) => item.appId === app.id) : null;
    const shown = visible(app);
    const reading = readingOf(app);
    const checking = !shown.length && feeds.some((provider) => status(provider.id) === "pending");
    const unreached = !shown.length && !checking && feeds.some((provider) => status(provider.id) === "failed");
    const sub = reading.kind === "disagree" ? `${reading.sides.length} sources` : reading.lead && reading.lead.basis !== "none" ? BASIS_WORDS[reading.lead.basis].short : "";
    return h("button", { class: `row ${st.selected?.type === "app" && st.selected.id === app.id ? "is-selected" : ""}`, "data-item": `app:${app.id}`, onclick: () => select({ type: "app", id: app.id }) },
      appIcon(app),
      h("span", { class: "row-main" }, h("span", { class: "row-title", style: "display:block" }, appName(app)),
        unreached ? h("span", { class: "chip k-nothing" }, glyph("nothing", false), h("span", { class: "chip-text" }, "Couldn't check"))
          : checking ? h("span", { class: "chip k-nothing", "aria-busy": "true" }, h("span", { class: "chip-skel skel" }), h("span", { class: "chip-text skel" }, "Checking"))
          : h("span", { class: `chip k-${reading.kind}` }, glyph(reading.kind, reading.tested), h("span", { class: "chip-text" }, PRESENTATION_WORDS[reading.kind].word, sub ? h("span", { class: "chip-sub" }, sub) : null)),
        // Theirs is marked in gold, as everywhere, and has no drawing here: the drawing in a row is the sources' answer.
        saw ? h("span", { class: "row-sub mine-line" }, `You saw: ${sightingById(saw.saw)?.word ?? saw.saw}`) : null),
      h("span", { class: "chev" }, icon("chevron")));
  }

  function lookupList() {
    const pane = h("div", { class: "pane-inner" }, h("h1", { class: "large-title" }, "Look Up"),
      h("p", { class: "foot", style: "margin-top:4px" }, "How apps run on iPhone Duo."));
    const input = h("input", { type: "search", placeholder: "App name or App Store link", "aria-label": "App name or App Store link", value: st.query,
      enterkeyhint: "search", autocapitalize: "off", autocorrect: "off", spellcheck: "false" });
    let refill = () => {};
    const clear = h("button", { class: "field-clear", type: "button", "aria-label": "Clear search", onclick: () => {
      input.value = "";
      st.query = "";
      st.shown = PAGE;
      clear.hidden = true;
      refill();
      input.focus();
    } }, icon("close"));
    clear.hidden = !st.query;
    input.addEventListener("input", () => { st.query = input.value; st.shown = PAGE; clear.hidden = !input.value; refill(); });
    // Everything under the field is redrawn when a directory arrives. The field itself stays, so that
    // data arriving while someone types never takes the keyboard away.
    const below = h("div", {});
    pane.append(h("label", { class: "field" }, icon("search"), input, clear), below);
    redrawLookup = () => { listWatch?.disconnect(); listWatch = null; leaveRows(); below.replaceChildren(); drawBelow(below); };
    drawBelow(below);
    return pane;

  /** @param {HTMLElement} inner  Where everything under the search field goes. */
  function drawBelow(inner) {
    const offlineNote = notes();
    if (offlineNote) inner.append(offlineNote);

    if (st.scenario === "first" || st.intro) {
      inner.append(h("div", { class: "ways" },
        h("div", { class: "way" }, icon("paste"), h("div", {}, h("p", { class: "strong" }, "Paste an App Store link"), h("p", { class: "row-sub" }, "Works for any app, listed here or not."))),
        h("button", { class: "way", onclick: () => { set({ tab: "library" }); openShots(); } }, icon("picture"), h("div", { class: "row-main" }, h("p", { class: "strong" }, "Start with the apps you have"), h("p", { class: "row-sub" }, "Screenshot your list of apps and add them all at once."))),
        h("button", { class: "way", onclick: () => select({ type: "guide", id: "share" }) }, icon("share"), h("div", { class: "row-main" }, h("p", { class: "strong" }, "Check from the App Store"), h("p", { class: "row-sub" }, "Share, then Check Duo compatibility."))),
        h("button", { class: "way", onclick: () => select({ type: "guide", id: "siri" }) }, icon("voice"), h("div", { class: "row-main" }, h("p", { class: "strong" }, "Ask from anywhere"), h("p", { class: "row-sub" }, `“Report an app in ${APP}”, or the Action button.`))),
        h("button", { class: "way", onclick: () => select({ type: "guide", id: "safari" }) }, icon("compass"), h("div", { class: "row-main" }, h("p", { class: "strong" }, "See it on App Store pages"), h("p", { class: "row-sub" }, "In Safari, on an iPad. Does nothing on the Duo by default.")))));
    }
    const total = library.listed.length;
    const reading = feeds.filter((provider) => status(provider.id) === "pending");
    if (!total) {
      // Nothing read yet is not "no apps". Say which it is: still reading, or could not.
      inner.append(reading.length
        ? h("div", { class: "truth", role: "status", style: "display:flex;gap:10px;align-items:center" }, h("span", { class: "spin", "aria-hidden": "true" }),
          h("p", {}, `Loading ${reading.map((provider) => provider.name).join(" and ")}…`))
        : h("div", { class: "truth" }, h("p", {}, h("b", {}, "Couldn't load the directories."), " Check your connection and try again."),
          h("button", { class: "btn btn-soft", style: "margin-top:10px", onclick: retry }, "Try again")));
    } else {
      const from = feeds.filter((provider) => (copies[provider.id]?.records ?? 0) > 0).length;
      inner.append(h("button", { class: "truth", onclick: () => select({ type: "legend" }) },
        h("p", {}, h("b", {}, `${total.toLocaleString("en")} apps`),
          ` from ${from === 1 ? "one directory" : from === 2 ? "two directories" : from + " directories"}${sample ? " in this sample" : ""}. `,
          h("b", {}, `${library.counts.tested.toLocaleString("en")} tested on a real Duo.`)),
        h("p", { class: "cap", style: "margin-top:3px" }, "The rest comes from listings and build data. How to read an answer"),
        reading.length ? h("p", { class: "cap", role: "status", style: "margin-top:3px" }, `Still loading ${reading.map((provider) => provider.name).join(" and ")}.`) : null));
    }

    // Narrowing by answer. The counts are the honest picture in one row: how little is tested, how much is inferred.
    const filters = h("div", { class: "filters", role: "group", "aria-label": "Narrow by answer" });
    /** @param {string | null} id @param {string} label @param {number} count */
    const filterChip = (id, label, count) => {
      const chip = h("button", { class: "filter", "aria-pressed": String(st.filter === id), onclick: () => {
        st.filter = id;
        st.shown = PAGE;
        for (const other of filters.children) other.setAttribute("aria-pressed", String(other === chip));
        fill();
      } },
        id === "tested" ? h("span", { class: "dot is-tested", "aria-hidden": "true" }) : id ? glyph(id, false, `k-${id}`) : null,
        h("span", {}, label), h("span", { class: "filter-n" }, count.toLocaleString("en")));
      return chip;
    };
    if (total) {
      filters.append(filterChip(null, "All", library.counts.all));
      for (const id of FILTERS) {
        if (library.counts[id]) filters.append(filterChip(id, id === "tested" ? "Tested on a Duo" : PRESENTATION_WORDS[id].word, library.counts[id]));
      }
      if (st.filter && !library.counts[st.filter]) st.filter = null;
      inner.append(filters);
    }

    const results = h("div", {});
    inner.append(results);
    function fill() {
      listWatch?.disconnect();
      listWatch = null;
      leaveRows();
      const query = st.query.trim();
      const listing = findAppStoreListing(query);
      if (listing && !library.apps.has(listing.appId)) {
        const name = nameFromLink(query);
        if (name) named.set(listing.appId, name);
      }
      const matches = listing ? [] : searchApps(library.listed, query, st.filter);
      const card = h("div", { class: "card" });
      if (listing) {
        const app = getApp(listing.appId);
        card.append(h("button", { class: "row", "data-item": `app:${app.id}`, onclick: () => select({ type: "app", id: listing.appId }) }, appIcon(app),
          h("span", { class: "row-main" }, h("span", { class: "row-title", style: "display:block" }, appName(app)), h("span", { class: "row-sub" }, `From your link · App Store ID ${listing.appId}`)),
          h("span", { class: "chev" }, icon("chevron"))));
      }
      // Draw a page of rows, and the next page when the end of the list comes near.
      let drawn = 0;
      /** @param {number} upTo */
      const draw = (upTo) => {
        const rows = document.createDocumentFragment();
        for (const last = Math.min(upTo, matches.length); drawn < last; drawn += 1) rows.append(appRow(matches[drawn]));
        card.append(rows);
      };
      draw(st.shown);
      const more = h("div", { class: "more", "aria-hidden": "true" });
      const filterWord = st.filter === "tested" ? "Tested on a Duo" : st.filter ? PRESENTATION_WORDS[st.filter].word : null;
      const title = listing ? "From your link" : query ? `${matches.length.toLocaleString("en")} ${matches.length === 1 ? "match" : "matches"}` : filterWord ? `${filterWord}, A to Z` : "All apps, A to Z";
      const empty = !total ? null
        : st.filter && query ? h("div", {}, h("p", { class: "foot", style: "padding:4px" }, `Nothing by that name under “${filterWord}”.`),
          h("button", { class: "btn btn-plain", onclick: () => /** @type {HTMLElement} */ (filters.firstElementChild).click() }, "Search all apps"))
        : h("p", { class: "foot", style: "padding:4px" }, "Not in the directories. Paste its App Store link to see what owners say.");
      results.replaceChildren(...[
        total || listing ? h("h3", { class: "section-title" }, title) : null,
        card.childElementCount ? card : empty,
        drawn < matches.length ? more : null,
        sample ? h("button", { class: "btn btn-plain", style: "margin-top:8px", onclick: () => { st.query = data.absent.url; input.value = st.query; clear.hidden = false; fill(); } }, "Try an app that isn't listed") : null,
      ].filter((node) => node !== null));
      if (drawn < matches.length && "IntersectionObserver" in window) {
        listWatch = new IntersectionObserver((entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return;
          st.shown = drawn + PAGE;
          draw(st.shown);
          if (drawn >= matches.length) { listWatch?.disconnect(); more.remove(); return; }
          // Watch afresh: an observer only reports a change, and after a fast scroll the end of the
          // list can be near again before it ever reported being far.
          listWatch?.unobserve(more);
          listWatch?.observe(more);
        }, { root: listPane, rootMargin: "900px 0px" });
        listWatch.observe(more);
      }
    }
    refill = fill;
    fill();
  }
  }

  /** What the person saw, across apps: theirs, under its own title, each leading to its app. */
  function seenList() {
    const frag = document.createDocumentFragment();
    // The plus is always there: an observation can be added by hand, for any app, listed or not.
    const head = h("div", { class: "section-head" }, h("h3", { class: "section-title" }, "What I've seen"),
      h("button", { class: "tool section-add", "aria-label": "Add what you see of an app", onclick: () => openAddSeen() }, icon("plus")));
    if (!st.seen.length) {
      frag.append(head, h("p", { class: "cap", style: "margin:2px 4px 0" }, "Nothing yet. Tap the plus to keep what you see of an app on your Duo. It stays on this device as yours."));
      return frag;
    }
    const card = h("div", { class: "card" });
    for (const seen of st.seen) {
      // An app no directory lists still has the name it was kept under.
      if (seen.name && !library.apps.has(seen.appId) && !named.has(seen.appId)) named.set(seen.appId, seen.name);
      const app = getApp(seen.appId);
      card.append(h("button", { class: "row", "data-item": `app:${app.id}`, onclick: () => select({ type: "app", id: app.id }) }, appIcon(app),
        h("span", { class: "row-main" }, h("span", { class: "row-title", style: "display:block" }, appName(app)),
          h("span", { class: "row-sub seen-sub" }, seenGlyph(seen.saw), h("span", {}, `${sightingById(seen.saw)?.word ?? seen.saw} · ${seenOn(seen)}`)),
          seen.note ? h("span", { class: "row-sub row-note" }, seen.note) : null),
        h("span", { class: "chev" }, icon("chevron"))));
    }
    frag.append(head, card,
      h("p", { class: "cap", style: "margin:10px 4px 0" }, "Your own, not a directory's. Open one to see your report, or to remove it."));
    return frag;
  }

  // ───────────── The Library: the apps a person has ─────────────

  const mineOrder = new Intl.Collator("en", { sensitivity: "base", numeric: true });
  /** @param {number} count @param {string} [one] */
  const countOf = (count, one = "app") => `${count.toLocaleString("en")} ${count === 1 ? one : one + "s"}`;

  /**
   * Puts apps in the library, by App Store ID. An app no directory lists has only the name it was found
   * under, which is kept to show.
   * @param {{ id: number, name: string | null, developer?: string | null }[]} found
   */
  function addToLibrary(found) {
    const saved = new Set(st.saved);
    for (const app of found) {
      if (!library.apps.has(app.id) && app.name) {
        named.set(app.id, app.name);
        if (app.developer) makers.set(app.id, app.developer);
      }
      saved.add(app.id);
    }
    set({ saved });
  }

  /** The Library: every app the person has, with what the sources say, and beside it what they saw themselves. */
  function libraryList() {
    const mine = [...st.saved].map(getApp).sort((a, b) => mineOrder.compare(appName(a), appName(b)) || a.id - b.id);
    const parts = h("div", { class: "pick2 mine-parts", role: "radiogroup", "aria-label": "Show" });
    for (const [id, label] of [["apps", "Apps"], ["seen", "What I've seen"]]) {
      parts.append(h("button", { role: "radio", "aria-checked": String(st.part === id), onclick: () => set({ part: id }) }, label));
    }
    const inner = h("div", { class: "pane-inner" }, h("h1", { class: "large-title" }, "Library"),
      h("p", { class: "foot", style: "margin-top:4px" }, "Your apps, and how each runs on iPhone Duo."), notes(), parts);
    if (st.part === "seen") {
      inner.append(seenList());
      return inner;
    }
    const adding = h("div", { class: "route-actions mine-add" },
      // Unfolded, an empty library has the steps beside it, and the one main action is there.
      h("button", { class: `btn ${mine.length || st.layout === "regular" ? "btn-soft" : "btn-primary"}`, onclick: () => openShots() }, icon("picture"), "Add from screenshots"),
      h("button", { class: "btn btn-plain", onclick: () => openAddSeen("", addPicked) }, "Add one by name"));
    // A lookup from screenshots that is still going, or waits to be added, is one tap away wherever the person is.
    const going = st.adding && st.selected?.type !== "shots" ? [h("button", { class: "way mine-going", onclick: () => openShots() }, icon("picture"),
      h("div", { class: "row-main" }, h("p", { class: "strong" }, "Adding apps from screenshots"), h("p", { class: "row-sub", "data-lookup-line": "" }, lookupLine(st.adding))),
      h("span", { class: "chev" }, icon("chevron")))] : [];
    if (!mine.length) {
      inner.append(...going, h("div", { class: "placeholder placeholder-short" }, icon("shelf"), h("p", { class: "strong" }, "No apps here yet"),
        h("p", { class: "foot" }, "Add the apps you have, and see how each one runs on your Duo.")),
        adding, h("p", { class: "cap mine-kept" }, "Kept on this device."));
      adding.classList.add("is-centred");
      return inner;
    }

    // Counted from what can be shown now. While a directory is still loading, "nothing known" is not yet a finding.
    const settled = feeds.every((provider) => status(provider.id) === "ok");
    const readings = new Map(mine.map((app) => [app.id, readingOf(app)]));
    /** @type {Record<string, number>} */ const counts = { tested: 0 };
    for (const reading of readings.values()) {
      counts[reading.kind] = (counts[reading.kind] ?? 0) + 1;
      if (reading.tested) counts.tested += 1;
    }
    const open = settled ? counts.nothing ?? 0 : 0;
    if (st.mineFilter && !(st.mineFilter === "nothing" ? open : counts[st.mineFilter])) st.mineFilter = null;
    inner.append(h("div", { class: "truth" },
      h("p", {}, h("b", {}, countOf(mine.length)), ". ", h("b", {}, `${counts.tested.toLocaleString("en")} tested on a real Duo.`)),
      h("p", { class: "cap", style: "margin-top:3px" }, "What the directories say about each. Kept on this device.")), ...going, adding);

    // What the library offers for an app no directory has: the person has it, so they can be the first.
    if (open && st.mineFilter !== "nothing") {
      inner.append(h("button", { class: "way mine-open", onclick: () => set({ mineFilter: "nothing" }) }, icon("eye"),
        h("div", { class: "row-main" }, h("p", { class: "strong" }, `No directory has ${open === 1 ? "one of your apps" : open + " of your apps"} yet`),
          h("p", { class: "row-sub" }, open === 1 ? "You have it, so you can be the first to say how it runs." : "You have them, so you can be the first to say how they run.")),
        h("span", { class: "chev" }, icon("chevron"))));
    }

    const filters = h("div", { class: "filters", role: "group", "aria-label": "Narrow by answer" });
    /** @param {string | null} id @param {string} label @param {number} count */
    const chip = (id, label, count) => h("button", { class: "filter", "aria-pressed": String(st.mineFilter === id), onclick: () => set({ mineFilter: id }) },
      id === "tested" ? h("span", { class: "dot is-tested", "aria-hidden": "true" }) : id ? glyph(id, false, `k-${id}`) : null,
      h("span", {}, label), h("span", { class: "filter-n" }, count.toLocaleString("en")));
    filters.append(chip(null, "All", mine.length));
    for (const id of [...FILTERS, "nothing"]) {
      const count = id === "nothing" ? open : counts[id] ?? 0;
      if (count) filters.append(chip(id, id === "tested" ? "Tested on a Duo" : PRESENTATION_WORDS[id].word, count));
    }
    inner.append(filters);

    const shown = !st.mineFilter ? mine
      : mine.filter((app) => st.mineFilter === "tested" ? readings.get(app.id)?.tested : readings.get(app.id)?.kind === st.mineFilter);
    const word = st.mineFilter === "tested" ? "Tested on a Duo" : st.mineFilter ? PRESENTATION_WORDS[st.mineFilter].word : "Your apps";
    // Apple's own apps are kept like any other, in a section of their own.
    const others = shown.filter((app) => !byApple(app)), apple = shown.filter((app) => byApple(app));
    /** @param {App[]} apps */
    const cardOf = (apps) => { const card = h("div", { class: "card" }); for (const app of apps) card.append(appRow(app, true)); return card; };
    if (others.length || !apple.length) inner.append(h("h3", { class: "section-title" }, `${word}, A to Z`));
    if (st.mineFilter === "nothing") inner.append(h("p", { class: "foot", style: "margin:0 4px 10px" }, "Open one on your Duo, unfold it, and keep what you see. From there you can take it to a community."));
    if (others.length || !apple.length) inner.append(cardOf(others));
    if (apple.length) inner.append(h("h3", { class: "section-title" }, "Apple's own"), cardOf(apple));
    return inner;
  }

  /** "Add one by name": the app chosen in "Which app?" goes into the library, and its answer opens. @param {App} app */
  function addPicked(app) {
    closeSheet();
    const had = st.saved.has(app.id);
    addToLibrary([app]);
    say(had ? "Already in your library" : "Added to your library");
    select({ type: "app", id: app.id });
  }

  // ───────────── Adding apps from screenshots ─────────────

  /**
   * One screen in several stages: the steps to the list of apps, reading, what was found, and what was
   * added. A stage is the screen's own, so going to the next starts at its top.
   * @param {Record<string, any>} next
   */
  function shotsGo(next) {
    st.shots = next;
    set({ selected: { type: "shots", id: next.stage }, picked: true, view: "detail" });
  }
  /** Opens the screen at its steps. */
  function openShots() {
    if (st.intro) { st.intro = false; keep(); }
    // A lookup the person began is where they left it, until its apps are added or they start over.
    if (st.adding) return shotsGo(st.adding.job?.running ? { stage: "asking" } : st.adding);
    shotsGo({ stage: "steps" });
  }

  /** One fact on a card: a title and a line. @param {string} title @param {string} words */
  const shotFact = (title, words) => h("div", { class: "row" }, h("div", { class: "row-main" }, h("p", { class: "row-title wrap" }, title), h("p", { class: "row-sub" }, words)));

  /**
   * A picture as a small drawing: lines where its names would be. A drawing, never the picture: this page
   * holds no screenshot.
   * @param {{ lines?: string[] | null, names?: number }} picture @param {string | null} [under]
   */
  function shotThumb(picture, under = null) {
    const blank = picture.lines === null || picture.names === 0;
    const lines = h("span", { class: "shot-lines", "aria-hidden": "true" });
    for (let index = 0; index < 5; index += 1) lines.append(h("i", { style: `width:${44 + ((index * 37) % 42)}%` }));
    return h("span", { class: `shot ${blank ? "is-blank" : ""}` }, lines, under ? h("span", { class: "shot-under" }, under) : null);
  }

  /**
   * The person chooses the pictures in the system's own picker, and the app reads them on the device.
   * A browser has neither, so a stand-in picker offers made-up pictures and says that it is one.
   * @param {Record<string, any> | null} [into]  A review to add to, keeping what was ticked and chosen there.
   */
  async function chooseShots(into = null) {
    if (!st.onShots) return openShotsPicker(into);
    shotsGo({ stage: "reading", step: "reading" });
    const reading = st.shots;
    const pictures = await st.onShots().catch(() => null);
    if (st.shots !== reading) return;
    if (!pictures) return shotsGo(into ?? { stage: "steps" });
    foundShots([...(into?.pictures ?? []), ...pictures], into);
  }

  /** @param {Record<string, any> | null} into */
  function openShotsPicker(into) {
    /** @param {import("./shots.js").Picture[]} pictures */
    const use = (pictures) => {
      closeSheet();
      shotsGo({ stage: "reading", step: "reading" });
      const reading = st.shots;
      // The stand-in for the time the reading takes on a device.
      timers.push(window.setTimeout(() => { if (st.shots === reading) foundShots([...(into?.pictures ?? []), ...pictures], into); }, st.hold ? 0 : 900));
    };
    const grid = h("div", { class: "shot-grid" }, ...EXAMPLE_PICTURES.map((picture) => shotThumb(picture)));
    const sheet = h("div", { class: "sheet glass", role: "dialog", "aria-modal": "true", "aria-label": "Choose screenshots" },
      h("div", { class: "sheet-grab", "aria-hidden": "true" }),
      h("div", { class: "sheet-head" }, h("h2", { class: "sheet-title" }, "Choose screenshots"),
        h("button", { class: "tool", style: "background:var(--surface-2)", "aria-label": "Close", onclick: closeSheet }, icon("close"))),
      h("p", { class: "foot", style: "margin:4px 0 12px" }, "A stand-in. On the phone this is the system's own photo picker, with your photos in it."),
      grid,
      h("button", { class: "btn btn-primary btn-wide", style: "margin-top:14px", onclick: () => use(EXAMPLE_PICTURES) }, `Add ${EXAMPLE_PICTURES.length}`),
      h("button", { class: "btn btn-plain", style: "margin-top:6px", onclick: () => use(EXAMPLE_PICTURES.map((picture) => ({ id: picture.id, lines: null }))) }, "Prototype only: choose pictures that can't be read"));
    showSheet(sheet, { shots: true });
  }

  /**
   * The pictures are read. Their names are placed by the directories on this device, and the names no
   * directory has are looked up in Apple's App Store search at once: the screen said so before the
   * pictures were chosen.
   * @param {import("./shots.js").Picture[]} pictures @param {Record<string, any> | null} [into]
   */
  async function foundShots(pictures, into = null) {
    const read = readNames(pictures);
    if (!read.names.length) return shotsGo({ stage: "blank" });
    // On a first launch the directories may still be on their way. Names placed before they are in would
    // all go to Apple, and the apps the directories know would be missed.
    const before = st.shots;
    await directoriesIn();
    if (st.shots !== before) return;
    const shots = reviewOf(pictures, into?.off ?? new Set(), into?.picks ?? new Map());
    if (into) shots.stored = into.stored;
    await startLookup(shots, before);
  }

  /**
   * A review of what was read, placed by the directories on this device.
   * @param {import("./shots.js").Picture[]} pictures
   * @param {Set<number>} off  Apps the person unticked.
   * @param {Map<string, number | null>} picks  The app the person chose for a name that was not certain.
   */
  function reviewOf(pictures, off, picks) {
    const read = readNames(pictures);
    return { stage: "review", pictures, per: read.pictures, names: read.names.length, placed: placeNames(library, read.names, st.saved), off, picks,
      // Apple's answers, by name, and how the asking goes: "asking"; "asked" when every name is answered;
      // "failed" when Apple did not answer and "refused" when it said to wait; "stopped" by the person or
      // the system; "absent" where nobody can be asked.
      stored: new Map(), store: "asking",
      // How far the lookup is, as last heard; and how many of its answers the page has taken.
      /** @type {{ id: string, total: number, asked: number, running: boolean, problem: string | null, retryAt: number | null } | null} */ job: null,
      seen: 0,
      // What happened while the person was away, said once when they are back.
      /** @type {{ closed: boolean, more: number } | null} */ away: null, leftAt: null, follow: 0 };
  }

  /** The names Apple's search is asked for: the ones no directory has. @param {Record<string, any>} shots @returns {string[]} */
  const lookedUp = (shots) => [...shots.placed.unplaced, ...shots.placed.builtIn];

  /** Who looks the names up: the app, or the stand-in where there is none. Nobody, where neither can. */
  const lookups = () => st.onNames ?? (sample ? standIn : null);
  const standIn = standInLookups((name) => st.storeDown ? Promise.resolve({ apps: [], problem: "unreachable" }) : exampleStore(name),
    // A scene is drawn as it stands, with no waiting. A scene of the lookup on its way stops partway.
    { every: typeof options.shotsAt === "string" ? 0 : 700, upTo: options.shotsAt === "live" ? 5 : null });

  /**
   * Takes what came back: Apple's new answers are placed, and how far it is is kept.
   * @param {Record<string, any>} shots @param {import("./lookups.js").Status | null} job
   * @returns {boolean} Whether anything changed.
   */
  function takeJob(shots, job) {
    if (!job) return false;
    const was = shots.job;
    for (const [name, apps] of job.answers) shots.stored.set(name, placeStoreAnswer(name, apps));
    shots.seen = job.asked;
    shots.job = { id: job.id, total: job.total, asked: job.asked, running: job.running, problem: job.problem, retryAt: job.retryAt };
    shots.store = job.running ? "asking" : job.problem === "wait" ? "refused" : job.problem === "unreachable" ? "failed" : job.problem === "stopped" ? "stopped" : "asked";
    return job.answers.length > 0 || !was || was.running !== job.running || was.problem !== job.problem || was.retryAt !== job.retryAt;
  }

  /**
   * Hands the names no directory has to whoever looks them up, and shows how far it is. The lookup is
   * the person's from here: it goes on when they go elsewhere in the app, and inside the app when they
   * leave it.
   * @param {Record<string, any>} shots @param {Record<string, any> | null} [from]  The screen it began on.
   */
  async function startLookup(shots, from = st.shots) {
    st.adding = shots;
    const ask = lookups();
    if (ask) takeJob(shots, await ask.start(lookedUp(shots), reviewText(shots)).catch(() => null));
    if (!shots.job) shots.store = ask ? "failed" : "absent";
    if (st.adding !== shots) return;
    if (st.shots === from) shotsGo(shots.job?.running ? { stage: "asking" } : shots);
    follow(shots);
  }

  /** Asks how far the lookup is, while it runs, and draws what came back. @param {Record<string, any>} shots */
  function follow(shots) {
    shots.follow += 1;
    const mine = shots.follow;
    const tick = async () => {
      if (st.adding !== shots || shots.follow !== mine || !shots.job?.running) return;
      const job = await lookups()?.status(shots.seen).catch(() => null);
      if (st.adding !== shots || shots.follow !== mine) return;
      // The lookup is gone: ended in another place. What was found stays on this screen.
      if (!job || job.id !== shots.job.id) { Object.assign(shots.job, { running: false, problem: "stopped" }); shots.store = "stopped"; drawLookup(shots); return; }
      if (shots.leftAt !== null && !document.hidden) {
        if (job.asked > shots.leftAt) shots.away = { closed: false, more: job.asked - shots.leftAt };
        shots.leftAt = null;
      }
      if (takeJob(shots, job)) drawLookup(shots);
      if (shots.job.running) timers.push(window.setTimeout(tick, 900));
    };
    timers.push(window.setTimeout(tick, shots.job?.running ? 900 : 0));
  }

  /** Draws the lookup where it shows: its own screen, and the line about it in the Library. @param {Record<string, any>} shots */
  function drawLookup(shots) {
    const line = listPane.querySelector("[data-lookup-line]");
    if (line) line.textContent = lookupLine(shots);
    if (st.selected?.type !== "shots") return;
    if (st.shots?.stage === "asking") return shots.job?.running ? renderDetail() : shotsGo(shots);
    if (st.shots?.stage === "done" && st.shots.going) return renderDetail();
    if (st.shots === shots) redrawKeepingPlace();
  }

  /** The lookup in one line, for the Library. @param {Record<string, any>} shots */
  function lookupLine(shots) {
    if (shots.job?.running) return `Asking the App Store · ${shots.seen.toLocaleString("en")} of ${shots.job.total.toLocaleString("en")}`;
    const chosen = chosenShots(shots).length;
    return chosen ? `${countOf(chosen)} ready to add` : "Nothing found to add yet";
  }

  /**
   * Redraws the screen and keeps what the person was looking at where it was, though rows came in above it.
   * A row or a section says which it is in `data-key`.
   */
  function redrawKeepingPlace() {
    const top = detailPane.getBoundingClientRect().top;
    const anchor = [...detailPane.querySelectorAll("[data-key]")].find((node) => node.getBoundingClientRect().bottom > top + 1);
    const key = anchor?.getAttribute("data-key"), offset = anchor ? anchor.getBoundingClientRect().top - top : 0;
    renderDetail();
    const again = key ? [...detailPane.querySelectorAll("[data-key]")].find((node) => node.getAttribute("data-key") === key) : null;
    if (again) detailPane.scrollTop += again.getBoundingClientRect().top - top - offset;
  }

  /** Asks again: the rest of the names, after the person stopped or Apple did not answer. @param {Record<string, any>} shots */
  async function goOn(shots) {
    const ask = lookups();
    if (!ask) return;
    // A lookup that never began, because nobody answered when it was handed over, is handed over again.
    if (!shots.job) return startLookup(shots);
    takeJob(shots, await ask.go().catch(() => null));
    if (st.adding !== shots) return;
    drawLookup(shots);
    follow(shots);
  }

  /** The person stops the asking. What was found stays. @param {Record<string, any>} shots */
  async function stopLookup(shots) {
    shots.follow += 1;
    takeJob(shots, await lookups()?.stop().catch(() => null) ?? null);
    if (shots.job?.running) Object.assign(shots.job, { running: false, problem: "stopped" });
    shots.store = "stopped";
    if (st.adding === shots) shotsGo(shots);
  }

  /** The person changed what is ticked or chosen. Kept with the lookup, so it is still so after the app was ended. @param {Record<string, any>} shots */
  function keepReview(shots) {
    if (st.adding !== shots) return;
    window.clearTimeout(shots.saving);
    shots.saving = window.setTimeout(() => { lookups()?.save(reviewText(shots)).catch(() => {}); }, 400);
    timers.push(shots.saving);
  }

  /** The lookup is over: added, or put aside. @param {Record<string, any> | null} shots */
  function endLookup(shots) {
    if (!shots || st.adding !== shots) return;
    shots.follow += 1;
    st.adding = null;
    lookups()?.end().catch(() => {});
  }

  /**
   * Takes up a lookup the app kept: after the app was ended, or after the page was. Its review is drawn
   * again from what was kept, and a lookup cut short goes on by itself.
   */
  async function takeUpLookup() {
    const ask = st.onNames;
    if (!ask || st.adding) return;
    const job = await ask.kept().catch(() => null);
    const kept = readReview(job?.review ?? null);
    if (!job || !kept) return;
    await directoriesIn();
    if (st.adding) return;
    const shots = reviewOf(kept.pictures, kept.off, kept.picks);
    takeJob(shots, job);
    if (!job.running && !job.problem && job.asked < job.total) takeJob(shots, await ask.go().catch(() => null));
    if (st.adding) return;
    shots.away = { closed: job.resumed, more: 0 };
    st.adding = shots;
    set({ tab: "library" });
    shotsGo(shots.job?.running ? { stage: "asking" } : shots);
    follow(shots);
  }

  // A page away from the screen is not asked how far the lookup is, and is told when it is back.
  const onVisible = () => {
    const shots = st.adding;
    if (!shots?.job?.running) return;
    if (document.hidden) { shots.leftAt = shots.seen; return; }
    follow(shots);
  };
  document.addEventListener("visibilitychange", onVisible);

  /**
   * Every name that is not certain, from the directories and from Apple's answers alike, with the app
   * chosen for it as things stand: the person's choice, or else the first pick.
   * @param {Record<string, any>} shots
   * @returns {{ name: string, cut: boolean, apps: any[], pick: any, chosen: number | null, untouched: boolean }[]}
   */
  function unsureShots(shots) {
    /** @type {{ name: string, cut: boolean, apps: any[], pick: any }[]} */
    const asks = shots.placed.choose.map((/** @type {any} */ item) => ({ ...item }));
    for (const name of lookedUp(shots)) {
      const answer = shots.stored.get(name);
      // A name one of whose apps the person already has, added meanwhile, is taken for that one.
      if (answer?.kind === "choose" && !answer.apps.some((/** @type {any} */ app) => st.saved.has(app.id))) asks.push({ name, cut: false, apps: answer.apps, pick: answer.pick });
    }
    return asks.map((item) => {
      const untouched = !shots.picks.has(item.name);
      return { ...item, untouched, chosen: untouched ? item.pick?.id ?? null : shots.picks.get(item.name) };
    });
  }

  /**
   * Every app that will be added as the review stands: ticked, or chosen. By App Store ID, each once.
   * @param {Record<string, any>} shots
   * @returns {{ id: number, name: string | null, developer: string | null }[]}
   */
  function chosenShots(shots) {
    /** @type {Map<number, { id: number, name: string | null, developer: string | null }>} */ const chosen = new Map();
    /** @param {any} app */
    const take = (app) => { if (app && !st.saved.has(app.id) && !chosen.has(app.id)) chosen.set(app.id, app); };
    for (const { app } of readyShots(shots)) if (!shots.off.has(app.id)) take(app);
    for (const item of unsureShots(shots)) take(item.apps.find((app) => app.id === item.chosen));
    return [...chosen.values()];
  }

  /**
   * Every app a name led to for certain: from the directories, and from Apple's answers.
   * @param {Record<string, any>} shots
   * @returns {{ app: { id: number, name: string | null, developer: string | null }, listed: boolean }[]}  `listed`: a directory has it.
   */
  function readyShots(shots) {
    const ready = shots.placed.ready.map((/** @type {any} */ item) => ({ app: item.app, listed: true }));
    for (const name of lookedUp(shots)) {
      const answer = shots.stored.get(name);
      if (answer?.kind === "ready" && !st.saved.has(answer.app.id)) ready.push({ app: answer.app, listed: false });
    }
    return ready;
  }

  /** Adds what is ticked and chosen, and says so. @param {Record<string, any>} shots */
  function addChosen(shots) {
    const chosen = chosenShots(shots);
    const going = Boolean(shots.job?.running) && st.adding === shots;
    st.shots = { stage: "done", added: chosen.map((app) => app.id), going };
    st.selected = { type: "shots", id: "done" };
    addToLibrary(chosen);
    if (!going) return endLookup(shots);
    // Adding what is found so far does not cost the rest: the asking goes on, and what it still finds waits
    // in the review. What was just added is now the person's, so it is placed as theirs.
    shots.placed = placeNames(library, readNames(shots.pictures).names, st.saved);
    keepReview(shots);
  }

  /**
   * Where the names of a review stand, counted: placed by the directories, and how far the App Store is.
   * @param {Record<string, any>} shots
   */
  function tallyOf(shots) {
    const asked = lookedUp(shots);
    /** @type {Record<string, number>} */ const kinds = { ready: 0, choose: 0, none: 0 };
    for (const name of asked) {
      const kind = shots.stored.get(name)?.kind;
      if (kind) kinds[kind] += 1;
    }
    return { names: shots.names, screenshots: shots.per.length, directories: shots.placed.ready.length + shots.placed.choose.length, had: shots.placed.had.length,
      total: asked.length, found: kinds.ready, check: kinds.choose, none: kinds.none, asked: kinds.ready + kinds.choose + kinds.none,
      running: Boolean(shots.job?.running), problem: shots.job?.problem ?? null, retryAt: shots.job?.retryAt ?? null };
  }
  /** A lookup on its way, as a photograph shows it: the counts of a long list, made up. */
  const MADE_UP_TALLY = { names: 254, screenshots: 6, directories: 36, had: 8, total: 210, found: 51, check: 12, none: 9, asked: 72, running: true, problem: null, retryAt: null };

  /** A time of day, as the device writes one. @param {number} at */
  const clockAt = (at) => new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

  /**
   * How far the App Store is: one bar of what it found, what needs a look, what it does not have, and
   * what still waits, with the same in words and how long the rest takes.
   * @param {ReturnType<typeof tallyOf>} tally
   */
  function lookupProgress(tally) {
    const waiting = tally.total - tally.asked;
    /** @param {number} count @param {string} kind */
    const part = (count, kind) => count ? h("i", { class: `look-${kind}`, style: `flex-grow:${count}` }) : null;
    /** @param {number} count @param {string} kind @param {string} words */
    const key = (count, kind, words) => count ? h("span", { class: `key-${kind}` }, `${count.toLocaleString("en")} ${words}`) : null;
    const minutes = minutesLeft(waiting);
    const time = !tally.running || !waiting ? null
      : tally.problem === "wait" && tally.retryAt ? `The App Store asked to wait. Asking again at ${clockAt(tally.retryAt)}.`
        : tally.problem === "unreachable" && tally.retryAt ? `Couldn't reach the App Store. Trying again at ${clockAt(tally.retryAt)}.`
          : minutes > 1 ? `About ${minutes} minutes to go, done around ${clockAt(Date.now() + minutes * 60_000)}.`
            : minutes === 1 ? `About a minute to go, done around ${clockAt(Date.now() + 60_000)}.` : "Under a minute to go.";
    return h("div", {},
      h("div", { class: "look-bar", role: "progressbar", "aria-label": "Names looked up in the App Store", "aria-valuemin": "0", "aria-valuemax": String(tally.total), "aria-valuenow": String(tally.asked) },
        part(tally.found, "found"), part(tally.check, "check"), part(tally.none, "none"), part(waiting, "waiting")),
      h("p", { class: "look-key" }, key(tally.found, "found", "found"), key(tally.check, "check", "to check"), key(tally.none, "none", "not found"), key(waiting, "waiting", "waiting")),
      time ? h("p", { class: "foot", style: "margin-top:8px" }, time) : null);
  }

  /** What happened while the person was away, said once. @param {{ closed: boolean, more: number } | null} away @param {boolean} running */
  function awayNote(away, running) {
    if (!away) return null;
    const words = away.closed ? `${APP} was closed while it was asking. It went on from where it stopped, and nothing found was lost.`
      : away.more > 0 ? `While you were away, ${countOf(away.more, "more name")} ${away.more === 1 ? "was" : "were"} looked up.`
        : running ? "It kept asking while you were away." : "It finished while you were away.";
    return h("div", { class: "note note-soon", role: "status", style: "margin-bottom:12px" }, icon("check"), h("span", {}, words));
  }

  /**
   * The App Store being asked, with the whole count: what the directories placed, what Apple found so far,
   * how long the rest takes, and what happens when the person leaves.
   * @param {ReturnType<typeof tallyOf>} tally @param {{ closed: boolean, more: number } | null} away @param {Record<string, any> | null} shots
   */
  function askingDetail(tally, away, shots) {
    const count = (/** @type {number} */ value) => h("span", { class: "look-count" }, value.toLocaleString("en"));
    /** @param {string} title @param {string} sub @param {number} value */
    const line = (title, sub, value) => h("div", { class: "row" }, h("div", { class: "row-main" }, h("p", { class: "row-title wrap" }, title), h("p", { class: "row-sub" }, sub)), count(value));
    return h("div", { class: "pane-inner" }, h("h2", { class: "large-title" }, "Looking up names"),
      h("p", { class: "foot", style: "margin:6px 0 14px" }, `${countOf(tally.names, "name")} from ${countOf(tally.screenshots, "screenshot")}.`),
      awayNote(away, tally.running),
      h("div", { class: "card" },
        line("Found by the directories", "On this device. Nothing was asked for these.", tally.directories),
        tally.had ? line("Already in your library", "Left out.", tally.had) : null,
        line("Asked of the App Store", "No directory has these names. Only they leave the device.", tally.total)),
      h("h3", { class: "section-title" }, `The App Store · ${tally.asked.toLocaleString("en")} of ${tally.total.toLocaleString("en")}`),
      h("div", { class: "truth", role: "status", style: "margin-top:0" },
        h("div", { style: "display:flex;gap:10px;align-items:center" }, h("span", { class: "spin", "aria-hidden": "true" }),
          h("p", { class: "strong" }, tally.problem ? "Waiting for the App Store" : "Asking, one name after the other")),
        lookupProgress(tally),
        tally.total > STORE_PER_MINUTE ? h("p", { class: "cap", style: "margin-top:6px" }, "Apple lets an app ask about twenty names a minute, so a long list takes a while.") : null),
      h("div", { class: "card", style: "margin-top:12px" },
        shotFact("You can leave", `${APP} keeps asking while you're elsewhere, and the system shows how far it is.`),
        shotFact(`If ${APP} is closed`, `It goes on from where it stopped the next time you open ${APP}. Nothing found so far is lost.`)),
      // A photograph of this stage shows the actions, with nothing behind them.
      h("div", { class: "route-actions", style: "margin-top:14px" },
        h("button", { class: "btn btn-soft", onclick: () => shots && shotsGo(shots) }, "Show what's found so far"),
        h("button", { class: "btn btn-plain", onclick: () => shots && stopLookup(shots) }, "Stop asking")),
      h("p", { class: "cap", style: "margin:8px 4px 0" }, "What's found so far shows while it keeps asking."));
  }

  function shotsDetail() {
    const shots = st.shots ?? (st.shots = { stage: "steps" });
    /** @param {string} title @param {(Node | null)[]} more */
    const step = (title, ...more) => h("li", {}, h("div", { class: "step" }, h("p", { class: "strong" }, title), ...more));
    /** @param {string} text */
    const hint = (text) => h("p", { class: "row-sub" }, text);

    if (shots.stage === "reading" && shots.step !== "asking") {
      return h("div", { class: "pane-inner" }, h("h2", { class: "large-title" }, "Reading your screenshots"),
        h("div", { class: "truth", role: "status", style: "display:flex;gap:10px;align-items:center" }, h("span", { class: "spin", "aria-hidden": "true" }),
          h("p", {}, "On this device. The pictures go nowhere.")));
    }

    if (shots.stage === "asking") {
      const lookup = st.adding;
      // A photograph of this stage shows a long list on its way, with made-up counts.
      if (shots.made || !lookup) return askingDetail(MADE_UP_TALLY, shots.away ?? null, null);
      return askingDetail(tallyOf(lookup), lookup.away, lookup);
    }

    if (shots.stage === "blank") {
      return h("div", { class: "pane-inner" }, h("h2", { class: "large-title" }, "No app names found"),
        h("p", { class: "foot", style: "margin:6px 0 14px" }, `${APP} looks for a list of app names, and these pictures gave it none.`),
        h("div", { class: "card" },
          shotFact("The list in Settings reads best", "It shows each app's name, one to a line."),
          shotFact("Whole screenshots", "Not cropped, not zoomed, nothing drawn over the names.")),
        h("div", { class: "route-actions", style: "margin-top:14px" },
          h("button", { class: "btn btn-primary", onclick: () => chooseShots() }, icon("picture"), "Choose other screenshots"),
          h("button", { class: "btn btn-plain", onclick: () => shotsGo({ stage: "steps" }) }, "Show me the steps")));
    }

    if (shots.stage === "done") {
      // Of the apps just added, the ones no directory has. Counted only once every directory has answered.
      const open = feeds.every((provider) => status(provider.id) === "ok") ? shots.added.filter((/** @type {number} */ id) => readingOf(getApp(id)).kind === "nothing").length : 0;
      const going = shots.going && st.adding ? st.adding : null;
      return h("div", { class: "pane-inner" }, h("h2", { class: "large-title" }, `${countOf(shots.added.length)} added`),
        h("p", { class: "foot", style: "margin:6px 0 14px" }, `Your library has ${countOf(st.saved.size)} now.`),
        // Added while the App Store was still being asked: the rest goes on, and waits here when it is found.
        going ? h("div", { class: "truth", role: "status", style: "margin:0 0 12px" },
          h("div", { style: "display:flex;gap:10px;align-items:center" }, going.job?.running ? h("span", { class: "spin", "aria-hidden": "true" }) : null,
            h("p", { class: "strong" }, going.job?.running ? `Still asking the App Store · ${going.seen.toLocaleString("en")} of ${going.job.total.toLocaleString("en")}` : "Done asking the App Store")),
          h("p", { class: "foot", style: "margin-top:4px" }, going.job?.running ? "What it finds waits for you, to add too." : `${lookupLine(going)}.`),
          h("button", { class: "btn btn-plain", style: "margin-top:6px", onclick: () => shotsGo(going) }, "Show what's found so far")) : null,
        open ? h("button", { class: "way", onclick: () => set({ mineFilter: "nothing", part: "apps", view: "list", picked: false }) }, icon("eye"),
          h("div", { class: "row-main" }, h("p", { class: "strong" }, `No directory has ${open === 1 ? "one of them" : open + " of them"} yet`),
            h("p", { class: "row-sub" }, open === 1 ? "You have it, so you can be the first to say how it runs." : "You have them, so you can be the first to say how they run.")),
          h("span", { class: "chev" }, icon("chevron"))) : null,
        h("div", { class: "card", style: "margin-top:12px" },
          shotFact("The screenshots", `You can delete them from Photos now. ${APP} kept the apps, not the pictures.`)),
        h("div", { class: "route-actions", style: "margin-top:14px" },
          h("button", { class: "btn btn-primary only-compact", onclick: () => set({ part: "apps", view: "list", picked: false }) }, "Show my library"),
          h("button", { class: "btn btn-soft", onclick: () => shotsGo({ stage: "steps" }) }, "Add more screenshots")));
    }

    if (shots.stage === "review") return shotsReview(shots);

    const openList = async () => {
      const went = st.onOpen ? await st.onOpen("own-page").catch(() => "none") : "none";
      if (went === "none") say("Open Settings, then Apps");
    };
    return h("div", { class: "pane-inner" }, h("h2", { class: "large-title" }, "From screenshots"),
      h("p", { class: "foot", style: "margin:6px 0 14px" }, `Add the apps you have in one go. ${APP} reads their names from screenshots of your list of apps.`),
      h("h3", { class: "section-title", style: "margin-top:0" }, "The list in Settings"),
      h("div", { class: "card" }, h("ol", { class: "steps" },
        step("Open your list of apps",
          h("button", { class: "btn btn-soft", onclick: openList }, icon("gear"), "Open Settings"),
          hint(`Settings opens on ${APP}'s own page. Go back one step, and you are at the list of all your apps.`),
          hint("Or open Settings yourself and tap Apps.")),
        step("Screenshot the whole list", hint("Take one, scroll on, take the next, to the end. Let them overlap a little.")),
        step("Come back and choose them",
          h("button", { class: "btn btn-primary", onclick: () => chooseShots() }, icon("picture"), "Choose screenshots"),
          hint(`${APP} sees only the pictures you choose. Names no directory knows are looked up in the App Store.`)))),
      h("p", { class: "cap", style: "margin:10px 4px 0" }, "The list in your App Library works too. It also has apps that aren't downloaded right now."),
      h("h3", { class: "section-title" }, "Good to know first"),
      h("div", { class: "card" },
        shotFact("The pictures are read on this device", `They go nowhere, and ${APP} doesn't keep them.`),
        shotFact("What goes to Apple", "Only the names no directory has, to find the app. Not the pictures, and not the rest of your list.")));
  }

  /**
   * What was found, before anything is added: the person sees every app, unticks what is wrong, and can
   * change the app chosen where a name was not certain. Nothing here has an icon, as in "Which app?".
   * @param {Record<string, any>} shots
   */
  function shotsReview(shots) {
    const { placed } = shots;
    const blank = shots.per.filter((/** @type {{ names: number }} */ picture) => picture.names === 0).length;
    const read = shots.per.length - blank;
    /** @param {{ id: number, name: string | null, developer: string | null }} app @param {string | null} [sub] */
    const tick = (app, sub = null) => h("button", { class: "row tick", role: "checkbox", "data-key": `app:${app.id}`, "aria-checked": String(!shots.off.has(app.id)), onclick: () => {
      if (shots.off.has(app.id)) shots.off.delete(app.id); else shots.off.add(app.id);
      keepReview(shots);
      renderDetail();
    } }, h("span", { class: "tick-mark", "aria-hidden": "true" }, icon("check")),
      h("span", { class: "row-main" }, h("span", { class: "row-title", style: "display:block" }, app.name ?? `App Store ID ${app.id}`),
        h("span", { class: "row-sub" }, sub ?? app.developer ?? `App Store ID ${app.id}`)));
    /**
     * One name that is not certain. The first app is chosen for the person and marked as a guess, until
     * they tap a choice. Where nothing fits well, it starts as left out.
     * @param {ReturnType<typeof unsureShots>[number]} item
     */
    const which = (item) => {
      const guess = item.untouched && item.chosen !== null;
      const says = !item.pick ? "Nothing fits well. Pick one, or leave it out."
        : item.cut ? "Cut short in the picture. This is the closest."
          : item.apps.length === 1 ? "Not called exactly that. Probably this one."
            : "More than one app fits. This is the closest.";
      const card = h("div", { class: "card which", role: "radiogroup", "data-key": `which:${item.name}`, "aria-label": `Which app is “${item.name}”?` },
        h("div", { class: "row which-head" }, h("div", { class: "row-main" }, h("p", { class: "row-title wrap" }, `“${item.name}${item.cut ? "…" : ""}”`),
          h("p", { class: "row-sub" }, says))));
      /** @param {number | null} id @param {string} title @param {string | null} sub */
      const option = (id, title, sub) => h("button", { class: "row", role: "radio", "aria-checked": String(item.chosen === id), onclick: () => {
        shots.picks.set(item.name, id);
        keepReview(shots);
        renderDetail();
      } }, h("span", { class: "radio", "aria-hidden": "true" }),
        h("span", { class: "row-main" }, h("span", { class: "row-title", style: "display:block" }, title), sub ? h("span", { class: "row-sub" }, sub) : null),
        // A guess says that it is one, until the person taps it or another.
        guess && item.chosen === id ? h("span", { class: "unsure", title: "A guess. Tap to keep it." }, h("span", { "aria-hidden": "true" }, "?"), h("span", { class: "sr" }, "A guess")) : null);
      for (const app of item.apps) card.append(option(app.id, app.name ?? `App Store ID ${app.id}`, app.developer ?? `App Store ID ${app.id}`));
      card.append(option(null, "Leave it out", null));
      return card;
    };
    /** @param {string} title @param {(Node | null)[]} more */
    const section = (title, ...more) => inner.append(h("h3", { class: "section-title", "data-key": `section:${title.split(" · ")[0]}` }, title), ...more.filter(Boolean));

    const inner = h("div", { class: "pane-inner shots-review" }, h("h2", { class: "large-title" }, "Found in your screenshots"),
      h("p", { class: "foot", style: "margin:6px 0 12px" }, `${countOf(shots.names, "name")} from ${blank ? `${read} of ${shots.per.length} screenshots` : countOf(shots.per.length, "screenshot")}.`),
      h("div", { class: "shot-strip" }, ...shots.per.map((/** @type {{ names: number }} */ picture) => shotThumb(picture, picture.names ? String(picture.names) : "None"))),
      blank ? h("div", { class: "note note-soon", role: "status", style: "margin-top:12px" }, icon("alert"),
        h("span", {}, `${blank === 1 ? "One screenshot" : blank + " screenshots"} gave no names. ${blank === 1 ? "It" : "They"} may be blurred or cut off. Take ${blank === 1 ? "it" : "them"} again and add ${blank === 1 ? "it" : "them"}.`,
          h("button", { class: "btn btn-plain", onclick: () => chooseShots(shots) }, "Add screenshots"))) : null);

    // While the App Store is still being asked, how far it is comes first. What it finds comes in below.
    if (shots.job?.running) {
      const tally = tallyOf(shots);
      inner.append(h("div", { class: "truth", role: "status", "data-key": "asking" },
        awayNote(shots.away, true),
        h("div", { style: "display:flex;gap:10px;align-items:center" }, h("span", { class: "spin", "aria-hidden": "true" }),
          h("p", { class: "strong" }, `Still asking the App Store · ${tally.asked.toLocaleString("en")} of ${tally.total.toLocaleString("en")}`)),
        lookupProgress(tally),
        h("p", { class: "cap", style: "margin-top:6px" }, `What it finds comes in below. You can add what's here now, or leave ${APP}: it keeps asking.`),
        h("button", { class: "btn btn-plain", style: "margin-top:4px", onclick: () => stopLookup(shots) }, "Stop asking")));
    } else if (shots.away) {
      inner.append(h("div", { style: "margin-top:12px" }, awayNote(shots.away, false)));
    }

    /** The names Apple was asked for, by how it answered. @param {string[]} names @param {string} kind */
    const answered = (names, kind) => names.filter((name) => (shots.stored.get(name)?.kind ?? "waiting") === kind);

    // Apple could not be asked, or not for every name: those names wait, and say so first. They can be most of the list.
    const waiting = shots.job?.running ? [] : answered(lookedUp(shots), "waiting");
    if (waiting.length) {
      const card = h("div", { class: "card" });
      for (const name of waiting) card.append(h("div", { class: "row", "data-key": `name:${name}` }, h("div", { class: "row-main" }, h("p", { class: "row-title" }, name))));
      /** @type {Record<string, [string, string]>} */
      const WHY = {
        failed: ["Couldn't reach the App Store. No directory has these names, so they wait.", "Try again"],
        refused: ["The App Store asked to wait. No directory has these names, so they wait. Try again in a few minutes.", "Try again"],
        stopped: ["Not asked yet. No directory has these names.", "Look up the rest"],
        // A lookup that was going when the page last heard of it, and is not now: gone in another place.
        asking: ["Not asked yet. No directory has these names.", "Look up the rest"],
      };
      const [why, again] = WHY[shots.store] ?? WHY.failed;
      // What to do about them comes before the names: the list of them can be long.
      section(`Not looked up yet · ${waiting.length}`,
        shots.store === "absent" ? h("p", { class: "cap", style: "margin:0 4px 8px" }, "No directory has these names. Add one by its App Store link, with “Add one by name”.")
          : h("div", { class: "note note-soon", role: "status", style: "margin-bottom:10px" }, icon(shots.store === "stopped" ? "search" : "alert"),
            h("span", {}, why, h("button", { class: "btn btn-plain", onclick: () => goOn(shots) }, again))),
        card);
    }

    // What needs a look comes next: a real list is long, and these would sit far below it.
    const unsure = unsureShots(shots);
    if (unsure.length) section(`Check ${unsure.length === 1 ? "this one" : "these"} · ${unsure.length}`, ...unsure.map(which));

    // Apple's own apps run better or worse on the Duo like any other. They are added the same way, in a section of their own.
    const ready = readyShots(shots);
    /** @param {typeof ready} rows */
    const ticks = (rows) => {
      const card = h("div", { class: "card" });
      for (const { app, listed } of rows) card.append(tick(app, listed ? null : [app.developer, "No directory has it yet"].filter(Boolean).join(" · ")));
      return card;
    };
    const others = ready.filter(({ app }) => !byApple(app)), apple = ready.filter(({ app }) => byApple(app));
    if (others.length) section(`Found · ${others.length}`, ticks(others));
    const noPage = answered(placed.builtIn, "none");
    if (apple.length || noPage.length) {
      section(`Apple's own${apple.length ? " · " + apple.length : ""}`, apple.length ? ticks(apple) : null,
        noPage.length ? h("p", { class: "foot", style: `margin:${apple.length ? 8 : 0}px 4px 0` }, `${listOf(noPage)} ${noPage.length === 1 ? "has" : "have"} no page in the App Store, so no directory can list ${noPage.length === 1 ? "it" : "them"}. Left out.`) : null);
    }

    const missing = answered(placed.unplaced, "none");
    if (missing.length) {
      const card = h("div", { class: "card" });
      for (const name of missing) card.append(h("div", { class: "row", "data-key": `name:${name}` }, h("div", { class: "row-main" }, h("p", { class: "row-title" }, name))));
      section(`Not found · ${missing.length}`, card,
        h("p", { class: "cap", style: "margin:8px 4px 0" }, `No directory has ${missing.length === 1 ? "it" : "them"}, and neither does the App Store under that name. If ${missing.length === 1 ? "it's an app" : "one is an app"}, add it by its App Store link.`));
    }

    // Apps the person already has, from the directories and from Apple's answers alike: some may have been added meanwhile.
    const had = placed.had.length + lookedUp(shots).filter((name) => { const answer = shots.stored.get(name); return answer?.kind === "ready" && st.saved.has(answer.app.id); }).length;
    if (had) section("Left out", h("p", { class: "foot", style: "margin:0 4px" }, `${countOf(had)} you already have.`));

    // The review lasts until its apps are added. This puts it aside, with the names and what Apple said.
    inner.append(h("div", { class: "route-actions", style: "margin-top:22px" },
      h("button", { class: "btn btn-plain", onclick: () => { endLookup(shots); shotsGo({ stage: "steps" }); } }, "Start over")),
      h("p", { class: "cap", style: "margin:4px 4px 0" }, `Forgets these names and what the App Store said about them${shots.job?.running ? ", and stops asking" : ""}.`));

    const chosen = chosenShots(shots);
    inner.append(h("div", { class: "shots-bar" },
      h("button", { class: "btn btn-primary btn-wide", disabled: !chosen.length, onclick: () => addChosen(shots) },
        chosen.length ? `Add ${countOf(chosen.length)}` : "Nothing to add yet")));
    return inner;
  }

  /** "A, B and C". @param {string[]} items */
  const listOf = (items) => items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

  function communitiesList() {
    const inner = h("div", { class: "pane-inner" }, h("h1", { class: "large-title" }, "Communities"),
      h("p", { class: "foot", style: "margin-top:4px" }, "Everything here comes from these communities, and your reports go to them."));
    /** @param {string} title @param {boolean} owners */
    const group = (title, owners) => {
      const card = h("div", { class: "card" });
      for (const provider of PROVIDERS.filter((item) => item.ownerReports === owners)) {
        card.append(h("button", { class: `row ${st.selected?.type === "provider" && st.selected.id === provider.id ? "is-selected" : ""}`, "data-item": `provider:${provider.id}`, onclick: () => select({ type: "provider", id: provider.id }) },
          monogram(provider.name, provider.name.length * 47),
          // The address is the source's own, from our list of sources. It is text here; the row opens the source's page.
          h("span", { class: "row-main" }, h("span", { class: "row-title", style: "display:block" }, provider.name),
            h("span", { class: "row-sub row-host" }, hostOf(provider.homepage)), h("span", { class: "row-sub" }, provider.collects)),
          h("span", { class: "chev" }, icon("chevron"))));
      }
      inner.append(h("h3", { class: "section-title" }, title), card);
    };
    group("Where Duo owners report", true);
    group(`Directories ${APP} uses`, false);
    inner.append(h("h3", { class: "section-title" }, "My default report site"), defaultSiteCard(),
      h("p", { class: "cap", style: "margin:8px 4px 0" }, "A fix to a listing always goes to the directory that has it."));
    return inner;
  }

  function settingsList() {
    const chosen = `${st.selected?.type}:${st.selected?.id ?? ""}`;
    /** @param {string} title @param {string} sub @param {(() => void) | null} [action] @param {string | null} [key] */
    const row = (title, sub, action = null, key = null) => h(action ? "button" : "div", { class: `row ${key === chosen ? "is-selected" : ""}`, "data-item": key, onclick: action },
      h("span", { class: "row-main" }, h("span", { class: "row-title", style: "display:block" }, title), h("span", { class: "row-sub" }, sub)),
      action ? h("span", { class: "chev" }, icon("chevron")) : null);
    const later = "Not in this build yet. See how it will work.";
    // The version comes first: it is what a tester is asked for, and it leads to what to copy and send.
    /** @param {{ version: string, build: string | null }} about */
    const versionRow = (about) => row(`Version ${about.build ? `${about.version} (${about.build})` : about.version}`,
      "Diagnostics, for when something is off.", () => select({ type: "diagnostics" }), "diagnostics:");
    // The one place the app shows its name as a drawing: the finch beside it, above what the app says about itself.
    // Both drawings are there, and the look decides which one shows, so it follows a change of look without being drawn again.
    const nameDrawn = () => {
      if (!LOCKUPS["on-light"] || !LOCKUPS["on-dark"]) return null;
      const holder = h("div", { class: "about-name" });
      for (const appearance of ["on-light", "on-dark"]) holder.append(Object.assign(h("span", { class: appearance }), { innerHTML: LOCKUPS[appearance] }));
      return holder;
    };
    const inner = h("div", { class: "pane-inner" }, h("h1", { class: "large-title" }, "Settings"),
      h("h3", { class: "section-title" }, "From anywhere"),
      h("div", { class: "card" },
        row("Siri and Shortcuts", "Check an app, or keep what you see, without opening the app.", () => select({ type: "guide", id: "siri" }), "guide:siri")),
      h("h3", { class: "section-title" }, "Look"),
      h("div", { class: "card" }, row("Appearance", "App icon and answer colours.", () => select({ type: "look" }), "look:")),
      h("h3", { class: "section-title" }, "In the App Store and Safari"),
      h("div", { class: "card" },
        row("Share Sheet", built("share") ? "Check an app without leaving the App Store." : later, () => select({ type: "guide", id: "share" }), "guide:share"),
        row("Safari", built("safari") ? "For App Store pages in Safari, on an iPad. Does nothing on the Duo by default." : later, () => select({ type: "guide", id: "safari" }), "guide:safari")),
      h("h3", { class: "section-title" }, "My default report site"), defaultSiteCard(),
      h("h3", { class: "section-title" }, "Directory data"),
      h("div", { class: "card" }, ...feeds.map((provider) => row(provider.name, currentLine(provider)))),
      st.onRefresh ? h("button", { class: "btn btn-soft", style: "margin-top:10px", onclick: retry }, "Check for newer data") : null,
      h("h3", { class: "section-title" }, "About"),
      nameDrawn(),
      // Short on purpose: one line each. What privacy means in full is one tap away, on its own screen.
      h("div", { class: "card" }, st.about ? versionRow(st.about) : null,
        row("Private", "What you look up is never sent to us. No server, no analytics.", () => select({ type: "privacy" }), "privacy:"),
        row("Free, for good", "No paid features, no ads, no account."),
        row("Open source", "AGPL-3.0-or-later. Community data keeps its own licence and credit."),
        row("Independent", "Not affiliated with Apple or the communities. App names belong to their owners.")));
    // The prototype's own switches sit here, out of the way, instead of floating over every screen.
    if (st.onPrototype) {
      inner.append(h("h3", { class: "section-title" }, "This prototype"),
        h("div", { class: "card" }, row("Prototype controls", "Surface, example app, situation, appearance. Not part of the app.", st.onPrototype)));
    }
    return inner;
  }

  function renderList() {
    listWatch?.disconnect();
    listWatch = null;
    leaveRows();
    redrawLookup = null;
    const top = listPane.scrollTop;
    const builders = { lookup: lookupList, library: libraryList, communities: communitiesList, settings: settingsList };
    listPane.replaceChildren(builders[/** @type {keyof typeof builders} */ (st.tab)]());
    listPane.scrollTop = listPane.dataset.key === st.tab ? top : 0;
    listPane.dataset.key = st.tab;
  }

  // ───────────── Bars ─────────────

  function renderBars() {
    const app = st.selected?.type === "app" ? getApp(st.selected.id) : null;
    const showApp = app && (st.layout === "regular" || st.view === "detail");
    const saved = app ? st.saved.has(app.id) : false;
    /** @param {keyof typeof ICONS} name @param {string} label @param {() => void} action @param {boolean} shown @param {string} [cls] */
    const tool = (name, label, action, shown, cls = "") => h("button", { class: `tool glass ${cls}`, "aria-label": label, title: label, hidden: !shown, onclick: action }, icon(name));
    toolbar.replaceChildren(
      tool("back", "Back", () => set({ view: "list", picked: false }), st.layout === "compact" && st.view === "detail"),
      h("span", { class: "tool-spacer" }),
      tool("shelf", saved ? "Remove from library" : "Add to library", () => app && toggleSaved(app), Boolean(showApp), saved ? "is-on" : ""),
      tool("share", "Copy App Store link", () => app && copyLink(app), Boolean(showApp)),
      tool("flag", "Report", () => app && openReport(app, "tried"), Boolean(showApp)));
    const tabs = h("div", { class: "tabs glass", role: "tablist" });
    for (const tab of TABS) {
      tabs.append(h("button", { class: "tab", role: "tab", "aria-selected": String(st.tab === tab.id), "aria-label": tab.label, title: tab.label,
        onclick: () => tab.id === st.tab ? home() : set({ tab: tab.id }) },
        icon(tab.icon), h("span", {}, tab.label)));
    }
    tabbar.replaceChildren(tabs);
  }

  /** Tapping the section you are already in steps back to its list, and from its list to the top. */
  function home() {
    if (st.layout === "compact" && st.view === "detail") return set({ view: "list", picked: false });
    const calm = st.motion === "reduced" || matchMedia("(prefers-reduced-motion: reduce)").matches;
    listPane.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" });
  }

  /** @param {App} app */
  function toggleSaved(app) {
    const saved = new Set(st.saved);
    if (saved.has(app.id)) saved.delete(app.id); else saved.add(app.id);
    say(saved.has(app.id) ? "Added to your library" : "Removed from your library");
    set({ saved });
  }

  // ───────────── Report sheet ─────────────

  /** @param {App} app @param {"tried" | "wrong" | "missing"} focus */
  function openReport(app, focus) {
    const sheet = h("div", { class: "sheet glass", role: "dialog", "aria-modal": "true", "aria-label": `Report on ${appName(app)}` },
      h("div", { class: "sheet-grab", "aria-hidden": "true" }),
      h("div", { class: "sheet-head" }, h("h2", { class: "sheet-title" }, `Report on ${appName(app)}`),
        h("button", { class: "tool", style: "background:var(--surface-2)", "aria-label": "Close", onclick: closeSheet }, icon("close"))),
      h("p", { class: "foot", style: "margin:4px 0 2px" }, "Reports go to the communities, on their own sites."));
    sheet.append(reportBody(app, focus, {
      copyLink, defaultSite: st.defaultSite,
      onDefault: (id) => { set({ defaultSite: id }); openReport(app, focus); },
    }));
    showSheet(sheet, { appId: app.id, focus });
  }

  // ───────────── Your report ─────────────

  /** Which community "Your report" was last written for, and in which form, while the page lives. */
  const myReport = { source: /** @type {string | null} */ (null), form: /** @type {"text" | "json"} */ ("text") };

  /**
   * The person's own observation as the report a community would be handed: for one community at a
   * time, as text for their form or as JSON, to copy or to share. It shows exactly what would leave
   * the device, so nobody hands over something they have not read, and nothing here sends it.
   *
   * @param {App} app @param {Seen} seen
   */
  function openMyReport(app, seen) {
    // Where owners report comes first, and the person's own default before the rest.
    const order = [...PROVIDERS].filter((provider) => provider.reportUrl)
      .sort((x, y) => Number(y.id === st.defaultSite) - Number(x.id === st.defaultSite) || Number(y.ownerReports) - Number(x.ownerReports));
    const provider = order.find((item) => item.id === myReport.source) ?? order[0];
    const listing = app.observations.find((item) => item.provider === provider.id)?.recordUrl ?? null;
    const made = report(seen, { source: provider.id, listing, client: { name: APP, version: st.about?.version, build: st.about?.build } });
    const json = myReport.form === "json";
    const shown = json ? reportJson(made) : reportLines(made);
    const again = (/** @type {Partial<typeof myReport>} */ change) => { Object.assign(myReport, change); openMyReport(app, seen); };
    const copy = () => { navigator.clipboard?.writeText(shown).catch(() => {}); say(json ? "JSON copied" : "Report copied"); };

    const term = made.source?.term;
    const words = term?.value ? `${provider.name} calls this “${term.value}”, so your report says so in their word too.`
      : term ? `${provider.name} has no word of its own for this, so your report keeps yours.`
      : `${provider.name} publishes no list of words for this, so your report keeps yours.`;

    /** The system's share sheet where the app offers it, and a browser's own where it has one. */
    const canShare = Boolean(st.onShare) || typeof navigator.share === "function";
    const share = (/** @type {Event} */ event) => {
      const box = /** @type {HTMLElement} */ (event.currentTarget).getBoundingClientRect();
      const what = { text: shown, file: json ? `report-${made.app.appStoreId}.json` : null, from: { x: box.x, y: box.y, width: box.width, height: box.height } };
      if (st.onShare) st.onShare(what).then((went) => { if (went === "none") say("Sharing isn't available here"); }).catch(() => {});
      else navigator.share?.({ text: shown }).catch(() => {});
    };

    const sheet = h("div", { class: "sheet glass", role: "dialog", "aria-modal": "true", "aria-label": `Your report on ${appName(app)}` },
      h("div", { class: "sheet-grab", "aria-hidden": "true" }),
      h("div", { class: "sheet-head" }, h("h2", { class: "sheet-title" }, "Your report"),
        h("button", { class: "tool", style: "background:var(--surface-2)", "aria-label": "Close", onclick: closeSheet }, icon("close"))),
      h("p", { class: "foot", style: "margin:4px 0 2px" }, "Nothing is sent. You take it to a community yourself, and this is all they would get."),
      h("div", { class: "filters", role: "radiogroup", "aria-label": "Written for" },
        ...order.map((item) => h("button", { class: "filter filter-text", role: "radio", "aria-checked": String(item.id === provider.id), onclick: () => again({ source: item.id }) }, item.name))),
      h("div", { class: "report-head" },
        h("p", { class: "cap" }, `What ${provider.name} would get`),
        h("div", { class: "pick2", role: "radiogroup", "aria-label": "Shown as" },
          h("button", { role: "radio", "aria-checked": String(!json), onclick: () => again({ form: "text" }) }, "Text"),
          h("button", { role: "radio", "aria-checked": String(json), onclick: () => again({ form: "json" }) }, "JSON"))),
      h("pre", { class: `report-text ${json ? "is-json" : ""}`, tabindex: "0", "aria-label": json ? "Your report as JSON" : "Your report as text" }, shown),
      h("p", { class: "cap", style: "margin:8px 4px 0" }, words),
      h("div", { class: "route-actions" },
        h("button", { class: "btn btn-primary", onclick: copy }, icon("paste"), "Copy"),
        canShare ? h("button", { class: "btn btn-soft", onclick: share }, icon("share"), "Share") : null),
      h("h3", { class: "section-title", style: "margin-top:18px" }, `Take it to ${provider.name}`),
      h("div", { class: "card" }, h("div", { class: "route" },
        h("p", { class: "strong" }, provider.name, st.defaultSite === provider.id ? h("span", { class: "badge" }, "Your default") : null),
        h("p", { class: "foot" }, provider.reportHow),
        h("div", { class: "route-actions" },
          h("a", { class: "btn btn-soft", href: provider.reportUrl, target: "_blank", rel: "noopener noreferrer", onclick: copy }, icon("paste"), "Copy and open their form"),
          listing ? ext(listing, "Their listing", "btn btn-plain") : null,
          provider.ownerReports && st.defaultSite !== provider.id
            ? h("button", { class: "btn btn-plain", onclick: () => { set({ defaultSite: provider.id }); again({ source: provider.id }); } }, "Make my default") : null))),
      h("p", { class: "cap", style: "margin:12px 4px 0" }, `Their form opens in your browser. You paste your report and send it there yourself.`));
    showSheet(sheet, { appId: app.id, myReport: provider.id, form: myReport.form });
  }
  /** @param {HTMLElement} sheet @param {object} what  What is open, for whoever asks. */
  function showSheet(sheet, what) {
    const already = sheetLayer.classList.contains("is-open");
    pullToClose(sheet);
    sheetLayer.replaceChildren(h("div", { class: "scrim", onclick: closeSheet }), sheet);
    if (already || st.hold) sheetLayer.classList.add("is-open");
    else requestAnimationFrame(() => requestAnimationFrame(() => sheetLayer.classList.add("is-open")));
    st.sheet = what;
  }
  function closeSheet() {
    sheetLayer.classList.remove("is-open");
    st.sheet = null;
    refillPick = null;
  }
  /**
   * A sheet follows a finger dragging it down, and closes when let go far enough or flicked. Dragging
   * up is the sheet's own scrolling, and so is dragging down once it has been scrolled.
   * @param {HTMLElement} sheet
   */
  function pullToClose(sheet) {
    /** @type {{ y: number, at: number, live: boolean } | null} */ let pull = null;
    let moved = 0;
    const settle = () => {
      delete sheetLayer.dataset.pulling;
      sheetLayer.style.removeProperty("--pull");
      sheetLayer.style.removeProperty("--pull-part");
    };
    sheet.addEventListener("touchstart", (event) => {
      pull = event.touches.length === 1 && sheet.scrollTop <= 0 ? { y: event.touches[0].clientY, at: event.timeStamp, live: false } : null;
    }, { passive: true });
    sheet.addEventListener("touchmove", (event) => {
      if (!pull) return;
      moved = event.touches[0].clientY - pull.y;
      if (!pull.live && moved < 0) { pull = null; return; }
      // Held back from the first downward move, or the page would take the gesture for a scroll.
      if (event.cancelable) event.preventDefault();
      if (!pull.live && moved < 6) return;
      pull.live = true;
      const down = Math.max(0, moved);
      sheetLayer.dataset.pulling = "";
      sheetLayer.style.setProperty("--pull", `${down}px`);
      sheetLayer.style.setProperty("--pull-part", String(Math.min(1, down / sheet.offsetHeight)));
    }, { passive: false });
    /** @param {TouchEvent} event */
    const release = (event) => {
      if (!pull) return;
      const { live, at } = pull;
      pull = null;
      if (!live) return;
      // Without the attribute the sheet animates again, from where the finger left it.
      settle();
      const speed = moved / Math.max(1, event.timeStamp - at);
      if (event.type === "touchend" && (moved > sheet.offsetHeight / 4 || (moved > 30 && speed > 0.5))) closeSheet();
    };
    sheet.addEventListener("touchend", release);
    sheet.addEventListener("touchcancel", release);
  }

  // ───────────── Host pages ─────────────

  /** @param {App} app @param {Node | null} section */
  function hostPage(app, section) {
    return h("div", { class: "host" }, h("div", { class: "host-inner" },
      h("p", { class: "cap host-note" }, "An App Store page, drawn as a stand-in. Only the outlined section is ours."),
      h("div", { class: "host-lockup" }, monogram(app.name, app.id, "lg"),
        h("div", {}, h("p", { class: "app-name" }, appName(app)), h("p", { class: "foot" }, app.developer ?? "")), h("div", { class: "host-get" })),
      section,
      h("div", { class: "host-stats" }, h("div", { class: "host-block" }), h("div", { class: "host-block" }), h("div", { class: "host-block" }), h("div", { class: "host-block" })),
      h("div", { class: "host-shots" }, h("div", { class: "host-block" }), h("div", { class: "host-block" }), h("div", { class: "host-block" }), h("div", { class: "host-block" })),
      h("div", { class: "host-block", style: "height:120px;margin-top:18px" })),
    h("div", { class: "host-rail", "aria-hidden": "true" }, h("span", { class: "tool glass" }, icon("back")), h("span", { class: "tool glass" }, icon("share")), h("span", { class: "tool glass" }, icon("compass"))));
  }

  /**
   * The section as the Safari extension draws it, from the same module, fed by what the app has loaded.
   * @param {App} app
   */
  function safariSection(app) {
    const host = h("div", { class: "sec-host" });
    mountSection(host, { label: APP, theme: /** @type {any} */ (st.theme), text: st.text, motion: st.motion, colour: st.colour, state: st.section })
      .show({ app, status, retry });
    return host;
  }

  /** The Share Sheet scene's sheet and the lookup in it, with the appearance they were made for. */
  let shareSheet = /** @type {{ look: string, sheet: HTMLElement, lookup: { show(view: any): void } } | null} */ (null);

  function renderHost() {
    const app = getApp(st.appId);
    if (st.surface === "safari") {
      const host = hostPage(app, safariSection(app));
      const top = hostLayer.firstElementChild?.scrollTop ?? 0;
      hostLayer.replaceChildren(host);
      host.scrollTop = top;
      return;
    }
    // The lookup as the Share Sheet extension draws it, from the same module, fed by what the app has loaded.
    // The sheet is kept across redraws, so it rises once and keeps its place while the directories arrive.
    const look = [st.theme, st.text, st.motion, st.colour].join(" ");
    if (!shareSheet || shareSheet.look !== look || !shareSheet.sheet.isConnected) {
      const holder = h("div", {});
      const lookup = mountLookup(holder, { label: APP, theme: /** @type {any} */ (st.theme), text: st.text, motion: st.motion, colour: st.colour, state: st.lookup, done: () => {} });
      shareSheet = { look, lookup, sheet: h("div", { class: "share-sheet", role: "dialog", "aria-label": "Check Duo compatibility" }, h("div", { class: "share-scroll" }, holder)) };
    }
    shareSheet.lookup.show(st.sharedOther ? { app: null, sharedHost: st.sharedOther } : { app, status, retry });
    const page = hostPage(app, null);
    if (shareSheet.sheet.isConnected) hostLayer.firstElementChild?.replaceWith(page);
    else hostLayer.replaceChildren(page, h("div", { class: "share-dim" }), shareSheet.sheet);
  }

  // ───────────── Wiring ─────────────

  /** @param {{ type: string, id?: any }} item */
  function select(item) {
    if (st.intro) { st.intro = false; keep(); }
    if (item.type === "app") st.lastApp = item.id;
    set({ selected: item, picked: true, view: "detail" });
  }

  /** Moves the selection mark without redrawing a list that can be thousands of rows long. */
  function markSelected() {
    for (const row of listPane.querySelectorAll(".row.is-selected")) row.classList.remove("is-selected");
    if (!st.selected) return;
    const key = CSS.escape(`${st.selected.type}:${st.selected.id ?? ""}`);
    for (const row of listPane.querySelectorAll(`[data-item="${key}"]`)) row.classList.add("is-selected");
  }

  function defaultSelection() {
    if (st.tab === "communities") return { type: "provider", id: "isitduoready" };
    if (st.tab === "settings") return { type: "guide", id: "share" };
    // An empty library has nothing to show beside it but the way to fill it.
    if (st.tab === "library" && !st.saved.size) return { type: "shots", id: "steps" };
    return st.appId ? { type: "app", id: st.appId } : { type: "legend" };
  }

  function render() {
    applyAttrs();
    if (st.surface !== "app") return renderHost();
    renderList();
    renderDetail();
    renderBars();
  }

  /** @param {Record<string, any>} patch */
  function set(patch) {
    const keys = Object.keys(patch);
    const shapeOnly = keys.every((key) => ["layout", "short", "insets", "status", "theme", "text", "motion", "glass"].includes(key));
    const pickOnly = keys.length > 0 && keys.every((key) => ["selected", "picked", "view"].includes(key));
    const tabChanged = "tab" in patch && patch.tab !== st.tab;
    Object.assign(st, patch);
    if ("saved" in patch || "defaultSite" in patch || "colour" in patch) keep();
    if ("scenario" in patch) startScenario();
    if ("appId" in patch && st.surface === "app") Object.assign(st, { selected: { type: "app", id: patch.appId }, tab: st.tab === "library" ? "library" : "lookup" });
    if (tabChanged) Object.assign(st, { selected: defaultSelection(), picked: false, view: "list" });
    if (st.layout === "compact" && !st.picked) st.view = "list";
    if (shapeOnly) { applyAttrs(); if (st.surface === "app") renderBars(); return; }
    if (pickOnly && st.surface === "app") { applyAttrs(); markSelected(); renderDetail(); renderBars(); return; }
    render();
  }
  /** A directory arrived or changed. Look Up keeps its search field and its place; everything else is cheap to redraw. */
  function onData() {
    if (st.sheet?.seenPick) refillPick?.();
    if (st.surface !== "app" || st.tab !== "lookup" || !redrawLookup) return render();
    redrawLookup();
    renderDetail();
    renderBars();
  }
  watchers.add(onData);

  if (st.surface === "app") {
    root.append(h("div", { class: "panes" }, listPane, detailPane), toolbar, tabbar, clock, sheetLayer, toast);
    st.selected = options.selected ?? defaultSelection();
    if (options.selected || options.detail) Object.assign(st, { picked: true, view: "detail" });
  } else {
    root.append(hostLayer, clock, sheetLayer, toast);
  }
  startScenario();
  render();
  if (options.report && st.surface !== "share") openReport(getApp(st.appId), options.report);
  if (openSeenFirst && st.surface === "app") openSeen(getApp(st.appId));
  if (myReportFirst && st.surface === "app") {
    const first = st.seen.find((item) => item.appId === st.appId);
    Object.assign(myReport, { source: myReportFirst.source ?? null, form: myReportFirst.form === "json" ? "json" : "text" });
    if (first) openMyReport(getApp(st.appId), first);
  }
  if (pickSeenFirst !== null && st.surface === "app") openAddSeen(pickSeenFirst);
  // A scene can open adding from screenshots at one of its stages, with the made-up pictures already read.
  if (typeof options.shotsAt === "string" && st.surface === "app") {
    const at = options.shotsAt;
    if (at === "blank" || at === "steps") shotsGo({ stage: at });
    else if (at === "reading") shotsGo({ stage: "reading", step: "reading" });
    // A long list on its way, and the same after the person left the app and came back.
    else if (at === "asking") shotsGo({ stage: "asking", made: true });
    else if (at === "back") shotsGo({ stage: "asking", made: true, away: { closed: false, more: 38 } });
    // The pictures come from whoever hosts the page: in the app, the device reads them.
    else if (at === "read") chooseShots();
    else if (at === "pick") { shotsGo({ stage: "steps" }); openShotsPicker(null); }
    // Live: what was found so far, while the App Store is still being asked. Done: everything found is
    // added, as a person who changed nothing would.
    else foundShots(EXAMPLE_PICTURES).then(() => {
      if (at === "live" && st.adding) shotsGo(st.adding);
      if (at === "done" && st.shots?.stage === "review") addChosen(st.shots);
    });
  } else if (st.surface === "app") {
    takeUpLookup();
  }

  // Swipe back. In the single-column layout a drag to the right on the answer pulls it aside; let go past a
  // third of the way, or flick, and it goes back to the list. The Back button stays first in the toolbar.
  /** @type {{ id: number, x: number, y: number, at: number, live: boolean } | null} */
  let drag = null;
  let dragged = false;
  detailPane.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" || st.layout !== "compact" || st.view !== "detail") return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp, live: false };
  });
  detailPane.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x, dy = Math.abs(event.clientY - drag.y);
    if (!drag.live) {
      // A mostly vertical move is a scroll, and stays one.
      if (dy > 12 && dy > dx) { drag = null; return; }
      if (dx < 12 || dx < dy * 1.5) return;
      drag.live = true;
      root.dataset.dragging = "";
      detailPane.setPointerCapture(event.pointerId);
    }
    const width = root.clientWidth, moved = Math.max(0, Math.min(dx, width));
    root.style.setProperty("--drag", `${moved}px`);
    root.style.setProperty("--drag-part", String(moved / width));
  });
  /** @param {PointerEvent} event */
  const release = (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const { live, x, at } = drag;
    drag = null;
    if (!live) return;
    const dx = event.clientX - x, speed = dx / Math.max(1, event.timeStamp - at);
    // Without the attribute the panes animate again, from where the finger left them.
    delete root.dataset.dragging;
    root.style.removeProperty("--drag");
    root.style.removeProperty("--drag-part");
    dragged = true;
    setTimeout(() => { dragged = false; }, 60);
    if (event.type === "pointerup" && (dx > root.clientWidth / 3 || (dx > 40 && speed > 0.5))) set({ view: "list", picked: false });
  };
  detailPane.addEventListener("pointerup", release);
  detailPane.addEventListener("pointercancel", release);
  // The end of a drag is not a tap on whatever was under the finger.
  detailPane.addEventListener("click", (event) => { if (dragged) { event.preventDefault(); event.stopPropagation(); } }, true);

  /** @type {ResizeObserver | null} */
  let observer = null;
  if (st.auto) {
    /** @param {number} width @param {number} height */
    const fit = (width, height) => {
      const layout = width >= 700 ? "regular" : "compact";
      // On a display this short the system shows no clock, so its column is free from the top.
      const short = height < SHORT_MAX;
      if (layout !== st.layout || short !== st.short) set({ layout, short });
    };
    // The first fit is the starting shape, not a fold: it must not animate.
    root.dataset.settling = "";
    fit(root.clientWidth, root.clientHeight);
    requestAnimationFrame(() => requestAnimationFrame(() => delete root.dataset.settling));
    observer = new ResizeObserver(([entry]) => fit(entry.contentRect.width, entry.contentRect.height));
    observer.observe(root);
  }

  return { set, state: st, destroy() { document.removeEventListener("visibilitychange", onVisible); if (st.adding) st.adding.follow += 1; watchers.delete(onData); stopIcons?.(); leaveRows(); timers.forEach(clearTimeout); observer?.disconnect(); listWatch?.disconnect(); container.replaceChildren(); } };
}
