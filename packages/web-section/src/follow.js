// @ts-check
/**
 * Follows what the directories say about one app, for a place that shows a single answer: the section
 * on an App Store page, and the lookup from the Share Sheet.
 *
 * The app is named by its numeric App Store ID and by nothing else. Each provider is asked for its
 * records about that app; matching them to it is still done here, by ID, through the core's adapters.
 */
import { blankApp, buildLibrary, nameFromLink } from "../../../design/direction/library.js";
import { followDirectories } from "../../../design/direction/live.js";

/** @typedef {import("../../../design/direction/library.js").App} App */
/**
 * What is known about the app now, and how far each provider has come.
 * @typedef {object} AppView
 * @property {App} app
 * @property {(providerId: string) => "pending" | "ok" | "failed"} status
 * @property {() => void} retry
 */

/**
 * @param {object} which
 * @param {number} which.id                 The app's App Store ID.
 * @param {string | null} which.storefront  The storefront its link named, if any.
 * @param {string | null} [which.link]      The link it was found in. Only ever used to show a name for an app no directory names.
 * @param {(question: { feed: string, want: "saved" | "current" | "fresh", have: string | null, app: number }) => Promise<any>} which.ask
 *   Asks whatever holds the directories' files for one provider's records about this app.
 * @param {(view: AppView) => void} show    Called now, and whenever what is held changes.
 */
export function followApp({ id, storefront, link = null, ask }, show) {
  const following = followDirectories({ postMessage: (message) => ask({ ...message, app: id }) }, draw);

  /** @param {Record<string, import("../../../design/direction/live.js").Held>} held */
  function draw(held) {
    const library = buildLibrary(Object.fromEntries(Object.entries(held).map(([provider, entry]) => [provider, entry.snapshot])));
    const app = library.apps.get(id) ?? { ...blankApp(id, link ? nameFromLink(link) : null), storefront };
    show({ app, status: (provider) => held[provider]?.state ?? "ok", retry: () => { void following.refresh(); } });
  }
  draw(following.held);
  return following;
}
