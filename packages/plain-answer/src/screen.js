// @ts-check
/**
 * What a screen shows, as data: the rows of a list, the search over them, the parts of one answer,
 * the key to the drawings, and where a report can go.
 *
 * The app's native screens draw from this. A screen made of system views cannot share markup with a
 * page, but it can share every word and every rule: what is said here is what `packages/web-section`
 * says on a page, from the same reading. The screen decides how a part looks; it never decides what
 * a part says.
 *
 * Pure functions of a library and of how far each provider's file has come. Nothing is fetched, kept
 * or drawn here.
 */
import { findAppStoreListing } from "../../compat-core/src/app-store-url.js";
import { PROVIDERS, providerById, providerLinks } from "../../compat-core/src/providers/registry.js";
import { FILTERS, blankApp, nameFromLink, searchApps } from "./library.js";
import { BASIS_WORDS, PRESENTATION_WORDS, deviceLine, readApp, reportRoutes, statementKind } from "./reading.js";
import { day } from "./index.js";
import { sourceWords } from "./report.js";

/** @typedef {import("./library.js").App} App */
/** @typedef {import("../../compat-core/src/observation.js").Observation} Observation */
/** @typedef {ReturnType<typeof import("./library.js").buildLibrary>} Library */
/** @typedef {"tried" | "wrong" | "missing"} Intent */
/**
 * How far each provider's file has come, by provider id: still being fetched, read, or not to be had.
 * A provider that is not named has been read.
 * @typedef {Record<string, "pending" | "ok" | "failed">} Status
 */

const FEEDS = PROVIDERS.filter((provider) => provider.feed);
const TITLES = { tried: "I've used it on my Duo", wrong: "A listing is wrong or out of date", missing: "It's missing from a directory" };

/** @param {number} value */
const count = (value) => value.toLocaleString("en");
/** @param {readonly { name: string }[]} providers */
const names = (providers) => providers.map((provider) => provider.name).join(" and ");
/** @param {Status | null | undefined} status @param {string} id */
const at = (status, id) => status?.[id] ?? "ok";
/** @param {App} app */
const appName = (app) => app.name ?? `App Store ID ${app.id}`;
/** @param {App} app */
const storeUrl = (app) => `https://apps.apple.com/${app.storefront ? app.storefront + "/" : ""}app/id${app.id}`;
/** A link a person may be sent to: a web address, or nothing. @param {string | null | undefined} url */
const web = (url) => (typeof url === "string" && /^https?:\/\//i.test(url) ? url : null);

/** The letter on an app's tile where its icon is not shown. @param {string | null | undefined} name */
const letterOf = (name) => (name ?? "").trim().charAt(0).toUpperCase() || "#";

/** @param {string} url */
function host(url) {
  try { return new URL(url).host.replace(/^www\./, ""); } catch { return url; }
}

/**
 * The app with that App Store ID, listed or not. An app no directory lists is known by its ID, and by
 * a name only for display.
 * @param {Library} library @param {number} id
 * @param {{ name?: string | null, developer?: string | null, storefront?: string | null }} [known]
 * @returns {App}
 */
function appOf(library, id, known = {}) {
  return library.apps.get(id)
    ?? { ...blankApp(id, known.name ?? null), developer: known.developer ?? null, storefront: known.storefront ?? null };
}

/**
 * The words a drawing is read by, once, so a row need only name its kind.
 * @returns {{ kinds: Record<string, { word: string, gloss: string }>, tested: string, untested: string }}
 */
export function screenWords() {
  return { kinds: PRESENTATION_WORDS, tested: "tested on a Duo", untested: "not tested on a device" };
}

/**
 * @typedef {object} Row
 * @property {number} id          Numeric App Store ID.
 * @property {string} name        The app's name, or its App Store ID when nobody names it.
 * @property {string | null} developer
 * @property {string} letter      The letter on its tile where its icon is not shown.
 * @property {string} kind        A key of PRESENTATION_WORDS: what the drawing shows and the word beside it.
 * @property {boolean} tested     Whether a source says it was run on a Duo. The drawing is solid only then.
 * @property {string} sub         What the reading rests on, in a word or two, or how many sources differ.
 */

/** @param {App} app @returns {Row} */
function row(app) {
  const reading = app.reading;
  const sub = reading.kind === "disagree" ? `${reading.sides.length} sources`
    : reading.lead && reading.lead.basis !== "none" ? BASIS_WORDS[reading.lead.basis].short : "";
  return { id: app.id, name: appName(app), developer: app.developer, letter: letterOf(app.name), kind: reading.kind, tested: reading.tested, sub };
}

/**
 * Every listed app as a row, in the order a list shows them.
 * @param {Library} library @returns {Row[]}
 */
export function screenRows(library) {
  return library.listed.map(row);
}

/**
 * What the list shows for what was typed: the rows, in order, by their IDs, and the line above them.
 *
 * An App Store link names exactly one app, listed or not, and nothing else is shown with it. Anything
 * else is a name, which only finds rows to open.
 *
 * @param {Library} library
 * @param {string} query
 * @param {string | null} [filter]  One of FILTERS, or nothing.
 */
export function screenSearch(library, query, filter = null) {
  const asked = typeof query === "string" ? query.trim().slice(0, 300) : "";
  const narrowed = typeof filter === "string" && library.counts[filter] ? filter : null;
  const total = library.listed.length;
  const listing = findAppStoreListing(asked);
  if (listing) {
    const app = library.apps.get(listing.appId);
    const named = app ? null : nameFromLink(asked);
    return {
      title: "From your link",
      link: {
        id: listing.appId, name: app ? appName(app) : named ?? `App Store ID ${listing.appId}`, named, letter: letterOf(app ? app.name : named),
        storefront: listing.storefront ?? null, sub: `From your link · App Store ID ${listing.appId}`,
      },
      ids: /** @type {number[]} */ ([]), filter: narrowed, empty: null,
    };
  }
  const matches = searchApps(library.listed, asked, narrowed);
  const filterWord = narrowed === "tested" ? "Tested on a Duo" : narrowed ? PRESENTATION_WORDS[narrowed].word : null;
  const title = asked ? `${count(matches.length)} ${matches.length === 1 ? "match" : "matches"}`
    : filterWord ? `${filterWord}, A to Z` : "All apps, A to Z";
  const empty = matches.length || !total ? null
    : narrowed && asked ? { line: `Nothing by that name under “${filterWord}”.`, all: "Search all apps" }
    : { line: "Not in the directories. Paste its App Store link to see what owners say.", all: null };
  return { title: total ? title : null, link: null, ids: matches.map((app) => app.id), filter: narrowed, empty };
}

/**
 * How many records each provider's file gave, and how many of them say a Duo was used.
 * @param {Library} library
 */
function tally(library) {
  /** @type {Record<string, { records: number, tested: number }>} */ const each = {};
  for (const app of library.apps.values()) {
    for (const item of app.observations) {
      const entry = each[item.provider] ??= { records: 0, tested: 0 };
      entry.records += 1;
      if (item.deviceTested === true) entry.tested += 1;
    }
  }
  return each;
}

/**
 * What stands above a list of every app: how much there is and how little of it is tested, or that
 * nothing has been read yet and why, and the answers the list can be narrowed to.
 *
 * @param {Library} library
 * @param {Status} [status]
 * @param {boolean} [sample]  True when the files are the bundled sample and no provider was asked.
 */
export function screenSummary(library, status = {}, sample = false) {
  const total = library.listed.length;
  const reading = FEEDS.filter((provider) => at(status, provider.id) === "pending");
  const each = tally(library);
  const from = FEEDS.filter((provider) => (each[provider.id]?.records ?? 0) > 0).length;
  return {
    total,
    // Nothing read yet is not "no apps". Say which it is: still reading, or could not.
    loading: !total && reading.length ? `Loading ${names(reading)}…` : null,
    failed: !total && !reading.length
      ? { strong: "Couldn't load the directories.", rest: " Check your connection and try again.", again: "Try again" } : null,
    truth: total ? {
      apps: `${count(total)} apps`,
      from: ` from ${from === 1 ? "one directory" : from === 2 ? "two directories" : from + " directories"}${sample ? " in this sample" : ""}. `,
      tested: `${count(library.counts.tested)} tested on a real Duo.`,
      rest: "The rest comes from listings and build data. How to read an answer",
      still: reading.length ? `Still loading ${names(reading)}.` : null,
    } : null,
    filters: !total ? [] : [
      { id: /** @type {string | null} */ (null), label: "All", count: count(library.counts.all) },
      ...FILTERS.filter((id) => library.counts[id]).map((id) => (
        { id: /** @type {string | null} */ (id), label: id === "tested" ? "Tested on a Duo" : PRESENTATION_WORDS[id].word, count: count(library.counts[id]) })),
    ],
  };
}

/**
 * The combined reading of one app, as the first thing an answer shows.
 * @param {Observation[]} seen  The observations of the providers that have been read.
 * @param {typeof FEEDS} waiting @param {typeof FEEDS} failed
 */
function readingPart(seen, waiting, failed) {
  const blank = { kind: "nothing", tested: false, sides: /** @type {{ kind: string, tested: boolean, word: string, names: string }[]} */ ([]),
    standing: /** @type {{ tested: boolean, strong: string, rest: string, foot: string } | null} */ (null), again: /** @type {string | null} */ (null) };
  // Until every directory has answered, an empty result is not yet "nothing known".
  if (waiting.length && !seen.length) {
    return { ...blank, state: "checking", word: "Checking", gloss: "Loading the directories", notes: [{ text: `Checking ${names(waiting)}.`, busy: true }] };
  }
  // An unreachable source says nothing about the app, so an empty result is not "nothing known" either.
  if (failed.length && !seen.length) {
    return { ...blank, state: "unreached", word: "Couldn't check", gloss: `Couldn't reach ${names(failed)}. Try again in a moment.`,
      notes: /** @type {{ text: string, busy: boolean }[]} */ ([]), again: "Try again" };
  }
  const reading = readApp(seen);
  const words = PRESENTATION_WORDS[reading.kind];
  const named = (/** @type {Observation} */ item) => providerById(item.provider)?.name ?? item.provider;
  const sides = reading.kind !== "disagree" ? [] : reading.sides.map((side) => ({
    kind: side.kind, tested: side.observations.some((item) => item.deviceTested === true),
    word: PRESENTATION_WORDS[side.kind].word, names: side.observations.map(named).join(", "),
  }));
  let standing = null;
  if (reading.kind === "disagree") {
    standing = {
      tested: reading.tested, strong: reading.tested ? "One of them tested it on a Duo." : "Neither tested it on a Duo.", rest: "",
      foot: reading.sides.flatMap((side) => side.observations).map((item) =>
        `${named(item)} checked ${item.appVersion ? "version " + item.appVersion : "it"}${day(item.checkedAt) ? " on " + day(item.checkedAt) : ""}`).join("; ") + ".",
    };
  } else if (reading.lead && reading.kind !== "nothing") {
    const lead = reading.lead;
    standing = {
      tested: reading.tested, strong: deviceLine(lead) + ".", rest: reading.tested ? "" : ` ${BASIS_WORDS[lead.basis].phrase}`,
      foot: [named(lead), day(lead.checkedAt) && "checked " + day(lead.checkedAt), lead.appVersion && "version " + lead.appVersion].filter(Boolean).join(" · "),
    };
  }
  return {
    state: "read", kind: reading.kind, tested: reading.tested, word: words.word, gloss: words.gloss, sides, standing, again: null,
    notes: [
      ...waiting.map((provider) => ({ text: `Still loading ${provider.name}.`, busy: true })),
      ...failed.map((provider) => ({ text: `Couldn't reach ${provider.name}, so their part is missing.`, busy: false })),
    ],
  };
}

/**
 * One row per provider, always, in registry order. A community without a feed has the same row with a
 * link in place of a statement, so gaining a feed later fills the row in and moves nothing.
 * @param {(typeof PROVIDERS)[number]} provider @param {App} app @param {Status} status
 */
function sourcePart(provider, app, status) {
  const base = {
    provider: provider.id, name: provider.name, role: provider.ownerReports ? "Owner reports" : "Directory",
    quiet: /** @type {string | null} */ (null), kind: /** @type {string | null} */ (null), tested: false,
    word: /** @type {string | null} */ (null), theirs: /** @type {string | null} */ (null), meta: /** @type {string | null} */ (null),
    summary: /** @type {string | null} */ (null),
    evidence: /** @type {{ kind: string, site: string, url: string | null, date: string }[]} */ ([]),
    evidenceTitle: /** @type {string | null} */ (null),
    link: /** @type {{ label: string, url: string } | null} */ (null),
    action: /** @type {{ label: string, does: Intent | "retry" } | null} */ (null),
  };
  const observation = app.observations.find((item) => item.provider === provider.id);
  const link = providerLinks({ name: app.name, observations: app.observations }).find((item) => item.provider === provider.id);
  const linked = web(link?.url);

  if (!provider.feed) {
    return { ...base, state: "link", quiet: "Owners post reports here. Have a look on their site.",
      link: link && linked ? { label: link.kind === "search" ? `Search for “${app.name}”` : `Open ${provider.name}`, url: linked } : null,
      action: { label: "Report there", does: /** @type {const} */ ("tried") } };
  }
  if (at(status, provider.id) === "pending") return { ...base, state: "pending", quiet: "Loading…" };
  if (at(status, provider.id) === "failed") {
    return { ...base, state: "failed", quiet: `Couldn't reach ${provider.name}.`, action: { label: "Try again", does: /** @type {const} */ ("retry") } };
  }
  if (!observation) {
    return { ...base, state: "absent", quiet: "Not listed here.", action: { label: `Suggest it to ${provider.name}`, does: /** @type {const} */ ("missing") } };
  }
  const kind = statementKind(observation);
  const record = web(observation.recordUrl);
  return {
    ...base, state: "stated", kind, tested: observation.deviceTested === true, word: PRESENTATION_WORDS[kind].word,
    // Their own wording is the answer when it is a status this version cannot place.
    theirs: kind === "unrecognized" ? `They call it “${observation.originalLabel ?? observation.originalStatus}”` : null,
    // The filled mark already says a test happened. This line says where the answer comes from, and when.
    meta: [BASIS_WORDS[observation.basis].short, observation.deviceTested === true && observation.basis !== "device-test" && "Tested on a Duo",
      observation.appVersion && "version " + observation.appVersion, day(observation.checkedAt) && "checked " + day(observation.checkedAt)].filter(Boolean).join(" · "),
    summary: observation.summary,
    evidence: observation.evidence.map((item) => ({
      kind: BASIS_WORDS[item.kind].short, site: web(item.url) ? host(/** @type {string} */ (item.url)) : "no link", url: web(item.url), date: day(item.date) ?? "",
    })),
    evidenceTitle: observation.evidence.length ? `Sources (${observation.evidence.length})` : null,
    link: record ? { label: `Open on ${provider.name}`, url: record } : null,
    action: { label: "Wrong or out of date?", does: /** @type {const} */ ("wrong") },
  };
}

/**
 * One app's answer, part by part, in the order a screen shows them: the reading, where owners
 * report, one row per source, what two sources share, and the credit each source asks for.
 *
 * @param {Library} library
 * @param {number} id                Numeric App Store ID.
 * @param {object} [context]
 * @param {string | null} [context.name]        A name for an app no directory lists. Display only.
 * @param {string | null} [context.developer]
 * @param {string | null} [context.storefront]
 * @param {Status} [context.status]
 * @param {string} [context.label]              What the product calls itself in its own sentences.
 */
export function screenAnswer(library, id, context = {}) {
  const status = context.status ?? {};
  const app = appOf(library, id, context);
  const seen = app.observations.filter((item) => at(status, item.provider) === "ok");
  const waiting = FEEDS.filter((provider) => at(status, provider.id) === "pending");
  const failed = FEEDS.filter((provider) => at(status, provider.id) === "failed");
  const links = providerLinks({ name: app.name, observations: app.observations });
  return {
    id: app.id, name: appName(app), letter: letterOf(app.name),
    // An app known only from a pasted link has no developer on record. Its ID is what identifies it.
    sub: app.developer ?? `App Store ID ${app.id}`,
    storeUrl: storeUrl(app),
    eyebrow: "On iPhone Duo",
    reading: readingPart(seen, waiting, failed),
    owners: {
      title: "What owners say",
      line: `Duo owners post how apps run on these sites. ${context.label ?? "This app"} can't show their reports yet, so have a look there.`,
      links: PROVIDERS.filter((provider) => provider.ownerReports).flatMap((provider) => {
        const link = links.find((item) => item.provider === provider.id);
        const url = web(link?.url);
        return link && url ? [{ provider: provider.id, name: provider.name, caption: link.kind === "search" ? `Search for “${app.name}”` : "Open their site", url }] : [];
      }),
      action: "Report how it runs",
    },
    sourcesTitle: "What each source says",
    sources: PROVIDERS.map((provider) => sourcePart(provider, app, status)),
    // Two directories repeating one announcement are one finding, and the answer says so.
    shared: readApp(seen).shared.map((shared) => ({
      strong: "Same source. ",
      rest: `${shared.providers.map((provider) => providerById(provider)?.name).join(" and ")} both point to the same page at ${host(shared.url)}, so that's one finding.`,
    })),
    credits: FEEDS.map((provider) => /** @type {NonNullable<typeof provider.feed>} */ (provider.feed).attribution),
    legend: "How to read an answer",
  };
}

/**
 * The key to the drawings: what each one shows, what solid and hollow mean, and how much of what is
 * loaded was tested on a device.
 * @param {Library} library @param {Status} [status]
 */
export function screenLegend(library, status = {}) {
  const each = tally(library);
  const read = FEEDS.filter((provider) => at(status, provider.id) === "ok" && each[provider.id]);
  return {
    title: "How to read an answer",
    line: "The little picture is the Duo unfolded, and how the app sits on it.",
    sections: [
      { title: "How it looks unfolded", rows: ["duo-specific", "fills-display", "mentioned", "letterboxed", "partial", "nothing", "disagree"]
        .map((kind) => ({ kind, tested: false, word: PRESENTATION_WORDS[kind].word, gloss: PRESENTATION_WORDS[kind].gloss })) },
      { title: "How we know", rows: [
        { kind: "letterboxed", tested: true, word: "Filled in: tested on a Duo", gloss: "Someone ran the app on the real thing." },
        { kind: "letterboxed", tested: false, word: "Outline: not tested", gloss: "It comes from the developer, the App Store listing, Apple or the app's build data." },
      ] },
    ],
    testedTitle: "How much is tested",
    tested: read.length
      ? `Right now ${read.map((provider) => `${count(each[provider.id].tested)} of ${count(each[provider.id].records)} apps in ${provider.name}`).join(" and ")} ${read.length === 1 && each[read[0].id].tested === 1 ? "was" : "were"} tested on a real Duo. Reports from owners are what's missing.`
      : "The directories haven't loaded yet.",
    report: "Where to report",
  };
}

/**
 * Where a report about one app can go: a titled group per intent, the one asked about first. Reports
 * go to the communities on their own sites, so every route is a link out, and the App Store link is
 * what a person pastes into their form.
 *
 * @param {Library} library
 * @param {number} id
 * @param {Intent} focus
 * @param {object} [context]
 * @param {string | null} [context.name]
 * @param {string | null} [context.storefront]
 * @param {string | null} [context.defaultSite]  The provider the person reports to by default.
 */
export function screenReport(library, id, focus, context = {}) {
  const app = appOf(library, id, context);
  const routes = reportRoutes(app.observations, PROVIDERS);
  const first = /** @type {Intent} */ (focus in TITLES ? focus : "tried");
  const groups = /** @type {Intent[]} */ ([first, ...Object.keys(TITLES).filter((intent) => intent !== first)]).flatMap((intent) => {
    const group = routes.filter((route) => route.intent === intent)
      .sort((a, b) => Number(b.provider === context.defaultSite) - Number(a.provider === context.defaultSite));
    return !group.length ? [] : [{
      intent, title: TITLES[intent],
      routes: group.flatMap((route) => {
        const provider = providerById(route.provider), url = web(route.url);
        if (!provider || !url) return [];
        const isDefault = context.defaultSite === provider.id;
        const listing = web(route.recordUrl);
        return [{
          provider: provider.id, name: provider.name, badge: isDefault ? "Your default" : null,
          line: intent === "wrong" ? `Fixes to this listing go to ${provider.name}.` : `Opens their form at ${host(url)}.`,
          open: { label: "Copy link and open", url },
          listing: listing ? { label: "Their listing", url: listing } : null,
          makeDefault: intent === "tried" && !isDefault ? "Make my default" : null,
        }];
      }),
    }];
  });
  return {
    title: `Report on ${appName(app)}`,
    line: "Reports go to the communities, on their own sites.",
    groups,
    note: "The App Store link is copied, so you can paste it into their form.",
    copies: storeUrl(app),
  };
}

/**
 * @typedef {{ id: string, name: string, host: string, collects: string, letter: string }} SourceRow
 * @typedef {{ id: string | null, name: string, sub: string }} SiteChoice
 */

/** @param {(typeof PROVIDERS)[number]} provider @returns {SourceRow} */
function sourceRow(provider) {
  return { id: provider.id, name: provider.name, host: host(provider.homepage), collects: provider.collects, letter: letterOf(provider.name) };
}

/**
 * Where a person can send a report by default: asking each time, or one of the communities where owners report.
 * @returns {SiteChoice[]}
 */
function siteChoices() {
  return [{ id: null, name: "Ask each time", sub: "Pick a site whenever you report." },
    ...PROVIDERS.filter((provider) => provider.ownerReports).map((provider) => ({ id: provider.id, name: provider.name, sub: host(provider.homepage) }))];
}

/**
 * Communities: every source, the ones where owners report first, and the choice of a default report site.
 * @param {object} [context]
 * @param {string} [context.label]  What the product calls itself in its own sentences.
 */
export function screenSources(context = {}) {
  const label = context.label ?? "Foldfinch";
  return {
    title: "Communities",
    lead: "Everything here comes from these communities, and your reports go to them.",
    groups: [
      { title: "Where Duo owners report", sources: PROVIDERS.filter((provider) => provider.ownerReports).map(sourceRow) },
      { title: `Directories ${label} uses`, sources: PROVIDERS.filter((provider) => !provider.ownerReports).map(sourceRow) },
    ],
    site: { title: "My default report site", choices: siteChoices(), foot: "A fix to a listing always goes to the directory that has it." },
  };
}

const SAVED_DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
const SAVED_TIME = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });

/**
 * When a copy was saved, as the end of a sentence: "today at 14:02", or "on 9 Dec 2026". Unlike a provider's
 * own dates, this one is a moment on this device, so it is read in local time.
 * @param {string | null | undefined} iso @param {number} now
 */
function savedWhen(iso, now) {
  const time = iso ? Date.parse(iso) : NaN;
  if (Number.isNaN(time)) return "earlier";
  return SAVED_DAY.format(time) === SAVED_DAY.format(now) ? `today at ${SAVED_TIME.format(time)}` : `on ${SAVED_DAY.format(time)}`;
}

/**
 * How current one provider's copy is, in a sentence.
 * @param {string} id @param {Status} status @param {Record<string, string | null>} updated
 * @param {Record<string, string | null>} saved  When each copy was saved on this device, as ISO text.
 * @param {number} now
 */
function currentLine(id, status, updated, saved, now) {
  const state = at(status, id);
  if (state === "pending") return "Loading…";
  if (state === "failed" || !(id in updated)) return "Couldn't load it. Try again when you're online.";
  const changed = day(updated[id]);
  return `${changed ? "Updated " + changed + ", downloaded " : "Downloaded "}${savedWhen(saved[id], now)}.`;
}

/**
 * Settings' directory data: how current each provider's copy is.
 * @param {{ updated: Record<string, string | null> }} opened  What `openLibrary` gave.
 * @param {object} [context]
 * @param {Status} [context.status]
 * @param {Record<string, string | null>} [context.saved]  When each copy was saved, as ISO text.
 * @param {number} [context.now]  The time to call today; this device's clock unless given.
 */
export function screenData(opened, context = {}) {
  const now = context.now ?? Date.now();
  return {
    title: "Directory data",
    rows: FEEDS.map((provider) => ({ id: provider.id, name: provider.name, line: currentLine(provider.id, context.status ?? {}, opened.updated, context.saved ?? {}, now) })),
    check: "Check for newer data",
  };
}

/**
 * One source's own page: what it collects, what is read from it, how its words are shown here, and how to
 * report there. Every link is the registry's own, kept only when it is `http` or `https`.
 * @param {{ library: Library, updated: Record<string, string | null> }} opened  What `openLibrary` gave.
 * @param {string} id  The provider's id.
 * @param {object} [context]
 * @param {Status} [context.status]
 * @param {Record<string, string | null>} [context.saved]
 * @param {boolean} [context.sample]  True when the files are the bundled sample.
 * @param {string | null} [context.defaultSite]
 * @param {string} [context.label]
 * @param {number} [context.now]
 */
export function screenSource(opened, id, context = {}) {
  const provider = providerById(id);
  if (!provider) return null;
  const label = context.label ?? "Foldfinch";
  const status = context.status ?? {};
  /** @type {{ title: string, lines: string[], link?: { title: string, url: string } | null }[]} */
  const facts = [];
  const feed = provider.feed;
  if (feed) {
    let records = 0, tested = 0;
    for (const app of opened.library.apps.values()) {
      const theirs = app.observations.filter((item) => item.provider === provider.id);
      if (!theirs.length) continue;
      records += 1;
      if (theirs.some((item) => item.deviceTested === true)) tested += 1;
    }
    const ok = at(status, provider.id) === "ok" && provider.id in opened.updated;
    const line = currentLine(provider.id, status, opened.updated, context.saved ?? {}, context.now ?? Date.now());
    facts.push({ title: `What ${label} reads`, lines: [provider.reads, ok ? `${count(records)} apps${context.sample ? " in this sample" : ""}. ${line}` : line] });
    facts.push({ title: "Tested on a Duo", lines: [ok ? `${count(tested)} of ${count(records)} apps. The rest comes from listings, developers and build data.` : "Not loaded yet."] });
    facts.push({ title: "Licence and credit", lines: [provider.reuse, `Beside every answer from them: “${feed.attribution}”, with a link to their page for the app.`],
      link: web(feed.licenseUrl) ? { title: `Read ${feed.licenseName}`, url: feed.licenseUrl } : null });
  } else {
    facts.push({ title: `What ${label} reads`, lines: [provider.reads] });
    facts.push({ title: "Licence and credit", lines: [provider.reuse, `So ${label} shows none of their reports. It sends you to them.`] });
  }

  // Their own words, and what each is shown as here, so a community can check how it is read.
  const words = feed ? {
    title: `Their “${feed.words.field}”, and how ${label} shows it`,
    rows: Object.entries(feed.words.presentation).map(([word, presentation]) => ({ theirs: word, ours: PRESENTATION_WORDS[presentation]?.word ?? "No word on the display" })),
    foot: `A word of theirs that ${label} doesn't know is shown as they wrote it, never as the nearest guess.`,
  } : null;

  const given = sourceWords(provider.id)?.words.filter((item) => item.value) ?? [];
  const reportUrl = web(provider.reportUrl);
  let where = null;
  try { where = reportUrl ? host(reportUrl) + new URL(reportUrl).pathname : null; } catch { where = null; }
  const reporting = {
    title: "Reporting there",
    facts: [
      where ? { title: where, lines: [provider.reportHow ?? ""] } : { title: "No way to report is known", lines: ["Their site may say more."] },
      { title: "Your report there", lines: [given.length
        ? `Where they have a word for what you saw, your report gives it too: ${given.map((item) => `${item.label} is “${item.value}”`).join(", ")}. Anything else stays in your words.`
        : `It is in your own words. ${provider.name} publishes no list of words to put it in.`, "You take it there yourself. Nothing is sent for you."] },
    ],
    links: [reportUrl ? { title: provider.ownerReports ? "Report there" : "Suggest a change", url: reportUrl, primary: true } : null,
      web(provider.homepage) ? { title: `Visit ${provider.name}`, url: provider.homepage, primary: false } : null].filter(Boolean),
  };

  return {
    id: provider.id,
    name: provider.name,
    letter: letterOf(provider.name),
    host: host(provider.homepage),
    kind: provider.ownerReports ? "Owner reports" : "Directory",
    collects: provider.collects,
    facts,
    words,
    reporting,
    site: provider.ownerReports ? { title: "My default report site", toggle: `Use ${provider.name} for my reports`, on: context.defaultSite === provider.id } : null,
  };
}
