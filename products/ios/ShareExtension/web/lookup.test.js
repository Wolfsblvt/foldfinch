import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { bundleScript, lookupStyles } from "../../../../design/direction/bundle.mjs";

const here = (/** @type {string} */ name) => fileURLToPath(new URL(name, import.meta.url));

test("the lookup's script builds into one piece that imports and fetches nothing", () => {
  const script = bundleScript(here("lookup.js"), { LOOKUP_CSS: lookupStyles() });
  assert.doesNotThrow(() => new vm.Script(`(() => {\n${script}\n})();`));
  // Type notes in comments mention `import(...)`; only the code is looked at.
  const code = script.replace(/\/\*[\s\S]*?\*\//g, "");
  assert.equal(/^\s*(import|export)\s/m.test(code), false, "an import or export is left in");
  assert.deepEqual(code.match(/\bfetch\(|XMLHttpRequest|\bimport\(|\beval\(|new Function\b/g), null);
});

test("the lookup's stylesheet loads nothing", () => {
  assert.deepEqual(lookupStyles().match(/@import|url\(/g), null);
});

test("the page allows itself no network and no code from elsewhere", () => {
  const page = readFileSync(here("lookup.html"), "utf8");
  const policy = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(page)?.[1] ?? "";
  assert.deepEqual(policy.split(";").map((part) => part.trim()).sort(), ["default-src 'none'", "script-src 'unsafe-inline'", "style-src 'unsafe-inline'"]);
  assert.equal(/<script[^>]*\ssrc=|<link\b|<img\b|<iframe\b/i.test(page), false);
});
