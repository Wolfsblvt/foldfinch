// @ts-check
/**
 * From screenshots of a list of apps to apps a person can add to their library.
 *
 * A picture gives lines of text. A line that may be an app's name only finds candidates, by the same
 * rule Siri's actions use (`findApps`): exactly one app called that is taken, anything else is put to
 * the person. What is kept is always the App Store ID of an app they left ticked or chose.
 *
 * Reading the pictures is the app's work, on the device: it hands over every line of text it found with
 * where the line sits. Which of those lines are the list of apps is decided here, by where they sit and
 * not by what they say, so it holds in any language the system speaks. Pure functions, so the rules can
 * be tested without a picture.
 *
 * What a list looks like, seen on an iPhone Duo's own screens on 16 December 2026. The names start at one
 * left edge, one to a row. Unfolded, Settings shows its own sections in a column to the left of the list,
 * and those are not apps. A title, the clock, the letters between the rows and down the side, and the
 * words in a search field all start somewhere else. One row of the list in Settings is not an app and has
 * a second, smaller line under it. A name under the search field at the bottom is smeared by the glass.
 */
import { findApps } from "./index.js";
import { blankApp } from "./library.js";

/** @typedef {import("./library.js").App} App */
/** @typedef {{ id: number, name: string | null, developer: string | null }} Found */
/**
 * One picture as the app read it: its lines of text, top to bottom, or nothing when it found none.
 * @typedef {{ id: string, lines: string[] | null }} Picture
 *
 * A line that may be an app's name. `cut` when the picture shows it shortened, as a Home Screen does.
 * @typedef {{ text: string, cut: boolean }} Name
 */

/** How many apps a name that fits several is offered, as Siri offers them. */
export const OFFERED = 5;

/**
 * Words on the two lists themselves, not apps: as an iPhone Duo shows them in English. Where a line sits
 * already tells most of them from an app in any language (`listLines`); these catch what is left, and a
 * picture read without places.
 */
const FURNITURE = ["apps", "default apps", "manage default apps on iphone", "search apps", "search", "app library"];

/**
 * Apps that come with the system, by their English names. They are looked up like any other name, and
 * shown in a section of their own. One with no page in the App Store has no App Store ID, so no directory
 * can list it and it cannot be kept. This list only words the line that says so: in another language such
 * a name is looked up the same way, and is listed with the names that were not found.
 */
export const BUILT_IN = ["Settings", "Phone", "Messages", "Camera", "Photos", "Safari", "App Store", "Wallet", "Clock", "Find My", "Health", "Passwords"];

/**
 * One line of text as the device read it, with where it sits: the left and top edge of its box and the
 * box's size, each as a part of the picture's width or height.
 * @typedef {{ text: string, x: number, y: number, w: number, h: number }} Placed
 *
 * One picture as the device read it. `aspect` is its width over its height: pictures of one shape show
 * one layout.
 * @typedef {{ id: string, aspect: number | null, lines: Placed[] }} Read
 */

/** How far apart two lines' left edges may be and still start one column, as a part of the picture's width. */
const SAME_EDGE = 0.012;
/** How many lines make a column that can be the list. */
const COLUMN_MIN = 3;
/** How many line heights apart two lines' middles may be and still sit in one row. */
const NEAR = 2.2;
/** A box this close to the top or bottom of the picture is a row the screen cut off. */
const AT_EDGE = 0.004;

/** @param {unknown} value @returns {value is number} */
const part = (value) => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1;

/** What the app handed over, as input: only lines that are text in a box inside the picture. @param {unknown} lines @returns {Placed[]} */
function placedLines(lines) {
  return (Array.isArray(lines) ? lines : []).slice(0, 400).filter((line) => typeof line?.text === "string" && part(line.x) && part(line.y) && part(line.w) && part(line.h))
    .map((line) => ({ text: line.text.replace(/\s+/g, " ").trim().slice(0, 120), x: line.x, y: line.y, w: line.w, h: line.h }))
    // One character is a letter between the rows or down the side, never a name.
    .filter((line) => [...line.text].length > 1);
}

/** The left edge of the rightmost column of lines that can be a list, or null. @param {readonly Placed[]} lines */
function listEdge(lines) {
  const edges = lines.map((line) => line.x).sort((a, b) => a - b);
  let best = null;
  for (let start = 0; start < edges.length;) {
    let end = start;
    while (end + 1 < edges.length && edges[end + 1] - edges[start] <= SAME_EDGE) end += 1;
    if (end - start + 1 >= COLUMN_MIN) best = edges[start];
    start = end + 1;
  }
  return best;
}

/**
 * The lines of one picture that are rows of its list of apps, top to bottom.
 * @param {readonly Placed[]} lines @param {number} edge  The left edge the list's names start at.
 * @returns {string[]}
 */
function rowsAt(lines, edge) {
  const inColumn = (/** @type {Placed} */ line) => line.x >= edge - SAME_EDGE / 2 && line.x - edge <= SAME_EDGE;
  const rows = lines.filter(inColumn).sort((a, b) => a.y - b.y), others = lines.filter((line) => !inColumn(line));
  const middle = (/** @type {Placed} */ line) => line.y + line.h / 2;
  // Two lines of one row are about one and a third of their height apart. The rows of a list are three and a half apart.
  const near = (/** @type {Placed} */ a, /** @type {Placed} */ b) => Math.abs(middle(a) - middle(b)) < Math.max(a.h, b.h) * NEAR;
  /** @type {Set<Placed>} */ const out = new Set();
  rows.forEach((row, index) => {
    // A row the screen cut off at its top or bottom edge is half a name.
    if (row.y < AT_EDGE || row.y + row.h > 1 - AT_EDGE) out.add(row);
    // A row with a second line right under it is one of the list's own, with its explanation.
    const next = rows[index + 1];
    if (next && near(row, next)) { out.add(row); out.add(next); }
    // Something that starts elsewhere and sits over a row is a control drawn over the list, and the row under it is smeared.
    if (others.some((other) => near(row, other) && other.x < row.x + row.w && row.x < other.x + other.w)) out.add(row);
  });
  return rows.filter((row) => !out.has(row)).map((row) => row.text);
}

/**
 * From what the device read in each picture to the lines of its list of apps.
 *
 * The names of a list start at one left edge, and the list is the rightmost such column: Settings keeps
 * its own sections to the left of it. Pictures of one shape show one layout, so a picture with too few
 * rows to tell takes the edge the others of its shape agree on.
 *
 * Not handled: a system set to a language written right to left, where the list is the leftmost column
 * and its names end at one edge instead of starting at one.
 *
 * @param {unknown} read  What the app answered: per picture, its lines with their places.
 * @returns {Picture[]}
 */
export function listLines(read) {
  /** @type {Read[]} */
  const pictures = (Array.isArray(read) ? read : []).slice(0, 60).map((picture, index) => ({
    id: typeof picture?.id === "string" ? picture.id.slice(0, 40) : String(index + 1),
    aspect: typeof picture?.aspect === "number" && picture.aspect > 0.1 && picture.aspect < 10 ? picture.aspect : null,
    lines: placedLines(picture?.lines),
  }));
  const shape = (/** @type {Read} */ picture) => picture.aspect === null ? "" : picture.aspect.toFixed(2);
  /** @type {Map<string, number>} */ const agreed = new Map();
  const own = pictures.map((picture) => listEdge(picture.lines));
  pictures.forEach((picture, index) => {
    const edge = own[index];
    if (edge !== null && picture.aspect !== null) agreed.set(shape(picture), Math.max(edge, agreed.get(shape(picture)) ?? 0));
  });
  return pictures.map((picture, index) => {
    const shared = agreed.get(shape(picture));
    const here = (/** @type {number | undefined} */ edge) => edge !== undefined && picture.lines.some((line) => Math.abs(line.x - edge) <= SAME_EDGE);
    const edge = here(shared) ? shared : own[index];
    const lines = edge === null || edge === undefined ? [] : rowsAt(picture.lines, edge);
    return { id: picture.id, lines: lines.length ? lines : null };
  });
}

/** @param {string} value */
const fold = (value) => value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();

/**
 * The lines of every picture, as names to look for. A line with no letter in it is not a name, and
 * neither is a link or a run of digits: `findApps` would take those for an exact app. A name read
 * twice, where two screenshots overlap, counts once.
 *
 * @param {readonly Picture[]} pictures
 * @returns {{ names: Name[], pictures: { id: string, names: number }[] }}  Per picture, how many new names it gave.
 */
export function readNames(pictures) {
  /** @type {Name[]} */ const names = [];
  /** @type {Set<string>} */ const seen = new Set();
  /** @type {{ id: string, names: number }[]} */ const per = [];
  for (const picture of Array.isArray(pictures) ? pictures : []) {
    let count = 0;
    for (const line of Array.isArray(picture?.lines) ? picture.lines : []) {
      if (typeof line !== "string") continue;
      const whole = line.replace(/\s+/g, " ").trim();
      const cut = /(?:…|\.\.\.)$/.test(whole);
      const text = whole.replace(/(?:…|\.\.\.)$/, "").trim();
      if (text.length < 2 || text.length > 60) continue;
      if (!/\p{L}/u.test(text) || /:\/\/|apps\.apple\.com/i.test(text) || /^(?:id)?\d+$/i.test(text)) continue;
      const key = fold(text);
      if (FURNITURE.includes(key) || seen.has(key)) continue;
      seen.add(key);
      names.push({ text, cut });
      count += 1;
    }
    per.push({ id: String(picture?.id ?? per.length), names: count });
  }
  return { names, pictures: per };
}

/**
 * The app chosen for a name that is not certain, until the person says otherwise: the first one offered,
 * when its name begins with what was read. A name that only turns up somewhere inside an app's name fits
 * too loosely to choose for anybody.
 * @param {string} name @param {readonly Found[]} apps @returns {Found | null}
 */
function firstPick(name, apps) {
  const first = apps[0];
  return first && fold(first.name ?? "").startsWith(fold(name)) ? first : null;
}

/**
 * Where each name leads, before anybody is asked anything.
 *
 * @param {{ apps: Map<number, App>, listed: App[] }} library  The directories on the device.
 * @param {readonly Name[]} names
 * @param {ReadonlySet<number>} [have]  The App Store IDs already in the person's library.
 * @returns {{
 *   ready: { name: string, app: Found }[],
 *   choose: { name: string, cut: boolean, apps: Found[], pick: Found | null }[],
 *   unplaced: string[],
 *   builtIn: string[],
 *   had: Found[],
 * }}
 *   `ready`: exactly one app is called that. `choose`: one or more apps fit and none is certain, at most
 *   `OFFERED` of them; `pick` is the one chosen for the person until they say otherwise, or null when
 *   none fits well enough. `unplaced`: no directory has it. `builtIn`: no directory has it, and it is the
 *   name of an app that comes with the system. `had`: already theirs.
 */
export function placeNames(library, names, have = new Set()) {
  /** @type {ReturnType<typeof placeNames>} */
  const placed = { ready: [], choose: [], unplaced: [], builtIn: [], had: [] };
  /** @type {Set<number>} */ const taken = new Set();
  for (const name of names) {
    const found = findApps(library, name.text, OFFERED);
    // A name cut short can only be the start of an app's name, and is never certain.
    const apps = name.cut ? found.apps.filter((app) => fold(app.name ?? "").startsWith(fold(name.text))) : found.apps;
    if (found.by !== "name") continue;
    if (found.sure && !name.cut) {
      const app = apps[0];
      if (taken.has(app.id)) continue;
      taken.add(app.id);
      if (have.has(app.id)) placed.had.push(app);
      else placed.ready.push({ name: name.text, app });
    } else if (apps.length) {
      // An app already theirs is not offered again. Where every app the name fits is already theirs, the
      // name is taken for one of those, and nothing is asked.
      const open = apps.filter((app) => !have.has(app.id));
      if (open.length) placed.choose.push({ name: name.text, cut: name.cut, apps: open, pick: firstPick(name.text, open) });
      else if (!taken.has(apps[0].id)) { taken.add(apps[0].id); placed.had.push(apps[0]); }
    } else if (BUILT_IN.some((builtIn) => fold(builtIn) === fold(name.text))) {
      placed.builtIn.push(name.text);
    } else {
      placed.unplaced.push(name.text);
    }
  }
  return placed;
}

/**
 * Where a name leads once Apple's App Store search has answered for it. The same rule: exactly one app
 * called that is taken, several are put to the person, none is said plainly.
 *
 * @param {string} name
 * @param {readonly Found[]} apps  Apple's answer, already read as input: IDs, names and makers.
 * @returns {{ kind: "ready", app: Found } | { kind: "choose", apps: Found[], pick: Found | null } | { kind: "none" }}
 */
export function placeStoreAnswer(name, apps) {
  const listed = apps.filter((app) => Number.isSafeInteger(app?.id) && app.id > 0 && typeof app.name === "string")
    .map((app) => ({ ...blankApp(app.id, app.name), developer: app.developer ?? null }));
  if (!listed.length) return { kind: "none" };
  const found = findApps({ apps: new Map(listed.map((app) => [app.id, app])), listed }, name, OFFERED);
  if (found.by !== "name" || !found.apps.length) return { kind: "none" };
  return found.sure ? { kind: "ready", app: found.apps[0] } : { kind: "choose", apps: found.apps, pick: firstPick(name, found.apps) };
}

// ───────────────────────── What is added ─────────────────────────

/**
 * What a review of found names holds, as both the page and the app keep it: where each name led, Apple's
 * answers by name, the apps the person unticked, and the app they chose for a name that was not certain.
 * @typedef {ReturnType<typeof placeStoreAnswer>} StoreAnswer
 * @typedef {{ placed: ReturnType<typeof placeNames>, stored: Map<string, StoreAnswer>, off: Set<number>, picks: Map<string, number | null> }} Review
 */

/** The names Apple's search is asked for: the ones no directory has. @param {ReturnType<typeof placeNames>} placed @returns {string[]} */
export const lookedUp = (placed) => [...placed.unplaced, ...placed.builtIn];

/**
 * Every name that is not certain, from the directories and from Apple's answers alike, with the app
 * chosen for it as things stand: the person's choice, or else the first pick.
 * @param {Review} review @param {ReadonlySet<number>} [saved]  The person's library.
 * @returns {{ name: string, cut: boolean, apps: Found[], pick: Found | null, chosen: number | null, untouched: boolean }[]}
 */
export function unsureOf(review, saved = new Set()) {
  /** @type {{ name: string, cut: boolean, apps: Found[], pick: Found | null }[]} */
  const asks = review.placed.choose.map((item) => ({ ...item }));
  for (const name of lookedUp(review.placed)) {
    const answer = review.stored.get(name);
    // A name one of whose apps the person already has, added meanwhile, is taken for that one.
    if (answer?.kind === "choose" && !answer.apps.some((app) => saved.has(app.id))) asks.push({ name, cut: false, apps: answer.apps, pick: answer.pick });
  }
  return asks.map((item) => {
    const untouched = !review.picks.has(item.name);
    return { ...item, untouched, chosen: untouched ? item.pick?.id ?? null : review.picks.get(item.name) ?? null };
  });
}

/**
 * Every app a name led to for certain: from the directories, and from Apple's answers.
 * @param {Review} review @param {ReadonlySet<number>} saved  The person's library.
 * @returns {{ app: Found, listed: boolean }[]}  `listed`: a directory has it.
 */
export function readyOf(review, saved) {
  const ready = review.placed.ready.map((item) => ({ app: item.app, listed: true }));
  for (const name of lookedUp(review.placed)) {
    const answer = review.stored.get(name);
    if (answer?.kind === "ready" && !saved.has(answer.app.id)) ready.push({ app: answer.app, listed: false });
  }
  return ready;
}

/**
 * Every app that will be added as the review stands: ticked, or chosen. By App Store ID, each once.
 * @param {Review} review @param {ReadonlySet<number>} saved
 * @returns {Found[]}
 */
export function chosenOf(review, saved) {
  /** @type {Map<number, Found>} */ const chosen = new Map();
  /** @param {Found | undefined} app */
  const take = (app) => { if (app && !saved.has(app.id) && !chosen.has(app.id)) chosen.set(app.id, app); };
  for (const { app } of readyOf(review, saved)) if (!review.off.has(app.id)) take(app);
  for (const item of unsureOf(review, saved)) take(item.apps.find((app) => app.id === item.chosen));
  return [...chosen.values()];
}

/**
 * Where the names of a review stand, counted: placed by the directories, and how far the App Store is.
 * @param {{ names: number, per: unknown[], placed: ReturnType<typeof placeNames>, stored: ReadonlyMap<string, StoreAnswer> }} review
 * @param {{ running?: boolean, problem?: string | null, retryAt?: number | null } | null} [job]  The lookup, as it last said.
 */
export function lookupTally(review, job = null) {
  const asked = lookedUp(review.placed);
  /** @type {Record<string, number>} */ const kinds = { ready: 0, choose: 0, none: 0 };
  for (const name of asked) {
    const kind = review.stored.get(name)?.kind;
    if (kind) kinds[kind] += 1;
  }
  return { names: review.names, screenshots: review.per.length, directories: review.placed.ready.length + review.placed.choose.length, had: review.placed.had.length,
    total: asked.length, found: kinds.ready, check: kinds.choose, none: kinds.none, asked: kinds.ready + kinds.choose + kinds.none,
    running: Boolean(job?.running), problem: job?.problem ?? null, retryAt: job?.retryAt ?? null };
}

/** A lookup on its way, as a photograph shows it: the counts of a long list, made up. */
export const MADE_UP_TALLY = Object.freeze({ names: 254, screenshots: 6, directories: 36, had: 8, total: 210, found: 51, check: 12, none: 9, asked: 72, running: true, problem: null, retryAt: null });

/**
 * Adding apps from screenshots as the app keeps it between steps: plain values, so it crosses to Swift
 * and back as text. The app reads the pictures and asks Apple; everything decided is decided here.
 * @typedef {{ stage: "steps" } | { stage: "blank" } | { stage: "done", added: Found[] }
 *   | { stage: "review", pictures: Picture[], per: { id: string, names: number }[], names: number, placed: ReturnType<typeof placeNames>,
 *       stored: [string, StoreAnswer][], off: number[], picks: [string, number | null][], store: string }} Shots
 */

/** A review's plain values as the rules above take them. @param {Extract<Shots, { stage: "review" }>} shots @returns {Review} */
export const reviewOf = (shots) => ({ placed: shots.placed, stored: new Map(shots.stored), off: new Set(shots.off), picks: new Map(shots.picks) });

/** How Apple's search went: "asked"; "failed", "refused" (it said to wait), "stopped" by the person, or "absent". */
const STORE = ["asked", "failed", "refused", "stopped", "absent"];

/**
 * One step of adding apps from screenshots, from what the person or the app just did.
 *
 * @param {{ apps: Map<number, App>, listed: App[] }} library
 * @param {Shots | null} shots  As it stood; nothing at first.
 * @param {Record<string, any>} action  One of:
 *   `{ read, into }` the pictures as the device read them, added to the review when `into`;
 *   `{ pictures, into }` pictures already as lines (the made-up ones a photograph uses);
 *   `{ stored: name, apps }` Apple's answer for one name; `{ store }` how asking Apple went;
 *   `{ tick: id }`; `{ pick: name, id }`; `{ add: true }`; `{ stage: "steps" }`; `{ place: true }` the
 *   names placed again, as the library now stands, once some of them were added while the rest is asked.
 * @param {ReadonlySet<number>} [saved]  The person's library.
 * @returns {Shots}
 */
export function stepShots(library, shots, action, saved = new Set()) {
  const review = shots?.stage === "review" ? shots : null;
  if (Array.isArray(action?.read) || Array.isArray(action?.pictures)) {
    const before = action.into && review ? review : null;
    const offset = before?.pictures.length ?? 0;
    /** @type {Picture[]} */
    const added = Array.isArray(action.read)
      ? listLines(action.read.map((/** @type {any} */ picture, /** @type {number} */ index) => ({ ...picture, id: String(offset + index + 1) })))
      : action.pictures.slice(0, 60).map((/** @type {any} */ picture, /** @type {number} */ index) => ({ id: String(offset + index + 1), lines: Array.isArray(picture?.lines) ? picture.lines.filter((/** @type {unknown} */ line) => typeof line === "string") : null }));
    const pictures = [...(before?.pictures ?? []), ...added];
    const read = readNames(pictures);
    if (!read.names.length) return { stage: "blank" };
    return {
      stage: "review", pictures, per: read.pictures, names: read.names.length, placed: placeNames(library, read.names, saved),
      stored: before?.stored ?? [], off: before?.off ?? [], picks: before?.picks ?? [], store: "asked",
    };
  }
  if (action?.stage === "steps") return { stage: "steps" };
  if (!review) return shots ?? { stage: "steps" };
  if (typeof action?.stored === "string" && Array.isArray(action.apps)) {
    const stored = review.stored.filter(([name]) => name !== action.stored);
    return { ...review, stored: [...stored, [action.stored, placeStoreAnswer(action.stored, action.apps)]] };
  }
  if (STORE.includes(action?.store)) return { ...review, store: action.store };
  if (Number.isSafeInteger(action?.tick)) {
    const off = review.off.includes(action.tick) ? review.off.filter((id) => id !== action.tick) : [...review.off, action.tick];
    return { ...review, off };
  }
  if (typeof action?.pick === "string") {
    const id = Number.isSafeInteger(action.id) ? action.id : null;
    return { ...review, picks: [...review.picks.filter(([name]) => name !== action.pick), [action.pick, id]] };
  }
  if (action?.add === true) return { stage: "done", added: chosenOf(reviewOf(review), saved) };
  if (action?.place === true) return { ...review, placed: placeNames(library, readNames(review.pictures).names, saved) };
  return review;
}

/** The names Apple has not answered for yet. @param {Shots} shots @returns {string[]} */
export function stillToAsk(shots) {
  if (shots.stage !== "review") return [];
  const answered = new Set(shots.stored.map(([name]) => name));
  return lookedUp(shots.placed).filter((name) => !answered.has(name));
}

// ───────────────────────── Stand-ins, for a browser and a photograph ─────────────────────────

/**
 * What four screenshots of the list of apps in Settings might read as. Made up: no real picture is part
 * of this page. The third reads as nothing, as a blurred or cropped one would. Names are as the list shows
 * them: whole, and often shorter than the store's. One is cut short, as larger text cuts a long one.
 * @type {Picture[]}
 */
export const EXAMPLE_PICTURES = [
  { id: "1", lines: ["Apps", "9:41", "Default Apps", "Manage default apps on iPhone", "A", "Asphalt", "C", "Camera", "Chiptune", "Clock", "D", "DoorDash", "Douyin", "Search Apps"] },
  { id: "2", lines: ["Apps", "Douyin", "E", "Edits", "F", "Fernweh Maps", "H", "Hausverwaltung 24", "J", "Just Quick Se…", "K", "Kettle Timer", "M", "McDonald's", "N", "Netflix", "Notion", "Search Apps"] },
  { id: "3", lines: null },
  { id: "4", lines: ["Apps", "P", "Petit Planet", "S", "Settings", "T", "Tally", "Today Only", "Trip Planner", "W", "WhatsApp", "Weibo", "Y", "YumYums", "Search Apps"] },
];

/** Every app the stand-in App Store knows. The IDs are not real App Store IDs, and the makers say so. */
const EXAMPLE_STORE = [
  { id: 9900000001, name: "Fernweh Maps", developer: "A stand-in maker" },
  { id: 9900000002, name: "Kettle Timer", developer: "A stand-in maker" },
  { id: 9900000003, name: "Tally: Daily Counter", developer: "A stand-in maker" },
  { id: 9900000004, name: "Tally - Habit Tracker", developer: "Another stand-in maker" },
  { id: 9900000005, name: "Tally Up Scores", developer: "A third stand-in maker" },
  { id: 9900000006, name: "Clock", developer: "Apple (a stand-in)" },
];

/**
 * A stand-in for Apple's App Store search, asked for one name.
 * @param {string} name
 * @returns {Promise<{ apps: Found[], problem: null }>}
 */
export function exampleStore(name) {
  return Promise.resolve({ apps: exampleStoreApps(name), problem: null });
}

/** What the stand-in App Store answers for one name, at once. @param {string} name @returns {Found[]} */
export const exampleStoreApps = (name) => EXAMPLE_STORE.filter((app) => fold(app.name).startsWith(fold(name)));

/** Settings' own sections, which the unfolded display shows beside the list. */
const BESIDE = ["Siri", "StandBy", "Wallpaper", "Notifications", "Sounds & Haptics", "Focus", "Screen Time", "Emergency SOS", "Privacy & Security", "Game Center", "iCloud", "Apps", "Developer"];

/**
 * One made-up picture as the screens it takes to show it: a real screen holds fewer rows than a made-up
 * picture lists, so its lines run on to a next screenshot, as a person's would.
 * @param {Picture} picture @param {boolean} unfolded @returns {{ id: string, aspect: number, texts: Drawn[] }[]}
 */
function screensOf(picture, unfolded) {
  // Where things start and how far apart the rows are, unfolded and folded.
  const at = unfolded ? { aspect: 0.703, name: 0.493, letter: 0.435, title: 0.657, clock: 0.82, clockY: 0.04, side: 0.985, pitch: 0.0537, size: 0.0155, first: 0.095 }
    : { aspect: 0.687, name: 0.17, letter: 0.087, title: 0.44, clock: 0.85, clockY: 0.125, side: 0.795, pitch: 0.075, size: 0.02, first: 0.16 };
  /** @type {{ id: string, aspect: number, texts: Drawn[] }[]} */ const screens = [];
  /** @type {Drawn[]} */ let texts = [];
  let y = at.first;
  const lines = picture.lines ?? [];
  const page = () => {
    // What every screenshot of the list has: its title, the clock, the search field, the letters down the
    // side, and on the unfolded display Settings' own column with its search field.
    if (lines.includes("Apps")) texts.push({ text: "Apps", x: at.title, y: 0.04, size: at.size * 1.05 });
    if (lines.includes("9:41")) texts.push({ text: "9:41", x: at.clock, y: at.clockY, size: at.size * 1.05 });
    if (lines.includes("Search Apps")) texts.push({ text: "Search Apps", x: at.name - 0.028, y: 0.94, size: at.size });
    if (picture.lines) {
      [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ#"].forEach((letter, index) => texts.push({ text: letter, x: at.side, y: 0.31 + index * 0.0145, size: 0.0105 }));
      if (unfolded) {
        BESIDE.forEach((section, index) => texts.push({ text: section, x: 0.104, y: 0.035 + index * 0.066, size: at.size }));
        texts.push({ text: "Search", x: 0.09, y: 0.94, size: at.size });
      }
    }
    screens.push({ id: screens.length ? `${picture.id}.${screens.length + 1}` : picture.id, aspect: at.aspect, texts });
    texts = [];
    y = at.first;
  };
  for (const line of lines) {
    if (["Apps", "9:41", "Search Apps"].includes(line)) continue;
    // The search field floats over the last rows, so the list goes on in the next screenshot before it gets there.
    if (y > 0.84) page();
    if (line === "Manage default apps on iPhone") texts.push({ text: line, x: at.name, y: y - at.pitch + at.size * 1.45, size: at.size * 0.72 });
    else if (line.length === 1) { y += at.pitch * 0.2; texts.push({ text: line, x: at.letter, y, size: at.size }); y += at.pitch * 0.9; }
    else { texts.push({ text: line, x: at.name, y, size: at.size }); y += at.pitch; }
  }
  page();
  return screens;
}

/**
 * The made-up pictures as screens that can be drawn: each piece of text with where it starts and how
 * large it is, as parts of the screen's width and height. The first two pictures are the list in
 * Settings on the unfolded display, with Settings' own sections beside it; the third has no text; the
 * fourth is the list folded. The measures are an iPhone Duo's own screens', from 16 December 2026.
 *
 * A photograph of the app has the device draw these and read them back, so the reading is exercised
 * without a real picture. The tests place them as a perfect reading would.
 * @typedef {{ text: string, x: number, y: number, size: number }} Drawn
 */
export const EXAMPLE_SCREENS = EXAMPLE_PICTURES.flatMap((picture, index) => screensOf(picture, index < 2));

/**
 * A drawn screen as a perfect reading would hand it over: every text in a box of about its size.
 * @param {(typeof EXAMPLE_SCREENS)[number]} screen
 * @returns {Read}
 */
export function readDrawn(screen) {
  return { id: screen.id, aspect: screen.aspect, lines: screen.texts.map((text) => ({ text: text.text, x: text.x, y: text.y, w: Math.min(1 - text.x, [...text.text].length * text.size * 0.52 / screen.aspect), h: text.size })) };
}
