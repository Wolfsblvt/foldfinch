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
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { bundleScript, lookupStyles, sectionStyles, stylesheet } from "./bundle.mjs";
import { SAMPLE_CUT_ON, loadSpecimens, root } from "./specimens.mjs";

const here = dirname(fileURLToPath(import.meta.url));
// A product that carries the direction names its own output file; the default is the one people open.
const out = resolve(root, process.argv[2] ?? "artifacts/design-direction/index.html");

const { feeds, observations } = loadSpecimens();

const data = {
  cutOn: SAMPLE_CUT_ON,
  // One snapshot per provider, as the core normalized it.
  feeds,
  // Counted from the full feeds in docs/reference/2026-12-09-provider-feed-survey.md.
  survey: { date: "2026-12-09", worksonduo: { records: 1297, deviceTested: 1 }, duokits: { records: 1644, deviceTested: 0 } },
  // A real listing that neither directory holds: the owner's second example app.
  absent: { url: "https://apps.apple.com/de/app/targobank-banking/id1441312370", name: "TARGOBANK Banking" },
};

// The app's three icons, for the screen that chooses between them: the identity's own exported drawings.
const appIcon = (/** @type {string} */ role) => readFileSync(resolve(root, `brand/bundle/foldfinch/assets/${role}/universal.svg`), "utf8").trim();
const appIcons = { night: appIcon("icon-application"), gold: appIcon("icon-alternate-gold"), paper: appIcon("icon-alternate-paper") };

// The finch beside the name, for About: the identity's own drawings, one for a light ground and one for a dark.
const lockup = (/** @type {string} */ appearance) => readFileSync(resolve(root, `brand/bundle/foldfinch/assets/lockup-default/${appearance}.svg`), "utf8").trim();
const lockups = { "on-light": lockup("on-light"), "on-dark": lockup("on-dark") };

// The page runs the same modules the tests do, bundled into one script.
// The Safari and Share Sheet scenes mount what the extensions draw, so they need those stylesheets too.
const script = bundleScript(resolve(here, "board.js"), { DATA: data, APP_ICONS: appIcons, LOCKUPS: lockups, SECTION_CSS: sectionStyles(), LOOKUP_CSS: lookupStyles() }).replaceAll("</script", "<\/script");

const html = readFileSync(resolve(here, "template.html"), "utf8")
  .replace("/*STYLES*/", () => stylesheet(resolve(here, "styles.css")))
  .replace("/*SCRIPT*/", () => script);

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
console.log(`${out}\n${(html.length / 1024).toFixed(0)} KB · ${observations.length} observations · ${Object.keys(feeds).join(", ")}`);
