// @ts-check
/**
 * What the Share Sheet handed over: which App Store app it names, and the words of the lookup that
 * answers it. The app's own lookup and the prototype's draw from here, so both say the same.
 *
 * Which app was shared is read from the shared link, by numeric App Store ID, and from nothing else.
 */
import { findAppStoreListing, parseAppStoreUrl } from "../../compat-core/src/app-store-url.js";

/** @typedef {import("../../compat-core/src/app-store-url.js").AppStoreListing} AppStoreListing */

/** How much of what was shared is looked at. A share is one app, not a document. */
const MOST = 8;
const LONGEST = 4096;

/** @param {unknown} list @returns {string[]} */
function strings(list) {
  return Array.isArray(list) ? list.filter((item) => typeof item === "string").slice(0, MOST).map((item) => item.slice(0, LONGEST)) : [];
}

/**
 * Finds the App Store app in what a share handed over: its links first, then any text.
 *
 * @param {{ urls?: unknown, texts?: unknown } | null | undefined} shared
 * @returns {{ listing: AppStoreListing, link: string | null } | { listing: null, host: string | null }}
 *   With a listing: the link it was found in, for showing a name. Without: the site the first shared link goes to.
 */
export function readShared(shared) {
  const urls = strings(shared?.urls);
  const texts = strings(shared?.texts);
  for (const url of urls) {
    const listing = parseAppStoreUrl(url);
    if (listing) return { listing, link: url };
  }
  for (const text of [...texts, ...urls]) {
    const listing = findAppStoreListing(text);
    // The text may hold more than one link. The name is only taken from the one that carries this ID.
    if (listing) return { listing, link: new RegExp(`https?://\\S*?/id${listing.appId}(?!\\d)`, "i").exec(text)?.[0] ?? null };
  }
  for (const candidate of [...urls, ...texts.flatMap((text) => text.match(/https?:\/\/[^\s<>"']+/gi) ?? [])]) {
    try {
      const url = new URL(candidate);
      if (url.protocol === "https:" || url.protocol === "http:") return { listing: null, host: url.host.replace(/^www\./, "") };
    } catch { /* not a link */ }
  }
  return { listing: null, host: null };
}

/** The words around the answer in the lookup. The answer itself is worded where every answer is. */
export const LOOKUP_WORDS = Object.freeze({
  title: "Check Duo compatibility",
  done: "Done",
  close: "Close",
  nothing: "Nothing to check here",
  nothingGloss: "This isn't an app's App Store page. Share an app from the App Store to check it.",
  /** @param {string | null | undefined} host  The site the shared link goes to. */
  wentTo: (host) => (host ? `The shared link goes to ${host}.` : "No link was shared."),
  /** @param {string} label  What the product calls itself. */
  from: (label) => `${label} shows community data. It is not from Apple.`,
  // An extension in the Share Sheet is not promised that it may open a link. One that could not leave is
  // copied instead, and the lookup says so.
  formNote: "When their form opens, the App Store link is copied, so you can paste it in.",
  formCopied: "Their page can't open from the Share Sheet. Its link is copied: paste it in Safari.",
  linkCopied: "Links can't open from the Share Sheet. Link copied.",
});
