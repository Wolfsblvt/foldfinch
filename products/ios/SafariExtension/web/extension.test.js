import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { bundleScript, sectionStyles } from "../../../../design/direction/bundle.mjs";

const here = (/** @type {string} */ name) => fileURLToPath(new URL(name, import.meta.url));
const manifest = JSON.parse(readFileSync(here("manifest.json"), "utf8"));

test("the extension asks for App Store pages and nothing wider", () => {
  assert.deepEqual(manifest.content_scripts.map((/** @type {any} */ script) => script.matches), [["https://apps.apple.com/*"]]);
  assert.deepEqual(manifest.permissions, ["nativeMessaging"]);
  for (const wider of ["host_permissions", "optional_permissions", "optional_host_permissions", "web_accessible_resources", "externally_connectable"]) {
    assert.equal(manifest[wider], undefined, wider);
  }
});

test("the extension runs only files it carries", () => {
  const files = [...manifest.content_scripts.flatMap((/** @type {any} */ script) => script.js), ...manifest.background.scripts];
  assert.deepEqual(files, ["content.js", "background.js"]);
  assert.equal(manifest.background.persistent, false);
  assert.equal(manifest.content_security_policy, undefined);
});

test("the page script builds into one file that imports and fetches nothing", () => {
  const script = bundleScript(here("content.js"), { SECTION_CSS: sectionStyles() });
  assert.doesNotThrow(() => new vm.Script(`(() => {\n${script}\n})();`));
  // Type notes in comments mention `import(...)`; only the code is looked at.
  const code = script.replace(/\/\*[\s\S]*?\*\//g, "");
  assert.equal(/^\s*(import|export)\s/m.test(code), false, "an import or export is left in");
  assert.deepEqual(code.match(/\bfetch\(|XMLHttpRequest|\bimport\(|\beval\(|new Function\b/g), null);
});

/** Loads the background script against a stand-in for Safari and hands back what it listens with. */
function background() {
  /** @type {any[]} */ const sent = [];
  /** @type {any} */ let listener = null;
  const browser = {
    runtime: {
      id: "this-extension",
      onMessage: { addListener: (/** @type {any} */ heard) => { listener = heard; } },
      sendNativeMessage: (/** @type {string} */ _app, /** @type {any} */ message) => { sent.push(message); return Promise.resolve({ text: "{}" }); },
    },
  };
  vm.runInNewContext(readFileSync(here("background.js"), "utf8"), { browser, Promise, Number, Set });
  return { sent, hear: (/** @type {any} */ message, sender = { id: "this-extension" }) => listener(message, sender) };
}

test("the background script passes on a question and nothing that came with it", async () => {
  const { sent, hear } = background();
  const reply = await hear({ kind: "feed", feed: "worksonduo", want: "current", have: "2026-12-08T07:30:00Z", app: 1232780281, page: "https://apps.apple.com/us/app/x/id1", extra: true });

  assert.deepEqual(reply, { text: "{}" });
  assert.deepEqual(sent.map((message) => ({ ...message })), [{ feed: "worksonduo", want: "current", have: "2026-12-08T07:30:00Z", app: 1232780281 }]);
});

test("the background script does not pass on what it cannot read", async () => {
  const { sent, hear } = background();

  assert.deepEqual({ ...(await hear({ kind: "feed", feed: "worksonduo", want: "everything", app: 1 })) }, { problem: "unreadable" });
  assert.deepEqual({ ...(await hear({ kind: "feed", feed: "worksonduo", want: "saved", app: "1232780281" })) }, { problem: "unreadable" });
  assert.deepEqual({ ...(await hear({ kind: "feed", feed: 7, want: "saved", app: 1 })) }, { problem: "unreadable" });
  assert.equal(hear({ kind: "something-else" }), undefined);
  assert.equal(hear({ kind: "feed", feed: "worksonduo", want: "saved", have: null, app: 1 }, { id: "another-extension" }), undefined);
  assert.deepEqual(sent, []);
});
