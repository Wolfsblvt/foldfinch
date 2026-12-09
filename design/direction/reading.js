// @ts-check
/**
 * PROPOSED, not ratified: the words people see, and how several providers' statements sit together.
 *
 * This is the design direction's proposal for the compact vocabulary and the reading policy that
 * docs/DECISIONS.md lists as open. It lives beside the rendered direction so both can be judged
 * together. Once accepted it belongs in `compat-core`, next to the observations it reads.
 *
 * Everything here is a pure function of observations. Nothing is scored, averaged or guessed.
 */

import { BASIS_STRENGTH } from "../../packages/compat-core/src/observation.js";

/** @typedef {import("../../packages/compat-core/src/observation.js").Observation} Observation */
/** @typedef {import("../../packages/compat-core/src/observation.js").Basis} Basis */
/** @typedef {import("../../packages/compat-core/src/observation.js").Presentation} Presentation */

/**
 * How the app sits on the unfolded display. `word` is the compact label; `gloss` is the one line
 * under it, said the way a person would say it. It never promises more than the source said.
 * @type {Record<string, { word: string, gloss: string }>}
 */
export const PRESENTATION_WORDS = {
  "duo-specific": {
    word: "Designed for Duo",
    gloss: "Made for the Duo. It changes when you fold and unfold, or uses the hinge or the outer display.",
  },
  "fills-display": {
    word: "Fills the display",
    gloss: "Uses the whole inner display, no bars. It may still be the phone layout, just wider.",
  },
  letterboxed: {
    word: "Letterboxed",
    gloss: "Stays phone-sized when you unfold, with bars on both sides.",
  },
  partial: {
    word: "Mixed",
    gloss: "Works in some places and not in others. The directory doesn't say where.",
  },
  mentioned: {
    word: "Support mentioned",
    gloss: "Said to support the Duo. No word yet on how it looks unfolded.",
  },
  listed: {
    word: "Listed, no details",
    gloss: "It's in a directory, but nobody has filled in how it runs.",
  },
  unrecognized: {
    word: "Unknown status",
    gloss: "The directory uses a status this version doesn't know yet. You'll see their own wording.",
  },
  nothing: {
    word: "Nothing known yet",
    gloss: "No directory has this app yet.",
  },
  disagree: {
    word: "Sources disagree",
    gloss: "The directories say different things about this one.",
  },
};

/**
 * What a statement rests on. `short` is the label; `phrase` is the sentence that follows "Not tested
 * on a Duo." in an answer. `standing` sorts every basis into one of three plain classes: someone saw
 * it on a device, someone said it, or it was worked out from data.
 * @type {Record<string, { short: string, phrase: string, standing: "seen" | "said" | "inferred" | "none" }>}
 */
export const BASIS_WORDS = {
  "device-test": { short: "Tested on a Duo", phrase: "Someone ran it on a Duo.", standing: "seen" },
  "community-report": { short: "Owner report", phrase: "Going by an owner's report.", standing: "seen" },
  "platform-editorial": { short: "Apple showcase", phrase: "Going by Apple's showcase.", standing: "said" },
  "developer-claim": { short: "Developer says", phrase: "Going by the developer.", standing: "said" },
  "store-listing": { short: "Store listing", phrase: "Going by its App Store listing.", standing: "said" },
  press: { short: "Press", phrase: "Going by press coverage.", standing: "said" },
  "build-metadata": { short: "Build data", phrase: "Going by the app's build data.", standing: "inferred" },
  "directory-listing": { short: "Another directory", phrase: "Going by another directory.", standing: "inferred" },
  none: { short: "No source given", phrase: "No source given.", standing: "none" },
  unrecognized: { short: "Unknown source", phrase: "From a kind of source this version doesn't know yet.", standing: "none" },
};

const STATED = new Set(["duo-specific", "fills-display", "letterboxed", "partial"]);

/**
 * What one observation amounts to, in the vocabulary above.
 * @param {Observation} observation
 * @returns {string} A key of PRESENTATION_WORDS.
 */
export function statementKind(observation) {
  if (STATED.has(observation.presentation)) return observation.presentation;
  if (observation.presentation === "unrecognized") return "unrecognized";
  return observation.basis === "none" ? "listed" : "mentioned";
}

/**
 * The device line. Only an explicit `true` earns the solid mark. An explicit `false` and a missing
 * value read differently, because "they said no" and "they did not say" are different facts.
 * @param {Observation} observation
 */
export function deviceLine(observation) {
  if (observation.deviceTested === true) return "Tested on a Duo";
  return observation.deviceTested === false ? "Not tested on a Duo" : "No Duo test yet";
}

/** @param {string | null} url */
function evidenceKey(url) {
  if (!url) return null;
  try {
    const { host, pathname } = new URL(url);
    return host.replace(/^www\./, "") + pathname.replace(/\/+$/, "");
  } catch {
    return null;
  }
}

/**
 * Evidence links that more than one provider cites. Two directories repeating one announcement are
 * one piece of evidence; this finds the announcement.
 * @param {Observation[]} observations
 * @returns {{ url: string, providers: string[] }[]}
 */
export function sharedEvidence(observations) {
  /** @type {Map<string, { url: string, providers: Set<string> }>} */
  const seen = new Map();
  for (const observation of observations) {
    for (const item of observation.evidence) {
      const key = evidenceKey(item.url);
      // An app's own store page is where every directory looks. Citing it is not a shared finding.
      if (!key || !item.url || key.startsWith("apps.apple.com/")) continue;
      const entry = seen.get(key) ?? { url: item.url, providers: new Set() };
      entry.providers.add(observation.provider);
      seen.set(key, entry);
    }
  }
  return [...seen.values()]
    .filter((entry) => entry.providers.size > 1)
    .map((entry) => ({ url: entry.url, providers: [...entry.providers] }));
}

/**
 * The reading for one app: the single thing shown first, derived from every provider's observation.
 *
 * - Nothing listed anywhere: `nothing`. Unknown, never broken.
 * - Statements that agree: that presentation, led by the observation with the strongest basis, then the
 *   most recent check.
 * - Statements that differ: `disagree`, with every side kept. No side is picked, whatever its basis.
 * - Only mentions or bare listings: `mentioned` or `listed`.
 *
 * @param {Observation[]} observations  Every provider's observation for one app.
 * @returns {{
 *   kind: string,
 *   lead: Observation | null,
 *   sides: { kind: string, observations: Observation[] }[],
 *   tested: boolean,
 *   shared: { url: string, providers: string[] }[],
 *   versions: (string | null)[],
 * }}
 */
export function readApp(observations) {
  const strongestFirst = [...observations].sort(
    (a, b) => Number(b.deviceTested === true) - Number(a.deviceTested === true)
      || BASIS_STRENGTH.indexOf(a.basis) - BASIS_STRENGTH.indexOf(b.basis)
      // Ties go to the more recent check, then to a fixed order, so the reading never depends on arrival order.
      || (b.checkedAt ?? "").localeCompare(a.checkedAt ?? "")
      || a.provider.localeCompare(b.provider),
  );
  const stated = strongestFirst.filter((item) => STATED.has(item.presentation));
  const shared = sharedEvidence(observations);
  const base = { tested: stated.some((item) => item.deviceTested === true), shared, versions: [] };

  if (observations.length === 0) return { ...base, kind: "nothing", lead: null, sides: [] };

  if (stated.length === 0) {
    const kinds = strongestFirst.map(statementKind);
    const kind = ["mentioned", "unrecognized", "listed"].find((candidate) => kinds.includes(candidate)) ?? "listed";
    return { ...base, kind, lead: strongestFirst[kinds.indexOf(kind)], sides: [] };
  }

  /** @type {{ kind: string, observations: Observation[] }[]} */
  const sides = [];
  for (const item of stated) {
    const side = sides.find((candidate) => candidate.kind === item.presentation);
    if (side) side.observations.push(item);
    else sides.push({ kind: item.presentation, observations: [item] });
  }

  if (sides.length === 1) return { ...base, kind: sides[0].kind, lead: stated[0], sides };
  return { ...base, kind: "disagree", lead: null, sides, versions: stated.map((item) => item.appVersion) };
}

/**
 * Where a report can go, by what the person wants to say. A correction to one source's record goes
 * to that source; an owner's own experience goes to a community that collects owner reports.
 *
 * @param {Observation[]} observations
 * @param {readonly { id: string, name: string, ownerReports: boolean, reportUrl: string | null, feed: unknown }[]} providers
 * @returns {{ intent: "tried" | "wrong" | "missing", provider: string, url: string, recordUrl: string | null }[]}
 */
export function reportRoutes(observations, providers) {
  /** @type {{ intent: "tried" | "wrong" | "missing", provider: string, url: string, recordUrl: string | null }[]} */
  const routes = [];
  for (const provider of providers) {
    if (!provider.reportUrl) continue;
    const record = observations.find((item) => item.provider === provider.id);
    if (provider.ownerReports) {
      routes.push({ intent: "tried", provider: provider.id, url: provider.reportUrl, recordUrl: null });
    } else if (record) {
      routes.push({ intent: "wrong", provider: provider.id, url: provider.reportUrl, recordUrl: record.recordUrl });
    } else if (provider.feed) {
      routes.push({ intent: "missing", provider: provider.id, url: provider.reportUrl, recordUrl: null });
    }
  }
  return routes;
}
