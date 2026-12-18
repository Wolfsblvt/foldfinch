// @ts-check
/**
 * The core as the app's native side runs it, in JavaScriptCore.
 *
 * Swift fetches and keeps the providers' files; this reads them. An action started by Siri or
 * Shortcuts has no page to draw, so it asks here: which app a person meant, and what the sources say
 * about it, in plain words. It is the same code the pages run, so an answer heard is the answer seen.
 * The app's native screens ask here too: for the rows of a list and the parts of an answer, as data
 * they draw with system views.
 *
 * Everything crosses as text. Swift hands over a provider's file as it holds it and gets JSON back,
 * and whatever cannot be answered is `null`.
 */
import { findApps, openLibrary, plainAnswer } from "../../../../packages/plain-answer/src/index.js";
import { reportText } from "../../../../packages/plain-answer/src/report.js";
import { screenAnswer, screenAppearance, screenData, screenDiagnostics, screenFirstUse, screenGuide, screenLegend, screenLibrary, screenLookup, screenMyReport, screenPick, screenSeen, screenShots, screenPrivacy, screenReport, screenRows, screenSearch, screenSettings, screenSource, screenSources, screenSummary, screenWords } from "../../../../packages/plain-answer/src/screen.js";
import { diagnostics, diagnosticsText } from "../../../../packages/plain-answer/src/diagnostics.js";
import { EXAMPLE_SAVED, EXAMPLE_SEEN } from "../../../../packages/plain-answer/src/examples.js";
import { EXAMPLE_PICTURES, EXAMPLE_SCREENS, exampleStoreApps, stepShots, stillToAsk } from "../../../../packages/plain-answer/src/shots.js";
import { SIGHTINGS, placeWords, readSeen, sightingSaid } from "../../../../packages/plain-answer/src/sightings.js";
import { PROVIDERS } from "../../../../packages/compat-core/src/providers/registry.js";
import { PlainURL } from "./url.js";

if (typeof (/** @type {any} */ (globalThis).URL) !== "function") /** @type {any} */ (globalThis).URL = PlainURL;

/** The public page that lists every request the app makes and everything it keeps. */
const PRIVACY_PAGE = "https://github.com/Wolfsblvt/foldfinch/blob/main/docs/PRIVACY-AND-DATA.md";
/** The providers that publish a file. */
const FEEDS = PROVIDERS.filter((provider) => provider.feed).map((provider) => provider.id);
/** Each provider's file as text, by provider id. @type {Record<string, string>} */
const texts = {};
/** @type {ReturnType<typeof openLibrary> | null} */ let opened = null;
const open = () => (opened ??= openLibrary(texts));

/**
 * A context with a lookup from screenshots in it: the app keeps the lookup's review as the text `shots`
 * gave it, and hands it back so.
 * @param {Record<string, any>} context
 */
function readAdding(context) {
  const adding = context.adding;
  if (!adding || typeof adding.review !== "string") return { ...context, adding: null };
  return { ...context, adding: { ...adding, review: JSON.parse(adding.review) } };
}

/**
 * When each provider's copy was downloaded. The bundled sample was not, so a photograph says the day it was
 * cut, as the page's photographs do. The build puts that day in.
 * @param {Record<string, any>} context
 * @returns {Record<string, string | null>}
 */
function savedIn(context) {
  const cut = /** @type {any} */ (globalThis).SAMPLE_CUT_ON ?? null;
  return context.sample === true ? Object.fromEntries(FEEDS.map((id) => [id, context.saved?.[id] ?? cut])) : context.saved ?? {};
}

/** @param {() => unknown} work @returns {string} */
function answer(work) {
  try { return JSON.stringify(work() ?? null); } catch { return "null"; }
}

/** @type {any} */ (globalThis).core = {
  /**
   * Takes one provider's file. Returns how many of its records could be used, or `null` when it is
   * not that provider's file; the copy already held then stays.
   * @param {string} provider @param {string} text
   */
  load: (provider, text) => answer(() => {
    if (typeof provider !== "string" || typeof text !== "string" || !FEEDS.includes(provider)) return null;
    const before = texts[provider];
    texts[provider] = text;
    opened = null;
    if (!open().unread.includes(provider)) {
      let records = 0;
      for (const app of open().library.apps.values()) records += app.observations.some((item) => item.provider === provider) ? 1 : 0;
      return records;
    }
    if (before === undefined) delete texts[provider]; else texts[provider] = before;
    opened = null;
    return null;
  }),
  /** The apps a person may have meant. @param {string} query @param {number} limit */
  find: (query, limit) => answer(() => findApps(open().library, query, Number(limit) || 5)),
  /** One listed app by its App Store ID, or `null`. @param {number} id */
  app: (id) => answer(() => {
    const app = open().library.apps.get(Number(id));
    return app ? { id: app.id, name: app.name, developer: app.developer, storefront: app.storefront } : null;
  }),
  /**
   * Listed apps with a name, the ones most directories list first, then the ones tested on a Duo,
   * then by name. For the names an action is told ahead of time, which have a ceiling.
   * @param {number} limit
   */
  known: (limit) => answer(() => {
    const tested = (/** @type {{ observations: { deviceTested: boolean | null }[] }} */ app) => app.observations.some((item) => item.deviceTested === true);
    const apps = [...open().library.apps.values()].filter((app) => typeof app.name === "string" && app.name !== "");
    apps.sort((a, b) => b.observations.length - a.observations.length || Number(tested(b)) - Number(tested(a))
      || (String(a.name).toLowerCase() < String(b.name).toLowerCase() ? -1 : 1));
    return apps.slice(0, Math.max(0, Math.min(Number(limit) || 0, 500))).map((app) => ({ id: app.id, name: app.name, developer: app.developer }));
  }),
  /**
   * What the sources say about one app.
   * @param {number} id
   * @param {string} known  JSON: a name and developer for an app no directory lists, and the providers that could not be read.
   */
  answer: (id, known) => answer(() => {
    const more = JSON.parse(known || "{}");
    const unread = [...new Set([...(Array.isArray(more.unread) ? more.unread : []), ...open().unread])];
    return plainAnswer(open().library, Number(id), { name: more.name ?? null, developer: more.developer ?? null, unread });
  }),
  /**
   * Which of the fixed list a spoken or typed sentence means, and whether the sentence is worth
   * keeping as a note. @param {string} sentence
   */
  said: (sentence) => answer(() => sightingSaid(sentence)),
  /** What else each of the fixed list answers to when said: its phrases, and its place in the list. */
  phrases: () => answer(() => Object.fromEntries(SIGHTINGS.map((item, index) => [item.id, [...item.phrases, ...placeWords(index)]]))),
  /**
   * A kept observation as a report to paste, written for no community in particular.
   * @param {string} seen   JSON of the observation.
   * @param {string} about  JSON: the app's own `version` and `build`, as the app says them.
   */
  report: (seen, about) => answer(() => {
    const read = readSeen(JSON.parse(seen)), build = JSON.parse(about || "{}");
    return read ? reportText(read, { client: { name: "Foldfinch", version: build.version, build: build.build } }) : null;
  }),

  // What the native screens draw. Where a call takes `status`, it is how far each provider's file has
  // come, by provider id, as `pending`, `ok` or `failed`.

  /** The words a drawing is read by. */
  words: () => answer(() => screenWords()),
  /** Every listed app as a row, in the order a list shows them. */
  rows: () => answer(() => screenRows(open().library)),
  /** What the list shows for what was typed. @param {string} query @param {string} filter  One of the filters, or "". */
  search: (query, filter) => answer(() => screenSearch(open().library, typeof query === "string" ? query : "", typeof filter === "string" && filter ? filter : null)),
  /** What stands above the list of every app. @param {string} context  JSON: `status`, and `sample` when the files are the bundled sample. */
  summary: (context) => answer(() => {
    const more = JSON.parse(context || "{}");
    return screenSummary(open().library, more.status ?? {}, more.sample === true);
  }),
  /**
   * One app's answer, part by part.
   * @param {number} id
   * @param {string} context  JSON: a name, developer and storefront for an app no directory lists, and `status`.
   */
  screen: (id, context) => answer(() => screenAnswer(open().library, Number(id), { ...JSON.parse(context || "{}"), label: "Foldfinch" })),
  /** The key to the drawings. @param {string} context  JSON: `status`. */
  legend: (context) => answer(() => screenLegend(open().library, JSON.parse(context || "{}").status ?? {})),
  /**
   * Where a report about one app can go.
   * @param {number} id @param {string} focus  `tried`, `wrong` or `missing`.
   * @param {string} context  JSON: a name and storefront for an app no directory lists, `defaultSite`, and
   *   `shared` in the Share Sheet.
   */
  routes: (id, focus, context) => answer(() => screenReport(open().library, Number(id), /** @type {any} */ (focus), JSON.parse(context || "{}"))),
  /**
   * What stands around the answer in the Share Sheet's lookup, and which app was shared.
   * @param {string} shared  JSON: `urls` and `texts`, as the Share Sheet handed them over.
   */
  lookup: (shared) => answer(() => screenLookup(JSON.parse(shared || "null"), { label: "Foldfinch" })),
  /** Communities: every source, and the choice of a default report site. */
  sources: () => answer(() => screenSources({ label: "Foldfinch" })),
  /**
   * One source's own page.
   * @param {string} id @param {string} context  JSON: `status`, `saved` (when each copy was saved, as ISO text), `sample` and `defaultSite`.
   */
  source: (id, context) => answer(() => {
    const more = JSON.parse(context || "{}");
    return screenSource(open(), String(id), { ...more, saved: savedIn(more), label: "Foldfinch" });
  }),
  /** How current each provider's copy is. @param {string} context  JSON: `status`, `saved` and `sample`. */
  data: (context) => answer(() => {
    const more = JSON.parse(context || "{}");
    return screenData(open(), { ...more, saved: savedIn(more) });
  }),
  /**
   * What a tester copies when something is off: the rows, and the same as text to paste.
   * @param {string} context  JSON: `about` (version and build), `device` (system and model), `sample`, `status`,
   *   `copies` (each provider's `saved`, `checked` and `problem`), `built` (whether the Safari section and the
   *   Share Sheet action are in this build) and `safariOn` (`on`, `off` or `unknown`).
   */
  diagnostics: (context) => answer(() => {
    const more = JSON.parse(context || "{}");
    const { library, updated } = open();
    const status = more.status ?? {}, copies = more.copies ?? {};
    const saved = savedIn({ sample: more.sample, saved: Object.fromEntries(FEEDS.map((id) => [id, copies[id]?.saved ?? null])) });
    const directories = PROVIDERS.filter((provider) => provider.feed).map((provider) => {
      const state = status[provider.id] ?? (provider.id in updated ? "ok" : "failed");
      let records = 0;
      for (const app of library.apps.values()) records += app.observations.some((item) => item.provider === provider.id) ? 1 : 0;
      const copy = copies[provider.id] ?? {};
      return { name: provider.name, state, records: state === "ok" && provider.id in updated ? records : null,
        updated: updated[provider.id] ?? null, saved: saved[provider.id], checked: copy.checked ?? null, problem: copy.problem ?? null };
    });
    const rows = diagnostics({ app: "Foldfinch", about: more.about ?? null, device: more.device ?? null, sample: more.sample === true,
      directories, built: more.built ?? null, safariOn: more.safariOn ?? "unknown" });
    return { ...screenDiagnostics(), rows, text: diagnosticsText(rows, new Date().toISOString()) };
  }),
  /**
   * The Library: what the person keeps, or what they saw.
   * @param {string} context  JSON: `saved`, `known` (names for apps no directory lists), `seen` (as stored),
   *   `status`, `filter`, `part`, `adding` (its `review` as `shots` gave it), and `sample` for a photograph.
   */
  library: (context) => answer(() => {
    const more = readAdding(JSON.parse(context || "{}"));
    // A photograph shows the examples the page's photographs show, in place of what the person saw.
    return screenLibrary(open().library, more.sample === true ? { ...more, seen: EXAMPLE_SEEN } : more);
  }),
  /**
   * "Which app?" for what was typed.
   * @param {string} typed
   * @param {string} context  JSON: `canAsk`, `store` (what Apple's search answered) and `for`.
   */
  pick: (typed, context) => answer(() => screenPick(open().library, String(typed ?? ""), JSON.parse(context || "{}"))),
  /**
   * What the person saw of one app, and the words of the sheets that keep it.
   * @param {number} id
   * @param {string} context  JSON: `seen` (as stored), `name`, and `sample` for a photograph.
   */
  seen: (id, context) => answer(() => {
    const more = JSON.parse(context || "{}");
    return screenSeen(open().library, Number(id), more.sample === true ? { ...more, seen: EXAMPLE_SEEN } : more);
  }),
  /**
   * "Your report" on one kept observation.
   * @param {string} seenId
   * @param {string} context  JSON: `seen` (as stored), `source`, `form`, `defaultSite`, `client`, and `sample`.
   */
  myReport: (seenId, context) => answer(() => {
    const more = JSON.parse(context || "{}");
    return screenMyReport(open().library, String(seenId), more.sample === true ? { ...more, seen: EXAMPLE_SEEN } : more);
  }),
  /** The apps a photograph's library keeps, as the page's photographs keep them. */
  examples: () => answer(() => ({ saved: [...EXAMPLE_SAVED] })),
  /**
   * One step of adding apps from screenshots. The app reads the pictures and asks Apple; this decides.
   * @param {string} state  JSON: the state as the last step left it, or null.
   * @param {string} action  JSON: what the person or the app just did (`stepShots`). `example` takes the
   *   made-up pictures, for a photograph.
   * @param {string} context  JSON: `saved`.
   * @returns {string}  The new state, as JSON text inside the answer, and the names Apple is still to be asked.
   */
  shots: (state, action, context) => answer(() => {
    const more = JSON.parse(context || "{}"), done = JSON.parse(action || "{}");
    const step = done.example === true ? { pictures: EXAMPLE_PICTURES, into: false } : done;
    const next = stepShots(open().library, JSON.parse(state || "null"), step, new Set(Array.isArray(more.saved) ? more.saved : []));
    return { state: JSON.stringify(next), stage: next.stage, ask: stillToAsk(next), added: next.stage === "done" ? next.added : [] };
  }),
  /**
   * What the screen of adding from screenshots says.
   * @param {string} state  JSON, as `shots` gave it, or null.
   * @param {string} context  JSON: `saved`, `status`, `reading`, `show`, `adding` (its `review` as `shots`
   *   gave it), `closed` and `now`.
   */
  shotsScreen: (state, context) => answer(() => screenShots(open().library, JSON.parse(state || "null"), { ...readAdding(JSON.parse(context || "{}")), label: "Foldfinch" })),
  /** The made-up screens a photograph has the device draw and read back. */
  exampleScreens: () => answer(() => EXAMPLE_SCREENS),
  /** What the stand-in App Store answers for a name, for a photograph. @param {string} name */
  exampleStore: (name) => answer(() => exampleStoreApps(String(name ?? ""))),
  /** Settings' rows and About. @param {string} context  JSON: `built` and `about`. */
  settings: (context) => answer(() => screenSettings(JSON.parse(context || "{}"))),
  /** First use: the ways in, above Look Up's list. */
  firstUse: () => answer(() => screenFirstUse({ label: "Foldfinch" })),
  /** What privacy means in the app, in full, with the public page behind it. */
  privacy: () => answer(() => screenPrivacy({ label: "Foldfinch", page: PRIVACY_PAGE })),
  /** The choice of icon and of answer colours. */
  appearance: () => answer(() => screenAppearance({ label: "Foldfinch" })),
  /**
   * How to set up Siri and Shortcuts, the Share Sheet, or Safari.
   * @param {string} which @param {string} context  JSON: `built`, and `app`: an App Store ID to try the Share Sheet on.
   */
  guide: (which, context) => answer(() => {
    const more = JSON.parse(context || "{}");
    const id = Number(more.app);
    const app = Number.isInteger(id) && id > 0 ? open().library.apps.get(id) ?? null : null;
    return screenGuide(/** @type {any} */ (String(which)), { label: "Foldfinch", built: more.built ?? {}, app });
  }),
};
