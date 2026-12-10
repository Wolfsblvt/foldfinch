import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { bundleScript } from "../../../../design/direction/bundle.mjs";
import { findAppStoreListing, parseAppStoreUrl } from "../../../../packages/compat-core/src/index.js";
import { sampleFiles } from "../../../../design/direction/specimens.mjs";
import { findApps, openLibrary, plainAnswer } from "../../../../packages/plain-answer/src/index.js";
import { SIGHTINGS } from "../../../../packages/plain-answer/src/sightings.js";
import { PlainURL } from "./url.js";

const here = dirname(fileURLToPath(import.meta.url));
const corpus = JSON.parse(readFileSync(resolve(here, "../../../../fixtures/app-store-urls.json"), "utf8"));
const files = Object.fromEntries(Object.entries(sampleFiles()).map(([id, file]) => [id, JSON.stringify(file)]));

/** The script as the app bundles it, in an engine with the language and nothing else. */
function bare() {
  const context = vm.createContext({});
  vm.runInContext(`(() => {\n${bundleScript(resolve(here, "core.js"))}\n})();`, context);
  /** @param {string} call @param {unknown[]} args */
  return (call, ...args) => JSON.parse(vm.runInContext(`core.${call}(${args.map((arg) => JSON.stringify(arg)).join(", ")})`, context));
}

test("the engine it is tested in has no URL of its own", () => {
  assert.equal(vm.runInContext("typeof URL", vm.createContext({})), "undefined");
});

test("with no file loaded nothing is found, and an answer says it could not check", () => {
  const core = bare();
  assert.deepEqual(core("find", "netflix", 5).apps, []);
  assert.equal(core("app", 363590051), null);
  assert.equal(core("answer", 363590051, JSON.stringify({ unread: ["worksonduo", "duokits"] })).kind, "unreached");
});

test("it answers as the modules do when a page runs them", () => {
  const core = bare();
  for (const [id, text] of Object.entries(files)) assert.ok(core("load", id, text) > 0);
  const { library } = openLibrary(files);
  for (const app of library.listed) {
    assert.deepEqual(core("answer", app.id, "{}"), JSON.parse(JSON.stringify(plainAnswer(library, app.id))));
  }
  for (const query of ["netflix", "Notion", "a", "nothing by this name", "id363590051", "https://apps.apple.com/de/app/x/id999999999?l=en"]) {
    assert.deepEqual(core("find", query, 5), findApps(library, query, 5));
  }
});

test("the apps named ahead of time are listed apps with a name, the most widely listed first", () => {
  const core = bare();
  for (const [id, text] of Object.entries(files)) core("load", id, text);
  const { library } = openLibrary(files);
  const all = core("known", 500);
  assert.equal(all.length, library.listed.filter((app) => app.name).length);
  const lists = all.map((/** @type {{ id: number }} */ app) => library.apps.get(app.id)?.observations.length ?? 0);
  assert.deepEqual(lists, [...lists].sort((a, b) => b - a));
  for (const app of all) assert.ok(Number.isSafeInteger(app.id) && app.id > 0 && typeof app.name === "string" && app.name !== "");
  assert.equal(core("known", 3).length, 3);
  assert.deepEqual(core("known", 0), []);
  assert.deepEqual(core("known", "many"), []);
});

test("a file that is not the provider's is refused and the copy held stays", () => {
  const core = bare();
  assert.ok(core("load", "worksonduo", files.worksonduo) > 0);
  for (const bad of ["", "<html>", "{}", '{"apps":"none"}']) assert.equal(core("load", "worksonduo", bad), null);
  assert.equal(core("load", "nobody", files.worksonduo), null);
  assert.equal(core("find", "netflix", 5).apps[0]?.id, 363590051);
});

test("an app nobody lists keeps the name it was found under, and says nothing is known", () => {
  const core = bare();
  for (const [id, text] of Object.entries(files)) core("load", id, text);
  const answer = core("answer", 1441312370, JSON.stringify({ name: "TARGOBANK Banking", developer: "TARGOBANK" }));
  assert.equal(answer.kind, "nothing");
  assert.equal(answer.spoken, "TARGOBANK Banking. No directory has this app yet.");
  assert.equal(answer.listed, 0);
});

test("a kept observation becomes a report, and anything else does not", () => {
  const core = bare();
  const seen = { id: "one", appId: 363590051, name: "Netflix", saw: "bars", note: null, at: "2026-12-10T12:00:00Z", system: "iOS 26.2", device: null };
  assert.match(core("report", JSON.stringify(seen)), /^Netflix on iPhone Duo: stays phone-sized when unfolded, with black bars at the sides\.\n/);
  assert.equal(core("report", JSON.stringify({ ...seen, saw: "fine" })), null);
  assert.equal(core("report", "not json"), null);
});

/**
 * The choices as the Swift file gives them to Siri: the label, the line under it, and the other words.
 * @param {string} swift
 */
function said(swift) {
  const each = /^\s+\.(\w+): DisplayRepresentation\(\n\s+title: "([^"]+)", subtitle: "([^"]+)",\n\s+synonyms: \[([^\]\n]*)\]\),$/gm;
  return [...swift.matchAll(each)].map(([, id, word, gloss, list]) =>
    ({ id, word, gloss, phrases: [...list.matchAll(/"([^"]*)"/g)].map((match) => match[1]) }));
}

test("the list Siri offers is the list the page offers, word for word", () => {
  const swift = readFileSync(resolve(here, "../Actions/Sighting.swift"), "utf8");
  const cases = [...swift.matchAll(/^\s+case (\w+)$/gm)].map((match) => match[1]);
  const shown = said(swift).map(({ id, word, gloss }) => ({ id, word, gloss }));
  assert.deepEqual(cases, SIGHTINGS.map((item) => item.id));
  assert.deepEqual(shown, SIGHTINGS.map(({ id, word, gloss }) => ({ id, word, gloss })));
});

// Siri picks the choice from what was said, so a phrase that two choices answer to would be a coin toss.
test("every choice answers to other words, and no word means two choices", () => {
  const choices = said(readFileSync(resolve(here, "../Actions/Sighting.swift"), "utf8"));
  assert.equal(choices.length, SIGHTINGS.length);
  /** @type {Map<string, string>} */ const owner = new Map();
  for (const { id, word, phrases } of choices) {
    assert.ok(phrases.length >= 5, `${id} has few other words`);
    for (const phrase of [word, ...phrases]) {
      const key = phrase.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
      assert.notEqual(key, "", `${id} has an empty phrase`);
      assert.equal(owner.get(key), undefined, `"${phrase}" is said for ${owner.get(key)} and for ${id}`);
      owner.set(key, id);
    }
  }
});

// The core finds a listing through `URL`. With the stand-in in its place it must find the same ones, or
// a link would be an app in a page and not in Siri. Each test file runs in its own process.
test("with the stand-in for URL, every listing in the corpus is read as the corpus says", () => {
  const real = globalThis.URL;
  try {
    globalThis.URL = /** @type {any} */ (PlainURL);
    for (const { name, input, expect } of corpus.cases) assert.deepEqual(parseAppStoreUrl(input), expect, name);
    for (const { name, input, expect } of corpus.textCases) assert.deepEqual(findAppStoreListing(input), expect, name);
  } finally {
    globalThis.URL = real;
  }
});

test("the stand-in keeps a web link's site as URL does, and refuses what is not a link", () => {
  for (const link of ["https://www.Example.com:443/a/b/?q=1#x", "http://example.org:8080", "https://user:pw@example.com/x", "HTTPS://EXAMPLE.COM/a/../b/./c", "javascript:alert(1)", "mailto:a@example.com"]) {
    const real = new URL(link), plain = new PlainURL(link);
    assert.deepEqual([plain.protocol, plain.host, plain.hostname, plain.pathname], [real.protocol, real.host, real.hostname, real.pathname], link);
  }
  for (const not of ["", "example.com/x", "/app/id1", "https://", "://x"]) assert.throws(() => new PlainURL(not), TypeError, not);
});
