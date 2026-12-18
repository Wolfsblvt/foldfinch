// @ts-check
/**
 * Every provider specimen in `fixtures/`, as one sample file per provider and normalized by the real
 * core. The build and the tests both read their data here, so the rendered direction and its checks
 * see the same observations.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PROVIDERS } from "../../packages/compat-core/src/index.js";

export const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

/** The day the sample was cut from the providers' files. A screen that shows it says it was downloaded then. */
export const SAMPLE_CUT_ON = "2026-12-09";

/**
 * One sample file per provider with a feed: the specimens' records together under the first
 * specimen's own top-level fields. It has the shape of the provider's real file, so whatever reads
 * the real file can be exercised on it.
 *
 * @returns {Record<string, any>} By provider id.
 */
export function sampleFiles() {
  /** @type {Record<string, any>} */ const files = {};
  for (const provider of PROVIDERS) {
    if (!provider.feed) continue;
    for (const variant of ["specimen", "overlap.specimen"]) {
      const path = resolve(root, `fixtures/providers/${provider.id}.${variant}.json`);
      if (!existsSync(path)) continue;
      const raw = JSON.parse(readFileSync(path, "utf8"));
      if (files[provider.id]) files[provider.id].apps.push(...raw.apps);
      else files[provider.id] = raw;
    }
  }
  return files;
}

export function loadSpecimens() {
  /** @type {Record<string, { providerUpdatedAt: string | null, license: string | null, observations: any[] }>} */
  const feeds = {};
  for (const [id, raw] of Object.entries(sampleFiles())) {
    const snapshot = /** @type {any} */ (PROVIDERS.find((provider) => provider.id === id)).feed.normalize(raw);
    if (snapshot.rejected.length || snapshot.unrecognized.length) {
      throw new Error(`${id}: ${snapshot.rejected.length} rejected, unrecognized ${snapshot.unrecognized}`);
    }
    feeds[id] = { providerUpdatedAt: snapshot.providerUpdatedAt, license: snapshot.license, observations: snapshot.observations };
  }
  return { feeds, observations: Object.values(feeds).flatMap((feed) => feed.observations) };
}
