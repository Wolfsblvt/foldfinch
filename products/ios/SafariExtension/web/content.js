// @ts-check
/**
 * What runs on an App Store page in Safari. It is built into one file with everything it imports; see
 * `products/ios/resources.mjs`. All it adds here is who to ask: the extension's own background script.
 */
import { watchPage } from "../../../../packages/web-section/src/page.js";

/** @type {any} */ const extension = /** @type {any} */ (globalThis).browser;

watchPage({ ask: (question) => extension.runtime.sendMessage({ kind: "feed", ...question }) });
