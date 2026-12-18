// @ts-check
/**
 * Writes everything the app and its two extensions bundle that is generated:
 *
 *   node products/ios/resources.mjs
 *
 * Into `Foldfinch/Resources/`:
 * - `direction.html`      the interface, built from `design/direction/`
 * - `feeds.json`          which files the app may fetch: every provider in the registry that has a feed
 * - `sample-<id>.json`    one small real file per provider, from `fixtures/`, for launches that name a scene
 * - `core.js`             the core as the screens and actions run it in JavaScriptCore, from `Foldfinch/core/`
 *
 * Into `SafariExtension/Resources/`:
 * - `manifest.json`       from `SafariExtension/web/`, with the app's version
 * - `content.js`          the page script and everything it imports, as one file that loads nothing
 * - `background.js`       as written
 * - `feeds.json`          the same list the app gets
 *
 * Into `ShareExtension/Resources/`:
 * - `core.js`             the same core the app gets: the lookup is native and draws what it answers
 * - `feeds.json`          the same list the app gets
 *
 * None of them keeps a provider list of its own. Adding a feed to the registry in `compat-core` is what adds it here.
 */
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PROVIDERS } from "../../packages/compat-core/src/index.js";
import { bundleScript, sectionStyles } from "../../design/direction/bundle.mjs";
import { SAMPLE_CUT_ON, sampleFiles } from "../../design/direction/specimens.mjs";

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
// One function around the whole script: the engine keeps only the `core` it sets.
const core = `(() => {\n${bundleScript(resolve(here, "Foldfinch/core/core.js"), { SAMPLE_CUT_ON })}\n})();\n`;
writeFileSync(resolve(out, "core.js"), core);
console.log(`${out}\n${feeds.length} feeds: ${feeds.map((feed) => feed.id).join(", ")} · core.js ${(core.length / 1024).toFixed(0)} KB`);

// ── The Safari extension ──
const web = resolve(here, "SafariExtension/web");
const extension = resolve(here, "SafariExtension/Resources");
mkdirSync(extension, { recursive: true });

// Safari wants an extension to carry its app's version. The project file is where that is written.
const version = /^\s*MARKETING_VERSION:\s*"([\d.]+)"/m.exec(readFileSync(resolve(here, "project.yml"), "utf8"))?.[1];
if (!version) throw new Error("No MARKETING_VERSION in project.yml.");
const manifest = { ...JSON.parse(readFileSync(resolve(web, "manifest.json"), "utf8")), version };
writeFileSync(resolve(extension, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");

// One function around the whole script, so nothing it declares is left where the page could meet it.
const page = bundleScript(resolve(web, "content.js"), { SECTION_CSS: sectionStyles() });
writeFileSync(resolve(extension, "content.js"), `(() => {\n${page}\n})();\n`);
copyFileSync(resolve(web, "background.js"), resolve(extension, "background.js"));
writeFileSync(resolve(extension, "feeds.json"), JSON.stringify(feeds, null, 2) + "\n");
console.log(`${extension}\ncontent.js ${(page.length / 1024).toFixed(0)} KB · version ${version}`);

// ── The Share Sheet extension ──
const share = resolve(here, "ShareExtension/Resources");
mkdirSync(share, { recursive: true });

writeFileSync(resolve(share, "core.js"), core);
writeFileSync(resolve(share, "feeds.json"), JSON.stringify(feeds, null, 2) + "\n");
console.log(`${share}\ncore.js and ${feeds.length} feeds, as the app has them`);
