// @ts-check
/**
 * Builds the rendered design direction into one self-contained HTML file.
 *
 *   node design/direction/build.mjs [output file]
 *
 * The file opens straight from disk, on a desktop or on a Duo, with no server and no network.
 * Its data is not hand-written: the provider specimens in `fixtures/` are normalized here by the
 * real `compat-core`, and the same core is bundled into the page for links and pasted URLs.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadSpecimens, root } from "./specimens.mjs";

const here = dirname(fileURLToPath(import.meta.url));
// A product that carries the direction names its own output file; the default is the one people open.
const out = resolve(root, process.argv[2] ?? "artifacts/design-direction/index.html");

const { feeds, observations } = loadSpecimens();
// Apple's "Download on the App Store" badge, as Apple supplies it. It is Apple's artwork under Apple's
// terms, not part of this repository and not under its licence; see docs/providers.md. A build is given
// the file by path, or finds it here when someone has placed it.
const badge = process.env.FOLDFINCH_STORE_BADGE || resolve(here, "assets/download-on-the-app-store.svg");

const data = {
  cutOn: "2026-12-09",
  // One snapshot per provider, as the core normalized it.
  feeds,
  // Counted from the full feeds in docs/reference/2026-12-09-provider-feed-survey.md.
  survey: { date: "2026-12-09", worksonduo: { records: 1297, deviceTested: 1 }, duokits: { records: 1644, deviceTested: 0 } },
  // A real listing that neither directory holds: the owner's second example app.
  absent: { url: "https://apps.apple.com/de/app/targobank-banking/id1441312370", name: "TARGOBANK Banking" },
  // Without the badge an answer shows no app icon: the two only appear together.
  storeBadge: existsSync(badge) ? `data:image/svg+xml;base64,${readFileSync(badge).toString("base64")}` : null,
};

// ── Script: a few lines of bundling, so the page runs the same modules the tests do ──
/** @type {Map<string, string>} */ const modules = new Map();

/** @param {string} path */
function bundle(path) {
  if (modules.has(path)) return;
  modules.set(path, ""); // reserve the slot first, so the order stays dependency-first
  /** @type {string[]} */ const names = [];
  const code = readFileSync(path, "utf8")
    .replace(/^import\s*\{([^}]+)\}\s*from\s*"([^"]+)";?[ \t]*$/gm, (_, list, from) => {
      const target = resolve(dirname(path), from);
      bundle(target);
      return `const {${list}} = __modules[${JSON.stringify(target)}];`;
    })
    .replace(/^export\s+(const|function|class)\s+([A-Za-z_$][\w$]*)/gm, (_, kind, name) => {
      names.push(name);
      return `${kind} ${name}`;
    });
  if (/^\s*(import|export)\s/m.test(code)) throw new Error(`${path}: an import or export this bundler does not handle`);
  modules.delete(path);
  modules.set(path, `__modules[${JSON.stringify(path)}] = (function () {\n"use strict";\n${code}\nreturn { ${names.join(", ")} };\n})();`);
}
bundle(resolve(here, "board.js"));

const script = [
  `globalThis.DATA = ${JSON.stringify(data).replace(/</g, "\u003c")};`,
  "const __modules = {};",
  ...modules.values(),
].join("\n").replaceAll(root.replaceAll("\\", "\\\\"), "").replaceAll("</script", "<\/script");

const html = readFileSync(resolve(here, "template.html"), "utf8")
  .replace("/*STYLES*/", () => readFileSync(resolve(here, "styles.css"), "utf8"))
  .replace("/*SCRIPT*/", () => script);

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
console.log(`${out}\n${(html.length / 1024).toFixed(0)} KB · ${observations.length} observations · ${Object.keys(feeds).join(", ")}`);
