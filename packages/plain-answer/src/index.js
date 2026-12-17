// @ts-check
/**
 * The answer in plain words, and the search that finds an app by what a person said.
 *
 * A page draws an answer with `packages/web-section`. Siri, a Shortcuts result and a report cannot
 * draw; they speak or show text. This says the same thing in the same words, from the same reading,
 * so an answer heard is the answer seen.
 *
 * Pure functions of provider files and observations. Nothing is fetched and nothing is stored here.
 */
import { findAppStoreListing } from "../../compat-core/src/app-store-url.js";
import { hasAppList } from "../../compat-core/src/observation.js";
import { PROVIDERS, providerById } from "../../compat-core/src/providers/registry.js";
import { buildLibrary, searchApps } from "./library.js";
import { BASIS_WORDS, PRESENTATION_WORDS, deviceLine, readApp, statementKind } from "./reading.js";

/** @typedef {import("./library.js").App} App */
/** @typedef {import("../../compat-core/src/observation.js").Observation} Observation */
/** @typedef {ReturnType<typeof buildLibrary>} Library */

const FEEDS = PROVIDERS.filter((provider) => provider.feed);
const DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** A provider's own date, which is a day in UTC. @param {string | null | undefined} iso */
export function day(iso) {
  const time = iso ? Date.parse(iso) : NaN;
  return Number.isNaN(time) ? null : DATE.format(time);
}

/** @param {string[]} names */
function and(names) {
  return names.length < 3 ? names.join(" and ") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/**
 * Reads the providers' files into one library of apps.
 *
 * A file that is not a provider's file is left out and named, and never touches another provider's.
 *
 * @param {Record<string, string | null | undefined>} texts  Each provider's file as text, by provider id.
 * @returns {{ library: Library, unread: string[] }}  `unread` holds the ids of the providers whose file gave nothing.
 */
export function openLibrary(texts) {
  /** @type {Record<string, { observations: Observation[] }>} */ const snapshots = {};
  /** @type {string[]} */ const unread = [];
  for (const provider of FEEDS) {
    const text = texts[provider.id];
    let file = null;
    try { file = typeof text === "string" ? JSON.parse(text) : null; } catch { file = null; }
    if (!hasAppList(file)) { unread.push(provider.id); continue; }
    try {
      snapshots[provider.id] = /** @type {NonNullable<typeof provider.feed>} */ (provider.feed).normalize(file);
    } catch {
      unread.push(provider.id);
    }
  }
  // Each provider's own last-updated date, kept beside the library for whoever says how old a copy is.
  const updated = Object.fromEntries(Object.entries(snapshots).map(([id, snapshot]) => [id, snapshot.providerUpdatedAt ?? null]));
  return { library: buildLibrary(snapshots), unread, updated };
}

/** @param {string} value */
function fold(value) {
  return value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
}

/**
 * What an app is called for short. A store name is often a name and a tagline, as in
 * "Notion: Notes, Tasks, AI"; a person says "Notion".
 * @param {string} name
 */
function short(name) {
  return fold(name.split(/:| [-–—|] /)[0]);
}

/**
 * @typedef {object} Found
 * @property {number} id                 Numeric App Store ID.
 * @property {string | null} name        Display only.
 * @property {string | null} developer
 * @property {string | null} storefront
 */

/** @param {App} app @returns {Found} */
const found = (app) => ({ id: app.id, name: app.name, developer: app.developer, storefront: app.storefront });

/**
 * Finds the apps a person may have meant.
 *
 * An App Store link, or an App Store ID on its own, names exactly one app, listed or not. Anything
 * else is a name, and a name only finds candidates for the person to choose from: the match that is
 * kept is the App Store ID of the one they chose.
 *
 * @param {Library} library
 * @param {string} query   What was said, typed or handed over.
 * @param {number} [limit]
 * @returns {{ by: "id" | "name", sure: boolean, apps: Found[] }}
 *   `sure` is true for an ID, and for a name when exactly one listed app is called that, in full or
 *   for short. Otherwise the person is asked.
 */
export function findApps(library, query, limit = 5) {
  const asked = typeof query === "string" ? query.trim().slice(0, 300) : "";
  const listing = findAppStoreListing(asked);
  const bare = /^(?:id)?(\d{5,12})$/i.exec(asked);
  const id = listing?.appId ?? (bare ? Number(bare[1]) : null);
  if (id !== null && Number.isSafeInteger(id) && id > 0) {
    const app = library.apps.get(id);
    return { by: "id", sure: true, apps: [app ? found(app) : { id, name: null, developer: null, storefront: listing?.storefront ?? null }] };
  }
  const name = fold(asked);
  if (!name) return { by: "name", sure: false, apps: [] };
  const matches = searchApps(library.listed, asked);
  const exact = matches.filter((app) => fold(app.name ?? "") === name || short(app.name ?? "") === name);
  // Apps with exactly that name come first, whatever else begins with it.
  const ordered = [...exact, ...matches.filter((app) => !exact.includes(app))];
  return { by: "name", sure: exact.length === 1, apps: ordered.slice(0, Math.max(1, limit)).map(found) };
}

/**
 * @typedef {object} SourceLine
 * @property {string} provider  Provider id.
 * @property {string} name      The provider's name.
 * @property {string} says      Their statement in the product's words, or that they do not list the app.
 * @property {string | null} meta  What it rests on, the version and the day it was checked.
 * @property {boolean} tested   True only when that provider says a physical Duo was used.
 * @property {string | null} url  Their own page for this app.
 *
 * @typedef {object} PlainAnswer
 * @property {number} id
 * @property {string} name          The app's name, or its App Store ID when nobody names it.
 * @property {string | null} developer
 * @property {string} kind          A key of PRESENTATION_WORDS, or "unreached" when no source could be read.
 * @property {string} word          The reading in a word or two.
 * @property {string} spoken        The whole answer as sentences, for a voice or a line of text.
 * @property {SourceLine[]} sources One per provider with a feed, in registry order.
 * @property {number} listed        How many providers list the app.
 * @property {boolean} tested       Whether any of them says it was run on a Duo.
 * @property {boolean} disagree
 * @property {string} storeUrl
 */

/**
 * What the sources say about one app, in plain words. One sentence per position, every provider
 * named with what it says, and nothing merged into a score.
 *
 * @param {Library} library
 * @param {number} id                  Numeric App Store ID.
 * @param {object} [known]
 * @param {string | null} [known.name]       A name for an app no directory lists. Display only.
 * @param {string | null} [known.developer]
 * @param {string[]} [known.unread]          Ids of providers whose file could not be read just now.
 * @returns {PlainAnswer}
 */
export function plainAnswer(library, id, known = {}) {
  const app = library.apps.get(id);
  const unread = FEEDS.filter((provider) => (known.unread ?? []).includes(provider.id));
  const observations = (app?.observations ?? []).filter((item) => !unread.some((provider) => provider.id === item.provider));
  const reading = readApp(observations);
  const name = app?.name ?? known.name ?? `App Store ID ${id}`;
  const named = (/** @type {Observation[]} */ items) => and(items.map((item) => providerById(item.provider)?.name ?? item.provider));

  /** @type {string[]} */ const said = [];
  let kind = reading.kind, word = PRESENTATION_WORDS[reading.kind].word;
  if (reading.kind === "nothing" && unread.length === FEEDS.length) {
    // An unreachable source says nothing about the app, so this is not "nothing known".
    kind = "unreached";
    word = "Couldn't check";
    said.push(`Couldn't read ${and(unread.map((provider) => provider.name))} just now. Try again in a moment.`);
  } else if (reading.kind === "nothing") {
    said.push(PRESENTATION_WORDS.nothing.gloss);
  } else if (reading.kind === "disagree") {
    said.push(`${word}.`);
    for (const side of reading.sides) said.push(`${named(side.observations)} ${side.observations.length === 1 ? "says" : "say"}: ${PRESENTATION_WORDS[side.kind].word}.`);
    said.push(reading.tested ? "One of them tested it on a Duo." : `${reading.sides.length === 2 ? "Neither" : "None of them"} tested it on a Duo.`);
  } else {
    const same = reading.sides[0]?.observations ?? observations.filter((item) => statementKind(item) === reading.kind);
    said.push(`${named(same)} ${same.length === 1 ? "says" : "say"}: ${word}.`);
    if (reading.lead) said.push(`${deviceLine(reading.lead)}.${reading.tested ? "" : " " + BASIS_WORDS[reading.lead.basis].phrase}`);
  }
  if (kind !== "unreached") for (const provider of unread) said.push(`Couldn't read ${provider.name}, so their part is missing.`);

  /** @type {SourceLine[]} */
  const sources = FEEDS.map((provider) => {
    const base = { provider: provider.id, name: provider.name, meta: null, tested: false, url: null };
    if (unread.includes(provider)) return { ...base, says: "Couldn't be read just now." };
    const observation = observations.find((item) => item.provider === provider.id);
    if (!observation) return { ...base, says: "Not listed here." };
    const statement = statementKind(observation);
    return {
      ...base,
      says: statement === "unrecognized" ? `They call it “${observation.originalLabel ?? observation.originalStatus}”.` : PRESENTATION_WORDS[statement].word,
      meta: [BASIS_WORDS[observation.basis].short, observation.deviceTested === true && observation.basis !== "device-test" && "Tested on a Duo",
        observation.appVersion && "version " + observation.appVersion, day(observation.checkedAt) && "checked " + day(observation.checkedAt)].filter(Boolean).join(" · "),
      tested: observation.deviceTested === true,
      url: observation.recordUrl,
    };
  });

  return {
    id, name, developer: app?.developer ?? known.developer ?? null, kind, word,
    spoken: `${name}. ${said.join(" ")}`,
    sources, listed: observations.length, tested: reading.tested, disagree: reading.kind === "disagree",
    storeUrl: `https://apps.apple.com/${app?.storefront ? app.storefront + "/" : ""}app/id${id}`,
  };
}
