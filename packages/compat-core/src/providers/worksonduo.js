// @ts-check
import { BASIS_STRENGTH, hasAppList, text, webUrl } from "../observation.js";
import { parseAppStoreUrl } from "../app-store-url.js";

/** @typedef {import("../observation.js").Observation} Observation */
/** @typedef {import("../observation.js").Basis} Basis */
/** @typedef {import("../observation.js").Presentation} Presentation */

export const PROVIDER_ID = "worksonduo";

/**
 * WorksOnDuo `status` → presentation. Observed values on 2026-12-09; see docs/providers.md.
 * `optimized` is the provider's word for Duo-specific work, usually claimed by the developer.
 * @type {Readonly<Record<string, Presentation>>}
 */
const PRESENTATION = Object.freeze({
  optimized: "duo-specific",
  fullscreen: "fills-display",
  letterboxed: "letterboxed",
  partial: "partial",
  unknown: "unknown",
});

/** WorksOnDuo's own words for how an app uses the display, and the field that holds them. */
export const WORKSONDUO_WORDS = Object.freeze({ field: "status", presentation: PRESENTATION });

/** WorksOnDuo `confidence` → basis. @type {Record<string, Basis>} */
const CONFIDENCE = {
  verified: "device-test",
  apple: "platform-editorial",
  developer: "developer-claim",
  build: "build-metadata",
  none: "none",
};

/** WorksOnDuo evidence `type` → basis. @type {Record<string, Basis>} */
const EVIDENCE_KIND = {
  staff_test: "device-test",
  community_report: "community-report",
  apple_showcase: "platform-editorial",
  developer_post: "developer-claim",
  release_notes: "developer-claim",
  app_store_screenshots: "store-listing",
  build_metadata: "build-metadata",
  press: "press",
};

/**
 * Turn the WorksOnDuo JSON feed into observations.
 *
 * @param {unknown} feed  The parsed body of https://worksonduo.com/api/v1/apps.json. Untrusted.
 * @returns {import("../observation.js").ProviderSnapshot}
 * @throws {TypeError} When the payload is not a feed at all. The caller keeps its last good snapshot.
 */
export function normalizeWorksOnDuo(feed) {
  if (!hasAppList(feed)) throw new TypeError("WorksOnDuo feed has no `apps` list.");

  /** @type {Observation[]} */ const observations = [];
  /** @type {import("../observation.js").RejectedRecord[]} */ const rejected = [];
  /** @type {Set<string>} */ const unrecognized = new Set();

  feed.apps.forEach((raw, index) => {
    if (typeof raw !== "object" || raw === null) return void rejected.push({ index, reason: "not an object" });
    const record = /** @type {Record<string, unknown>} */ (raw);

    const listing = parseAppStoreUrl(/** @type {string} */ (record.appStoreUrl));
    const appId = Number.isSafeInteger(record.id) && /** @type {number} */ (record.id) > 0
      ? /** @type {number} */ (record.id)
      : listing?.appId;
    if (!appId) return void rejected.push({ index, reason: "no App Store ID" });
    if (listing && listing.appId !== appId) {
      return void rejected.push({ index, reason: "`id` and `appStoreUrl` name different apps" });
    }

    const originalStatus = text(record.status) ?? "";
    const presentation = PRESENTATION[originalStatus] ?? "unrecognized";
    if (presentation === "unrecognized") unrecognized.add(`status:${originalStatus}`);

    const evidence = (Array.isArray(record.evidence) ? record.evidence : []).flatMap((item) => {
      if (typeof item !== "object" || item === null) return [];
      const originalKind = text(item.type) ?? "";
      const kind = EVIDENCE_KIND[originalKind] ?? "unrecognized";
      if (kind === "unrecognized") unrecognized.add(`evidence:${originalKind}`);
      return [{ kind, originalKind, url: webUrl(item.url), date: text(item.date) }];
    });

    const confidence = text(record.confidence) ?? "";
    const stated = CONFIDENCE[confidence] ?? "unrecognized";
    if (stated === "unrecognized") unrecognized.add(`confidence:${confidence}`);

    observations.push({
      provider: PROVIDER_ID,
      appId,
      storefront: listing?.storefront ?? null,
      appName: text(record.name),
      developer: text(record.developer),
      recordUrl: webUrl(record.url),
      originalStatus,
      originalLabel: null,
      presentation,
      basis: stated,
      // Only a staff test is a device test here. `verified` without one stays unproven.
      deviceTested: evidence.some((item) => item.kind === "device-test") ? true : null,
      appVersion: text(record.version),
      checkedAt: text(record.lastChecked),
      summary: null,
      evidence: evidence.sort((a, b) => BASIS_STRENGTH.indexOf(a.kind) - BASIS_STRENGTH.indexOf(b.kind)),
    });
  });

  return {
    provider: PROVIDER_ID,
    providerUpdatedAt: text(feed.updated),
    license: text(feed.license),
    observations,
    rejected,
    unrecognized: [...unrecognized].sort(),
  };
}
