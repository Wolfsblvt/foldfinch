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
 * Each also answers to other things a person might say for it, its `phrases`. A phrase may mean only
 * one of them, and one that could mean two is left out: a wrong one kept is worse than asking again.
 *
 * @typedef {object} Sighting
 * @property {string} id        Stored with an observation; never rename.
 * @property {string} word      The label on the list.
 * @property {string} gloss     One line under it.
 * @property {string} sentence  How it reads in a report, after the app's name.
 * @property {readonly string[]} phrases  Other things a person might say for it. Never shown.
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
  { id: "bars", word: "Black bars", gloss: "Stays phone-sized, with bars at the sides.", sentence: "stays phone-sized when unfolded, with black bars at the sides",
    phrases: ["Bars", "Bars at the sides", "Black borders", "Borders", "Letterboxed", "Letterbox", "Phone-sized", "Phone size", "Stays small", "Doesn't fill the display", "Doesn't fill the screen", "Not full screen", "No Duo support", "It has no Duo support", "Not supported"] },
  { id: "fills", word: "Fills the display", gloss: "Fills it, with the same phone layout.", sentence: "fills the whole inner display when unfolded",
    phrases: ["Fills the screen", "Fills the whole display", "Fills the whole screen", "Full screen", "Fullscreen", "Uses the whole screen", "Uses the whole display", "Same layout, just bigger", "Just bigger", "A bigger phone app"] },
  { id: "made", word: "Made for the Duo", gloss: "A layout of its own: columns or a sidebar.", sentence: "is made for the Duo: it changes its layout for the open inner display",
    phrases: ["Made for Duo", "Designed for the Duo", "Designed for Duo", "Built for the Duo", "Optimized", "Optimized for the Duo", "Native", "Native on the Duo", "Its own layout", "Two columns", "Has a sidebar", "Tablet layout"] },
  { id: "stretched", word: "Stretched or blurry", gloss: "Scaled up, soft or out of shape.", sentence: "looks stretched or blurry when unfolded",
    phrases: ["Stretched", "Blurry", "Blurred", "Scaled up", "Zoomed in", "Pixelated", "Looks soft", "Distorted", "Out of shape"] },
  { id: "cutoff", word: "Cut off or covered", gloss: "Parts are missing, or hidden at the hinge or the edges.", sentence: "has parts cut off or covered when unfolded",
    phrases: ["Cut off", "Covered", "Clipped", "Cropped", "Parts are missing", "Parts are cut off", "Hidden at the hinge", "Under the hinge", "Hidden at the edges"] },
  { id: "crashes", word: "Crashes or freezes", gloss: "It quits, hangs or won't open.", sentence: "crashes or freezes",
    phrases: ["Crashes", "It crashes", "Freezes", "It freezes", "Hangs", "Quits", "Closes itself", "Won't open", "Doesn't open"] },
]);

/** @param {unknown} id @returns {Sighting | null} */
export function sightingById(id) {
  return SIGHTINGS.find((item) => item.id === id) ?? null;
}

/** What a place in the list answers to: "2", "two", "the second one". */
const PLACES = [["1", "one", "first"], ["2", "two", "second"], ["3", "three", "third"], ["4", "four", "fourth"], ["5", "five", "fifth"], ["6", "six", "sixth"]];

/**
 * How a place in the list can be said, for the item at `index`.
 * @param {number} index
 * @returns {string[]}
 */
export function placeWords(index) {
  const place = PLACES[index];
  if (!place) return [];
  const [digit, word, ordinal] = place;
  return [digit, word, `number ${word}`, `number ${digit}`, `option ${word}`, `the ${ordinal}`, `the ${ordinal} one`];
}

/**
 * Words that carry nothing about what is seen. A sentence that is a phrase and only these is that
 * phrase, word for word: "it's just letterboxed on the Duo" is "letterboxed". Words that say when or
 * how much ("sometimes", "only", "when folded") are not here: they are worth keeping.
 */
const FILLER = new Set(("it its is the this that these app a an and or just really very pretty quite kind sort of has have got gets"
  + " looks look looking seems shows showing there are am im i see seeing on my duo iphone here well um uh so like to me for think guess"
  + " please basically completely totally simply").split(" "));
/** Words that turn a phrase into its opposite when they stand outside it: "no black bars". */
const NOT = new Set("not no never without none nothing neither nor hardly barely isnt doesnt dont wont cant cannot didnt wasnt arent aint".split(" "));

/** A sentence as its words: small letters, no punctuation, "doesn't" as one word. @param {string} text */
function tokens(text) {
  return text.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);
}

/**
 * @typedef {object} Said
 * @property {string | null} id    The one thing the sentence names, or `null` when it names none or more than one.
 * @property {boolean} exact       True when the sentence is a label, a phrase or a place and nothing more.
 * @property {string | null} note  The sentence, when it says more than which one it is.
 */

/**
 * Which of the list a spoken or typed sentence means.
 *
 * It is careful on purpose. A sentence names one only when it holds that one's label or phrases and
 * no other's, and holds no "not" or "no" outside them. Otherwise it names none, and the person is
 * shown the list. A sentence that says more than the name of one is handed back as a note: those
 * are the person's own words about what they see.
 *
 * @param {unknown} sentence
 * @returns {Said}
 */
export function sightingSaid(sentence) {
  /** @type {Said} */ const none = { id: null, exact: false, note: null };
  if (typeof sentence !== "string") return none;
  const said = tokens(sentence);
  if (said.length === 0 || said.length > 60) return none;
  const note = said.length >= 3 ? words(sentence, NOTE_MAX) : null;

  // A place in the list counts only as the whole answer: "one" inside a sentence is just a word.
  let from = 0, to = said.length;
  while (from < to && FILLER.has(said[from])) from += 1;
  while (to > from && FILLER.has(said[to - 1])) to -= 1;
  const bare = said.slice(from, to).join(" ");
  for (let index = 0; index < SIGHTINGS.length; index += 1) {
    const places = placeWords(index).map((place) => tokens(place).filter((word) => word !== "the").join(" "));
    if (places.includes(bare)) return { id: SIGHTINGS[index].id, exact: true, note: null };
  }

  // Every place a label or phrase stands in the sentence.
  /** @type {{ id: string, from: number, to: number }[]} */ const found = [];
  for (const item of SIGHTINGS) {
    for (const phrase of [item.word, ...item.phrases]) {
      const want = tokens(phrase);
      for (let at = 0; at + want.length <= said.length; at += 1) {
        if (want.every((word, offset) => said[at + offset] === word)) found.push({ id: item.id, from: at, to: at + want.length });
      }
    }
  }
  // "Full screen" inside "not full screen" is not said: the longer one is.
  const kept = found.filter((one) => !found.some((other) => other !== one && other.from <= one.from && other.to >= one.to && other.to - other.from > one.to - one.from));
  const ids = new Set(kept.map((one) => one.id));
  if (ids.size !== 1) return { ...none, note };
  const outside = said.filter((_, at) => !kept.some((one) => at >= one.from && at < one.to));
  if (outside.some((word) => NOT.has(word))) return { ...none, note };
  const exact = outside.every((word) => FILLER.has(word));
  return { id: [...ids][0], exact, note: exact ? null : note };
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
