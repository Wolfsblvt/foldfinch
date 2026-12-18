// @ts-check
/**
 * The showcase pictures: what the list of shots may say, which photograph each shot needs, and how one
 * picture is drawn. Nothing here reads a file; `build.mjs` does.
 *
 * A picture is a plain frame around photographs of the app: a title, a caption, and a line that says
 * what on it is real and what is an example. The frame has a look of its own and takes nothing from
 * the app's, so the pictures stay right whichever look the app has.
 */

/** The poses a photograph can be taken in, with the display's width over its height in that pose. */
export const POSES = /** @type {const} */ ({
  folded: 1398 / 2034,
  "folded-turned": 2034 / 1398,
  open: 2853 / 2007,
  "open-upright": 2007 / 2853,
});

/** What a picture can say about how true its contents are. Every shot carries at least one. */
export const MARKS = /** @type {const} */ ({
  records: "The apps and what the sources say about them are real records, from a small sample of the sources' public lists.",
  example: "The owner's observation is an example written for this picture, not a real report.",
  "stand-in": "The app shows this inside itself as a stand-in: it was not opened from the App Store, whose page would be behind it.",
  drawn: "The app draws what Siri is given to say and show. These are not photographs of Siri.",
});

/** How long a picture's words may be, so that they fit it. */
export const LIMITS = /** @type {const} */ ({ title: 60, caption: 400, label: 32 });
// Sizes in CSS pixels, as showcase.css has them; a picture is made at twice that. A photograph is never
// drawn taller than TALLEST, and a row of them never wider than the picture's inside.
const WIDTH = 1200;
const PADDING = 56;
const GAP = 24;
const LABEL = 26;
const TALLEST = 640;
const SIDE_HEIGHT = 2 * PADDING + LABEL + TALLEST;
// How many characters of each kind of text fit one line across a picture, counted short so that a
// wider typeface on another machine still fits, and how tall a line of each is.
const ACROSS = { title: 46, caption: 95, foot: 125 };
const LINE = { whose: 22, title: 44, caption: 31, foot: 22 };

/**
 * @typedef {{ label: string, shows: string, scene: string, appearance: "light" | "dark", pose: keyof typeof POSES }} Photograph
 * @typedef {{ id: string, for: string, title: string, caption: string, marks: (keyof typeof MARKS)[], photographs: Photograph[] }} Shot
 * @typedef {{ file: string, kind: string, pose: string | null, scene: string, appearance: string }} Taken
 */

/**
 * A shot as written, with what it leaves out filled in.
 *
 * @param {any} written
 * @returns {Shot}
 */
export function readShot(written) {
  return {
    ...written,
    photographs: (written.photographs ?? []).map((/** @type {any} */ item) => ({ appearance: "light", pose: "folded", ...item })),
  };
}

/** One upright photograph sits beside the words. Anything else sits in a row below them. @param {Shot} shot */
export function layoutOf(shot) {
  return shot.photographs.length === 1 && POSES[shot.photographs[0].pose] < 1 ? "side" : "row";
}

/**
 * The size of a shot's picture and how tall its photographs are drawn in it. A picture's size comes
 * from its words and photographs alone, so the same list always makes pictures of the same size.
 *
 * @param {Shot} shot
 * @param {string | null} stamp
 * @returns {{ width: number, height: number, photograph: number }}
 */
export function canvasOf(shot, stamp) {
  if (layoutOf(shot) === "side") return { width: WIDTH, height: SIDE_HEIGHT, photograph: TALLEST };
  const widths = shot.photographs.reduce((sum, item) => sum + POSES[item.pose], 0);
  const photograph = Math.floor(Math.min(TALLEST, (WIDTH - 2 * PADDING - GAP * (shot.photographs.length - 1)) / widths));
  const lines = (/** @type {string} */ text, /** @type {keyof typeof ACROSS} */ kind) => Math.ceil(text.length / ACROSS[kind]) * LINE[kind];
  const words = LINE.whose + 10 + lines(shot.title, "title") + 18 + lines(shot.caption, "caption");
  return { width: WIDTH, height: 2 * PADDING + words + 20 + LABEL + photograph + 20 + lines(footnote(shot, stamp), "foot"), photograph };
}

/**
 * Everything wrong with a list of shots, in words. An empty list means it can be built.
 *
 * @param {any[]} written The shots as the file has them.
 * @param {{ sources: string[], apps: number[] }} known The ids of the sources, and the App Store IDs in the sample.
 * @returns {string[]}
 */
export function problems(written, known) {
  /** @type {string[]} */ const found = [];
  const ids = new Set();
  for (const [index, raw] of written.entries()) {
    const shot = readShot(raw);
    const at = `shot ${index + 1} (${shot.id ?? "no id"})`;
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(shot.id ?? "")) found.push(`${at}: the id must be lowercase words joined by hyphens`);
    if (ids.has(shot.id)) found.push(`${at}: the id is used twice`);
    ids.add(shot.id);
    if (shot.for !== "everyone" && !known.sources.includes(shot.for)) found.push(`${at}: "for" must be "everyone" or one of ${known.sources.join(", ")}`);
    if (!shot.marks?.length) found.push(`${at}: needs at least one mark that says what is real and what is an example`);
    for (const mark of shot.marks ?? []) if (!(mark in MARKS)) found.push(`${at}: unknown mark "${mark}"`);
    if (!shot.photographs.length || shot.photographs.length > 3) found.push(`${at}: needs one to three photographs`);
    for (const item of shot.photographs) {
      if (!(item.pose in POSES)) found.push(`${at}: unknown pose "${item.pose}"`);
      if (item.appearance !== "light" && item.appearance !== "dark") found.push(`${at}: unknown appearance "${item.appearance}"`);
      if (!item.label || item.label.length > LIMITS.label) found.push(`${at}: each photograph needs a label of at most ${LIMITS.label} characters`);
      if (!item.shows) found.push(`${at}: each photograph says what it shows`);
      if (typeof item.scene !== "string" || !item.scene) { found.push(`${at}: each photograph names its scene`); continue; }
      const asked = new URLSearchParams(item.scene.replace(/^@/, ""));
      const app = asked.get("app");
      // An action takes a spoken name as well as an ID; a scene takes only an ID, and only one in the sample.
      if (app && /^\d+$/.test(app) && !known.apps.includes(Number(app))) found.push(`${at}: App Store ID ${app} is not in the sample`);
      if (app && !/^\d+$/.test(app) && !item.scene.startsWith("@")) found.push(`${at}: a scene names its app by App Store ID`);
      for (const key of ["source", "myreport"]) {
        const source = asked.get(key);
        if (source && !known.sources.includes(source)) found.push(`${at}: "${source}" is not a source`);
      }
    }
    if (!shot.title || shot.title.length > LIMITS.title) found.push(`${at}: the title must be 1 to ${LIMITS.title} characters`);
    if (!shot.caption || shot.caption.length > LIMITS.caption) found.push(`${at}: the caption must be 1 to ${LIMITS.caption} characters, and is ${shot.caption?.length ?? 0}`);
  }
  return found;
}

/**
 * A scene as a list of pictures names it. A run may take it under the native screens' own name, `native=1&`
 * before the scene, which is what a build shows; a photograph of the page keeps its `native=0` and never fits.
 *
 * @param {string} scene
 */
export const sceneOf = (scene) => scene.replace(/^native=1&/, "");

/**
 * The photograph of a scene among those a run took, or null when the run did not take it.
 *
 * @param {Taken[]} taken
 * @param {Photograph} wanted
 */
export function photographOf(taken, wanted) {
  return taken.find((item) => item.kind === "duo" && item.pose === wanted.pose && sceneOf(item.scene) === sceneOf(wanted.scene) && item.appearance === wanted.appearance) ?? null;
}

/** @param {unknown} text */
export const esc = (text) => String(text).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch] ?? ch);

/** The line above a title: whose picture it is. @param {Shot} shot @param {Record<string, string>} names */
export const heading = (shot, names) => (shot.for === "everyone" ? "Foldfinch" : `Foldfinch and ${names[shot.for]}`);

/** What a picture says under its caption: its marks, then which build it shows. @param {Shot} shot @param {string | null} stamp */
export const footnote = (shot, stamp) => [...shot.marks.map((mark) => MARKS[mark]), ...(stamp ? [`From the build of ${stamp}.`] : [])].join(" ");

/** `01-answer`: a shot's place in the list and its id, as a file name. @param {Shot} shot @param {number} index */
export const fileName = (shot, index) => `${String(index + 1).padStart(2, "0")}-${shot.id}`;

/**
 * One picture as HTML.
 *
 * @param {Shot} shot
 * @param {(string | null)[]} sources Where each photograph is, or null for one the run did not take.
 * @param {{ names: Record<string, string>, stamp: string | null }} about
 */
export function card(shot, sources, about) {
  const layout = layoutOf(shot);
  const canvas = canvasOf(shot, about.stamp);
  const height = canvas.photograph;
  const figures = shot.photographs.map((item, index) => {
    const width = Math.round(height * POSES[item.pose]);
    const picture = sources[index]
      ? `<img src="${esc(sources[index])}" alt="${esc(item.shows)}" style="width:${width}px;height:${height}px">`
      : `<div class="missing" style="width:${width}px;height:${height}px">Not photographed in this run</div>`;
    return `<figure><figcaption>${esc(item.label)}</figcaption>${picture}</figure>`;
  }).join("");
  const words = `<div class="words"><p class="whose">${esc(heading(shot, about.names))}</p><h1>${esc(shot.title)}</h1><p class="caption">${esc(shot.caption)}</p></div>`;
  const foot = `<p class="foot">${esc(footnote(shot, about.stamp))}</p>`;
  return layout === "side"
    ? `<article class="card side" style="height:${canvas.height}px"><div class="column">${words}${foot}</div><div class="photographs">${figures}</div></article>`
    : `<article class="card row" style="height:${canvas.height}px">${words}<div class="photographs">${figures}</div>${foot}</article>`;
}

/** A picture alone on a page, the size a browser photographs it at. @param {string} body @param {string} css */
export const page = (body, css) => `<!doctype html><html lang="en"><meta charset="utf-8"><title>Foldfinch showcase</title><style>${css}</style><body>${body}</body></html>\n`;

/**
 * The captions as text to paste beside the pictures.
 *
 * @param {Shot[]} shots
 * @param {{ names: Record<string, string>, stamp: string | null }} about
 */
export function captions(shots, about) {
  const lines = ["# Foldfinch showcase pictures", "", about.stamp ? `From the build of ${about.stamp}.` : "", ""];
  for (const [index, shot] of shots.entries()) {
    lines.push(`## ${fileName(shot, index)}.png · ${shot.title}`, "", `For ${shot.for === "everyone" ? "everyone" : about.names[shot.for]}.`, "", shot.caption, "");
    for (const item of shot.photographs) lines.push(`- ${item.label}: ${item.shows} (${item.pose}, ${item.appearance}; scene \`${item.scene}\`).`);
    lines.push("", shot.marks.map((mark) => MARKS[mark]).join(" "), "");
  }
  return lines.join("\n").replace(/\n{3,}/g, "\n\n");
}
