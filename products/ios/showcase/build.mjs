/**
 * Makes the showcase pictures from the photographs a build took.
 *
 *   node products/ios/showcase/build.mjs [photographs] [output] [--stamp=<which build>] [--no-pictures]
 *
 * `photographs` is the directory `ci/screenshots.py` wrote: its PNG files and `photographs.json`, which
 * says which file shows which scene. It defaults to `artifacts/photographs`, where a downloaded
 * `foldfinch-screenshots` artifact goes. `output` defaults to `artifacts/showcase`.
 *
 * It writes `index.html` with every picture and its caption, `captions.md` to paste from, one page per
 * picture under `pages/`, and, where a Chromium-family browser is installed, each picture as a PNG
 * under `pictures/`. `SHOWCASE_BROWSER` names the browser to use. Without one the pages are still
 * written and this says so. The browser runs headless on a profile of its own inside the output.
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, openSync, readFileSync, readSync, closeSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { PROVIDERS } from "../../../packages/compat-core/src/index.js";
import { loadSpecimens } from "../../../design/direction/specimens.mjs";
import { canvasOf, captions, card, esc, fileName, footnote, heading, page, photographOf, problems, readShot } from "./lib.mjs";
import { UNDRAWN, oneColourShare } from "./png.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../../..");
const args = process.argv.slice(2);
const named = args.filter((arg) => !arg.startsWith("--"));
const flag = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? null;
const photographs = resolve(named[0] ?? resolve(root, "artifacts/photographs"));
const output = resolve(named[1] ?? resolve(root, "artifacts/showcase"));
// A commit is named by its first seven characters; anything else is said as given.
const given = flag("stamp");
const stamp = given ? (/^[0-9a-f]{40}$/.test(given) ? `commit ${given.slice(0, 7)}` : given) : null;

const names = Object.fromEntries(PROVIDERS.map((provider) => [provider.id, provider.name]));
const written = JSON.parse(readFileSync(resolve(here, "shots.json"), "utf8")).shots;
const wrong = problems(written, { sources: Object.keys(names), apps: [...new Set(loadSpecimens().observations.map((item) => item.appId))] });
if (wrong.length) {
  console.error(`shots.json cannot be built:\n- ${wrong.join("\n- ")}`);
  process.exit(1);
}
const shots = written.map(readShot);

const record = resolve(photographs, "photographs.json");
if (!existsSync(record)) {
  console.error(`No photographs.json in ${photographs}.\nGive the directory a run's foldfinch-screenshots artifact was downloaded to.`);
  process.exit(1);
}
const taken = JSON.parse(readFileSync(record, "utf8"));

for (const part of ["pages", "pictures", "photographs", ".browser"]) rmSync(resolve(output, part), { recursive: true, force: true });
for (const part of ["pages", "pictures", "photographs"]) mkdirSync(resolve(output, part), { recursive: true });

const css = readFileSync(resolve(here, "showcase.css"), "utf8");
const about = { names, stamp };
/** @type {{ shot: import("./lib.mjs").Shot, name: string, whole: boolean }[]} */ const made = [];
/** @type {Set<string>} */ const undrawn = new Set();
for (const [index, shot] of shots.entries()) {
  const name = fileName(shot, index);
  const files = shot.photographs.map((wanted) => {
    const file = photographOf(taken, wanted)?.file ?? null;
    if (!file || !existsSync(resolve(photographs, file))) return null;
    // A screen photographed before its page had drawn would pass for a picture of the app, so it is refused.
    const share = oneColourShare(readFileSync(resolve(photographs, file)));
    if (share === null || share < UNDRAWN) return file;
    console.warn(`${name}: ${file} is ${Math.round(share * 100)}% one colour; the screen had not drawn when it was photographed`);
    undrawn.add(file);
    return null;
  });
  for (const file of files) if (file) copyFileSync(resolve(photographs, file), resolve(output, "photographs", file));
  writeFileSync(resolve(output, "pages", `${name}.html`), page(card(shot, files.map((file) => file && `../photographs/${file}`), about), css));
  made.push({ shot, name, whole: files.every(Boolean) });
  for (const [at, file] of files.entries()) if (!file) console.warn(`${name}: no usable photograph of "${shot.photographs[at].scene}" (${shot.photographs[at].pose}, ${shot.photographs[at].appearance})`);
}

const BROWSERS = [
  process.env.SHOWCASE_BROWSER,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
];
const browser = args.includes("--no-pictures") ? null : BROWSERS.find((path) => path && existsSync(path)) ?? null;

/** The width and height a PNG file says it has, or null where there is no PNG. @param {string} path */
function sizeOf(path) {
  if (!existsSync(path)) return null;
  const head = Buffer.alloc(24);
  const file = openSync(path, "r");
  readSync(file, head, 0, 24, 0);
  closeSync(file);
  return { width: head.readUInt32BE(16), height: head.readUInt32BE(20) };
}

/** @type {Set<string>} */ const pictured = new Set();
if (browser) {
  const profile = resolve(output, ".browser");
  for (const { shot, name, whole } of made) {
    // A picture with a photograph missing would look finished from far off, so it is not made.
    if (!whole) continue;
    const { width, height } = canvasOf(shot, stamp);
    const target = resolve(output, "pictures", `${name}.png`);
    const ran = spawnSync(browser, [
      "--headless", "--disable-gpu", "--hide-scrollbars", "--no-first-run", "--no-default-browser-check", "--disable-extensions",
      `--user-data-dir=${profile}`, "--force-device-scale-factor=2", `--window-size=${width},${height}`, `--screenshot=${target}`,
      pathToFileURL(resolve(output, "pages", `${name}.html`)).href,
    ], { windowsHide: true, timeout: 90_000, stdio: "ignore" });
    const size = sizeOf(target);
    if (ran.status === 0 && size?.width === 2 * width && size.height === 2 * height) pictured.add(name);
    else {
      console.warn(`${name}: the browser did not make the picture (${size ? `${size.width} by ${size.height}` : "no file"}, exit ${ran.status ?? ran.error?.message})`);
      rmSync(target, { force: true });
    }
  }
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}

writeFileSync(resolve(output, "captions.md"), captions(shots, about));
const groups = ["everyone", ...Object.keys(names)].map((who) => ({ who, items: made.filter((item) => item.shot.for === who) })).filter((group) => group.items.length);
const body = groups.map(({ who, items }) => `<section><h2>${who === "everyone" ? "For everyone" : `For ${esc(names[who])}`}</h2>${items.map(({ shot, name }) => {
  const { width, height } = canvasOf(shot, stamp);
  const picture = pictured.has(name)
    ? `<a href="pictures/${name}.png"><img src="pictures/${name}.png" width="${width}" height="${height}" alt="${esc(shot.title)}"></a>`
    : `<iframe src="pages/${name}.html" width="${width}" height="${height}" title="${esc(shot.title)}"></iframe>`;
  const list = shot.photographs.map((item) => `<li>${esc(item.label)}: ${esc(item.shows)} <span>(${esc(item.pose)}, ${esc(item.appearance)}; scene <code>${esc(item.scene)}</code>)</span></li>`).join("");
  return `<article id="${name}"><h3>${name}${pictured.has(name) ? ".png" : ""} · ${esc(heading(shot, names))}</h3>${picture}<p class="say">${esc(shot.caption)}</p><p class="note">${esc(footnote(shot, null))}</p><ul>${list}</ul></article>`;
}).join("")}</section>`).join("");
const sheet = "body{font:16px/1.5 -apple-system,BlinkMacSystemFont,'Segoe UI',system-ui,sans-serif;color:#1c1c1e;background:#f2f2f4;margin:0;padding:32px}main{max-width:1200px;margin:0 auto}h1{font-size:28px}h2{margin:48px 0 8px;font-size:22px}h3{margin:32px 0 12px;font-size:15px;color:#6e6e73;font-weight:600}img,iframe{display:block;max-width:100%;height:auto;border:1px solid #d1d1d6;background:#fff}iframe{height:revert}p{margin:12px 0 0;max-width:72ch}.note,li span{color:#6e6e73;font-size:14px}ul{margin:8px 0 0;padding-left:20px;font-size:14px}code{font-size:13px}";
writeFileSync(resolve(output, "index.html"), `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Foldfinch showcase pictures</title><style>${sheet}</style><body><main><h1>Foldfinch showcase pictures</h1><p>${made.length} pictures made from the photographs of one build${stamp ? `, ${esc(stamp)}` : ""}. The list of shots is <code>products/ios/showcase/shots.json</code>; the captions alone are in <a href="captions.md">captions.md</a>.</p>${body}</main></body></html>\n`);

const missing = made.filter((item) => !item.whole).length;
console.log(`${output}\n${made.length} pictures in the list · ${pictured.size} made as PNG${browser ? "" : " (no browser found; the pages under pages/ hold them)"} · ${missing} with a photograph missing or undrawn`);
if (missing || (browser && pictured.size < made.length - missing)) process.exit(1);
