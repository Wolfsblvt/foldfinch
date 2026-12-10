// @ts-check
/**
 * The extension's background script. A page cannot talk to the app's own code; this can. It passes on
 * one kind of question and nothing else: a provider's id, an App Store ID, and how fresh an answer is
 * wanted. The app's code decides which address a provider's id means. Nothing about the page goes along.
 */

/** @type {any} */ const extension = /** @type {any} */ (globalThis).browser;
const WANTS = new Set(["saved", "current", "fresh"]);

extension.runtime.onMessage.addListener((/** @type {any} */ message, /** @type {any} */ sender) => {
  // Only this extension's own page script is heard.
  if (sender?.id !== extension.runtime.id || message?.kind !== "feed") return undefined;
  const { feed, want, have, app } = message;
  if (typeof feed !== "string" || !WANTS.has(want) || !Number.isSafeInteger(app) || app <= 0) {
    return Promise.resolve({ problem: "unreadable" });
  }
  // Safari sends this to the extension's own app, whatever is named here.
  return extension.runtime.sendNativeMessage("com.wolfsblvt.foldfinch", { feed, want, have: typeof have === "string" ? have : null, app });
});
