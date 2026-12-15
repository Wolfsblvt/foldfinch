// @ts-check
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { PROVIDERS, providerById, providerLinks } from "../src/index.js";

const specimen = (name) =>
  JSON.parse(readFileSync(new URL(`../../../fixtures/providers/${name}.specimen.json`, import.meta.url), "utf8"));

test("provider ids are unique and every URL is https", () => {
  const ids = PROVIDERS.map((provider) => provider.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const provider of PROVIDERS) {
    const urls = [provider.homepage, provider.reportUrl, provider.feed?.url, provider.searchUrl?.replace("{query}", "x")];
    for (const url of urls.filter(Boolean)) assert.equal(new URL(/** @type {string} */ (url)).protocol, "https:");
  }
});

test("a provider can exist without a feed", () => {
  const withoutFeed = PROVIDERS.filter((provider) => provider.feed === null);
  assert.ok(withoutFeed.length > 0);
  for (const provider of withoutFeed) assert.ok(provider.reportUrl, `${provider.id} still leads somewhere`);
});

test("every feed normalizes its own specimen through the registry", () => {
  for (const provider of PROVIDERS) {
    if (!provider.feed) continue;
    const snapshot = provider.feed.normalize(specimen(provider.id));
    assert.equal(snapshot.provider, provider.id);
    assert.ok(snapshot.observations.length > 0);
  }
});

test("every provider says what is read from it, on what terms, and what reporting there is like", () => {
  for (const provider of PROVIDERS) {
    assert.ok(provider.reads.length > 20 && provider.reuse.length > 10, provider.id);
    // A route to report and a line about it come together.
    assert.equal(Boolean(provider.reportUrl), Boolean(provider.reportHow), provider.id);
    // Nothing is read from a provider without a feed, and its entry says so.
    if (!provider.feed) assert.match(provider.reads, /^Nothing\./, provider.id);
  }
});

test("a feed names its licence, and its own words are the table its adapter reads by", () => {
  for (const provider of PROVIDERS.filter((item) => item.feed)) {
    const feed = /** @type {NonNullable<typeof provider.feed>} */ (provider.feed);
    assert.ok(feed.licenseUrl.startsWith("https://") && feed.licenseName && feed.attribution.includes(feed.licenseName), provider.id);
    assert.ok(feed.words.field && Object.keys(feed.words.presentation).length > 0, provider.id);
    // Every word in the table is one the adapter does not call unrecognized.
    for (const word of Object.keys(feed.words.presentation)) {
      const key = feed.words.field;
      const snapshot = feed.normalize({ apps: [{ id: 5, appStoreUrl: "https://apps.apple.com/us/app/x/id5", [key]: word }] });
      assert.ok(!snapshot.unrecognized.some((item) => item.startsWith(`${key}:`)), `${provider.id} does not read its own word ${word}`);
    }
  }
});

test("providerById returns null for an unknown id", () => {
  assert.equal(providerById("worksonduo")?.name, "WorksOnDuo");
  assert.equal(providerById("nope"), null);
});

test("quick links prefer the provider's own record page", () => {
  const { observations } = /** @type {any} */ (providerById("worksonduo")).feed.normalize(specimen("worksonduo"));
  const netflix = observations.filter((item) => item.appId === 363590051);
  const links = providerLinks({ name: "Netflix", observations: netflix });

  assert.equal(links.length, PROVIDERS.length);
  assert.deepEqual(links.find((link) => link.provider === "worksonduo"), {
    provider: "worksonduo",
    kind: "record",
    url: netflix[0].recordUrl,
  });
  assert.deepEqual(links.find((link) => link.provider === "isitduoready"), {
    provider: "isitduoready",
    kind: "search",
    url: "https://isitduoready.com/apps?q=Netflix",
  });
  assert.equal(links.find((link) => link.provider === "duokits")?.kind, "home");
});

test("search links encode the app name", () => {
  const link = providerLinks({ name: " Tom & Jerry: Chase? " }).find((item) => item.provider === "fitsduo");
  assert.equal(link?.url, "https://fitsduo.com/?q=Tom%20%26%20Jerry%3A%20Chase%3F");
});

test("without a name, links fall back to the homepage", () => {
  for (const link of providerLinks()) assert.equal(link.kind, "home");
});
