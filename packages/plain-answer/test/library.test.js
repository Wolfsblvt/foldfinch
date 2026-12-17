// @ts-check
import assert from "node:assert/strict";
import { test } from "node:test";
import { blankApp, buildLibrary, nameFromLink, searchApps } from "../src/library.js";
import { loadSpecimens } from "../../../design/direction/specimens.mjs";

const { feeds, observations } = loadSpecimens();
const NETFLIX = 363590051, NOTION = 1232780281, MCDONALDS = 922103212;

test("apps are joined by App Store ID, with one observation per provider", () => {
  const library = buildLibrary(feeds);
  assert.equal(library.apps.size, new Set(observations.map((item) => item.appId)).size);
  assert.equal(library.repeated, 0);
  const netflix = library.apps.get(NETFLIX);
  assert.deepEqual(netflix?.observations.map((item) => item.provider), ["worksonduo", "duokits"]);
  assert.equal(netflix?.developer, "Netflix, Inc.");
  assert.equal(library.listed.length, library.apps.size);
  assert.equal(library.counts.all, library.apps.size);
});

test("the counts are the readings, and a device test is counted across them", () => {
  const { counts, apps } = buildLibrary(feeds);
  assert.equal(counts.tested, 1);
  assert.equal(apps.get(MCDONALDS)?.reading.tested, true);
  assert.equal(apps.get(NOTION)?.reading.kind, "disagree");
  const kinds = Object.entries(counts).filter(([key]) => key !== "all" && key !== "tested");
  assert.equal(kinds.reduce((sum, [, count]) => sum + count, 0), counts.all);
});

test("a provider that lists one app twice does not disagree with itself", () => {
  const twice = { ...feeds.worksonduo, observations: [...feeds.worksonduo.observations, { ...feeds.worksonduo.observations[0], presentation: "letterboxed" }] };
  const library = buildLibrary({ worksonduo: twice });
  assert.equal(library.repeated, 1);
  const app = library.apps.get(twice.observations[0].appId);
  assert.equal(app?.observations.length, 1);
  assert.notEqual(app?.reading.kind, "disagree");
});

test("a provider that could not be read leaves the others standing", () => {
  const library = buildLibrary({ worksonduo: feeds.worksonduo, duokits: null });
  assert.equal(library.apps.size, feeds.worksonduo.observations.length);
  assert.ok([...library.apps.values()].every((app) => app.observations.every((item) => item.provider === "worksonduo")));
});

test("search ranks a name that starts with the query first, and reaches the developer", () => {
  const { listed } = buildLibrary(feeds);
  assert.equal(searchApps(listed, "", null).length, listed.length);
  assert.equal(searchApps(listed, "net")[0].id, NETFLIX);
  assert.equal(searchApps(listed, "  NETFLIX ")[0].id, NETFLIX);
  assert.ok(searchApps(listed, "notion labs").some((app) => app.id === NOTION), "developer words count");
  assert.deepEqual(searchApps(listed, "no such app anywhere"), []);
  const startsWith = searchApps(listed, "n");
  assert.ok(startsWith.findIndex((app) => !app.find.startsWith("n")) === -1
    || startsWith.findIndex((app) => !app.find.startsWith("n")) >= startsWith.filter((app) => app.find.startsWith("n")).length);
});

test("a filter narrows by reading, and `tested` cuts across", () => {
  const { listed, counts } = buildLibrary(feeds);
  assert.deepEqual(searchApps(listed, "", "tested").map((app) => app.id), [MCDONALDS]);
  assert.equal(searchApps(listed, "", "disagree").length, counts.disagree);
  assert.deepEqual(searchApps(listed, "netflix", "disagree"), []);
});

test("a link's own words give a display name, and nothing else does", () => {
  assert.equal(nameFromLink("https://apps.apple.com/de/app/targobank-banking/id1441312370"), "Targobank Banking");
  assert.equal(nameFromLink("https://apps.apple.com/us/app/id1441312370"), null);
  assert.equal(nameFromLink("https://apps.apple.com/us/app/%E0%A4%A/id1"), null);
  assert.equal(blankApp(7, "Seven").reading.kind, "nothing");
});
