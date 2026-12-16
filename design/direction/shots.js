// @ts-check
/**
 * From screenshots of a list of apps to apps a person can add to their library.
 *
 * A picture gives lines of text. A line that may be an app's name only finds candidates, by the same
 * rule Siri's actions use (`findApps`): exactly one app called that is taken, anything else is put to
 * the person. What is kept is always the App Store ID of an app they left ticked or chose.
 *
 * Reading the pictures is the app's work, on the device. This module starts from the lines it read.
 * Pure functions, so the rules can be tested without a picture.
 *
 * What the reading owes this module, seen on an iPhone Duo's own screens on 16 December 2026: only the
 * lines of the list itself. Unfolded, Settings shows its own sections beside the list of apps, and those
 * are not apps. A name under the search field at the bottom is smeared by the glass, and is dropped: the
 * next screenshot has it whole.
 */
import { findApps } from "../../packages/plain-answer/src/index.js";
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
 * Words on the two lists themselves, not apps: as an iPhone Duo shows them in English. The lists in the
 * other languages the system speaks come with the native reading.
 */
const FURNITURE = ["apps", "default apps", "manage default apps on iphone", "search apps", "search", "app library"];

/**
 * Apps that come with the system. A stand-in list, in English. They are looked up like any other name,
 * and shown in a section of their own. One with no page in the App Store has no App Store ID, so no
 * directory can list it and it cannot be kept.
 */
export const BUILT_IN = ["Settings", "Phone", "Messages", "Camera", "Photos", "Safari", "App Store", "Wallet", "Clock", "Find My", "Health", "Passwords"];

/**
 * Whether Apple made the app, going by the maker's name as a directory or the App Store gives it.
 * @param {{ developer?: string | null } | null | undefined} app
 */
export const byApple = (app) => /^apple(?:[\s,.]|$)/i.test(app?.developer ?? "");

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
 * A stand-in for Apple's App Store search, asked for several names at once.
 * @param {readonly string[]} names
 * @returns {Promise<Record<string, Found[]>>}
 */
export function exampleStore(names) {
  return Promise.resolve(Object.fromEntries(names.map((name) => [name, EXAMPLE_STORE.filter((app) => fold(app.name).startsWith(fold(name)))])));
}
