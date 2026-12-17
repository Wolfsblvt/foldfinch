// @ts-check
/**
 * Everything the loaded directories say, joined into apps by App Store ID, and the search over them.
 *
 * Pure functions of provider snapshots. The same code serves the fifteen apps of the sample and the
 * few thousand of the full files, so the interface is judged against the real size of the data.
 */
import { PROVIDERS } from "../../compat-core/src/providers/registry.js";
import { readApp } from "./reading.js";

/** @typedef {import("../../compat-core/src/observation.js").Observation} Observation */
/**
 * @typedef {object} App
 * @property {number} id                    Numeric App Store ID.
 * @property {string | null} name           Display only. From the first provider, in registry order, that names it.
 * @property {string | null} developer
 * @property {string | null} storefront
 * @property {Observation[]} observations   At most one per provider, in registry order.
 * @property {ReturnType<typeof readApp>} reading  The reading of all of them together.
 * @property {string} find                  Lower-case name, for search.
 * @property {string} findMore              Lower-case developer, for search.
 */

/** @param {string | null} value */
function fold(value) {
  return (value ?? "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
}

/** @param {number} id @param {string | null} [name] @returns {App} */
export function blankApp(id, name = null) {
  return { id, name, developer: null, storefront: null, observations: [], reading: readApp([]), find: fold(name), findMore: "" };
}

/**
 * Whether Apple made the app, going by the maker's name as a directory or the App Store gives it.
 * @param {{ developer?: string | null } | null | undefined} app
 */
export const byApple = (app) => /^apple(?:[\s,.]|$)/i.test(app?.developer ?? "");

/** The kinds a list can be narrowed to, in the order they are offered. `tested` cuts across the others. */
export const FILTERS = /** @type {const} */ (["tested", "duo-specific", "fills-display", "mentioned", "letterboxed", "partial", "disagree", "listed", "unrecognized"]);

/**
 * @param {Record<string, { observations: Observation[] } | null | undefined>} snapshots  By provider id.
 * @returns {{ apps: Map<number, App>, listed: App[], counts: Record<string, number>, repeated: number }}
 */
export function buildLibrary(snapshots) {
  /** @type {Map<number, App>} */ const apps = new Map();
  let repeated = 0;
  for (const provider of PROVIDERS) {
    for (const observation of snapshots[provider.id]?.observations ?? []) {
      let app = apps.get(observation.appId);
      if (!app) apps.set(observation.appId, app = blankApp(observation.appId));
      // A provider that lists one app twice would otherwise read as that provider disagreeing with itself.
      // Its first record stands, and the count of the others is kept.
      if (app.observations.some((item) => item.provider === provider.id)) { repeated += 1; continue; }
      app.observations.push(observation);
      app.name ??= observation.appName;
      app.developer ??= observation.developer ?? null;
      app.storefront ??= observation.storefront;
    }
  }

  /** @type {Record<string, number>} */ const counts = { all: apps.size, tested: 0 };
  for (const app of apps.values()) {
    app.reading = readApp(app.observations);
    app.find = fold(app.name);
    app.findMore = fold(app.developer);
    counts[app.reading.kind] = (counts[app.reading.kind] ?? 0) + 1;
    if (app.reading.tested) counts.tested += 1;
  }

  const order = new Intl.Collator("en", { sensitivity: "base", numeric: true });
  const listed = [...apps.values()].sort((a, b) => Number(a.name === null) - Number(b.name === null)
    || order.compare(a.name ?? "", b.name ?? "") || a.id - b.id);
  return { apps, listed, counts, repeated };
}

/**
 * Apps whose name or developer contains every word of the query, best match first: a name that starts
 * with the query, then a word in the name that does, then anywhere in the name, then the developer.
 * Search is for finding a row to open. It never joins a record to an app; that is by App Store ID alone.
 *
 * @param {App[]} listed  In display order; ties keep it.
 * @param {string} query
 * @param {string | null} [filter]  One of FILTERS, or nothing.
 * @returns {App[]}
 */
export function searchApps(listed, query, filter = null) {
  const pool = !filter ? listed : listed.filter((app) => filter === "tested" ? app.reading.tested : app.reading.kind === filter);
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return pool;
  const whole = words.join(" ");
  /** @type {App[][]} */ const ranks = [[], [], [], []];
  for (const app of pool) {
    const everywhere = `${app.find} ${app.findMore}`;
    if (!words.every((word) => everywhere.includes(word))) continue;
    if (app.find.startsWith(whole)) ranks[0].push(app);
    else if (app.find.includes(` ${whole}`)) ranks[1].push(app);
    else if (words.every((word) => app.find.includes(word))) ranks[2].push(app);
    else ranks[3].push(app);
  }
  return ranks.flat();
}

/**
 * A readable name out of an App Store link's own words, as in `/app/petit-planet/id123`. Display only,
 * and only for an app no directory names.
 *
 * @param {string} link
 * @returns {string | null}
 */
export function nameFromLink(link) {
  const slug = /\/app\/([^/?#]+)\/id\d+/i.exec(link)?.[1];
  if (!slug) return null;
  let words;
  try { words = decodeURIComponent(slug); } catch { return null; }
  words = words.replace(/[-_]+/g, " ").trim().slice(0, 80);
  return words ? words.replace(/(^|\s)\p{Ll}/gu, (letter) => letter.toUpperCase()) : null;
}
