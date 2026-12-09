// @ts-check

/**
 * One provider's statement about one app on iPhone Duo.
 *
 * Observations are what the product stores and shows. They are never averaged into a score.
 * Three questions stay separate on purpose, because providers blur them and users should not have to:
 * how the app presents (`presentation`), what that statement rests on (`basis`), and whether anyone
 * ran it on a real device (`deviceTested`). Whatever a provider did not say stays null.
 *
 * @typedef {object} Observation
 * @property {string} provider              Provider id, e.g. "worksonduo".
 * @property {number} appId                 Numeric App Store ID.
 * @property {string | null} storefront     Storefront of the provider's App Store URL.
 * @property {string | null} appName        Name as the provider lists it. Display only, never used for matching.
 * @property {string | null} developer      Developer as the provider lists it. Display only.
 * @property {string | null} recordUrl      The provider's own page for this app: where a correction belongs.
 * @property {string} originalStatus        The provider's own status or tier, verbatim.
 * @property {string | null} originalLabel  The provider's human label for that status, when it publishes one.
 * @property {Presentation} presentation
 * @property {Basis} basis                  The strongest thing the provider says its statement rests on.
 * @property {boolean | null} deviceTested  True only when the provider says a physical Duo was used.
 * @property {string | null} appVersion     App version the statement is about.
 * @property {string | null} checkedAt      When the provider last checked this record (ISO date or date-time).
 * @property {string | null} summary        The provider's own short explanation, as plain text.
 * @property {EvidenceItem[]} evidence
 *
 * @typedef {object} EvidenceItem
 * @property {Basis} kind
 * @property {string} originalKind          The provider's own evidence type, verbatim.
 * @property {string | null} url
 * @property {string | null} date
 *
 * How the app uses the Duo's inner display:
 * - `duo-specific`   does something made for the Duo (layout per fold state, hinge, outer display)
 * - `fills-display`  resizes to the inner display without borders; says nothing about quality
 * - `letterboxed`    runs with its phone layout and borders when unfolded
 * - `partial`        the provider reports mixed behaviour
 * - `unknown`        the provider makes no statement about presentation
 * - `unrecognized`   the provider used a status this version does not know; see `originalStatus`
 * @typedef {"duo-specific" | "fills-display" | "letterboxed" | "partial" | "unknown" | "unrecognized"} Presentation
 *
 * What a statement rests on, strongest first:
 * @typedef {"device-test" | "community-report" | "platform-editorial" | "developer-claim" | "store-listing"
 *   | "build-metadata" | "press" | "directory-listing" | "none" | "unrecognized"} Basis
 *
 * @typedef {object} RejectedRecord
 * @property {number} index     Position in the provider's app list.
 * @property {string} reason
 *
 * @typedef {object} ProviderSnapshot
 * @property {string} provider
 * @property {string | null} providerUpdatedAt  The feed's own last-updated value. Not our fetch time.
 * @property {string | null} license            The licence statement the feed carries, verbatim.
 * @property {Observation[]} observations
 * @property {RejectedRecord[]} rejected        Records we could not use. One bad record never fails the feed.
 * @property {string[]} unrecognized            Distinct provider values this version has no mapping for.
 */

/** Order used to pick the strongest basis out of several evidence items. */
export const BASIS_STRENGTH = /** @type {const} */ ([
  "device-test",
  "community-report",
  "platform-editorial",
  "developer-claim",
  "store-listing",
  "build-metadata",
  "press",
  "directory-listing",
  "none",
  "unrecognized",
]);

/**
 * @param {unknown} value
 * @returns {string | null} A trimmed non-empty string, or null.
 */
export function text(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

/**
 * Keep only http(s) links. Provider data is untrusted, and these end up as tappable links.
 *
 * @param {unknown} value
 * @returns {string | null}
 */
export function webUrl(value) {
  const candidate = text(value);
  if (!candidate) return null;
  try {
    const { protocol } = new URL(candidate);
    return protocol === "https:" || protocol === "http:" ? candidate : null;
  } catch {
    return null;
  }
}

/**
 * @param {unknown} feed
 * @returns {feed is { apps: unknown[] } & Record<string, unknown>}
 */
export function hasAppList(feed) {
  return typeof feed === "object" && feed !== null && Array.isArray(/** @type {any} */ (feed).apps);
}
