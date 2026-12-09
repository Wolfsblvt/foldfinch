// @ts-check
/**
 * Writes everything the app bundles that is generated, into `Foldfinch/Resources/`:
 *
 *   node products/ios/resources.mjs
 *
 * - `direction.html`      the interface, built from `design/direction/`
 * - `feeds.json`          which files the app may fetch: every provider in the registry that has a feed
 * - `sample-<id>.json`    one small real file per provider, from `fixtures/`, for launches that name a scene
 *
 * The app keeps no provider list of its own. Adding a feed to the registry in `compat-core` is what adds it here.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PROVIDERS } from "../../packages/compat-core/src/index.js";
import { sampleFiles } from "../../design/direction/specimens.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const out = resolve(here, "Foldfinch/Resources");
mkdirSync(out, { recursive: true });

execFileSync(process.execPath, [resolve(here, "../../design/direction/build.mjs"), resolve(out, "direction.html")], { stdio: "inherit" });

const feeds = PROVIDERS.flatMap((provider) => provider.feed ? [{ id: provider.id, url: provider.feed.url }] : []);
writeFileSync(resolve(out, "feeds.json"), JSON.stringify(feeds, null, 2) + "\n");

const samples = sampleFiles();
for (const { id } of feeds) {
  if (!samples[id]) throw new Error(`No sample for ${id} in fixtures/providers/.`);
  writeFileSync(resolve(out, `sample-${id}.json`), JSON.stringify(samples[id]) + "\n");
}
console.log(`${out}\n${feeds.length} feeds: ${feeds.map((feed) => feed.id).join(", ")}`);
