// @ts-check
/**
 * Keeps the section on an App Store app page: finds which app the page is about, puts the section
 * under the app's name, asks for what the communities say about that app, and follows the page when
 * it turns into another one without loading afresh.
 *
 * Which app a page is about is read from the page's address, by numeric App Store ID, and from nothing
 * else. Nothing on the page is read as data: its markup is only looked at to find where the section goes.
 * Nothing about the page or the person is sent anywhere; the question asked is a provider's id and an
 * App Store ID, and it goes to the extension's own background script.
 */
import { parseAppStoreUrl } from "../../compat-core/src/app-store-url.js";
import { blankApp, buildLibrary, nameFromLink } from "../../../design/direction/library.js";
import { followDirectories } from "../../../design/direction/live.js";
import { mountSection, sectionState } from "./section.js";

/** How long to look for the app's name before settling for the top of the page. */
const SETTLE_FOR = 4000;

/**
 * Where the section goes: after the block that holds the app's name. An App Store page keeps its name
 * in its first heading, inside a block of its own above the ratings and screenshots.
 *
 * @param {Document} doc
 * @returns {{ parent: Node, before: Node | null } | null}  Null while the page has not drawn its name yet.
 */
export function findPlace(doc) {
  const heading = doc.querySelector("main h1") ?? doc.querySelector("h1");
  if (!heading) return null;
  /** @type {Element} */ let block = heading;
  // The outermost section around the heading is the whole lockup: icon, name, price and buttons.
  for (let up = heading.parentElement; up && up !== doc.body && up.localName !== "main"; up = up.parentElement) {
    if (up.localName === "section" || up.localName === "header") block = up;
  }
  return block.parentNode ? { parent: block.parentNode, before: block.nextSibling } : null;
}

/**
 * @param {object} how
 * @param {(question: { feed: string, want: "saved" | "current" | "fresh", have: string | null, app: number }) => Promise<any>} how.ask
 *   Asks whatever holds the directories' files for one provider's records about one app.
 * @param {Document} [how.doc]
 * @param {{ href: string }} [how.at]  Where the page says it is.
 * @returns {{ check(): void, stop(): void }}
 */
export function watchPage({ ask, doc = document, at = location }) {
  /** @type {{ id: number, host: HTMLElement, section: ReturnType<typeof mountSection>, since: number, placed: boolean } | null} */
  let shown = null;

  /** @param {number} id @param {string | null} storefront */
  function start(id, storefront) {
    const host = doc.createElement("div");
    host.setAttribute("data-foldfinch", "duo-compatibility");
    const section = mountSection(host, { state: sectionState() });
    const link = at.href;
    const following = followDirectories({ postMessage: (message) => ask({ ...message, app: id }) }, draw);

    /** @param {Record<string, import("../../../design/direction/live.js").Held>} held */
    function draw(held) {
      // Each provider's answer holds only its records for this app. Matching is still done here, by ID.
      const library = buildLibrary(Object.fromEntries(Object.entries(held).map(([provider, entry]) => [provider, entry.snapshot])));
      // An app no directory lists has no name on record. The page's own address has one; it is only shown.
      const app = library.apps.get(id) ?? { ...blankApp(id, nameFromLink(link)), storefront };
      section.show({ app, status: (provider) => held[provider]?.state ?? "ok", retry: () => { void following.refresh(); } });
    }
    draw(following.held);
    shown = { id, host, section, since: Date.now(), placed: false };
  }

  function place() {
    if (!shown || shown.host.isConnected) return;
    const spot = findPlace(doc);
    if (spot) {
      spot.parent.insertBefore(shown.host, spot.before);
      shown.placed = true;
    } else if (!shown.placed && Date.now() - shown.since > SETTLE_FOR && doc.body) {
      // A page drawn in a way this version does not know still gets its answer, at the top.
      (doc.querySelector("main") ?? doc.body).prepend(shown.host);
      shown.placed = true;
    }
  }

  function check() {
    const listing = parseAppStoreUrl(at.href);
    if (shown && shown.id !== listing?.appId) {
      shown.section.remove();
      shown = null;
    }
    if (listing && !shown) start(listing.appId, listing.storefront);
    place();
  }

  // The page redraws itself and moves between apps without loading. Whatever it does, look again, once.
  let waiting = 0;
  const soon = () => {
    if (waiting) return;
    waiting = /** @type {any} */ (setTimeout(() => { waiting = 0; check(); }, 120));
  };
  const watcher = new MutationObserver(soon);
  watcher.observe(doc.documentElement, { childList: true, subtree: true });
  globalThis.addEventListener?.("popstate", soon);
  const late = setTimeout(check, SETTLE_FOR + 200);
  check();

  return {
    check,
    stop() {
      watcher.disconnect();
      globalThis.removeEventListener?.("popstate", soon);
      clearTimeout(late);
      clearTimeout(waiting);
      shown?.section.remove();
      shown = null;
    },
  };
}
