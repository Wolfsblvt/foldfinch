import assert from "node:assert/strict";
import { test } from "node:test";
import { readShared } from "../src/lookup.js";

const NOTION = "https://apps.apple.com/us/app/notion-notes-docs-tasks/id1232780281";

test("a shared App Store link names its app by ID", () => {
  const found = readShared({ urls: [NOTION], texts: [] });
  assert.equal(found.listing?.appId, 1232780281);
  assert.equal(found.listing?.storefront, "us");
  assert.equal(found.link, NOTION);
});

test("a link inside shared text is found, and the name is taken only from the link with that ID", () => {
  const found = readShared({ urls: [], texts: [`Look at https://example.com/a and ${NOTION}?mt=8 today`] });
  assert.equal(found.listing?.appId, 1232780281);
  assert.match(String(found.link), /^https:\/\/apps\.apple\.com\/us\/app\/notion-notes-docs-tasks\/id1232780281$/);
});

test("an app's name alone is never enough", () => {
  assert.deepEqual(readShared({ urls: [], texts: ["Notion: Notes, Docs, Tasks"] }), { listing: null, host: null });
});

test("another link is not an app, and only its site is kept to say so", () => {
  assert.deepEqual(readShared({ urls: ["https://www.example.com/id1232780281?token=secret"], texts: [] }), { listing: null, host: "example.com" });
  assert.deepEqual(readShared({ urls: [], texts: ["see http://example.org/page"] }), { listing: null, host: "example.org" });
});

test("what is not a web link has no site to name", () => {
  assert.deepEqual(readShared({ urls: ["file:///private/x", "javascript:alert(1)"], texts: [] }), { listing: null, host: null });
});

test("anything that is not a list of strings is read as nothing shared", () => {
  for (const shared of [null, undefined, {}, { urls: "x", texts: 4 }, { urls: [4, null, {}], texts: [[NOTION]] }]) {
    assert.deepEqual(readShared(/** @type {any} */ (shared)), { listing: null, host: null });
  }
});

test("only the first few shared things are looked at", () => {
  const filler = Array.from({ length: 8 }, () => "nothing here");
  assert.deepEqual(readShared({ urls: [], texts: [...filler, NOTION] }), { listing: null, host: null });
});
