import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { findAppStoreListing, parseAppStoreUrl } from "../src/index.js";

const corpus = JSON.parse(readFileSync(new URL("../../../fixtures/app-store-urls.json", import.meta.url), "utf8"));

for (const { name, input, expect } of corpus.cases) {
  test(`parseAppStoreUrl: ${name}`, () => {
    assert.deepEqual(parseAppStoreUrl(input), expect);
  });
}

for (const { name, input, expect } of corpus.textCases) {
  test(`findAppStoreListing: ${name}`, () => {
    assert.deepEqual(findAppStoreListing(input), expect);
  });
}

test("non-string input is not a listing", () => {
  assert.equal(parseAppStoreUrl(undefined), null);
  assert.equal(findAppStoreListing(null), null);
});
