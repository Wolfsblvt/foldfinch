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
import { FILTERS, blankApp, byApple, nameFromLink, searchApps } from "./library.js";
import { NOTE_MAX, SIGHTINGS, readSeenList, seenKind, seenOn, sightingById } from "./sightings.js";
import { report, reportJson, reportLines, sourceWords } from "./report.js";
import { LOOKUP_WORDS, readShared } from "./shared.js";
import { MADE_UP_TALLY, lookedUp, lookupTally, readyOf, reviewOf, unsureOf, chosenOf } from "./shots.js";
import { BASIS_WORDS, PRESENTATION_WORDS, deviceLine, readApp, reportRoutes, statementKind } from "./reading.js";
import { day } from "./index.js";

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
 * @param {boolean} [context.shared]  True in the Share Sheet, where no default site is kept and the link is copied once the form has opened.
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
          makeDefault: intent === "tried" && !isDefault && !context.shared ? "Make my default" : null,
        }];
      }),
    }];
  });
  return {
    title: `Report on ${appName(app)}`,
    line: "Reports go to the communities, on their own sites.",
    groups,
    note: context.shared ? LOOKUP_WORDS.formNote : "The App Store link is copied, so you can paste it into their form.",
    copies: storeUrl(app),
  };
}

/**
 * The Share Sheet's lookup, around the answer: which app was shared, or that nothing shared is an app.
 * The answer itself is `screenAnswer`'s, for the app named here.
 * @param {{ urls?: unknown, texts?: unknown } | null | undefined} shared  What was shared, as plain strings.
 * @param {{ label?: string }} [context]
 */
export function screenLookup(shared, context = {}) {
  const found = readShared(shared);
  const words = LOOKUP_WORDS;
  return {
    title: words.title, done: words.done, close: words.close,
    app: found.listing ? {
      id: found.listing.appId, storefront: found.listing.storefront,
      // Only ever shown, and only for an app no directory lists.
      name: found.link ? nameFromLink(found.link) : null,
      sub: `App Store ID ${found.listing.appId}`,
    } : null,
    nothing: found.listing ? null : { word: words.nothing, gloss: words.nothingGloss, foot: words.wentTo(found.host) },
    from: words.from(context.label ?? "This app"),
    formCopied: words.formCopied, linkCopied: words.linkCopied,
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
 * own dates, this one is a moment on this device, so it is read in local time. The bundled sample has only
 * the day it was cut, which is that day everywhere.
 * @param {string | null | undefined} iso @param {number} now
 */
function savedWhen(iso, now) {
  const time = iso ? Date.parse(iso) : NaN;
  if (Number.isNaN(time)) return "earlier";
  if (/** @type {string} */ (iso).length === 10) return `on ${day(iso)}`;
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

// Settings and what it opens. The page says these same sentences in `design/direction/app.js` until it
// draws from here too.

/** What a setup row says when the build does not carry that part yet. */
const NOT_BUILT = "Not in this build yet. See how it will work.";

/**
 * Settings: its rows, what each opens, and About. The default report site comes from `screenSources`
 * and the directories' copies from `screenData`, so a screen sets them between the setup rows and About.
 * A row's `opens` names what it opens: `siri`, `share`, `safari`, `look`, `privacy` or `diagnostics`.
 * @param {object} [context]
 * @param {{ share?: boolean, safari?: boolean }} [context.built]  Which parts outside the app this build carries.
 * @param {{ version: string, build: string | null } | null} [context.about]  The build, when known.
 */
export function screenSettings(context = {}) {
  const built = context.built ?? {};
  const about = context.about ?? null;
  /** @param {string} title @param {string} line @param {string | null} [opens] */
  const row = (title, line, opens = null) => ({ title, line, opens });
  return {
    title: "Settings",
    groups: [
      { title: "From anywhere", rows: [row("Siri and Shortcuts", "Check an app, or keep what you see, without opening the app.", "siri")] },
      { title: "Look", rows: [row("Appearance", "App icon and answer colours.", "look")] },
      { title: "In the App Store and Safari", rows: [
        row("Share Sheet", built.share ? "Check an app without leaving the App Store." : NOT_BUILT, "share"),
        row("Safari", built.safari ? "For App Store pages in Safari, on an iPad. Does nothing on the Duo by default." : NOT_BUILT, "safari"),
      ] },
    ],
    about: {
      title: "About",
      rows: [
        about ? row(`Version ${about.build ? `${about.version} (${about.build})` : about.version}`, "Diagnostics, for when something is off.", "diagnostics") : null,
        row("Private", "What you look up is never sent to us. No server, no analytics.", "privacy"),
        row("Free, for good", "No paid features, no ads, no account."),
        row("Open source", "AGPL-3.0-or-later. Community data keeps its own licence and credit."),
        row("Independent", "Not affiliated with Apple or the communities. App names belong to their owners."),
      ].filter(Boolean),
    },
  };
}

/**
 * What privacy means in the app, in full: what leaves the device, to whom, and what stays.
 * @param {object} [context]
 * @param {string} [context.label]  What the product calls itself in its own sentences.
 * @param {string | null} [context.page]  The public page that lists every request and everything kept.
 */
export function screenPrivacy(context = {}) {
  const label = context.label ?? "Foldfinch";
  /** @param {string} title @param {string} line */
  const fact = (title, line) => ({ title, line });
  const page = web(context.page);
  return {
    title: "Privacy",
    lead: `What you look up is never sent to us. ${label} has no server, no account and no analytics.`,
    sections: [
      { title: "What leaves this device", facts: [
        fact("A request for the directories", "Each one's whole public file, so it says nothing about which app you look up."),
        fact("The IDs of the apps on screen", "To Apple, to show their icons. Apple's App Store badge is asked for too, with nothing else."),
        fact("A name you search for", "To Apple's App Store search, when you ask Siri or Shortcuts about an app the directories don't have, or tap “Look in the App Store” when adding what you see."),
        fact("Names from your screenshots", "To Apple's App Store search, when you add apps from screenshots: only the names no directory has. The pictures themselves are read on this device and go nowhere."),
      ] },
      { title: "What stays on this device", facts: [
        fact("Your library and what you saw", "A report leaves only when you copy or share it."),
        fact("The apps you asked Siri about", "Their names, which Siri is given so it knows them."),
        fact("What you tell Siri in your own words", `${label} reads your sentence on this device, with Apple's on-device model where the device has one, and sends it nowhere.`),
      ] },
    ],
    link: page ? { title: "Privacy, in full", url: page } : null,
    foot: "Every request and everything kept, on the project's page.",
  };
}

/** The words around the diagnostics rows, which `diagnostics.js` writes. */
export function screenDiagnostics() {
  return {
    title: "Version and diagnostics",
    lead: "When something is off, copy this and send it with what you saw. It says which build and system this is and how fresh the directory data is. Nothing in it is about you or the apps you looked up.",
    copy: "Copy diagnostics",
    copied: "Diagnostics copied",
    foot: "Nothing is sent. Copy puts it on the clipboard, and you choose where it goes.",
  };
}

/**
 * How the app looks, as the person's own choice: which of its three icons, and whether drawings take a colour.
 * The icons' pictures are the app's own; this names them in order.
 * @param {object} [context]
 * @param {string} [context.label]  What the product calls itself in its own sentences.
 */
export function screenAppearance(context = {}) {
  const label = context.label ?? "Foldfinch";
  return {
    title: "Appearance",
    icons: {
      title: "App icon",
      choices: [{ id: "night", name: "Night" }, { id: "gold", name: "Gold" }, { id: "paper", name: "Paper" }],
      foot: `Night is the one ${label} comes with. iOS confirms a change once.`,
      failed: "Couldn't change the icon. Try again.",
    },
    colours: {
      title: "Answer colours",
      choices: [
        { id: "light", name: "Light", line: "The drawing takes a colour. Words stay in ink." },
        { id: "none", name: "None", line: "Drawings and words in ink." },
      ],
      // One drawing of each colour, so the choice shows what it changes right where it is made.
      shown: ["duo-specific", "fills-display", "letterboxed", "partial"].map((kind) => ({ kind, word: PRESENTATION_WORDS[kind].word })),
      foot: "Colour is extra. The drawing and the word always say it too.",
    },
  };
}

/**
 * How to set up one way in from outside the app: Siri and Shortcuts, the Share Sheet, or Safari.
 * A guide is sections of numbered steps, things to say, or actions a shortcut can use. A step or a
 * section may carry an action the app can take itself: `store` opens the App Store at `url`, `settings`
 * opens Safari's extensions, `shortcuts` opens the Shortcuts app, and `guide` opens the guide named by `opens`.
 * Where the system will not go there, `fallback` says the way.
 * @param {"siri" | "share" | "safari"} which
 * @param {object} [context]
 * @param {string} [context.label]  What the product calls itself in its own sentences.
 * @param {{ share?: boolean, safari?: boolean }} [context.built]  Which parts outside the app this build carries.
 * @param {{ id: number, name?: string | null, storefront?: string | null } | null} [context.app]  An app to try the Share Sheet on.
 * @returns {object | null}
 */
export function screenGuide(which, context = {}) {
  const label = context.label ?? "Foldfinch";
  const built = context.built ?? {};
  /** @param {string} title @param {string | null} [hint] @param {object | null} [action] */
  const step = (title, hint = null, action = null) => ({ title, hint, action });
  /** @param {string | null} title @param {"steps" | "say" | "uses"} kind @param {object[]} items @param {string | null} [foot] @param {object | null} [action] */
  const section = (title, kind, items, foot = null, action = null) => ({ title, kind, items, foot, action });
  const soon = (/** @type {"share" | "safari"} */ part) => (built[part] ? null
    : `This build doesn't have it yet. Here's how ${part === "safari" ? "you'll turn it on" : "it will work"}.`);
  if (which === "share") {
    const app = context.app ?? null;
    return {
      title: "Share Sheet", lead: "Check an app without leaving the App Store.", soon: soon("share"), warning: null,
      sections: [section(null, "steps", [
        step("Open an app in the App Store", null, app ? { kind: "store", title: `Open ${appName(app)}`, url: storeUrl(app) } : null),
        step("Tap Share"),
        step("Tap Check Duo compatibility", "Not in the list? Scroll to the end, tap Edit Actions and add it."),
      ], "There's nothing to switch on in Settings for this one. The answer opens over the App Store. Done, or a swipe down, takes you back.")],
    };
  }
  if (which === "safari") {
    return {
      title: "Safari", lead: "The Duo answer on an app's App Store page, where Safari shows that page.", soon: soon("safari"),
      // Seen on a Duo on 10 December 2026: App Store links open the App Store app. Safari has no page there.
      warning: {
        text: "On an iPhone, the Duo included, this does nothing by default. App Store links open the App Store app, so Safari has no page to put the answer on. Check from the App Store instead.",
        action: { kind: "guide", title: "Show me how", opens: "share" },
      },
      sections: [section("On an iPad", "steps", [
        step("Open Safari's extensions", "Or go to Settings, Apps, Safari, Extensions.", { kind: "settings", title: "Open Settings", fallback: "Settings, then Apps, Safari, Extensions" }),
        step(`Tap ${label} and turn it on`),
        step("Allow it on apps.apple.com", "That's the only site it asks for."),
        step("Open an app's App Store page in Safari", "The answer sits under the app's name."),
      ])],
    };
  }
  if (which === "siri") {
    /** @param {string} words @param {string} does */
    const say = (words, does) => ({ title: `“${words}”`, line: does });
    /** @param {string} title @param {string} line */
    const use = (title, line) => ({ title, line });
    return {
      title: "Siri and Shortcuts", lead: "Check an app, or keep what you see, from wherever you are. Nothing to switch on.", soon: null, warning: null,
      sections: [
        section("Say it", "say", [
          say(`Report an app in ${label}`, "Says what the sources know, asks what you see, and keeps your answer as yours."),
          say(`Check an app with ${label}`, "Says what the sources know, and stops there."),
          say(`Report Netflix in ${label}`, "One sentence, for an app Siri already knows by name: one you kept or asked about, or one of the best-listed."),
        ], `For any other app, Siri asks which one. Say its name. After that it knows the app, and one sentence works. ${label} can't see which app you have open; iOS doesn't tell it.`),
        section("On the Action button", "steps", [step("Open Settings, then Action Button"), step("Swipe to Shortcut"), step(`Choose ${label}, then Report an App`)]),
        section("In Control Center", "steps", [
          step("Open Control Center and hold an empty spot"), step("Tap Add a Control, then Shortcut"),
          step("Choose Report an App", "It's the Shortcuts app's own control, running our action."),
        ]),
        section("In your own shortcuts", "uses", [
          use("Check Duo Compatibility", "Gives back the answer, with parts a shortcut can branch on: Tested on a Duo, Sources Disagree, the App Store link."),
          use("Report How an App Runs", "Gives back your report as text, ready for Copy, Notes or a message."),
        ], "Both take an app's name, its App Store link or its ID, so a shortcut can hand over an exact app.", { kind: "shortcuts", title: "Open Shortcuts", fallback: "Open the Shortcuts app" }),
      ],
    };
  }
  return null;
}

// The Library: the apps a person has, and what they saw themselves.

const BY_NAME = new Intl.Collator("en", { sensitivity: "base", numeric: true });
/** @param {number} value @param {string} [one] */
const countOf = (value, one = "app") => `${count(value)} ${value === 1 ? one : `${one}s`}`;

/**
 * The Library: every app the person keeps, with what the sources say about each and what the person
 * saw, or the list of what they saw. Each part's words come with it; the part not on show is null.
 *
 * An app's row is read from the files that are in now: while a directory is still loading, "nothing
 * known" is not a finding yet, and the row says it is checking.
 *
 * @param {Library} library
 * @param {object} [context]
 * @param {number[]} [context.saved]  The App Store IDs the person keeps.
 * @param {Record<string, { name?: string | null, developer?: string | null, storefront?: string | null }>} [context.known]
 *   Names for apps no directory lists, by App Store ID.
 * @param {unknown[]} [context.seen]  What the person saw, as stored. Read here like any other input.
 * @param {Status} [context.status]
 * @param {string | null} [context.filter]  `tested`, one of FILTERS, or `nothing`.
 * @param {"apps" | "seen"} [context.part]
 * @param {Adding | null} [context.adding]  A lookup from screenshots the person began, still going or waiting to be added.
 */
export function screenLibrary(library, context = {}) {
  const status = context.status ?? {};
  const known = context.known ?? {};
  const seen = readSeenList(context.seen);
  const part = context.part === "seen" ? "seen" : "apps";
  const feeds = PROVIDERS.filter((provider) => provider.feed);
  const appOfId = (/** @type {number} */ id) => appOf(library, id, known[id] ?? seen.find((item) => item.appId === id) ?? {});
  /** @param {App} app */
  const readingOf = (app) => {
    const shown = app.observations.filter((item) => at(status, item.provider) === "ok");
    return { shown, reading: shown.length === app.observations.length ? app.reading : readApp(shown) };
  };
  const head = {
    title: "Library",
    lead: "Your apps, and how each runs on iPhone Duo.",
    parts: [{ id: "apps", label: "Apps" }, { id: "seen", label: "What I've seen" }],
    part,
  };
  if (part === "seen") {
    return {
      ...head, apps: null,
      seen: {
        title: "What I've seen",
        add: "Add what you see of an app",
        empty: seen.length ? null : "Nothing yet. Tap the plus to keep what you see of an app on your Duo. It stays on this device as yours.",
        rows: seen.map((item) => {
          const app = appOfId(item.appId);
          return { id: item.id, appId: item.appId, name: appName(app), letter: letterOf(app.name), saw: item.saw, drawn: seenKind(item.saw),
            line: `${sightingById(item.saw)?.word ?? item.saw} · ${seenOn(item)}`, note: item.note };
        }),
        foot: seen.length ? "Your own, not a directory's. Open one to see your report, or to remove it." : null,
      },
    };
  }

  const ids = [...new Set((context.saved ?? []).filter((id) => Number.isInteger(id) && id > 0))];
  const mine = ids.map(appOfId).sort((a, b) => BY_NAME.compare(appName(a), appName(b)) || a.id - b.id);
  const add = { shots: "Add from screenshots", byName: "Add one by name" };
  // A lookup from screenshots that is still going, or waits to be added, is one tap away.
  const adding = context.adding?.review?.stage === "review" ? context.adding : null;
  const going = adding ? { title: "Adding apps from screenshots", line: lookupLine(adding, new Set(ids)) } : null;
  if (!mine.length) {
    return {
      ...head, seen: null,
      apps: { add, going, empty: { title: "No apps here yet", line: "Add the apps you have, and see how each one runs on your Duo.", kept: "Kept on this device." },
        truth: null, open: null, filters: [], filter: null, sections: [], nothing: null },
    };
  }

  const settled = feeds.every((provider) => at(status, provider.id) === "ok");
  const checking = feeds.some((provider) => at(status, provider.id) === "pending");
  const failed = feeds.some((provider) => at(status, provider.id) === "failed");
  const readings = new Map(mine.map((app) => [app.id, readingOf(app)]));
  /** @type {Record<string, number>} */ const counts = { tested: 0 };
  for (const { reading } of readings.values()) {
    counts[reading.kind] = (counts[reading.kind] ?? 0) + 1;
    if (reading.tested) counts.tested += 1;
  }
  const open = settled ? counts.nothing ?? 0 : 0;
  let filter = typeof context.filter === "string" ? context.filter : null;
  if (filter && !(filter === "nothing" ? open : counts[filter])) filter = null;

  /** @param {App} app */
  const rowOf = (app) => {
    const { shown, reading } = /** @type {{ shown: Observation[], reading: any }} */ (readings.get(app.id));
    const state = shown.length ? null : checking ? "checking" : failed ? "unreached" : null;
    const sub = reading.kind === "disagree" ? `${reading.sides.length} sources`
      : reading.lead && reading.lead.basis !== "none" ? BASIS_WORDS[reading.lead.basis].short : "";
    const saw = seen.find((item) => item.appId === app.id);
    return {
      id: app.id, name: appName(app), developer: app.developer ?? null, letter: letterOf(app.name), kind: reading.kind, tested: reading.tested, sub,
      // While nothing can be shown of it, the row says why instead of an answer.
      state: state === "checking" ? "Checking" : state === "unreached" ? "Couldn't check" : null,
      saw: saw ? `You saw: ${sightingById(saw.saw)?.word ?? saw.saw}` : null,
    };
  };

  const filters = [{ id: /** @type {string | null} */ (null), label: "All", count: count(mine.length) }];
  for (const id of [...FILTERS, "nothing"]) {
    const many = id === "nothing" ? open : counts[id] ?? 0;
    if (many) filters.push({ id, label: id === "tested" ? "Tested on a Duo" : PRESENTATION_WORDS[id].word, count: count(many) });
  }
  const shown = !filter ? mine
    : mine.filter((app) => filter === "tested" ? readings.get(app.id)?.reading.tested : readings.get(app.id)?.reading.kind === filter);
  const word = filter === "tested" ? "Tested on a Duo" : filter ? PRESENTATION_WORDS[filter].word : "Your apps";
  // Apple's own apps are kept like any other, in a section of their own.
  const others = shown.filter((app) => !byApple(app)), apple = shown.filter((app) => byApple(app));
  const sections = [];
  if (others.length || !apple.length) sections.push({ title: `${word}, A to Z`, rows: others.map(rowOf) });
  if (apple.length) sections.push({ title: "Apple's own", rows: apple.map(rowOf) });

  return {
    ...head, seen: null,
    apps: {
      add, going, empty: null,
      truth: { count: countOf(mine.length), tested: `${count(counts.tested)} tested on a real Duo.`, line: "What the directories say about each. Kept on this device." },
      // What the library offers for an app no directory has: the person has it, so they can be the first.
      open: open && filter !== "nothing" ? {
        title: `No directory has ${open === 1 ? "one of your apps" : `${count(open)} of your apps`} yet`,
        line: open === 1 ? "You have it, so you can be the first to say how it runs." : "You have them, so you can be the first to say how they run.",
      } : null,
      filters, filter, sections,
      nothing: filter === "nothing" ? "Open one on your Duo, unfold it, and keep what you see. From there you can take it to a community." : null,
    },
  };
}

/**
 * "Which app?": the sheet that finds the app for something the person saw, or for the Library. It
 * searches the directories on this device, or reads an App Store link. Apple's App Store search is
 * offered for a name no directory has, and is asked only when the person asks: it is the one step here
 * that sends what was typed anywhere.
 *
 * @param {Library} library
 * @param {string} typed
 * @param {object} [context]
 * @param {boolean} [context.canAsk]  Whether this device can ask Apple's search.
 * @param {{ query: string, apps: { id: number, name: string, developer?: string | null }[] | null, failed?: boolean } | null} [context.store]
 *   What Apple's search answered, and for which words; `apps` is null while it is being asked.
 * @param {"seen" | "library"} [context.for]
 */
export function screenPick(library, typed, context = {}) {
  const query = typeof typed === "string" ? typed.trim().slice(0, 300) : "";
  const listing = findAppStoreListing(query);
  /** @type {{ id: number, name: string, sub: string, named: string | null, developer: string | null }[]} */ const rows = [];
  if (listing) {
    const app = library.apps.get(listing.appId);
    const named = app ? null : nameFromLink(query);
    rows.push({ id: listing.appId, name: app ? appName(app) : named ?? `App Store ID ${listing.appId}`, sub: `From your link · App Store ID ${listing.appId}`, named, developer: app?.developer ?? null });
  } else if (query) {
    for (const app of searchApps(library.listed, query).slice(0, 6)) {
      rows.push({ id: app.id, name: appName(app), sub: app.developer ?? `App Store ID ${app.id}`, named: null, developer: app.developer });
    }
  }
  /** @type {object | null} */ let store = null;
  if (!listing && query.length >= 3) {
    const asked = context.store && context.store.query === query ? context.store : null;
    if (!context.canAsk) {
      store = { hint: "Not listed? Paste its App Store link.", ask: null, asking: null, cap: null, title: null, rows: [], empty: null };
    } else if (asked?.apps) {
      const others = asked.apps.filter((app) => !library.apps.has(app.id) && Number.isSafeInteger(app.id) && app.id > 0);
      store = {
        hint: null, ask: null, asking: null, cap: null, title: "From the App Store",
        rows: others.map((app) => ({ id: app.id, name: String(app.name).slice(0, 120), sub: app.developer ?? `App Store ID ${app.id}`, named: String(app.name).slice(0, 120), developer: app.developer ?? null })),
        empty: others.length ? null : asked.failed ? "Couldn't ask the App Store just now. Try again, or paste the app's link." : "The App Store has no other app by that name here. Try its App Store link.",
      };
    } else {
      store = {
        hint: null, ask: `Look for “${query.slice(0, 40)}” in the App Store`, asking: asked ? "Asking the App Store" : null,
        cap: "For an app no directory lists. This sends the name to Apple, and nothing else.", title: null, rows: [], empty: null,
      };
    }
  }
  return {
    title: "Which app?",
    label: context.for === "library" ? "Add an app to your library" : "Add what you see of an app",
    placeholder: "App name or App Store link",
    section: rows.length ? listing ? "From your link" : "In the directories" : null,
    rows,
    line: rows.length ? null : query ? "Not in the directories." : "Type the app's name, or paste its App Store link.",
    store,
  };
}

/**
 * What the person saw of one app, as theirs, for the foot of its answer; and the words of the sheets
 * that keep it: "What do you see?" and their note.
 *
 * @param {Library} library
 * @param {number} id
 * @param {object} [context]
 * @param {unknown[]} [context.seen]  What the person saw, as stored.
 * @param {string | null} [context.name]  The app's name where no directory lists it.
 */
export function screenSeen(library, id, context = {}) {
  const seen = readSeenList(context.seen).filter((item) => item.appId === id);
  const app = appOf(library, id, { name: context.name ?? seen[0]?.name ?? null });
  const name = appName(app);
  const wordOf = (/** @type {string} */ saw) => sightingById(saw)?.word ?? saw;
  return {
    title: "What you saw",
    yours: "Yours",
    items: seen.map((item) => ({
      id: item.id, saw: item.saw, drawn: seenKind(item.saw), word: wordOf(item.saw), note: item.note,
      line: [seenOn(item), item.system].filter(Boolean).join(" · "),
      report: "Your report", edit: item.note ? "Edit note" : "Add a note", remove: "Remove", removed: "Removed",
      noteSheet: {
        title: "Your note", lead: `${name}: ${wordOf(item.saw)}.`, placeholder: "What works, and what doesn't", keep: "Keep", most: NOTE_MAX,
        cap: "Your own words. They go into your report when you copy it.", kept: "Note kept", cleared: "Note removed",
      },
    })),
    empty: seen.length ? null : { title: "Seen it on your Duo?", line: "Keep what you see. It stays on this device as yours, until you report it yourself." },
    add: seen.length ? "Add another" : "Add what you see",
    sheet: {
      title: "What do you see?", label: `What do you see in ${name}?`, lead: `${name}, on your Duo, unfolded.`,
      choices: SIGHTINGS.map((sighting) => ({ id: sighting.id, drawn: seenKind(sighting.id), word: sighting.word, gloss: sighting.gloss })),
      placeholder: "Add a note, if you like", most: NOTE_MAX, keep: "Keep", cap: "Kept on this device as yours. Nothing is sent.", kept: "Kept as yours",
    },
  };
}

/**
 * "Your report": one kept observation written for one community, as text for their form or as JSON.
 * It shows exactly what would leave the device; nothing here sends it.
 *
 * @param {Library} library
 * @param {string} seenId
 * @param {object} [context]
 * @param {unknown[]} [context.seen]  What the person saw, as stored.
 * @param {string | null} [context.source]  The community it is written for; the first one where owners report, by default.
 * @param {"text" | "json"} [context.form]
 * @param {string | null} [context.defaultSite]
 * @param {{ name: string, version?: string | null, build?: string | null } | null} [context.client]
 */
export function screenMyReport(library, seenId, context = {}) {
  const seen = readSeenList(context.seen).find((item) => item.id === seenId);
  if (!seen) return null;
  const order = PROVIDERS.filter((provider) => provider.reportUrl)
    .sort((x, y) => Number(y.id === context.defaultSite) - Number(x.id === context.defaultSite) || Number(y.ownerReports) - Number(x.ownerReports));
  const provider = order.find((item) => item.id === context.source) ?? order[0];
  const app = library.apps.get(seen.appId);
  const listing = app?.observations.find((item) => item.provider === provider.id)?.recordUrl ?? null;
  const made = report(seen, { source: provider.id, listing, client: context.client ?? null });
  const json = context.form === "json";
  const term = made.source?.term;
  const linkOf = (/** @type {string | null | undefined} */ url) => typeof url === "string" && /^https?:\/\//i.test(url) ? url : null;
  return {
    title: "Your report",
    label: `Your report on ${appName(app ?? appOf(library, seen.appId, { name: seen.name }))}`,
    lead: "Nothing is sent. You take it to a community yourself, and this is all they would get.",
    sources: order.map((item) => ({ id: item.id, name: item.name })),
    source: provider.id,
    forms: [{ id: "text", label: "Text" }, { id: "json", label: "JSON" }],
    form: json ? "json" : "text",
    what: `What ${provider.name} would get`,
    text: json ? reportJson(made) : reportLines(made),
    textLabel: json ? "Your report as JSON" : "Your report as text",
    file: json ? `report-${made.app.appStoreId}.json` : null,
    words: term?.value ? `${provider.name} calls this “${term.value}”, so your report says so in their word too.`
      : term ? `${provider.name} has no word of its own for this, so your report keeps yours.`
      : `${provider.name} publishes no list of words for this, so your report keeps yours.`,
    copy: "Copy", copied: json ? "JSON copied" : "Report copied", share: "Share",
    take: {
      title: `Take it to ${provider.name}`, name: provider.name, isDefault: context.defaultSite === provider.id ? "Your default" : null,
      how: provider.reportHow, open: "Copy and open their form", url: linkOf(provider.reportUrl),
      listing: linkOf(listing), listingLabel: "Their listing",
      makeDefault: provider.ownerReports && context.defaultSite !== provider.id ? "Make my default" : null,
    },
    foot: "Their form opens in your browser. You paste your report and send it there yourself.",
  };
}

/** Apple lets an app ask about twenty names a minute. Fewer are asked, to stay under it. */
const STORE_PER_MINUTE = 18;

/**
 * A lookup from screenshots as the app keeps it: the review it belongs to, and how it last said it was going.
 * @typedef {{ review: Extract<import("./shots.js").Shots, { stage: "review" }>, running?: boolean, problem?: string | null, retryAt?: number | null }} Adding
 */

/** The count of a review's names, from the review as the app keeps it. @param {Adding} adding */
const tallyOfAdding = (adding) => lookupTally({ ...adding.review, stored: new Map(adding.review.stored) }, adding);

/** The lookup in one line, for the Library and the screen after adding. @param {Adding} adding @param {Set<number>} saved */
function lookupLine(adding, saved) {
  const tally = tallyOfAdding(adding);
  if (tally.running) return `Asking the App Store · ${count(tally.asked)} of ${count(tally.total)}`;
  const chosen = chosenOf(reviewOf(adding.review), saved).length;
  return chosen ? `${countOf(chosen)} ready to add` : "Nothing found to add yet";
}

/**
 * How far the App Store is: what it found, what needs a look, what it does not have and what still waits,
 * as one bar and in words, and how long the rest takes. A time of day is the app's to write, in the
 * person's own format: `{clock}` stands for the time at `at`, milliseconds since 1970.
 * @param {ReturnType<typeof lookupTally>} tally @param {number} now  Milliseconds since 1970.
 */
function lookupProgress(tally, now) {
  const waiting = tally.total - tally.asked;
  // A minute's worth is asked at once, and the rest waits for the minutes after it.
  const minutes = waiting > 0 ? Math.floor((waiting - 1) / STORE_PER_MINUTE) : 0;
  const time = !tally.running || !waiting ? null
    : tally.problem === "wait" && tally.retryAt ? { words: "The App Store asked to wait. Asking again at {clock}.", at: tally.retryAt }
      : tally.problem === "unreachable" && tally.retryAt ? { words: "Couldn't reach the App Store. Trying again at {clock}.", at: tally.retryAt }
        : minutes > 1 ? { words: `About ${minutes} minutes to go, done around {clock}.`, at: now + minutes * 60_000 }
          : minutes === 1 ? { words: "About a minute to go, done around {clock}.", at: now + 60_000 } : { words: "Under a minute to go.", at: null };
  const key = [
    { kind: "found", count: tally.found, words: "found" }, { kind: "check", count: tally.check, words: "to check" },
    { kind: "none", count: tally.none, words: "not found" }, { kind: "waiting", count: waiting, words: "waiting" },
  ].filter((part) => part.count > 0).map((part) => ({ kind: part.kind, count: part.count, words: `${count(part.count)} ${part.words}` }));
  return { label: "Names looked up in the App Store", total: tally.total, asked: tally.asked, key, time };
}

/**
 * What happened while the person was away, said once when they are back.
 * @param {{ closed?: boolean, more?: number } | null | undefined} away  `closed`: the app was ended while it
 *   was asking, and went on; `more`: how many names were looked up meanwhile.
 * @param {boolean} running @param {string} label
 */
function awayNote(away, running, label) {
  if (!away) return null;
  const more = Number.isInteger(away.more) ? Number(away.more) : 0;
  return away.closed === true ? `${label} was closed while it was asking. It went on from where it stopped, and nothing found was lost.`
    : more > 0 ? `While you were away, ${countOf(more, "more name")} ${more === 1 ? "was" : "were"} looked up.`
      : running ? "It kept asking while you were away." : "It finished while you were away.";
}
/** "A, B and C". @param {string[]} items */
const listOf = (items) => items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
/** @param {string} title @param {string} line */
const fact = (title, line) => ({ title, line });

/**
 * Adding apps from screenshots, at whichever stage it stands: the steps to take the screenshots, reading
 * them, asking Apple for the names no directory has, what was found, and what was added. Every word
 * the screen says, with what each control does; the pictures and Apple's answers are the app's.
 *
 * @param {Library} library
 * @param {import("./shots.js").Shots | null} shots
 * @param {object} [context]
 * @param {number[]} [context.saved]  The person's library.
 * @param {Record<string, string>} [context.status]
 * @param {boolean} [context.reading]  The pictures are being read.
 * @param {"asking" | "made" | null} [context.show]  How far asking Apple is, rather than the state; "made"
 *   for a photograph, with the made-up counts of a long list.
 * @param {Adding | null} [context.adding]  The lookup the person began, until its apps are added or they start over.
 * @param {{ closed?: boolean, more?: number } | null} [context.away]  What happened while the person was away,
 *   to say once.
 * @param {number} [context.now]  Milliseconds since 1970.
 * @param {string} [context.label]
 */
export function screenShots(library, shots, context = {}) {
  const label = context.label ?? "Foldfinch";
  const saved = new Set((context.saved ?? []).filter((id) => Number.isInteger(id) && id > 0));
  const none = { steps: null, reading: null, asking: null, blank: null, review: null, done: null };

  if (context.reading) return { ...none, stage: "reading", reading: { title: "Reading your screenshots", line: "On this device. The pictures go nowhere." } };

  const now = Number.isFinite(context.now) ? Number(context.now) : Date.now();
  const adding = context.adding?.review?.stage === "review" ? context.adding : null;

  if (context.show === "made" || (context.show === "asking" && adding)) {
    const tally = context.show === "made" || !adding ? MADE_UP_TALLY : tallyOfAdding(adding);
    return {
      ...none, stage: "asking",
      asking: {
        title: "Looking up names",
        lead: `${countOf(tally.names, "name")} from ${countOf(tally.screenshots, "screenshot")}.`,
        away: awayNote(context.away, tally.running, label),
        rows: [
          { title: "Found by the directories", line: "On this device. Nothing was asked for these.", count: count(tally.directories) },
          ...(tally.had ? [{ title: "Already in your library", line: "Left out.", count: count(tally.had) }] : []),
          { title: "Asked of the App Store", line: "No directory has these names. Only they leave the device.", count: count(tally.total) },
        ],
        section: `The App Store · ${count(tally.asked)} of ${count(tally.total)}`,
        status: tally.problem ? "Waiting for the App Store" : "Asking, one name after the other",
        progress: lookupProgress(tally, now),
        pace: tally.total > STORE_PER_MINUTE ? "Apple lets an app ask about twenty names a minute, so a long list takes a while." : null,
        facts: [
          fact("You can leave", `${label} keeps asking while you're elsewhere, and the system shows how far it is.`),
          fact(`If ${label} is closed`, `It goes on from where it stopped the next time you open ${label}. Nothing found so far is lost.`),
        ],
        show: "Show what's found so far", stop: "Stop asking",
        foot: "What's found so far shows while it keeps asking.",
      },
    };
  }

  if (shots?.stage === "blank") {
    return {
      ...none, stage: "blank",
      blank: {
        title: "No app names found",
        lead: `${label} looks for a list of app names, and these pictures gave it none.`,
        facts: [fact("The list in Settings reads best", "It shows each app's name, one to a line."), fact("Whole screenshots", "Not cropped, not zoomed, nothing drawn over the names.")],
        choose: "Choose other screenshots", steps: "Show me the steps",
      },
    };
  }

  if (shots?.stage === "done") {
    const tally = adding ? tallyOfAdding(adding) : null;
    const feeds = PROVIDERS.filter((provider) => provider.feed);
    const settled = feeds.every((provider) => at(context.status, provider.id) === "ok");
    // Of the apps just added, the ones no directory has. Counted only once every directory has answered.
    const open = settled ? shots.added.filter((app) => {
      const listed = library.apps.get(app.id);
      return !listed || listed.reading.kind === "nothing";
    }).length : 0;
    return {
      ...none, stage: "done",
      done: {
        title: `${countOf(shots.added.length)} added`,
        lead: `Your library has ${countOf(saved.size)} now.`,
        // Added while the App Store was still being asked: the rest goes on, and waits there when it is found.
        going: adding && tally ? {
          running: tally.running,
          title: tally.running ? `Still asking the App Store · ${count(tally.asked)} of ${count(tally.total)}` : "Done asking the App Store",
          line: tally.running ? "What it finds waits for you, to add too." : `${lookupLine(adding, saved)}.`,
          show: "Show what's found so far",
        } : null,
        open: open ? { title: `No directory has ${open === 1 ? "one of them" : `${count(open)} of them`} yet`,
          line: open === 1 ? "You have it, so you can be the first to say how it runs." : "You have them, so you can be the first to say how they run." } : null,
        fact: fact("The screenshots", `You can delete them from Photos now. ${label} kept the apps, not the pictures.`),
        show: "Show my library", more: "Add more screenshots",
      },
    };
  }

  if (shots?.stage === "review") {
    // While the App Store is still being asked, how far it is comes first. What it finds comes in below.
    const tally = adding?.running ? tallyOfAdding({ ...adding, review: shots }) : null;
    return {
      ...none, stage: "review",
      review: {
        ...reviewWords(shots, saved, Boolean(tally)),
        away: awayNote(context.away, Boolean(tally), label),
        going: tally ? {
          title: `Still asking the App Store · ${count(tally.asked)} of ${count(tally.total)}`,
          progress: lookupProgress(tally, now),
          line: `What it finds comes in below. You can add what's here now, or leave ${label}: it keeps asking.`,
          stop: "Stop asking",
        } : null,
      },
    };
  }

  return {
    ...none, stage: "steps",
    steps: {
      title: "From screenshots",
      lead: `Add the apps you have in one go. ${label} reads their names from screenshots of your list of apps.`,
      section: "The list in Settings",
      items: [
        { title: "Open your list of apps", action: "settings", button: "Open Settings",
          hints: [`Settings opens on ${label}'s own page. Go back one step, and you are at the list of all your apps.`, "Or open Settings yourself and tap Apps."] },
        { title: "Screenshot the whole list", action: null, button: null, hints: ["Take one, scroll on, take the next, to the end. Let them overlap a little."] },
        { title: "Come back and choose them", action: "choose", button: "Choose screenshots",
          hints: [`${label} sees only the pictures you choose. Names no directory knows are looked up in the App Store.`] },
      ],
      cap: "The list in your App Library works too. It also has apps that aren't downloaded right now.",
      know: "Good to know first",
      facts: [
        fact("The pictures are read on this device", `They go nowhere, and ${label} doesn't keep them.`),
        fact("What goes to Apple", "Only the names no directory has, to find the app. Not the pictures, and not the rest of your list."),
      ],
      settingsFallback: "Open Settings, then Apps",
    },
  };
}

/**
 * What was found, before anything is added: every app, ticked; the names that were not certain, with
 * the app chosen for each marked as a guess until the person taps one; and what was not found.
 * @param {Extract<import("./shots.js").Shots, { stage: "review" }>} shots @param {Set<number>} saved
 * @param {boolean} [asking]  The App Store is still being asked: the names it has not answered yet are on their way, not waiting.
 */
function reviewWords(shots, saved, asking = false) {
  const review = reviewOf(shots);
  const blank = shots.per.filter((picture) => picture.names === 0).length;
  const read = shots.per.length - blank;
  /** @param {string} name @param {string} kind */
  const answered = (name, kind) => (review.stored.get(name)?.kind ?? "waiting") === kind;
  /** @param {{ id: number, name: string | null, developer: string | null }} app @param {string | null} [sub] */
  const tick = (app, sub = null) => ({ id: app.id, name: app.name ?? `App Store ID ${app.id}`, sub: sub ?? app.developer ?? `App Store ID ${app.id}`, on: !review.off.has(app.id) });

  const waiting = asking ? [] : lookedUp(shots.placed).filter((name) => answered(name, "waiting"));
  /** @type {Record<string, [string, string]>} */
  const WHY = {
    failed: ["Couldn't reach the App Store. No directory has these names, so they wait.", "Try again"],
    refused: ["The App Store asked to wait. No directory has these names, so they wait. Try again in a few minutes.", "Try again"],
    stopped: ["Not asked yet. No directory has these names.", "Look up the rest"],
  };
  const [why, again] = WHY[shots.store] ?? WHY.failed;

  const ready = readyOf(review, saved);
  const others = ready.filter(({ app }) => !byApple(app)), apple = ready.filter(({ app }) => byApple(app));
  /** @param {typeof ready} rows */
  const ticks = (rows) => rows.map(({ app, listed }) => tick(app, listed ? null : [app.developer, "No directory has it yet"].filter(Boolean).join(" · ")));
  const noPage = shots.placed.builtIn.filter((name) => answered(name, "none"));
  const missing = shots.placed.unplaced.filter((name) => answered(name, "none"));
  const chosen = chosenOf(review, saved);
  const unsure = unsureOf(review, saved);

  return {
    title: "Found in your screenshots",
    lead: `${countOf(shots.names, "name")} from ${blank ? `${count(read)} of ${count(shots.per.length)} screenshots` : countOf(shots.per.length, "screenshot")}.`,
    pictures: shots.per.map((picture) => ({ id: picture.id, names: picture.names, under: picture.names ? count(picture.names) : "None" })),
    unread: blank ? {
      line: `${blank === 1 ? "One screenshot" : `${count(blank)} screenshots`} gave no names. ${blank === 1 ? "It" : "They"} may be blurred or cut off. Take ${blank === 1 ? "it" : "them"} again and add ${blank === 1 ? "it" : "them"}.`,
      add: "Add screenshots",
    } : null,
    // Apple could not be asked, or not for every name: those names wait, and say so first. They can be most of the list.
    waiting: waiting.length ? {
      title: `Not looked up yet · ${count(waiting.length)}`,
      line: shots.store === "absent" ? "No directory has these names. Add one by its App Store link, with “Add one by name”." : why,
      again: shots.store === "absent" ? null : again,
      stopped: shots.store === "stopped",
      names: waiting,
    } : null,
    // What needs a look comes next: a real list is long, and these would sit far below it.
    check: unsure.length ? {
      title: `Check ${unsure.length === 1 ? "this one" : "these"} · ${count(unsure.length)}`,
      items: unsure.map((item) => ({
        name: item.name,
        quoted: `“${item.name}${item.cut ? "…" : ""}”`,
        says: !item.pick ? "Nothing fits well. Pick one, or leave it out."
          : item.cut ? "Cut short in the picture. This is the closest."
            : item.apps.length === 1 ? "Not called exactly that. Probably this one."
              : "More than one app fits. This is the closest.",
        label: `Which app is “${item.name}”?`,
        options: [
          ...item.apps.map((app) => ({ id: app.id, title: app.name ?? `App Store ID ${app.id}`, sub: app.developer ?? `App Store ID ${app.id}`, on: item.chosen === app.id, guess: item.untouched && item.chosen === app.id })),
          { id: null, title: "Leave it out", sub: null, on: item.chosen === null, guess: false },
        ],
      })),
      guess: "A guess. Tap to keep it.",
    } : null,
    found: others.length ? { title: `Found · ${count(others.length)}`, rows: ticks(others) } : null,
    // Apple's own apps run better or worse on the Duo like any other. They are added the same way, in a section of their own.
    apple: apple.length || noPage.length ? {
      title: `Apple's own${apple.length ? ` · ${count(apple.length)}` : ""}`,
      rows: ticks(apple),
      foot: noPage.length ? `${listOf(noPage)} ${noPage.length === 1 ? "has" : "have"} no page in the App Store, so no directory can list ${noPage.length === 1 ? "it" : "them"}. Left out.` : null,
    } : null,
    missing: missing.length ? {
      title: `Not found · ${count(missing.length)}`,
      names: missing,
      line: `No directory has ${missing.length === 1 ? "it" : "them"}, and neither does the App Store under that name. If ${missing.length === 1 ? "it's an app" : "one is an app"}, add it by its App Store link.`,
    } : null,
    had: shots.placed.had.length ? { title: "Left out", line: `${countOf(shots.placed.had.length)} you already have.` } : null,
    add: { label: chosen.length ? `Add ${countOf(chosen.length)}` : "Nothing to add yet", count: chosen.length },
  };
}

/**
 * First use: the ways in, above Look Up's list until the person picks something. Pasting a link is said,
 * not offered: it is what the search field does. Each other way opens its place.
 * @param {{ label?: string }} [context]
 */
export function screenFirstUse(context = {}) {
  const label = context.label ?? "Foldfinch";
  return {
    ways: [
      { id: "paste", title: "Paste an App Store link", line: "Works for any app, listed here or not.", action: null },
      { id: "shots", title: "Start with the apps you have", line: "Screenshot your list of apps and add them all at once.", action: "shots" },
      { id: "share", title: "Check from the App Store", line: "Share, then Check Duo compatibility.", action: "guide:share" },
      { id: "siri", title: "Ask from anywhere", line: `“Report an app in ${label}”, or the Action button.`, action: "guide:siri" },
      { id: "safari", title: "See it on App Store pages", line: "In Safari, on an iPad. Does nothing on the Duo by default.", action: "guide:safari" },
    ],
  };
}
