// @ts-check
/**
 * Puts foldfinch.app together: the files in `public/` as they are, and the two legal pages with
 * the operator's name, address and contacts filled in.
 *
 *   node products/site/build.mjs             what is published, into artifacts/site/
 *   node products/site/build.mjs --preview   the same with a made-up operator, into artifacts/site-preview/
 *
 * The name and address a German website must show are not in this repository, which is public.
 * Whoever publishes hands them over in one environment variable, and this refuses to write the
 * published site without them, with the made-up ones, or while a fact the privacy page states is
 * still missing. A preview goes to a folder of its own, so it is never the folder that is served.
 */
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");

/** The variable the operator's record arrives in: the whole record as JSON, in base64. */
export const OPERATOR_VARIABLE = "WOLFSBLVT_LEGAL_OPERATOR_B64";
/** The pages written from `legal/<name>.html` to `<name>/index.html`. */
export const LEGAL_PAGES = Object.freeze(["impressum", "privacy"]);

/**
 * @typedef {{
 *   schemaVersion: number, fixture?: boolean, operatorId: string, publisherName: string, legalName: string,
 *   postalAddress: { streetAddress: string, postalCode: string, locality: string, countryName: string },
 *   contacts: { legal: string, impressum: string, privacy: string }, contactStanding?: string,
 *   additionalDirectContact: { label: string, href: string, standing: string }, lastReviewedOn?: string,
 * }} Operator
 * @typedef {{ hostingRetention: string | null }} Facts  What the privacy page states that only the hosting can settle.
 */

/** @param {string} path @returns {any} */
const readJson = (path) => JSON.parse(readFileSync(resolve(here, path), "utf8"));

/** The made-up operator a preview shows. @returns {Operator} */
export const exampleOperator = () => readJson("legal/operator.example.json");
/** @returns {Facts} */
export const facts = () => readJson("legal/facts.json");

const isText = (/** @type {unknown} */ value) => typeof value === "string" && value.trim() !== "";
const isEmail = (/** @type {unknown} */ value) => typeof value === "string" && /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(value);
const isHttps = (/** @type {unknown} */ value) => {
  try { return typeof value === "string" && new URL(value).protocol === "https:"; } catch { return false; }
};

/**
 * Says what a record lacks. It names the field and never quotes a value, because what is printed
 * here ends up in a build's log.
 * @param {any} operator @returns {asserts operator is Operator}
 */
function check(operator) {
  if (!operator || typeof operator !== "object" || operator.schemaVersion !== 1) throw new Error("The operator's record must have schemaVersion 1.");
  const texts = {
    operatorId: operator.operatorId, publisherName: operator.publisherName, legalName: operator.legalName,
    "postalAddress.streetAddress": operator.postalAddress?.streetAddress, "postalAddress.postalCode": operator.postalAddress?.postalCode,
    "postalAddress.locality": operator.postalAddress?.locality, "postalAddress.countryName": operator.postalAddress?.countryName,
    "additionalDirectContact.label": operator.additionalDirectContact?.label,
  };
  for (const [name, value] of Object.entries(texts)) if (!isText(value)) throw new Error(`The operator's record has no ${name}.`);
  for (const name of ["legal", "impressum", "privacy"]) {
    if (!isEmail(operator.contacts?.[name])) throw new Error(`The operator's record has no email address at contacts.${name}.`);
  }
  if (!isHttps(operator.additionalDirectContact.href)) throw new Error("The operator's second way to be reached must be an https address.");
  if (operator.additionalDirectContact.standing !== "provisioned") throw new Error("The operator's second way to be reached is not marked as working.");
  if (operator.contactStanding === "adopted-unperformed") throw new Error("The operator's email addresses are not marked as working.");
}

/**
 * The operator's record out of the variable it arrives in.
 * @param {string | undefined} encoded @returns {Operator}
 */
export function readOperator(encoded) {
  if (!encoded) throw new Error(`${OPERATOR_VARIABLE} is not set. The published site needs the operator's record; "--preview" builds with a made-up one.`);
  let operator;
  try {
    operator = JSON.parse(Buffer.from(encoded, "base64").toString("utf8"));
  } catch {
    // The parser's own message can quote a piece of the record.
    throw new Error(`${OPERATOR_VARIABLE} is not JSON in base64.`);
  }
  check(operator);
  return operator;
}

/** Whether a record is the made-up one, or still has a value of it or an unfilled blank in it. @param {Operator} operator */
export function isExample(operator) {
  const example = exampleOperator();
  const made = new Set([
    example.operatorId, example.legalName, example.postalAddress.streetAddress, example.postalAddress.postalCode, example.postalAddress.locality,
    example.contacts.legal, example.contacts.impressum, example.contacts.privacy,
    example.additionalDirectContact.label, example.additionalDirectContact.href, example.lastReviewedOn,
  ]);
  const holds = (/** @type {unknown} */ value) => typeof value === "string" ? made.has(value) || value.includes("REPLACE_WITH_")
    : Boolean(value) && typeof value === "object" && Object.values(/** @type {object} */ (value)).some(holds);
  return operator.fixture === true || holds(operator);
}

const ESCAPES = /** @type {Record<string, string>} */ ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" });

/**
 * A page with every `{{a.b}}` replaced by that value, as text. A blank with nothing to go in it is
 * an error, and so is one left over.
 * @param {string} template @param {Record<string, unknown>} values
 */
export function fill(template, values) {
  const page = template.replace(/\{\{([\w.]+)\}\}/g, (_, path) => {
    const value = path.split(".").reduce((/** @type {any} */ at, /** @type {string} */ key) => at?.[key], values);
    if (!isText(value)) throw new Error(`Nothing to put in {{${path}}}.`);
    return String(value).replace(/[&<>"']/g, (mark) => ESCAPES[mark]);
  });
  if (page.includes("{{")) throw new Error("A legal page still has a blank in it.");
  return page;
}

/** What a preview shows where a fact is not settled yet. */
const UNSETTLED = "Not settled yet. How long the host keeps a record of requests is written here before the site is published.";

/**
 * The two legal pages, by the path each is served at.
 * @param {Operator} operator @param {Facts} known @param {boolean} preview
 * @returns {Map<string, string>}
 */
export function legalPages(operator, known, preview) {
  check(operator);
  if (!preview && !isText(known.hostingRetention)) {
    throw new Error("legal/facts.json does not say how long the host keeps a record of requests. The privacy page states it, so the site is not published without it.");
  }
  const values = {
    operator,
    contact: operator.contacts,
    direct: operator.additionalDirectContact,
    hosting: { retention: isText(known.hostingRetention) ? known.hostingRetention : UNSETTLED },
  };
  return new Map(LEGAL_PAGES.map((name) => [`${name}/index.html`, fill(readFileSync(resolve(here, `legal/${name}.html`), "utf8"), values)]));
}

/**
 * Writes the site.
 * @param {{ preview?: boolean, encoded?: string, out?: string, known?: Facts }} [options]
 * @returns {{ out: string, pages: string[] }}
 */
export function build({ preview = false, encoded, out, known = facts() } = {}) {
  const operator = preview ? exampleOperator() : readOperator(encoded);
  if (!preview && isExample(operator)) throw new Error("The published site is not written with the made-up operator, or with a blank still in the record.");
  const pages = legalPages(operator, known, preview);
  const to = out ?? resolve(root, preview ? "artifacts/site-preview" : "artifacts/site");
  rmSync(to, { recursive: true, force: true });
  cpSync(resolve(here, "public"), to, { recursive: true });
  for (const [path, page] of pages) {
    mkdirSync(dirname(resolve(to, path)), { recursive: true });
    writeFileSync(resolve(to, path), page);
  }
  return { out: to, pages: [...pages.keys()] };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const preview = process.argv.includes("--preview");
  try {
    const { out, pages } = build({ preview, encoded: process.env[OPERATOR_VARIABLE] });
    console.log(`${preview ? "Preview, with a made-up operator" : "The site"}: ${out}`);
    for (const page of pages) console.log(`  ${page}`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : "The site could not be written.");
    process.exitCode = 1;
  }
}
