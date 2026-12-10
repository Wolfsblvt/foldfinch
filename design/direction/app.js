// @ts-check
/**
 * The rendered design direction: the app, the Safari section and the Share Sheet lookup, drawn
 * from the real fixtures through the real core. A prototype to look at and react to, not product
 * code. See README.md beside this file.
 *
 * Provider text only ever reaches the page through `textContent`.
 */
import { findAppStoreListing } from "../../packages/compat-core/src/app-store-url.js";
import { PROVIDERS, providerById, providerLinks } from "../../packages/compat-core/src/providers/registry.js";
import { shelfFor } from "./icons.js";
import { FILTERS, blankApp, buildLibrary, nameFromLink, searchApps } from "./library.js";
import { BASIS_WORDS, PRESENTATION_WORDS, deviceLine, readApp, reportRoutes, statementKind } from "./reading.js";

/** @type {any} Injected by build.mjs: the sample, normalized by compat-core from the fixtures. */
const data = /** @type {any} */ (globalThis).DATA;

// ───────────────────────── Small helpers ─────────────────────────

/**
 * @param {string} tag
 * @param {Record<string, any> | null} [props]
 * @param {...(Node | string | null | undefined | false)} kids
 * @returns {any}
 */
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === "class") el.className = value;
    else if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
    else el.setAttribute(key, value === true ? "" : String(value));
  }
  for (const kid of kids) if (kid) el.append(kid);
  return el;
}

// Stand-ins in Lucide's line language. The native app uses SF Symbols; the web section takes its
// icons from the shared icon package when it is built.
const ICONS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  bookmark: '<path d="M6 4h12v17l-6-4-6 4z"/>',
  people: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17 14.5a5 5 0 0 1 4.5 5"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1"/>',
  back: '<path d="m14.5 5-7 7 7 7"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  share: '<path d="M12 15V3M7.5 7.5 12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  out: '<path d="M8 16 17 7M9 7h8v8"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  wifi: '<path d="M3 9.5a13 13 0 0 1 18 0M6.5 13a8 8 0 0 1 11 0M10 16.5a3 3 0 0 1 4 0"/>',
  alert: '<path d="M12 4 2.5 20h19zM12 10v4.5M12 17.5v.2"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1"/>',
  paste: '<rect x="6" y="5" width="12" height="16" rx="2"/><path d="M9 5V3.5h6V5"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  sliders: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  mark: '<rect x="3" y="6" width="18" height="12" rx="3"/><path d="M12 6v12"/>',
};

/** @param {keyof typeof ICONS} name @param {string} [cls] */
function icon(name, cls) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  if (cls) svg.setAttribute("class", cls);
  svg.innerHTML = ICONS[name];
  return svg;
}

const GLYPH_BODY = {
  "duo-specific": '<rect class="g-fill" x="5" y="5" width="16" height="24" rx="3.5"/><rect class="g-fill" x="27" y="5" width="16" height="24" rx="3.5"/>',
  "fills-display": '<rect class="g-fill" x="5" y="5" width="38" height="24" rx="3.5"/>',
  letterboxed: '<rect class="g-fill" x="16.5" y="5" width="15" height="24" rx="3.5"/><path class="g-line g-faint" d="M7 24l5-14M36 24l5-14"/>',
  partial: '<rect class="g-fill" x="5" y="5" width="16" height="24" rx="3.5"/><rect class="g-fill g-open" x="30" y="5" width="10" height="24" rx="3.5"/>',
  mentioned: '<path class="g-line" d="M15 9.5h18a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3h-8.5l-5 4v-4H15a3 3 0 0 1-3-3v-6a3 3 0 0 1 3-3z"/>',
  listed: '<path class="g-line g-faint" d="M14 11.5h20M14 17h20M14 22.5h11"/>',
  unrecognized: '<circle cx="17" cy="17" r="1.8" fill="currentColor"/><circle cx="24" cy="17" r="1.8" fill="currentColor"/><circle cx="31" cy="17" r="1.8" fill="currentColor"/>',
  nothing: '<text x="24" y="22.5">?</text>',
  disagree: '<text x="24" y="22.5">≠</text>',
};
const DASHED = new Set(["mentioned", "listed", "unrecognized", "nothing"]);

/**
 * The pictogram: the Duo's unfolded display, and how the app sits on it. Solid when someone ran it
 * on a device, hollow when it was only said or inferred.
 * @param {string} kind @param {boolean} tested @param {string} [cls]
 */
export function glyph(kind, tested, cls = "") {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 48 34");
  svg.setAttribute("class", `glyph k-${kind} ${tested ? "is-tested" : ""} ${cls}`);
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", `${PRESENTATION_WORDS[kind].word}, ${tested ? "tested on a Duo" : "not tested on a device"}`);
  svg.innerHTML = `<rect class="g-frame ${DASHED.has(kind) ? "g-dash" : ""}" x="1" y="1" width="46" height="32" rx="7"/>`
    + (kind === "disagree" || kind === "nothing" ? "" : '<path class="g-hinge" d="M24 2v30"/>') + GLYPH_BODY[kind];
  return svg;
}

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
/** @param {string | null | undefined} iso */
function fmtDate(iso) {
  const time = iso ? Date.parse(iso) : NaN;
  return Number.isNaN(time) ? null : DATE.format(time);
}
/** @param {string} url */
function hostOf(url) {
  try { return new URL(url).host.replace(/^www\./, ""); } catch { return url; }
}
/** @param {string} url @param {Node | string} label @param {string} [cls] */
function ext(url, label, cls = "link") {
  return h("a", { class: cls, href: url, target: "_blank", rel: "noopener noreferrer" }, label, icon("out"));
}
/** @param {string | null} name @param {number} id @param {string} [cls] */
function monogram(name, id, cls = "") {
  const letter = (name ?? "").trim().charAt(0).toUpperCase() || "#";
  return h("div", { class: `mono ${cls}`, style: `background:hsl(${id % 360} 52% 44%)`, "aria-hidden": "true" }, letter);
}

// ───────────────────────── Data ─────────────────────────

/** @typedef {import("./library.js").App} App */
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
  [id, { state: "ok", ...facts(/** @type {any} */ (feed)), savedAt: data.cutOn, problem: null }]));
/** @type {unknown[]} */ let loaded = [];
/** @type {Set<() => void>} */ const watchers = new Set();
/** Names read out of pasted links, for apps no directory names. Display only. @type {Map<number, string>} */
const named = new Map();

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
    [id, { state: entry.state, ...facts(entry.snapshot), savedAt: entry.savedAt ?? (entry.sample ? data.cutOn : null), problem: entry.problem }]));
  for (const watcher of watchers) watcher();
}

/** @param {number} id @returns {App} */
function getApp(id) {
  return library.apps.get(id) ?? blankApp(id, named.get(id) ?? null);
}
/** @param {App} app */
const appName = (app) => app.name ?? `App Store ID ${app.id}`;
/** @param {App} app */
const storeUrl = (app) => `https://apps.apple.com/${app.storefront ? app.storefront + "/" : ""}app/id${app.id}`;

export const EXAMPLES = [6776621908, 363590051, 1232780281, 922103212, ABSENT?.appId ?? 0, 805603214, 310633997, 719972451, 6758072292, 1142110895]
  .filter((id) => SAMPLE.apps.has(id))
  .map((id) => ({ id, label: `${appName(getApp(id))} — ${PRESENTATION_WORDS[getApp(id).reading.kind].word}` }));

// ───────────────────────── One mounted instance ─────────────────────────

// What the app calls itself in its own sentences, and what Settings lists its extensions under.
const APP = "Foldfinch";

const TABS = /** @type {const} */ ([
  { id: "lookup", label: "Look Up", icon: "search" },
  { id: "shortlist", label: "Shortlist", icon: "bookmark" },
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
    arrived: new Set(PROVIDERS.map((provider) => provider.id)), open: new Set(), sectionOpen: false, sectionHidden: false,
    query: "", filter: /** @type {string | null} */ (null), shown: PAGE, intro: false,
    auto: false, hold: false, sheet: /** @type {any} */ (null), appId: 6776621908,
    onPrototype: /** @type {(() => void) | null} */ (null),
    // Set by a host that reads the real directories: check them again, and keep what the person chose.
    onRefresh: /** @type {(() => void) | null} */ (null),
    onKeep: /** @type {((kept: { saved: number[], defaultSite: string | null, intro: boolean }) => void) | null} */ (null),
    // The extensions this build of the app carries, by bundle identifier. Nothing means a browser or the
    // sample, where the setup screens are shown as they are meant to be.
    built: /** @type {string[] | null} */ (null),
    // Asks the app to open a place in the system's Settings. Resolves to where it went, or "none".
    onOpen: /** @type {((place: string) => Promise<unknown>) | null} */ (null),
    lastApp: /** @type {number | null} */ (null),
    // Asks the app for icons by App Store ID. Without it every app keeps its lettered tile.
    onIcons: /** @type {import("./icons.js").AskIcons | null} */ (null),
    ...options,
  };
  const shelf = st.onIcons ? shelfFor(st.onIcons) : null;
  /** @type {number[]} */ let timers = [];
  /** @type {IntersectionObserver | null} */ let listWatch = null;
  /** Redraws Look Up below its search field, when Look Up is what the list shows. */
  /** @type {(() => void) | null} */ let redrawLookup = null;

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

  function retry() {
    if (!st.onRefresh) return set({ scenario: "loading" });
    say("Checking for newer data");
    st.onRefresh();
  }
  function keep() {
    st.onKeep?.({ saved: [...st.saved], defaultSite: st.defaultSite, intro: st.intro });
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

  /** @param {App} app */
  function readingBlock(app) {
    const observations = visible(app);
    const waiting = feeds.filter((provider) => status(provider.id) === "pending");
    const failed = feeds.filter((provider) => status(provider.id) === "failed");
    // Until every directory has answered, an empty result is not yet "nothing known".
    if (waiting.length && !observations.length) {
      return h("section", { class: "reading k-nothing", "aria-busy": "true" },
        h("p", { class: "eyebrow" }, "On iPhone Duo"),
        h("div", { class: "reading-top" }, h("div", { class: "hero skel" }),
          h("div", {}, h("p", { class: "reading-word skel" }, "Checking"), h("p", { class: "reading-gloss skel" }, "Loading the directories"))),
        h("p", { class: "foot", role: "status", style: "display:flex;gap:8px;align-items:center;margin-top:12px" },
          h("span", { class: "spin", "aria-hidden": "true" }), `Checking ${waiting.map((provider) => provider.name).join(" and ")}.`));
    }
    // An unreachable source says nothing about the app, so an empty result is not "nothing known" either.
    if (failed.length && !observations.length) {
      const names = failed.map((provider) => provider.name).join(" and ");
      return h("section", { class: "reading reading-enter k-nothing" }, h("p", { class: "eyebrow" }, "On iPhone Duo"),
        h("div", { class: "reading-top" }, glyph("nothing", false, "hero"),
          h("div", {}, h("p", { class: "reading-word" }, "Couldn't check"),
            h("p", { class: "reading-gloss" }, `Couldn't reach ${names}. Try again in a moment.`))),
        h("button", { class: "btn btn-soft", style: "margin-top:12px", onclick: retry }, "Try again"));
    }
    const reading = readApp(observations);
    const words = PRESENTATION_WORDS[reading.kind];
    const section = h("section", { class: `reading reading-enter k-${reading.kind}` }, h("p", { class: "eyebrow" }, "On iPhone Duo"));

    if (reading.kind === "disagree") {
      section.append(h("p", { class: "reading-word", style: "margin-top:10px" }, words.word));
      const versus = h("div", { class: "versus" });
      reading.sides.forEach((side, index) => {
        const tested = side.observations.some((/** @type {any} */ item) => item.deviceTested === true);
        versus.append(h("div", { class: "side" }, glyph(side.kind, tested),
          h("span", {}, PRESENTATION_WORDS[side.kind].word,
            h("span", { class: "cap", style: "display:block" }, side.observations.map((/** @type {any} */ item) => providerById(item.provider)?.name).join(", ")))));
      });
      section.append(versus, h("p", { class: "reading-gloss" }, words.gloss));
    } else {
      section.append(h("div", { class: "reading-top" }, glyph(reading.kind, reading.tested, "hero"),
        h("div", {}, h("p", { class: "reading-word" }, words.word), h("p", { class: "reading-gloss" }, words.gloss))));
    }

    const standing = h("div", { class: "standing" }, h("span", { class: `dot ${reading.tested ? "is-tested" : ""}`, "aria-hidden": "true" }));
    const line = h("div", {});
    if (reading.kind === "disagree") {
      line.append(h("span", { class: "strong" }, reading.tested ? "One of them tested it on a Duo." : "Neither tested it on a Duo."),
        h("span", { class: "foot" }, reading.sides.flatMap((side) => side.observations).map((/** @type {any} */ item) =>
          `${providerById(item.provider)?.name} checked ${item.appVersion ? "version " + item.appVersion : "it"}${fmtDate(item.checkedAt) ? " on " + fmtDate(item.checkedAt) : ""}`).join("; ") + "."));
    } else if (reading.lead) {
      const lead = reading.lead;
      line.append(h("span", { class: "strong" }, deviceLine(lead) + "."),
        reading.tested ? "" : ` ${BASIS_WORDS[lead.basis].phrase}`,
        h("span", { class: "foot" }, [providerById(lead.provider)?.name, fmtDate(lead.checkedAt) && "checked " + fmtDate(lead.checkedAt),
          lead.appVersion && "version " + lead.appVersion].filter(Boolean).join(" · ")));
    }
    // With nothing known, the words above have said all there is.
    if (reading.kind !== "nothing") { standing.append(line); section.append(standing); }

    for (const provider of waiting) {
      section.append(h("p", { class: "foot", style: "display:flex;gap:8px;align-items:center;margin-top:10px" },
        h("span", { class: "spin", "aria-hidden": "true" }), `Still loading ${provider.name}.`));
    }
    for (const provider of failed) {
      section.append(h("p", { class: "foot", style: "margin-top:10px" }, `Couldn't reach ${provider.name}, so their part is missing.`));
    }
    return section;
  }

  /** @param {App} app */
  function ownersBlock(app) {
    const links = providerLinks({ name: app.name, observations: app.observations });
    const quick = h("div", { class: "quick" });
    for (const provider of PROVIDERS.filter((item) => item.ownerReports)) {
      const link = links.find((item) => item.provider === provider.id);
      if (!link) continue;
      quick.append(h("a", { href: link.url, target: "_blank", rel: "noopener noreferrer" },
        h("span", { class: "q-name" }, provider.name, icon("out")),
        h("span", { class: "cap" }, link.kind === "search" ? `Search for “${app.name}”` : "Open their site")));
    }
    return h("section", { class: "owners" },
      h("h3", {}, "What owners say"),
      h("p", { class: "foot" }, `Duo owners post how apps run on these sites. ${APP} can't show their reports yet, so have a look there.`),
      quick,
      h("button", { class: "btn btn-primary btn-wide", onclick: () => openReport(app, "tried") }, icon("flag"), "Report how it runs"));
  }

  /** @param {string} key @param {string} label @param {Node} body */
  function disclosure(key, label, body) {
    const wrap = h("div", { class: "disc", "data-open": String(st.open.has(key)) });
    const toggle = h("button", { class: "btn btn-plain disc-toggle", "aria-expanded": String(st.open.has(key)) }, icon("chevron"), label);
    toggle.addEventListener("click", () => {
      const open = !st.open.has(key);
      if (open) st.open.add(key); else st.open.delete(key);
      wrap.dataset.open = String(open);
      toggle.setAttribute("aria-expanded", String(open));
    });
    wrap.append(toggle, h("div", { class: "disc-body" }, h("div", {}, body)));
    return wrap;
  }

  /**
   * One row per provider, always, in registry order. A community without a feed has the same row
   * with a link in place of a statement, so gaining a feed later fills the row in and moves nothing.
   * @param {(typeof PROVIDERS)[number]} provider @param {App} app
   */
  function sourceRow(provider, app) {
    const row = h("div", { class: "src src-enter" }, h("div", { class: "src-head" },
      h("span", { class: "src-name" }, provider.name),
      h("span", { class: "src-kind" }, provider.ownerReports ? "Owner reports" : "Directory")));
    const observation = app.observations.find((item) => item.provider === provider.id);
    const link = providerLinks({ name: app.name, observations: app.observations }).find((item) => item.provider === provider.id);

    if (!provider.feed) {
      row.append(h("p", { class: "src-quiet" }, "Owners post reports here. Have a look on their site."),
        h("div", { class: "src-actions" },
          link ? ext(link.url, link.kind === "search" ? `Search for “${app.name}”` : `Open ${provider.name}`) : null,
          h("button", { class: "btn btn-plain", onclick: () => openReport(app, "tried") }, "Report there")));
    } else if (status(provider.id) === "pending") {
      row.append(h("p", { class: "src-quiet", style: "display:flex;gap:8px;align-items:center" }, h("span", { class: "spin", "aria-hidden": "true" }), "Loading…"));
    } else if (status(provider.id) === "failed") {
      row.append(h("p", { class: "src-quiet" }, `Couldn't reach ${provider.name}.`),
        h("div", { class: "src-actions" }, h("button", { class: "btn btn-plain", onclick: retry }, "Try again")));
    } else if (!observation) {
      row.append(h("p", { class: "src-quiet" }, "Not listed here."),
        h("div", { class: "src-actions" }, h("button", { class: "btn btn-plain", onclick: () => openReport(app, "missing") }, `Suggest it to ${provider.name}`)));
    } else {
      const kind = statementKind(observation);
      const basis = BASIS_WORDS[observation.basis];
      row.append(
        h("div", { class: "src-say" }, glyph(kind, observation.deviceTested === true),
          h("div", {}, h("p", { class: "src-word" }, PRESENTATION_WORDS[kind].word),
            // Their own wording is the answer when it is a status this version cannot place.
            kind === "unrecognized" ? h("p", { class: "cap" }, `They call it “${observation.originalLabel ?? observation.originalStatus}”`) : null)),
        // The filled mark already says a test happened. The line under it says where the answer comes from, and when.
        h("p", { class: "foot src-meta" }, [basis.short, observation.deviceTested === true && observation.basis !== "device-test" && "Tested on a Duo",
          observation.appVersion && "version " + observation.appVersion,
          fmtDate(observation.checkedAt) && "checked " + fmtDate(observation.checkedAt)].filter(Boolean).join(" · ")));
      if (observation.summary) row.append(h("p", { class: "src-summary" }, observation.summary));
      if (observation.evidence.length) {
        const list = h("ul", {});
        for (const item of observation.evidence) {
          list.append(h("li", { class: "ev" }, h("span", { class: "ev-kind" }, BASIS_WORDS[item.kind].short),
            item.url ? h("a", { href: item.url, target: "_blank", rel: "noopener noreferrer" }, hostOf(item.url)) : h("span", { class: "cap" }, "no link"),
            h("span", { class: "ev-date" }, fmtDate(item.date) ?? "")));
        }
        row.append(disclosure(`${app.id}:${provider.id}`, `Sources (${observation.evidence.length})`, list));
      }
      row.append(h("div", { class: "src-actions" },
        observation.recordUrl ? ext(observation.recordUrl, `Open on ${provider.name}`) : null,
        h("button", { class: "btn btn-plain", onclick: () => openReport(app, "wrong") }, "Wrong or out of date?")));
    }
    return row;
  }

  /** @param {App} app */
  function sources(app) {
    const frag = document.createDocumentFragment();
    const card = h("div", { class: "card" });
    for (const provider of PROVIDERS) card.append(sourceRow(provider, app));
    frag.append(card);
    for (const shared of readApp(visible(app)).shared) {
      frag.append(h("div", { class: "shared" }, icon("link"),
        h("p", {}, h("span", { class: "strong" }, "Same source. "),
          `${shared.providers.map((id) => providerById(id)?.name).join(" and ")} both point to the same page at ${hostOf(shared.url)}, so that's one finding.`)));
    }
    return frag;
  }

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
      h("h3", { class: "section-title" }, "What each source says"), sources(app));
    // How old each directory's copy is lives in Settings, and a note says so here when a copy is behind.
    inner.append(
      h("div", { class: "credit cap" }, ...feeds.map((provider) => h("p", {}, /** @type {any} */ (provider.feed).attribution))),
      h("button", { class: "btn btn-plain", style: "margin-top:10px", onclick: () => select({ type: "legend" }) }, "How to read an answer"));
    return inner;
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
    const about = h("div", { class: "card" });
    if (provider.feed) {
      const source = copies[provider.id];
      const ok = status(provider.id) === "ok" && Boolean(source);
      // The sample is a handful of records, so its counts are the survey's of the full file. The real file counts itself.
      const survey = sample ? data.survey[provider.id] : ok ? source : null;
      about.append(
        h("div", { class: "row" }, h("div", { class: "row-main" }, h("p", { class: "row-title" }, `What ${APP} uses`),
          h("p", { class: "row-sub" }, sample && ok
            ? `Their public app list. ${source.records} apps in this sample, ${survey.records.toLocaleString("en")} in the full list on ${fmtDate(data.survey.date)}.`
            : ok ? `Their public app list, ${source.records.toLocaleString("en")} apps. ${currentLine(provider)}` : `Their public app list. ${currentLine(provider)}`))),
        h("div", { class: "row" }, h("div", { class: "row-main" }, h("p", { class: "row-title" }, "Tested on a Duo"),
          h("p", { class: "row-sub" }, survey
            ? `${survey.deviceTested} of ${survey.records.toLocaleString("en")} apps. The rest comes from listings, developers and build data.`
            : "Not loaded yet."))),
        h("div", { class: "row" }, h("div", { class: "row-main" }, h("p", { class: "row-title" }, "Licence and credit"),
          h("p", { class: "row-sub" }, provider.feed.attribution))));
    } else {
      about.append(h("div", { class: "row" }, h("div", { class: "row-main" }, h("p", { class: "row-title" }, "Links only, for now"),
        h("p", { class: "row-sub" }, `${provider.name} doesn't share its reports with other apps yet, so ${APP} links to them instead of showing them.`))));
    }
    inner.append(h("div", { style: "height:12px" }), about,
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
        h("p", { class: "cap", style: "margin:10px 4px 0" }, "There's nothing to switch on in Settings for this one."));
    }
    return h("div", { class: "pane-inner" }, h("h2", { class: "large-title" }, "Safari"),
      h("p", { class: "foot", style: "margin:6px 0 14px" }, "The Duo answer, right on an app's App Store page."), soon,
      h("div", { class: "card" }, h("ol", { class: "steps" },
        step("Open Safari's extensions",
          h("button", { class: "btn btn-primary", onclick: openSafariSettings }, icon("gear"), "Open Settings"),
          hint("Or go to Settings, Apps, Safari, Extensions.")),
        step(`Tap ${APP} and turn it on`),
        step("Allow it on apps.apple.com", hint("That's the only site it asks for.")),
        step("Open any app's page in Safari", hint("The answer sits under the app's name.")))));
  }

  function renderDetail() {
    const top = detailPane.scrollTop;
    const item = st.selected;
    let content;
    if (item?.type === "app") content = appDetail(getApp(item.id));
    else if (item?.type === "provider" && providerById(item.id)) content = providerDetail(/** @type {any} */ (providerById(item.id)));
    else if (item?.type === "guide") content = guideDetail(item.id === "share" ? "share" : "safari");
    else content = legendDetail();
    detailPane.replaceChildren(content);
    detailPane.scrollTop = detailPane.dataset.key === JSON.stringify(item) ? top : 0;
    detailPane.dataset.key = JSON.stringify(item);
  }

  // ───────────── List pane ─────────────

  /** @param {App} app */
  function appRow(app) {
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
          : h("span", { class: `chip k-${reading.kind}` }, glyph(reading.kind, reading.tested), h("span", { class: "chip-text" }, PRESENTATION_WORDS[reading.kind].word, sub ? h("span", { class: "chip-sub" }, sub) : null))),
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
        h("button", { class: "way", onclick: () => select({ type: "guide", id: "safari" }) }, icon("compass"), h("div", { class: "row-main" }, h("p", { class: "strong" }, "See it on App Store pages"), h("p", { class: "row-sub" }, "Turn it on in Safari."))),
        h("button", { class: "way", onclick: () => select({ type: "guide", id: "share" }) }, icon("share"), h("div", { class: "row-main" }, h("p", { class: "strong" }, "Check from the App Store app"), h("p", { class: "row-sub" }, "Share, then Check Duo compatibility.")))));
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

  function shortlistList() {
    const apps = [...st.saved].map(getApp);
    const inner = h("div", { class: "pane-inner" }, h("h1", { class: "large-title" }, "Shortlist"),
      h("p", { class: "foot", style: "margin-top:4px" }, "Kept on this device."), notes());
    if (!apps.length) {
      inner.append(h("div", { class: "placeholder" }, icon("bookmark"), h("p", { class: "strong" }, "Nothing saved yet"), h("p", { class: "foot" }, "Tap the bookmark on an app to keep it here.")));
      return inner;
    }
    /** @type {Map<string, { count: number, tested: boolean }>} */
    const tally = new Map();
    for (const app of apps) {
      const reading = readingOf(app);
      const entry = tally.get(reading.kind) ?? { count: 0, tested: false };
      tally.set(reading.kind, { count: entry.count + 1, tested: entry.tested || reading.tested });
    }
    const strip = h("div", { class: "tally" });
    for (const [kind, entry] of tally) strip.append(h("div", { class: `k-${kind}` }, glyph(kind, entry.tested), `${entry.count} · ${PRESENTATION_WORDS[kind].word}`));
    const card = h("div", { class: "card", style: "margin-top:12px" });
    for (const app of apps) card.append(appRow(app));
    inner.append(strip, card);
    return inner;
  }

  function communitiesList() {
    const inner = h("div", { class: "pane-inner" }, h("h1", { class: "large-title" }, "Communities"),
      h("p", { class: "foot", style: "margin-top:4px" }, "Everything here comes from these communities, and your reports go to them."));
    /** @param {string} title @param {boolean} owners */
    const group = (title, owners) => {
      const card = h("div", { class: "card" });
      for (const provider of PROVIDERS.filter((item) => item.ownerReports === owners)) {
        card.append(h("button", { class: `row ${st.selected?.type === "provider" && st.selected.id === provider.id ? "is-selected" : ""}`, "data-item": `provider:${provider.id}`, onclick: () => select({ type: "provider", id: provider.id }) },
          monogram(provider.name, provider.name.length * 47),
          h("span", { class: "row-main" }, h("span", { class: "row-title", style: "display:block" }, provider.name), h("span", { class: "row-sub" }, provider.collects)),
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
    const inner = h("div", { class: "pane-inner" }, h("h1", { class: "large-title" }, "Settings"),
      h("h3", { class: "section-title" }, "In Safari and the App Store"),
      h("div", { class: "card" },
        row("Safari", built("safari") ? "The Duo answer on App Store pages. Turn it on." : later, () => select({ type: "guide", id: "safari" }), "guide:safari"),
        row("Share Sheet", built("share") ? "Check an app from the App Store." : later, () => select({ type: "guide", id: "share" }), "guide:share")),
      h("h3", { class: "section-title" }, "My default report site"), defaultSiteCard(),
      h("h3", { class: "section-title" }, "Directory data"),
      h("div", { class: "card" }, ...feeds.map((provider) => row(provider.name, currentLine(provider)))),
      st.onRefresh ? h("button", { class: "btn btn-soft", style: "margin-top:10px", onclick: retry }, "Check for newer data") : null,
      h("h3", { class: "section-title" }, "About"),
      h("div", { class: "card" }, row("Free, for good", "No paid features, no ads, no account."),
        row("Private", shelf ?
          `What you look up is never sent to us; ${APP} has no server. It downloads the public directories, and asks Apple for the icons of the apps on screen and for its App Store badge.` :
          `Lookups stay on your device. ${APP} only downloads the public directories.`),
        row("Open source", "AGPL-3.0-or-later. Community data keeps its own licence and credit."),
        row("Independent", "Not affiliated with Apple or the communities. App names belong to their owners."),
        row("Support this project", "Optional. Everything stays free.")));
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
    const builders = { lookup: lookupList, shortlist: shortlistList, communities: communitiesList, settings: settingsList };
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
      tool("bookmark", saved ? "Remove from shortlist" : "Save to shortlist", () => app && toggleSaved(app), Boolean(showApp), saved ? "is-on" : ""),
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
    say(saved.has(app.id) ? "Saved to your shortlist" : "Removed from your shortlist");
    set({ saved });
  }

  // ───────────── Report sheet ─────────────

  /** @param {App} app @param {"tried" | "wrong" | "missing"} focus */
  function openReport(app, focus) {
    const routes = reportRoutes(app.observations, PROVIDERS);
    const titles = { tried: "I've used it on my Duo", wrong: "A listing is wrong or out of date", missing: "It's missing from a directory" };
    const sheet = h("div", { class: "sheet glass", role: "dialog", "aria-modal": "true", "aria-label": `Report on ${appName(app)}` },
      h("div", { class: "sheet-grab", "aria-hidden": "true" }),
      h("div", { class: "sheet-head" }, h("h2", { class: "sheet-title" }, `Report on ${appName(app)}`),
        h("button", { class: "tool", style: "background:var(--surface-2)", "aria-label": "Close", onclick: closeSheet }, icon("close"))),
      h("p", { class: "foot", style: "margin:4px 0 2px" }, "Reports go to the communities, on their own sites."));
    for (const intent of /** @type {const} */ ([focus, ...["tried", "wrong", "missing"].filter((item) => item !== focus)])) {
      const group = routes.filter((route) => route.intent === intent)
        .sort((a, b) => Number(b.provider === st.defaultSite) - Number(a.provider === st.defaultSite));
      if (!group.length) continue;
      const card = h("div", { class: "card" });
      for (const route of group) {
        const provider = /** @type {any} */ (providerById(route.provider));
        const isDefault = st.defaultSite === provider.id;
        card.append(h("div", { class: "route" },
          h("p", { class: "strong" }, provider.name, isDefault ? h("span", { class: "badge" }, "Your default") : null),
          h("p", { class: "foot" }, intent === "wrong" ? `Fixes to this listing go to ${provider.name}.` : `Opens their form at ${hostOf(route.url)}.`),
          h("div", { class: "route-actions" },
            h("a", { class: "btn btn-soft", href: route.url, target: "_blank", rel: "noopener noreferrer", onclick: () => copyLink(app) }, icon("paste"), "Copy link and open"),
            route.recordUrl ? ext(route.recordUrl, "Their listing", "btn btn-plain") : null,
            intent === "tried" && !isDefault ? h("button", { class: "btn btn-plain", onclick: () => { set({ defaultSite: provider.id }); openReport(app, focus); } }, "Make my default") : null)));
      }
      sheet.append(h("h3", { class: "section-title", style: "margin-top:16px" }, titles[intent]), card);
    }
    sheet.append(h("p", { class: "cap", style: "margin:12px 4px 0" }, "The App Store link is copied, so you can paste it into their form."));
    const already = sheetLayer.classList.contains("is-open");
    pullToClose(sheet);
    sheetLayer.replaceChildren(h("div", { class: "scrim", onclick: closeSheet }), sheet);
    if (already || st.hold) sheetLayer.classList.add("is-open");
    else requestAnimationFrame(() => requestAnimationFrame(() => sheetLayer.classList.add("is-open")));
    st.sheet = { appId: app.id, focus };
  }
  function closeSheet() {
    sheetLayer.classList.remove("is-open");
    st.sheet = null;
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

  /** @param {App} app */
  function safariSection(app) {
    if (st.sectionHidden) {
      return h("div", { class: "sec-hidden" }, icon("mark", "mark"), h("p", { class: "cap" }, "Duo compatibility is hidden on this page."),
        h("button", { class: "btn btn-plain", onclick: () => set({ sectionHidden: false }) }, "Show"));
    }
    const shown = visible(app);
    const reading = readApp(shown);
    const checking = !shown.length && feeds.some((provider) => status(provider.id) === "pending");
    const unreached = !shown.length && !checking && feeds.some((provider) => status(provider.id) === "failed");
    const sub = checking ? "Loading…" : unreached ? "Couldn't reach a directory." : reading.kind === "disagree" ? "Open to see both."
      : reading.lead ? `${deviceLine(reading.lead)} · ${BASIS_WORDS[reading.lead.basis].short} · ${providerById(reading.lead.provider)?.name}` : "No reports yet.";
    const wrap = h("section", { class: "sec disc", "data-open": String(st.sectionOpen), "aria-label": "Duo compatibility, from community data" });
    const bar = h("button", { class: `sec-bar disc-toggle k-${reading.kind}`, "aria-expanded": String(st.sectionOpen) },
      glyph(reading.kind, reading.tested),
      h("span", { class: "sec-main" }, h("span", { class: "eyebrow", style: "display:block" }, "On iPhone Duo · community data"),
        h("span", { class: "sec-word", style: "display:block;color:var(--label)" }, checking ? "Checking" : unreached ? "Couldn't check" : PRESENTATION_WORDS[reading.kind].word), h("span", { class: "foot" }, sub)),
      h("span", { class: "chev" }, icon("chevron")));
    bar.addEventListener("click", () => {
      st.sectionOpen = !st.sectionOpen;
      wrap.dataset.open = String(st.sectionOpen);
      bar.setAttribute("aria-expanded", String(st.sectionOpen));
    });
    wrap.append(bar, h("div", { class: "disc-body" }, h("div", {}, h("div", { class: "sec-body" },
      h("p", { class: "foot", style: "margin-bottom:10px" }, PRESENTATION_WORDS[reading.kind].gloss), ownersBlock(app), h("div", { style: "height:12px" }), sources(app)))),
      h("div", { class: "sec-foot" }, icon("mark", "mark"), h("p", { class: "cap" }, `Added by ${APP}, from community data. Not from Apple.`),
        h("button", { class: "btn btn-plain", onclick: () => set({ sectionHidden: true }) }, "Hide")));
    return wrap;
  }

  function renderHost() {
    const app = getApp(st.appId);
    if (st.surface === "safari") {
      const host = hostPage(app, safariSection(app));
      const top = hostLayer.firstElementChild?.scrollTop ?? 0;
      hostLayer.replaceChildren(host);
      host.scrollTop = top;
      return;
    }
    const saved = st.saved.has(app.id);
    hostLayer.replaceChildren(hostPage(app, null), h("div", { class: "share-dim" }),
      h("div", { class: "share-sheet glass", role: "dialog", "aria-label": "Check Duo compatibility" },
        h("button", { class: "tool share-close", "aria-label": "Done" }, icon("close")),
        h("div", { class: "share-scroll" }, h("p", { class: "eyebrow", style: "margin-bottom:12px" }, "Check Duo compatibility"), notes(),
          h("header", { class: "app-head" }, monogram(app.name, app.id), h("div", {}, h("h2", { class: "app-name" }, appName(app)), h("p", { class: "cap" }, `App Store ID ${app.id}`))),
          readingBlock(app), ownersBlock(app), h("h3", { class: "section-title" }, "What each source says"), sources(app),
          h("div", { class: "route-actions", style: "margin-top:14px" },
            h("button", { class: "btn btn-soft", onclick: () => toggleSaved(app) }, icon("bookmark"), saved ? "Saved" : "Save to shortlist"),
            h("button", { class: "btn btn-soft", onclick: () => copyLink(app) }, icon("link"), "Copy link")))));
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
    if (st.tab === "settings") return { type: "guide", id: "safari" };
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
    if ("saved" in patch || "defaultSite" in patch) keep();
    if ("scenario" in patch) startScenario();
    if ("appId" in patch && st.surface === "app") Object.assign(st, { selected: { type: "app", id: patch.appId }, tab: st.tab === "shortlist" ? "shortlist" : "lookup" });
    if (tabChanged) Object.assign(st, { selected: defaultSelection(), picked: false, view: "list" });
    if (st.layout === "compact" && !st.picked) st.view = "list";
    if (shapeOnly) { applyAttrs(); if (st.surface === "app") renderBars(); return; }
    if (pickOnly && st.surface === "app") { applyAttrs(); markSelected(); renderDetail(); renderBars(); return; }
    render();
  }
  /** A directory arrived or changed. Look Up keeps its search field and its place; everything else is cheap to redraw. */
  function onData() {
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
  if (options.report) openReport(getApp(st.appId), options.report);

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

  return { set, state: st, destroy() { watchers.delete(onData); stopIcons?.(); leaveRows(); timers.forEach(clearTimeout); observer?.disconnect(); listWatch?.disconnect(); container.replaceChildren(); } };
}
