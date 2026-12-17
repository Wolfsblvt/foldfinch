/**
 * Makes the App Store screenshots from the photographs a build took.
 *
 *   node products/ios/store/build.mjs [photographs] [output] [--stamp=<which build>] [--no-pictures]
 *
 * `photographs` is the directory `ci/screenshots.py` wrote, with `photographs.json`; it defaults to
 * `artifacts/photographs`. `output` defaults to `artifacts/app-store`.
 *
 * For every look in `images.json` and every set (iPhone Duo, iPhone, iPad) it writes each image as a page
 * under `pages/` and, where a Chromium-family browser is installed, as a PNG at the exact size App Store
 * Connect takes, without an alpha channel, under `<look>/<set>/`. `index.html` puts each set's images side by
 * side, look by look, as a store page shows them; `listing.md` is the page's words, copied beside them.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadSpecimens } from "../../../design/direction/specimens.mjs";
import { png } from "../../../brand/source/foldfinch/raster.mjs";
import { UNDRAWN, pixelsOf, reachAcross } from "../showcase/png.mjs";
import { drawPage, findBrowser } from "../showcase/browser.mjs";
import { SETS, esc, fieldsOf, fileName, imageHtml, listingProblems, page, photographOf, problems, readImage } from "./lib.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../../..");
const args = process.argv.slice(2);
const named = args.filter((arg) => !arg.startsWith("--"));
const flag = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? null;
const photographs = resolve(named[0] ?? resolve(root, "artifacts/photographs"));
const output = resolve(named[1] ?? resolve(root, "artifacts/app-store"));
const given = flag("stamp");
const stamp = given ? (/^[0-9a-f]{40}$/.test(given) ? `commit ${given.slice(0, 7)}` : given) : null;

const written = JSON.parse(readFileSync(resolve(here, "images.json"), "utf8"));
const wrong = problems(written, { apps: [...new Set(loadSpecimens().observations.map((item) => item.appId))] });
const listing = readFileSync(resolve(here, "listing.md"), "utf8");
wrong.push(...listingProblems(fieldsOf(listing)).map((problem) => `listing.md: ${problem}`));
if (wrong.length) {
  console.error(`The App Store page cannot be built:\n- ${wrong.join("\n- ")}`);
  process.exit(1);
}
const images = written.images.map(readImage);
const looks = /** @type {import("./lib.mjs").LOOKS[number][]} */ (written.looks);
const kinds = /** @type {(keyof typeof SETS)[]} */ (Object.keys(SETS));

const record = resolve(photographs, "photographs.json");
if (!existsSync(record)) {
  console.error(`No photographs.json in ${photographs}.\nGive the directory a run's foldfinch-screenshots artifact was downloaded to.`);
  process.exit(1);
}
const taken = JSON.parse(readFileSync(record, "utf8"));

for (const part of ["pages", "photographs", "assets", ".browser", ...looks]) rmSync(resolve(output, part), { recursive: true, force: true });
for (const part of ["photographs", "assets"]) mkdirSync(resolve(output, part), { recursive: true });
const lockups = { night: "lockup-on-dark.svg", paper: "lockup-on-light.svg" };
for (const [file, from] of [["lockup-on-dark.svg", "on-dark.svg"], ["lockup-on-light.svg", "on-light.svg"]]) {
  copyFileSync(resolve(root, "brand/bundle/foldfinch/assets/lockup-default", from), resolve(output, "assets", file));
}
copyFileSync(resolve(here, "listing.md"), resolve(output, "listing.md"));
const css = readFileSync(resolve(here, "store.css"), "utf8");

/** Which photograph file each image of a set uses, or null where none usable was taken. */
const usable = new Map();
/** @param {string} file */
function check(file) {
  if (!usable.has(file)) {
    const reach = existsSync(resolve(photographs, file)) ? reachAcross(readFileSync(resolve(photographs, file))) : 0;
    const ok = reach === null || reach >= UNDRAWN;
    if (!ok) console.warn(`${file} is drawn across only ${Math.round((reach ?? 0) * 100)}% of its width; the screen had not drawn when it was photographed`);
    else copyFileSync(resolve(photographs, file), resolve(output, "photographs", file));
    usable.set(file, ok);
  }
  return usable.get(file);
}

/** @type {{ look: string, kind: keyof typeof SETS, image: import("./lib.mjs").Image, name: string, whole: boolean }[]} */ const made = [];
for (const look of looks) {
  for (const kind of kinds) {
    mkdirSync(resolve(output, "pages", look, kind), { recursive: true });
    for (const [index, image] of images.entries()) {
      const name = fileName(image, index);
      const files = (image.sets[kind] ?? []).map((wanted) => {
        const file = photographOf(taken, kind, wanted)?.file ?? null;
        return file && check(file) ? file : null;
      });
      const html = imageHtml(image, kind, files.map((file) => file && `../../../photographs/${file}`), { look, lockup: `../../../assets/${lockups[look]}` });
      writeFileSync(resolve(output, "pages", look, kind, `${name}.html`), page(html, css));
      made.push({ look, kind, image, name, whole: files.every(Boolean) });
    }
  }
}

const browser = args.includes("--no-pictures") ? null : findBrowser();
/** @type {Set<string>} */ const pictured = new Set();
if (browser) {
  const profile = resolve(output, ".browser");
  for (const { look, kind, name, whole } of made) {
    // An image with a photograph missing would look finished from far off, so it is not made.
    if (!whole) continue;
    const set = SETS[kind];
    mkdirSync(resolve(output, look, kind), { recursive: true });
    const target = resolve(output, look, kind, `${name}.png`);
    const { made: drawn, said } = drawPage(browser, {
      page: resolve(output, "pages", look, kind, `${name}.html`), target, width: set.width / set.scale, height: set.height / set.scale, scale: set.scale, profile,
    });
    // Apple takes no alpha channel, so the browser's picture is written again as plain RGB.
    const read = drawn ? pixelsOf(readFileSync(target)) : null;
    if (!read || read.width !== set.width || read.height !== set.height) {
      console.warn(`${look}/${kind}/${name}: the browser did not make the image${said ? ` (${said})` : ""}`);
      rmSync(target, { force: true });
      continue;
    }
    const rgba = Buffer.alloc(read.width * read.height * 4, 255);
    for (let at = 0, to = 0; at < read.pixels.length; at += read.channels, to += 4) read.pixels.copy(rgba, to, at, at + 3);
    writeFileSync(target, png(read.width, read.height, rgba, true));
    pictured.add(`${look}/${kind}/${name}`);
  }
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}

// The contact sheet: each set's images side by side, as the store lines them up, one look after another.
const rows = looks.map((look) => `<section><h2>${esc(look === "night" ? "Night" : "Paper")}</h2>${kinds.map((kind) => {
  const set = SETS[kind];
  const cells = made.filter((item) => item.look === look && item.kind === kind).map(({ image, name }) => {
    const key = `${look}/${kind}/${name}`;
    const inner = pictured.has(key)
      ? `<a href="${key}.png"><img src="${key}.png" alt="${esc(image.title)}"></a>`
      : `<iframe src="pages/${key}.html" title="${esc(image.title)}" style="width:${set.width / set.scale}px;height:${set.height / set.scale}px"></iframe>`;
    return `<figure style="--w:${set.width};--h:${set.height}">${inner}<figcaption>${esc(name)}</figcaption></figure>`;
  }).join("");
  return `<h3>${esc(set.name)} · ${set.width} × ${set.height}</h3><div class="row">${cells}</div>`;
}).join("")}</section>`).join("");
const sheet = "body{font:15px/1.45 -apple-system,BlinkMacSystemFont,'Segoe UI',system-ui,sans-serif;color:#1c1c1e;background:#e9ebec;margin:0;padding:28px}h1{font-size:26px}h2{margin:36px 0 4px;font-size:22px}h3{margin:20px 0 10px;font-size:14px;color:#55606a;font-weight:600}.row{display:flex;gap:14px;overflow-x:auto;padding-bottom:8px}figure{flex:none;width:calc(560px * var(--w) / var(--h))}figure img,figure iframe{display:block;width:100%;height:auto;aspect-ratio:var(--w)/var(--h);border-radius:14px;border:0;background:#fff;transform-origin:0 0}figcaption{font-size:12px;color:#55606a;margin-top:6px}p{max-width:80ch}";
writeFileSync(resolve(output, "index.html"), `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Foldfinch App Store images</title><style>${sheet}</style><body><h1>Foldfinch App Store images</h1><p>${images.length} images per set, made from the photographs of one build${stamp ? `, ${esc(stamp)}` : ""}. The words for the page are in <a href="listing.md">listing.md</a>; the list of images is <code>products/ios/store/images.json</code>.</p>${rows}</body></html>\n`);

const missing = made.filter((item) => !item.whole);
for (const item of missing) console.warn(`${item.look}/${item.kind}/${item.name}: a photograph is missing or undrawn`);
console.log(`${output}\n${made.length} images in ${looks.length} looks · ${pictured.size} made as PNG${browser ? "" : " (no browser found; the pages under pages/ hold them)"} · ${missing.length} with a photograph missing or undrawn`);
// The Duo set is photographed on every run; the iPhone and iPad sets only when a run photographs those devices.
const duoMissing = missing.some((item) => item.kind === "duo");
if (duoMissing || (browser && made.some((item) => item.whole && !pictured.has(`${item.look}/${item.kind}/${item.name}`)))) process.exit(1);
