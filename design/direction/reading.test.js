// @ts-check
import assert from "node:assert/strict";
import { test } from "node:test";
import { PROVIDERS } from "../../packages/compat-core/src/index.js";
import { BASIS_WORDS, PRESENTATION_WORDS, deviceLine, readApp, reportRoutes, sharedEvidence, statementKind } from "./reading.js";
import { loadSpecimens } from "./specimens.mjs";

const { observations } = loadSpecimens();
/** @param {number} appId */
const of = (appId) => observations.filter((item) => item.appId === appId);

const PETIT_PLANET = 6776621908, NETFLIX = 363590051, NOTION = 1232780281, MCDONALDS = 922103212,
  WHATSAPP = 310633997, DOUYIN = 1142110895, TODAY_ONLY = 6758072292;

test("every presentation and basis the core can produce has words", () => {
  for (const item of observations) {
    assert.ok(PRESENTATION_WORDS[statementKind(item)], `no words for ${item.presentation}`);
    assert.ok(BASIS_WORDS[item.basis], `no words for basis ${item.basis}`);
  }
});

test("no observation at all reads as nothing known, never as a verdict", () => {
  const reading = readApp([]);
  assert.equal(reading.kind, "nothing");
  assert.equal(reading.lead, null);
  assert.equal(reading.tested, false);
});

test("one source: its statement leads, and an inference is not a test", () => {
  const reading = readApp(of(PETIT_PLANET));
  assert.equal(reading.kind, "letterboxed");
  assert.equal(reading.lead?.basis, "build-metadata");
  assert.equal(reading.tested, false);
  assert.equal(deviceLine(/** @type {any} */ (reading.lead)), "No device test on record");
});

test("only an explicit device test earns the solid mark", () => {
  const reading = readApp(of(MCDONALDS));
  assert.equal(reading.kind, "letterboxed");
  assert.equal(reading.tested, true);
  assert.equal(deviceLine(/** @type {any} */ (reading.lead)), "Tested on a Duo");
  const tested = observations.filter((item) => item.deviceTested === true);
  assert.equal(tested.length, 1, "the specimens hold exactly one device test");
});

test("an explicit no and a missing value read differently", () => {
  assert.equal(deviceLine(/** @type {any} */ ({ deviceTested: false })), "Not tested on a device");
  assert.equal(deviceLine(/** @type {any} */ ({ deviceTested: null })), "No device test on record");
});

test("agreeing sources read as one statement, and a shared origin is found", () => {
  const reading = readApp(of(NETFLIX));
  assert.equal(reading.kind, "duo-specific");
  assert.equal(reading.sides.length, 1);
  assert.equal(reading.sides[0].observations.length, 2);
  assert.equal(reading.shared.length >= 1, true, "both directories cite Apple's announcement");
  assert.deepEqual([...reading.shared[0].providers].sort(), ["duokits", "worksonduo"]);
});

test("an app's own store page is not a shared finding", () => {
  const storePage = { kind: "store-listing", originalKind: "x", url: "https://apps.apple.com/us/app/id1", date: null };
  const pair = [
    { provider: "a", evidence: [storePage] },
    { provider: "b", evidence: [storePage] },
  ];
  assert.deepEqual(sharedEvidence(/** @type {any} */ (pair)), []);
});

test("differing statements read as disagreement and no side is picked", () => {
  const reading = readApp(of(NOTION));
  assert.equal(reading.kind, "disagree");
  assert.equal(reading.lead, null);
  assert.deepEqual(reading.sides.map((side) => side.kind).sort(), ["duo-specific", "letterboxed"]);
  assert.equal(reading.sides.flatMap((side) => side.observations).length, 2);
});

test("a stronger basis does not win a disagreement", () => {
  const [a, b] = of(NOTION);
  const reading = readApp([{ ...a, basis: "device-test", deviceTested: true }, b]);
  assert.equal(reading.kind, "disagree");
  assert.equal(reading.lead, null);
  assert.equal(reading.tested, true);
});

test("a source that has not said how the app looks does not create a disagreement", () => {
  const reading = readApp(of(WHATSAPP));
  assert.equal(reading.kind, "fills-display");
  assert.equal(reading.sides.length, 1);
});

test("a mention and a bare listing stay what they are", () => {
  assert.equal(readApp(of(TODAY_ONLY)).kind, "mentioned");
  assert.equal(readApp(of(DOUYIN)).kind, "listed");
});

test("the reading does not depend on the order observations arrive in", () => {
  for (const appId of new Set(observations.map((item) => item.appId))) {
    const forward = readApp(of(appId));
    const backward = readApp([...of(appId)].reverse());
    assert.equal(backward.kind, forward.kind);
    assert.equal(backward.lead?.provider, forward.lead?.provider);
  }
});

test("reports route by intent: experience to owner communities, corrections to their source", () => {
  const routes = reportRoutes(of(PETIT_PLANET), PROVIDERS);
  const by = (/** @type {string} */ intent) => routes.filter((route) => route.intent === intent).map((route) => route.provider);
  assert.deepEqual(by("tried").sort(), PROVIDERS.filter((item) => item.ownerReports && item.reportUrl).map((item) => item.id).sort());
  assert.deepEqual(by("wrong"), ["worksonduo"]);
  assert.deepEqual(by("missing"), ["duokits"]);
  for (const route of routes) assert.match(route.url, /^https:\/\//);
});

test("an app no directory lists can still be reported everywhere it could be", () => {
  const routes = reportRoutes([], PROVIDERS);
  assert.equal(routes.some((route) => route.intent === "wrong"), false);
  assert.equal(routes.filter((route) => route.intent === "missing").length, 2);
});
