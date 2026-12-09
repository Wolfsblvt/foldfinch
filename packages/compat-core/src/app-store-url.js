// @ts-check

/**
 * An App Store app listing, identified the way every provider and surface can agree on.
 *
 * @typedef {object} AppStoreListing
 * @property {number} appId       Numeric App Store ID. The only identity we match on.
 * @property {string | null} storefront  Two-letter storefront from the URL, lowercase, or null when the URL has none.
 */

const APP_STORE_HOSTS = new Set(["apps.apple.com", "itunes.apple.com"]);
const STOREFRONT = /^[a-z]{2}$/i;
const ID_SEGMENT = /^id(\d{1,12})$/;

/**
 * Parse one App Store app listing URL.
 *
 * Returns null for anything that is not an app listing: other hosts, developer or story pages,
 * bundles, and malformed input. A missing storefront is valid (`apps.apple.com/app/id123`).
 *
 * @param {string} input
 * @returns {AppStoreListing | null}
 */
export function parseAppStoreUrl(input) {
  if (typeof input !== "string") return null;
  let url;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (!APP_STORE_HOSTS.has(url.hostname.toLowerCase())) return null;

  const segments = url.pathname.split("/").filter(Boolean);
  const appIndex = segments.indexOf("app");
  // `app` must be the first segment or directly follow the storefront; `/us/developer/x/id1` is not an app.
  if (appIndex !== 0 && appIndex !== 1) return null;
  if (appIndex === 1 && !STOREFRONT.test(segments[0])) return null;

  // Either `app/id123` or `app/<slug>/id123`. Nothing may follow the ID.
  const rest = segments.slice(appIndex + 1);
  if (rest.length !== 1 && rest.length !== 2) return null;
  const match = ID_SEGMENT.exec(rest[rest.length - 1]);
  if (!match) return null;

  const appId = Number(match[1]);
  if (!Number.isSafeInteger(appId) || appId <= 0) return null;
  return { appId, storefront: appIndex === 1 ? segments[0].toLowerCase() : null };
}

/**
 * Find the first App Store app listing in free text, such as what a Share Sheet hands over
 * ("Check out Netflix https://apps.apple.com/…").
 *
 * @param {string} text
 * @returns {AppStoreListing | null}
 */
export function findAppStoreListing(text) {
  if (typeof text !== "string") return null;
  for (const candidate of text.match(/https?:\/\/[^\s<>"']+/gi) ?? []) {
    const listing = parseAppStoreUrl(candidate.replace(/[),.;!?]+$/, ""));
    if (listing) return listing;
  }
  return null;
}
