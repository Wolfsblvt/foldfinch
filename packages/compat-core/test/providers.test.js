import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { normalizeDuoKits, normalizeWorksOnDuo } from "../src/index.js";

const specimen = (name) =>
  JSON.parse(readFileSync(new URL(`../../../fixtures/providers/${name}.specimen.json`, import.meta.url), "utf8"));

const byApp = (snapshot, appId) => snapshot.observations.find((observation) => observation.appId === appId);

const NETFLIX = 363590051;
const WHATSAPP = 310633997;

test("WorksOnDuo: a real specimen normalizes completely", () => {
  const snapshot = normalizeWorksOnDuo(specimen("worksonduo"));
  assert.equal(snapshot.observations.length, 7);
  assert.deepEqual(snapshot.rejected, []);
  assert.deepEqual(snapshot.unrecognized, []);
  assert.equal(snapshot.providerUpdatedAt, "2026-12-08");
  assert.match(snapshot.license, /CC BY 4\.0/);
});

test("WorksOnDuo: build metadata is not a device test", () => {
  const petitPlanet = byApp(normalizeWorksOnDuo(specimen("worksonduo")), 6776621908);
  assert.equal(petitPlanet.presentation, "letterboxed");
  assert.equal(petitPlanet.basis, "build-metadata");
  assert.equal(petitPlanet.deviceTested, null);
});

test("WorksOnDuo: a staff test is the only device test", () => {
  const mcdonalds = byApp(normalizeWorksOnDuo(specimen("worksonduo")), 922103212);
  assert.equal(mcdonalds.basis, "device-test");
  assert.equal(mcdonalds.deviceTested, true);
  assert.equal(mcdonalds.evidence[0].kind, "device-test", "strongest evidence comes first");
});

test("WorksOnDuo: an Apple showcase stays editorial, and no evidence stays unknown", () => {
  const snapshot = normalizeWorksOnDuo(specimen("worksonduo"));
  const netflix = byApp(snapshot, NETFLIX);
  assert.equal(netflix.presentation, "duo-specific");
  assert.equal(netflix.basis, "platform-editorial");
  assert.equal(netflix.deviceTested, null);

  const douyin = byApp(snapshot, 1142110895);
  assert.equal(douyin.presentation, "unknown");
  assert.equal(douyin.basis, "none");
  assert.equal(douyin.storefront, "cn");
  assert.deepEqual(douyin.evidence, []);
});

test("DuoKits: a real specimen normalizes completely", () => {
  const snapshot = normalizeDuoKits(specimen("duokits"));
  assert.equal(snapshot.observations.length, 8);
  assert.deepEqual(snapshot.rejected, []);
  assert.deepEqual(snapshot.unrecognized, []);
  assert.equal(snapshot.license, "https://creativecommons.org/licenses/by/4.0/");
});

test("DuoKits: 'compatible' means letterboxed, with the provider's own label kept", () => {
  const compatible = normalizeDuoKits(specimen("duokits")).observations.find((o) => o.originalStatus === "compatible");
  assert.equal(compatible.presentation, "letterboxed");
  assert.equal(compatible.originalLabel, "Compatible");
});

test("DuoKits: a claim and a product lead say nothing about presentation", () => {
  const snapshot = normalizeDuoKits(specimen("duokits"));
  const claimed = snapshot.observations.find((o) => o.originalStatus === "claimed");
  assert.equal(claimed.presentation, "unknown");
  assert.notEqual(claimed.basis, "none");

  const pending = byApp(snapshot, WHATSAPP);
  assert.equal(pending.presentation, "unknown");
  assert.equal(pending.basis, "none");
});

test("DuoKits: an explicit 'not tested on device' is kept as false, not unknown", () => {
  const netflix = byApp(normalizeDuoKits(specimen("duokits")), NETFLIX);
  assert.equal(netflix.presentation, "duo-specific");
  assert.equal(netflix.basis, "platform-editorial");
  assert.equal(netflix.deviceTested, false);
});

test("DuoKits: the App Store ID comes from the URL, with or without storefront", () => {
  const placify = byApp(normalizeDuoKits(specimen("duokits")), 6739698007);
  assert.equal(placify.storefront, null);
});

test("the same app is found in both providers by App Store ID alone", () => {
  const worksOnDuo = byApp(normalizeWorksOnDuo(specimen("worksonduo")), WHATSAPP);
  const duoKits = byApp(normalizeDuoKits(specimen("duokits")), WHATSAPP);
  assert.equal(worksOnDuo.presentation, "fills-display");
  assert.equal(duoKits.presentation, "unknown");
  assert.notEqual(worksOnDuo.appName, duoKits.appName, "names differ between providers; only the ID matches");
  assert.equal(typeof worksOnDuo.developer, "string", "the developer is carried as the provider lists it");
  assert.equal(typeof duoKits.developer, "string");
});

test("bad records are rejected one by one; the rest of the feed survives", () => {
  const snapshot = normalizeWorksOnDuo({
    apps: [
      null,
      { name: "No identity", status: "optimized", confidence: "developer", evidence: [] },
      { id: 1, appStoreUrl: "https://apps.apple.com/us/app/x/id2", status: "optimized", confidence: "none" },
      { id: 363590051, name: "Kept", status: "optimized", confidence: "apple", evidence: "not a list" },
    ],
  });
  assert.equal(snapshot.observations.length, 1);
  assert.deepEqual(snapshot.rejected.map((r) => r.index), [0, 1, 2]);
});

test("values this version does not know are surfaced, never guessed", () => {
  const snapshot = normalizeWorksOnDuo({
    apps: [{ id: 5, status: "foldable-plus", confidence: "vibes", evidence: [{ type: "dream", url: "https://x.test" }] }],
  });
  assert.equal(snapshot.observations[0].presentation, "unrecognized");
  assert.equal(snapshot.observations[0].originalStatus, "foldable-plus");
  assert.deepEqual(snapshot.unrecognized, ["confidence:vibes", "evidence:dream", "status:foldable-plus"]);
});

test("links that are not web links never reach the UI", () => {
  const snapshot = normalizeDuoKits({
    apps: [
      {
        name: "Hostile",
        url: "javascript:alert(1)",
        tier: "built",
        appStoreUrl: "https://apps.apple.com/us/app/x/id9",
        verified: { method: "store-text", testedOnDevice: false, sourceUrl: "data:text/html,x" },
        evidence: { sources: ["file:///etc/passwd", "https://ok.test/a"] },
      },
    ],
  });
  const [observation] = snapshot.observations;
  assert.equal(observation.recordUrl, null);
  assert.deepEqual(observation.evidence.map((item) => item.url), ["https://ok.test/a"]);
});

test("a payload that is not a feed fails loudly", () => {
  assert.throws(() => normalizeWorksOnDuo({ error: "maintenance" }), TypeError);
  assert.throws(() => normalizeDuoKits("<html>"), TypeError);
});
