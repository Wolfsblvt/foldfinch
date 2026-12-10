// @ts-check
/**
 * The page behind "Check Duo compatibility" in the Share Sheet.
 *
 * It is one bundled file that reaches nothing on the network. It asks the extension's own code four
 * things, through the ports that code gives it: what was shared, one provider's records about one app,
 * to take a link out, and to close.
 */
import { lookUpShared } from "../../../../packages/web-section/src/lookup.js";

const ports = /** @type {any} */ (globalThis).webkit?.messageHandlers;
const host = document.getElementById("lookup");

if (ports && host) {
  lookUpShared({
    host,
    shared: () => ports.shared.postMessage({}),
    ask: (question) => ports.feeds.postMessage(question),
    open: (url) => ports.open.postMessage({ url }),
    done: () => { void ports.done.postMessage({}); },
  });
}
