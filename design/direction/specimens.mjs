// @ts-check
/**
 * Every provider specimen in `fixtures/`, normalized by the real core. The build and the tests both
 * read their data here, so the rendered direction and its checks see the same observations.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PROVIDERS } from "../../packages/compat-core/src/index.js";

export const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

export function loadSpecimens() {
  /** @type {any[]} */ const observations = [];
  /** @type {Record<string, any>} */ const snapshots = {};
  /** @type {Record<number, string>} */ const developers = {};

  for (const provider of PROVIDERS) {
    if (!provider.feed) continue;
    for (const variant of ["specimen", "overlap.specimen"]) {
      const path = resolve(root, `fixtures/providers/${provider.id}.${variant}.json`);
      if (!existsSync(path)) continue;
      const raw = JSON.parse(readFileSync(path, "utf8"));
      const snapshot = provider.feed.normalize(raw);
      if (snapshot.rejected.length || snapshot.unrecognized.length) {
        throw new Error(`${provider.id}.${variant}: ${snapshot.rejected.length} rejected, unrecognized ${snapshot.unrecognized}`);
      }
      observations.push(...snapshot.observations);
      const known = snapshots[provider.id];
      snapshots[provider.id] = {
        providerUpdatedAt: [known?.providerUpdatedAt, snapshot.providerUpdatedAt].filter(Boolean).sort().pop() ?? null,
        license: snapshot.license,
        count: (known?.count ?? 0) + snapshot.observations.length,
      };
      // Developer names are not part of an observation yet. Read here for display only.
      snapshot.observations.forEach((observation, index) => {
        const developer = raw.apps[index]?.developer;
        if (typeof developer === "string" && developer.trim()) developers[observation.appId] ??= developer.trim();
      });
    }
  }
  return { observations, snapshots, developers };
}
