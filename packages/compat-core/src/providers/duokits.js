// @ts-check
import { hasAppList, text, webUrl } from "../observation.js";
import { parseAppStoreUrl } from "../app-store-url.js";

/** @typedef {import("../observation.js").Observation} Observation */
/** @typedef {import("../observation.js").Basis} Basis */
/** @typedef {import("../observation.js").Presentation} Presentation */

export const PROVIDER_ID = "duokits";

/**
 * DuoKits `tier` → presentation. The feed publishes each tier's meaning; see docs/providers.md.
 * `claimed` ("the listing mentions Duo support") and `pending` ("a product lead with no evidence")
 * say nothing about how the app presents, so both stay `unknown` and differ only in basis.
 * @type {Readonly<Record<string, Presentation>>}
 */
const PRESENTATION = Object.freeze({
  built: "duo-specific",
  adapted: "fills-display",
  compatible: "letterboxed",
  claimed: "unknown",
  pending: "unknown",
});

/** DuoKits' own words for how an app uses the display, and the field that holds them. */
export const DUOKITS_WORDS = Object.freeze({ field: "tier", presentation: PRESENTATION });

/** DuoKits `verified.method` → basis. @type {Record<string, Basis>} */
const METHOD = {
  "apple-announcement": "platform-editorial",
  "developer-statement": "developer-claim",
  "store-text": "store-listing",
  "directory-listing": "directory-listing",
};

/**
 * Turn the DuoKits JSON dataset into observations.
 *
 * @param {unknown} feed  The parsed body of https://duokits.com/apps.json. Untrusted.
 * @returns {import("../observation.js").ProviderSnapshot}
 * @throws {TypeError} When the payload is not a feed at all. The caller keeps its last good snapshot.
 */
export function normalizeDuoKits(feed) {
  if (!hasAppList(feed)) throw new TypeError("DuoKits feed has no `apps` list.");

  const tiers = typeof feed.tiers === "object" && feed.tiers !== null
    ? /** @type {Record<string, { label?: unknown }>} */ (feed.tiers)
    : {};

  /** @type {Observation[]} */ const observations = [];
  /** @type {import("../observation.js").RejectedRecord[]} */ const rejected = [];
  /** @type {Set<string>} */ const unrecognized = new Set();

  feed.apps.forEach((raw, index) => {
    if (typeof raw !== "object" || raw === null) return void rejected.push({ index, reason: "not an object" });
    const record = /** @type {Record<string, any>} */ (raw);

    const listing = parseAppStoreUrl(record.appStoreUrl);
    if (!listing) return void rejected.push({ index, reason: "no App Store ID" });

    const originalStatus = text(record.tier) ?? "";
    const presentation = PRESENTATION[originalStatus] ?? "unrecognized";
    if (presentation === "unrecognized") unrecognized.add(`tier:${originalStatus}`);

    const verified = typeof record.verified === "object" && record.verified !== null ? record.verified : {};
    const detail = typeof record.evidence === "object" && record.evidence !== null ? record.evidence : {};

    const method = text(verified.method) ?? "";
    /** @type {Basis} */
    let basis = METHOD[method] ?? "unrecognized";
    if (basis === "unrecognized") unrecognized.add(`method:${method}`);
    // A product lead is not evidence, whatever route it was found by.
    if (originalStatus === "pending") basis = "none";

    // Two fields can say it; an explicit true from either wins, otherwise an explicit false, otherwise unknown.
    const flags = [verified.testedOnDevice, detail.deviceTested].filter((flag) => typeof flag === "boolean");
    const deviceTested = flags.includes(true) ? true : flags.includes(false) ? false : null;
    if (deviceTested) basis = "device-test";

    const sources = [verified.sourceUrl, ...(Array.isArray(detail.sources) ? detail.sources : [])]
      .map(webUrl)
      .filter((url, position, all) => url !== null && all.indexOf(url) === position);

    observations.push({
      provider: PROVIDER_ID,
      appId: listing.appId,
      storefront: listing.storefront,
      appName: text(record.name),
      developer: text(record.developer),
      recordUrl: webUrl(record.url),
      originalStatus,
      originalLabel: text(record.tierLabel) ?? text(tiers[originalStatus]?.label),
      presentation,
      basis,
      deviceTested,
      appVersion: null,
      checkedAt: text(detail.checkedAt) ?? text(verified.date),
      summary: text(record.howItUsesTheDuo),
      evidence: sources.map((url) => ({ kind: basis, originalKind: method, url, date: text(verified.date) })),
    });
  });

  return {
    provider: PROVIDER_ID,
    providerUpdatedAt: text(feed.lastUpdated),
    license: text(feed.license),
    observations,
    rejected,
    unrecognized: [...unrecognized].sort(),
  };
}
