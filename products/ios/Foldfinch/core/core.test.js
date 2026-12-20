import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { bundleScript } from "../../../../design/direction/bundle.mjs";
import { findAppStoreListing, parseAppStoreUrl } from "../../../../packages/compat-core/src/index.js";
import { SAMPLE_CUT_ON, sampleFiles } from "../../../../design/direction/specimens.mjs";
import { findApps, openLibrary, plainAnswer } from "../../../../packages/plain-answer/src/index.js";
import { screenAnswer, screenAppearance, screenData, screenDiagnostics, screenGuide, screenLegend, screenLibrary, screenLookup, screenMyReport, screenPick, screenSeen, screenShots, screenPrivacy, screenReport, screenRows, screenSearch, screenSettings, screenSource, screenSources, screenSummary, screenWords } from "../../../../packages/plain-answer/src/screen.js";
import { SIGHTINGS } from "../../../../packages/plain-answer/src/sightings.js";
import { PlainURL } from "./url.js";

const here = dirname(fileURLToPath(import.meta.url));
const corpus = JSON.parse(readFileSync(resolve(here, "../../../../fixtures/app-store-urls.json"), "utf8"));
const files = Object.fromEntries(Object.entries(sampleFiles()).map(([id, file]) => [id, JSON.stringify(file)]));

/** The script as the app bundles it, in an engine with the language and nothing else. */
function bare() {
  const context = vm.createContext({});
  vm.runInContext(`(() => {\n${bundleScript(resolve(here, "core.js"), { SAMPLE_CUT_ON })}\n})();`, context);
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

test("it gives the native screens what the modules give, and nothing when asked nonsense", () => {
  const core = bare();
  const plain = (/** @type {unknown} */ value) => JSON.parse(JSON.stringify(value));
  // Before any file: no rows, and a summary that says the directories are on their way.
  assert.deepEqual(core("rows"), []);
  assert.equal(core("summary", JSON.stringify({ status: { worksonduo: "pending", duokits: "pending" } })).loading, "Loading WorksOnDuo and DuoKits…");
  for (const [id, text] of Object.entries(files)) core("load", id, text);
  const { library } = openLibrary(files);
  assert.deepEqual(core("words"), plain(screenWords()));
  assert.deepEqual(core("rows"), plain(screenRows(library)));
  assert.deepEqual(core("summary", JSON.stringify({ sample: true })), plain(screenSummary(library, {}, true)));
  assert.deepEqual(core("summary", JSON.stringify({ status: { duokits: "pending" } })), plain(screenSummary(library, { duokits: "pending" })));
  assert.deepEqual(core("legend", "{}"), plain(screenLegend(library)));
  for (const [query, filter] of [["", ""], ["not", ""], ["", "letterboxed"], ["netflix", "letterboxed"], ["https://apps.apple.com/de/app/some-app/id999999999", ""]]) {
    assert.deepEqual(core("search", query, filter), plain(screenSearch(library, query, filter || null)), `${query} / ${filter}`);
  }
  const status = { duokits: "failed" };
  for (const app of library.listed) {
    assert.deepEqual(core("screen", app.id, JSON.stringify({ status })), plain(screenAnswer(library, app.id, { status, label: "Foldfinch" })), String(app.name));
    assert.deepEqual(core("routes", app.id, "wrong", JSON.stringify({ defaultSite: "fitsduo" })), plain(screenReport(library, app.id, "wrong", { defaultSite: "fitsduo" })));
  }
  assert.equal(core("screen", 1441312370, JSON.stringify({ name: "TARGOBANK Banking" })).owners.line.startsWith("Duo owners post how apps run on these sites. Foldfinch can't"), true);
  for (const call of [["summary", "not json"], ["screen", 363590051, "not json"], ["legend", "not json"], ["routes", 363590051, "tried", "not json"]]) {
    assert.equal(core(.../** @type {[string, ...unknown[]]} */ (call)), null, call.join(" "));
  }
  assert.deepEqual(core("search", 7, 7).ids.length, library.listed.length);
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
  // The app says which build it is, and the report's last line carries it.
  assert.match(core("report", JSON.stringify(seen), JSON.stringify({ version: "0.1.0", build: "45" })), /\nWritten with Foldfinch 0\.1\.0 \(45\), report format 1\.$/);
  assert.match(core("report", JSON.stringify(seen)), /\nWritten with Foldfinch, report format 1\.$/);
  assert.equal(core("report", JSON.stringify({ ...seen, saw: "fine" })), null);
  assert.equal(core("report", "not json"), null);
});

test("the list Siri offers is the list the page offers, word for word", () => {
  const swift = readFileSync(resolve(here, "../Actions/Sighting.swift"), "utf8");
  const cases = [...swift.matchAll(/^\s+case (\w+)$/gm)].map((match) => match[1]);
  const shown = [...swift.matchAll(/^\s+\.(\w+): \(word: "([^"]+)", gloss: "([^"]+)"\),$/gm)]
    .map(([, id, word, gloss]) => ({ id, word, gloss }));
  assert.deepEqual(cases, SIGHTINGS.map((item) => item.id));
  assert.deepEqual(shown, SIGHTINGS.map(({ id, word, gloss }) => ({ id, word, gloss })));
});

test("the on-device model may answer only with one of the six, or that it is unsure", () => {
  const swift = readFileSync(resolve(here, "../Actions/ModelReading.swift"), "utf8");
  const allowed = /\.anyOf\(\[([^\]]*)\]\)/.exec(swift)?.[1] ?? "";
  assert.deepEqual([...allowed.matchAll(/"([^"]*)"/g)].map((match) => match[1]), [...SIGHTINGS.map((item) => item.id), "unsure"]);
});

test("a sentence said to the question is read by the core, and the six carry what else they answer to", () => {
  const core = bare();
  assert.deepEqual(core("said", "it has no Duo support"), { id: "bars", exact: true, note: null });
  assert.deepEqual(core("said", "it only shows in the middle with black borders"), { id: "bars", exact: false, note: "it only shows in the middle with black borders" });
  assert.deepEqual(core("said", "works great on mine"), { id: null, exact: false, note: "works great on mine" });
  assert.deepEqual(core("said", 7), { id: null, exact: false, note: null });
  const phrases = core("phrases");
  assert.deepEqual(Object.keys(phrases), SIGHTINGS.map((item) => item.id));
  assert.ok(phrases.bars.includes("Letterboxed") && phrases.bars.includes("the first one"));
  assert.ok(phrases.crashes.includes("the sixth one") && !phrases.crashes.includes("the first one"));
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

test("communities, a source's page, directory data and diagnostics answer as the modules do", () => {
  const core = bare();
  for (const [id, text] of Object.entries(files)) core("load", id, text);
  const opened = openLibrary(files);
  const saved = { worksonduo: "2026-12-17T09:30:00Z", duokits: "2026-12-16T09:30:00Z" };
  assert.deepEqual(core("sources"), screenSources({ label: "Foldfinch" }));
  for (const id of Object.keys(files)) {
    const context = { saved, sample: true, defaultSite: null, now: Date.parse("2026-12-17T10:00:00Z") };
    assert.deepEqual(core("source", id, JSON.stringify(context)), screenSource(opened, id, { ...context, label: "Foldfinch" }));
  }
  assert.equal(core("source", "nobody", "{}"), null);
  const now = Date.parse("2026-12-17T10:00:00Z");
  assert.deepEqual(core("data", JSON.stringify({ saved, now })), screenData(opened, { saved, now }));
  const checked = core("diagnostics", JSON.stringify({ about: { version: "1.0", build: "7" }, device: { system: "iOS 27.1", model: "iPhone18,4" },
    status: { duokits: "failed" }, copies: { worksonduo: { saved: "2026-12-17T09:30:00Z", checked: null, problem: null } }, built: { safari: true, share: false }, safariOn: "on" }));
  assert.equal(checked.rows[0].value, "1.0 (7)");
  assert.match(checked.rows.find((row) => row.title === "WorksOnDuo").value, /^\d+ apps, /);
  assert.match(checked.rows.find((row) => row.title === "DuoKits").value, /^No copy on the device\./);
  assert.equal(checked.rows.find((row) => row.title === "Safari section").value, "In this build. Turned on.");
  assert.ok(checked.text.startsWith("Foldfinch: 1.0 (7)\n"));
  assert.equal(checked.copy, screenDiagnostics().copy);
});

test("the bundled sample says the day it was cut, where a downloaded copy says when it was downloaded", () => {
  const core = bare();
  for (const [id, text] of Object.entries(files)) core("load", id, text);
  const sample = core("diagnostics", JSON.stringify({ sample: true, copies: { worksonduo: { saved: null, checked: null, problem: null } } }));
  for (const name of ["WorksOnDuo", "DuoKits"]) {
    assert.match(sample.rows.find((row) => row.title === name).value, new RegExp(`, downloaded ${SAMPLE_CUT_ON}\\. The bundled sample\\.`));
  }
  for (const row of core("data", JSON.stringify({ sample: true })).rows) assert.match(row.line, /ownloaded on 9 Dec 2026\.$/);
  assert.match(core("source", "worksonduo", JSON.stringify({ sample: true })).facts[0].lines[1], /ownloaded on 9 Dec 2026\.$/);
  // Without the sample, a missing date stays missing.
  const real = core("diagnostics", JSON.stringify({ copies: {} }));
  assert.doesNotMatch(real.rows.find((row) => row.title === "WorksOnDuo").value, /downloaded/);
});

test("the Share Sheet's lookup names the shared app and answers as the app does", () => {
  const core = bare();
  for (const [id, text] of Object.entries(files)) core("load", id, text);
  const { library } = openLibrary(files);
  const shared = { urls: ["https://apps.apple.com/us/app/netflix/id363590051"], texts: [] };
  const lookup = core("lookup", JSON.stringify(shared));
  assert.deepEqual(lookup, screenLookup(shared, { label: "Foldfinch" }));
  assert.equal(lookup.app.id, 363590051);
  assert.deepEqual(core("screen", lookup.app.id, JSON.stringify(lookup.app)), JSON.parse(JSON.stringify(screenAnswer(library, 363590051, { label: "Foldfinch" }))));
  const routes = core("routes", lookup.app.id, "tried", JSON.stringify({ shared: true }));
  assert.ok(routes.groups.every((group) => group.routes.every((route) => route.makeDefault === null)));
  // The site of a link that is not an app's is read without the engine having a URL of its own.
  assert.equal(core("lookup", JSON.stringify({ urls: ["https://www.example.com/a?b=c"] })).nothing.foot, "The shared link goes to example.com.");
  assert.equal(core("lookup", "").app, null);
});

test("the library answers as the module does", () => {
  const core = bare();
  for (const [id, text] of Object.entries(files)) core("load", id, text);
  const { library } = openLibrary(files);
  const context = { saved: [core("rows")[0].id, 1441312371], known: { 1441312371: { name: "A Stranger" } }, filter: null, part: "apps" };
  assert.deepEqual(core("library", JSON.stringify(context)), screenLibrary(library, context));
  assert.deepEqual(core("library", JSON.stringify({ part: "seen" })), screenLibrary(library, { part: "seen" }));
  // A photograph's library is the page's: the same apps kept, and the same things seen.
  assert.deepEqual(core("pick", "netflix", JSON.stringify({ canAsk: true })), screenPick(library, "netflix", { canAsk: true }));
  assert.equal(core("seen", 363590051, JSON.stringify({ sample: true })).items.length, 1);
  assert.match(core("myReport", "example-1", JSON.stringify({ sample: true })).text, /^Petit Planet on iPhone Duo: /);
  const pictured = core("library", JSON.stringify({ saved: core("examples").saved, part: "seen", sample: true }));
  assert.deepEqual(pictured.seen.rows.map((row) => row.id), ["example-1", "example-2"]);
});

test("adding from screenshots steps through the core, the state crossing as text", () => {
  const core = bare();
  for (const [id, text] of Object.entries(files)) core("load", id, text);
  const { library } = openLibrary(files);
  let step = core("shots", "null", JSON.stringify({ example: true }), JSON.stringify({ saved: [] }));
  assert.equal(step.stage, "review");
  assert.ok(step.ask.includes("Kettle Timer"));
  // Asking Apple goes name by name; a photograph's stand-in answers here.
  for (const name of step.ask) step = core("shots", step.state, JSON.stringify({ stored: name, apps: core("exampleStore", name) }), "{}");
  assert.deepEqual(step.ask, []);
  assert.deepEqual(core("shotsScreen", step.state, "{}"), screenShots(library, JSON.parse(step.state), { label: "Foldfinch" }));
  const done = core("shots", step.state, JSON.stringify({ add: true }), "{}");
  assert.equal(done.stage, "done");
  assert.ok(done.added.length > 0 && done.added.every((/** @type {any} */ app) => Number.isInteger(app.id)));
  assert.ok(core("exampleScreens").length > 4);
  // The lookup's review crosses as the text `shots` gave it.
  const going = { show: "asking", adding: { review: step.state, running: true }, now: 0 };
  assert.deepEqual(core("shotsScreen", step.state, JSON.stringify(going)),
    screenShots(library, JSON.parse(step.state), { ...going, adding: { review: JSON.parse(step.state), running: true }, label: "Foldfinch" }));
  assert.equal(core("shotsScreen", "null", JSON.stringify(going)).stage, "asking");
  assert.equal(core("library", JSON.stringify({ saved: [], adding: going.adding })).apps.going.title, "Adding apps from screenshots");
});

test("settings, privacy, appearance and the guides answer as the modules do", () => {
  const core = bare();
  for (const [id, text] of Object.entries(files)) core("load", id, text);
  const context = { built: { share: true, safari: false }, about: { version: "1.0", build: "7" } };
  assert.deepEqual(core("settings", JSON.stringify(context)), screenSettings(context));
  assert.equal(core("privacy").link.url, "https://github.com/Wolfsblvt/foldfinch/blob/main/docs/PRIVACY-AND-DATA.md");
  assert.deepEqual(core("appearance"), screenAppearance({ label: "Foldfinch" }));
  assert.equal(core("firstUse").ways.length, 5);
  const id = core("rows")[0].id;
  const share = core("guide", "share", JSON.stringify({ built: context.built, app: id }));
  assert.equal(share.sections[0].items[0].action.kind, "store");
  assert.match(share.sections[0].items[0].action.url, new RegExp(`/id${id}$`));
  assert.equal(core("guide", "share", JSON.stringify({ app: 1 })).sections[0].items[0].action, null);
  assert.equal(core("guide", "nowhere", "{}"), null);
});
