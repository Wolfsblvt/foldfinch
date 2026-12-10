// @ts-check
/**
 * PROPOSED, not ratified: what a person can say they see, and their own observation as it is kept.
 *
 * An observation here is the person's own: what they saw an app do on their Duo, kept on their
 * device. It is never a source's statement and is never joined into one. It is shown as theirs, and
 * it becomes a report only when they take it to a community themselves.
 *
 * The list is short on purpose. It is what can be told at a glance with the Duo unfolded, said the
 * way a person would say it, and anything finer goes in the note. "Fills the display" and "Made for
 * the Duo" are apart because both directories keep them apart: an app that only grows to the display
 * against one that lays itself out for it.
 *
 * @typedef {object} Sighting
 * @property {string} id        Stored with an observation; never rename.
 * @property {string} word      The label on the list.
 * @property {string} gloss     One line under it.
 * @property {string} sentence  How it reads in a report, after the app's name.
 *
 * @typedef {object} Seen
 * @property {string} id               This observation's own id.
 * @property {number} appId            Numeric App Store ID.
 * @property {string | null} name      The app's name as it was shown when this was kept. Display only.
 * @property {string | null} developer
 * @property {string} saw              A `Sighting` id.
 * @property {string | null} note      The person's own words.
 * @property {string} at               When it was kept, as an ISO date-time.
 * @property {string | null} system    The system it was seen on, as in "iOS 26.2".
 * @property {string | null} device    The device's model code.
 */

/** @type {readonly Sighting[]} */
export const SIGHTINGS = Object.freeze([
  { id: "bars", word: "Black bars", gloss: "Stays phone-sized, with bars at the sides.", sentence: "stays phone-sized when unfolded, with black bars at the sides" },
  { id: "fills", word: "Fills the display", gloss: "Uses the whole inner display, as a bigger phone screen.", sentence: "fills the whole inner display when unfolded" },
  { id: "made", word: "Made for the Duo", gloss: "Changes its layout for the open display: columns, a sidebar, more at once.", sentence: "is made for the Duo: it changes its layout for the open inner display" },
  { id: "stretched", word: "Stretched or blurry", gloss: "Scaled up, soft or out of shape.", sentence: "looks stretched or blurry when unfolded" },
  { id: "cutoff", word: "Cut off or covered", gloss: "Parts are missing, or hidden at the hinge or the edges.", sentence: "has parts cut off or covered when unfolded" },
  { id: "crashes", word: "Crashes or freezes", gloss: "It quits, hangs or won't open.", sentence: "crashes or freezes" },
]);

/** @param {unknown} id @returns {Sighting | null} */
export function sightingById(id) {
  return SIGHTINGS.find((item) => item.id === id) ?? null;
}

/**
 * The longest note that is kept. A note is the person's own words; this only stops a paste of a
 * whole page from being carried into a community's form.
 */
export const NOTE_MAX = 500;

/** @param {unknown} value @param {number} max @returns {string | null} */
function words(value, max) {
  if (typeof value !== "string") return null;
  const trimmed = value.replace(/\s+/g, " ").trim().slice(0, max);
  return trimmed === "" ? null : trimmed;
}

/**
 * One kept observation, read back from wherever it was stored. Whatever is not a usable observation
 * is nothing: a stored file is input like any other.
 *
 * @param {unknown} value
 * @returns {Seen | null}
 */
export function readSeen(value) {
  if (typeof value !== "object" || value === null) return null;
  const item = /** @type {Record<string, unknown>} */ (value);
  const id = words(item.id, 80), at = words(item.at, 40);
  if (!id || !at || Number.isNaN(Date.parse(at))) return null;
  if (typeof item.appId !== "number" || !Number.isSafeInteger(item.appId) || item.appId <= 0) return null;
  if (!sightingById(item.saw)) return null;
  return {
    id, appId: item.appId, name: words(item.name, 120), developer: words(item.developer, 120), saw: /** @type {string} */ (item.saw),
    note: words(item.note, NOTE_MAX), at, system: words(item.system, 40), device: words(item.device, 40),
  };
}

/**
 * Every usable observation in a stored list, newest first.
 * @param {unknown} list
 * @returns {Seen[]}
 */
export function readSeenList(list) {
  if (!Array.isArray(list)) return [];
  /** @type {Seen[]} */ const kept = [];
  for (const value of list) {
    const seen = readSeen(value);
    if (seen && !kept.some((other) => other.id === seen.id)) kept.push(seen);
  }
  return kept.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

const DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** The day an observation was kept, on this device's clock. @param {Seen} seen */
export function seenOn(seen) {
  return DAY.format(Date.parse(seen.at));
}

/**
 * An observation as a report a person can paste into a community's form. Plain text, in their own
 * voice, with what a community needs to place it: the app's App Store ID and link, what was seen,
 * when, and on what. It says only what the person said and what the device knows about itself.
 *
 * @param {Seen} seen
 * @returns {string}
 */
export function reportText(seen) {
  const sighting = sightingById(seen.saw);
  const name = seen.name ?? `App Store ID ${seen.appId}`;
  const lines = [
    `${name} on iPhone Duo: ${sighting ? sighting.sentence : seen.saw}.`,
    seen.note ? `Note: ${seen.note}` : null,
    `Seen on ${seenOn(seen)}${seen.system ? ", " + seen.system : ""}${seen.device ? " (" + seen.device + ")" : ""}.`,
    `App Store ID ${seen.appId}: https://apps.apple.com/app/id${seen.appId}`,
  ];
  return lines.filter(Boolean).join("\n");
}
