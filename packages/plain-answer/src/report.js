// @ts-check
/**
 * PROPOSED, not ratified: a person's own observation as a report a community can be handed.
 *
 * One shape, in two forms that say the same thing: plain text for a community's form, and JSON for
 * a maintainer who would rather read it by program. Nothing here sends anything. A report is what
 * the person may take to a community themselves; this only writes it down, and writes down exactly
 * what would leave the device.
 *
 * The shape is documented field by field in `docs/report-format.md`. A change to a field's name or
 * meaning is a new `REPORT_VERSION`, and that document changes with it.
 */
import { webUrl } from "../../compat-core/src/observation.js";
import { PROVIDERS } from "../../compat-core/src/providers/registry.js";
import { SIGHTINGS, seenOn, sightingById } from "./sightings.js";

/** @typedef {import("./sightings.js").Seen} Seen */
/** @typedef {import("../../compat-core/src/providers/registry.js").Provider} Provider */
/** @typedef {import("../../compat-core/src/observation.js").Presentation} Presentation */

export const REPORT_FORMAT = "foldfinch-report";
export const REPORT_VERSION = 1;

/**
 * What each thing a person can see is called as a presentation, the vocabulary every directory's
 * words are already read into. Only three have one. "Stretched", "cut off" and "crashes" are things
 * an owner sees that no directory's list has a word for, so they have none here: a report keeps the
 * person's words and offers the community no word of its own.
 * @type {Readonly<Record<string, Presentation>>}
 */
const AS_PRESENTATION = Object.freeze({ bars: "letterboxed", fills: "fills-display", made: "duo-specific" });

/**
 * @typedef {object} Report
 * @property {typeof REPORT_FORMAT} format
 * @property {typeof REPORT_VERSION} version
 * @property {{ appStoreId: number, name: string | null, version: string | null, url: string }} app
 * @property {{ id: string, label: string | null, text: string | null, note: string | null, date: string }} seen
 * @property {{ model: string | null, system: string | null }} device
 * @property {ReportSource | null} source  The community this copy is written for, or `null` for none in particular.
 * @property {{ name: string, version: string | null, build: string | null } | null} client
 *
 * @typedef {object} ReportSource
 * @property {string} id
 * @property {string} name
 * @property {string | null} listing  The community's own page for this app, when it is known.
 * @property {{ field: string, value: string | null } | null} term
 *   The community's own word for what was seen. `null` when no vocabulary of theirs is recorded;
 *   a `value` of `null` when they have one and it holds no word for this.
 *
 * @typedef {object} ReportFor
 * @property {string | null} [source]   A provider id. Anything else is no source.
 * @property {string | null} [listing]  The community's own page for this app. Kept only as a web link.
 * @property {{ name?: unknown, version?: unknown, build?: unknown } | null} [client]  What wrote the report.
 * @property {readonly Provider[]} [providers]
 */

/** The day an observation was kept, on this device's clock, as `2026-12-09`. @param {Seen} seen */
function dayOf(seen) {
  const at = new Date(Date.parse(seen.at));
  const two = (/** @type {number} */ value) => String(value).padStart(2, "0");
  return `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
}

/** @param {unknown} value @param {number} max @returns {string | null} */
function short(value, max) {
  if (typeof value !== "string") return null;
  const trimmed = value.replace(/\s+/g, " ").trim().slice(0, max);
  return trimmed === "" ? null : trimmed;
}

/**
 * The community's own word for what was seen, from the table its adapter already reads by. A word is
 * offered only when exactly one of theirs is read as this: never the nearest of two.
 * @param {Provider} provider @param {string} saw
 * @returns {ReportSource["term"]}
 */
function termFor(provider, saw) {
  const words = provider.feed?.words;
  if (!words) return null;
  const wanted = AS_PRESENTATION[saw];
  const theirs = wanted ? Object.keys(words.presentation).filter((word) => words.presentation[word] === wanted) : [];
  return { field: words.field, value: theirs.length === 1 ? theirs[0] : null };
}

/**
 * Which of the fixed list a community has a word of its own for: every one of the list, with their
 * word or `null`. Nothing at all when no vocabulary of theirs is recorded.
 *
 * @param {string} source  A provider id.
 * @param {readonly Provider[]} [providers]
 * @returns {{ field: string, words: { id: string, label: string, value: string | null }[] } | null}
 */
export function sourceWords(source, providers = PROVIDERS) {
  const provider = providers.find((item) => item.id === source);
  const field = provider?.feed?.words.field;
  if (!provider || !field) return null;
  return { field, words: SIGHTINGS.map((item) => ({ id: item.id, label: item.word, value: termFor(provider, item.id)?.value ?? null })) };
}

/**
 * A kept observation as a report. Whatever is not known is `null`, and stays in the report as `null`
 * so that whoever reads it sees what was not known instead of guessing.
 *
 * @param {Seen} seen
 * @param {ReportFor} [how]
 * @returns {Report}
 */
export function report(seen, how = {}) {
  const sighting = sightingById(seen.saw);
  const provider = (how.providers ?? PROVIDERS).find((item) => item.id === how.source) ?? null;
  const clientName = short(how.client?.name, 40);
  return {
    format: REPORT_FORMAT,
    version: REPORT_VERSION,
    app: {
      appStoreId: seen.appId,
      name: seen.name,
      // Which version of another app is installed is not something an app can read. It is not guessed.
      version: null,
      url: `https://apps.apple.com/app/id${seen.appId}`,
    },
    seen: {
      id: seen.saw,
      label: sighting?.word ?? null,
      text: sighting?.sentence ?? null,
      note: seen.note,
      date: dayOf(seen),
    },
    device: { model: seen.device, system: seen.system },
    source: provider ? { id: provider.id, name: provider.name, listing: webUrl(how.listing), term: termFor(provider, seen.saw) } : null,
    client: clientName ? { name: clientName, version: short(how.client?.version, 40), build: short(how.client?.build, 40) } : null,
  };
}

/**
 * The report as JSON, laid out to be read. Every field is always there, in one order.
 * @param {Report} made
 */
export function reportJson(made) {
  return JSON.stringify(made, null, 2);
}

/**
 * The report as plain text for a community's form, in the person's own voice. It says what the JSON
 * says and leaves out what is not known, because a form is read by a person. A word of the
 * community's own is given only where there is one.
 *
 * @param {Report} made
 * @returns {string}
 */
export function reportLines(made) {
  const name = made.app.name ?? `App Store ID ${made.app.appStoreId}`;
  const on = `${made.device.system ? ", " + made.device.system : ""}${made.device.model ? " (" + made.device.model + ")" : ""}`;
  const client = made.client;
  const lines = [
    `${name} on iPhone Duo: ${made.seen.text ?? made.seen.id}.`,
    made.source?.term?.value ? `In the words of ${made.source.name}: ${made.source.term.field} "${made.source.term.value}".` : null,
    made.seen.note ? `Note: ${made.seen.note}` : null,
    `Seen on ${seenOn({ at: `${made.seen.date}T12:00:00` })}${on}.`,
    made.app.version ? `App version ${made.app.version}.` : null,
    `App Store ID ${made.app.appStoreId}: ${made.app.url}`,
    // Who reads a form is a person: they are told what wrote this, and nothing when nothing says.
    client ? `Written with ${client.name}${client.version ? " " + client.version : ""}${client.build ? " (" + client.build + ")" : ""}, report format ${made.version}.` : null,
  ];
  return lines.filter(Boolean).join("\n");
}

/**
 * An observation as the text to paste into a community's form.
 * @param {Seen} seen
 * @param {ReportFor} [how]
 * @returns {string}
 */
export function reportText(seen, how = {}) {
  return reportLines(report(seen, how));
}
