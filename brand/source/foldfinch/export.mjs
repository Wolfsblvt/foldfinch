// @ts-check
/**
 * Writes Foldfinch's identity files from the master in `finch.mjs`.
 *
 *   node brand/source/foldfinch/export.mjs
 *
 * It writes `brand/bundle/foldfinch/`, which is the only place anything reads the identity from,
 * and the three app icons into the iOS app's asset catalog. Both are committed. Neither is edited
 * by hand: change the master, then run this again.
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { BOX, PERCHED, TILES, TILE_SHARE, TONES, WING_UP } from "./finch.mjs";
import { draw, gradient, gradientLine, pathPoints, png, rgb } from "./raster.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const BUNDLE = "brand/bundle/foldfinch";
const CATALOG = "products/ios/Foldfinch/Assets.xcassets";

/** The line every tile's ground runs along, in degrees round from straight up. */
const TILE_TURN = 160;
/** Pixels to one unit of the finch's box, for the mark on its own. */
const MARK_SCALE = 10;
/** The size the App Store and a tester's build ask an app icon for. */
const ICON = 1024;

/** @typedef {import("./finch.mjs").Pose} Pose */

/**
 * The finch's shapes in pixels: its box scaled by `scale`, with the box's corner at `left`, `top`.
 * @param {Pose} pose @param {"gold" | "ink"} tone @param {number} scale @param {number} left @param {number} top
 * @returns {import("./raster.mjs").Shape[]}
 */
function shapes(pose, tone, scale, left, top) {
  const place = (/** @type {number} */ x, /** @type {number} */ y) => [left + (x - BOX.x) * scale, top + (y - BOX.y) * scale];
  const [cx, cy, r] = pose.eye;
  const [ex, ey] = place(cx, cy);
  return [
    ...pose.planes.map(([plane, d]) => ({ points: pathPoints(d).map(([x, y]) => place(x, y)), color: rgb(TONES[tone][plane]) })),
    { cx: ex, cy: ey, r: r * scale, color: rgb(TONES[tone].eye) },
  ];
}

/** The finch's planes and eye as SVG. @param {Pose} pose @param {"gold" | "ink"} tone */
function planes(pose, tone) {
  const [cx, cy, r] = pose.eye;
  return pose.planes.map(([plane, d]) => `<path fill="${TONES[tone][plane]}" d="${d}"/>`).join("")
    + `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${TONES[tone].eye}"/>`;
}

/** The finch on its own, on nothing. @param {Pose} pose @param {string} name */
function markSvg(pose, name) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${BOX.x} ${BOX.y} ${BOX.width} ${BOX.height}" width="${BOX.width}" height="${BOX.height}" role="img" aria-label="${name}">${planes(pose, "gold")}</svg>\n`;
}

/** Where the finch sits on a square icon of `size`: its scale and the corner of its box. @param {number} size */
function seat(size) {
  const scale = (size * TILE_SHARE) / BOX.width;
  return { scale, left: (size - BOX.width * scale) / 2, top: (size - BOX.height * scale) / 2 };
}

/** An app icon: a full square, which the system rounds itself. @param {keyof typeof TILES} kind */
function iconSvg(kind) {
  const tile = TILES[kind];
  const line = gradientLine(TILE_TURN);
  const { scale, left, top } = seat(ICON);
  const stops = tile.stops.map(([at, hex]) => `<stop offset="${at}" stop-color="${hex}"/>`).join("");
  const move = `translate(${Number((left - BOX.x * scale).toFixed(3))} ${Number((top - BOX.y * scale).toFixed(3))}) scale(${Number(scale.toFixed(5))})`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ICON} ${ICON}" width="${ICON}" height="${ICON}" role="img" aria-label="Foldfinch">`
    + `<defs><linearGradient id="foldfinch-${kind}-ground" x1="${line.x1}" y1="${line.y1}" x2="${line.x2}" y2="${line.y2}">${stops}</linearGradient></defs>`
    + `<rect width="${ICON}" height="${ICON}" fill="url(#foldfinch-${kind}-ground)"/><g transform="${move}">${planes(PERCHED, tile.tone)}</g></svg>\n`;
}

/** @param {keyof typeof TILES} kind */
function iconPng(kind) {
  const tile = TILES[kind];
  const { scale, left, top } = seat(ICON);
  return png(ICON, ICON, draw(ICON, ICON, shapes(PERCHED, tile.tone, scale, left, top), gradient(ICON, ICON, TILE_TURN, tile.stops)), true);
}

/** @param {Pose} pose */
function markPng(pose) {
  const width = BOX.width * MARK_SCALE, height = BOX.height * MARK_SCALE;
  return png(width, height, draw(width, height, shapes(pose, "gold", MARK_SCALE, 0, 0), null));
}

/** The grounds a mark that claims to work everywhere is shown on: near white, a light colour, a dark colour, near black. */
const GROUNDS = ["#FFFFFF", "#F2F5F4", "#F6F0E0", "#152C34", "#0C1B20", "#000000"];

/** The finch on each of those grounds, side by side, at the size of a small icon and a large one. @param {Pose} pose */
function proofPng(pose) {
  const cell = 360, small = 0.5, big = 2;
  const width = cell * GROUNDS.length, height = cell;
  const all = GROUNDS.flatMap((_, at) => [
    ...shapes(pose, "gold", big, at * cell + (cell - BOX.width * big) / 2, 40),
    ...shapes(pose, "gold", small, at * cell + (cell - BOX.width * small) / 2, 282),
  ]);
  const grounds = GROUNDS.map(rgb);
  return png(width, height, draw(width, height, all, (x) => grounds[Math.min(GROUNDS.length - 1, Math.floor(x / cell))]), true);
}

/** What the asset catalog needs to know about one icon set. */
const ICON_SET = `${JSON.stringify({ images: [{ filename: "icon-1024.png", idiom: "universal", platform: "ios", size: "1024x1024" }], info: { author: "xcode", version: 1 } }, null, 2)}\n`;
/** The icon sets by name: the app's own, and the two a person can choose instead. */
export const ICON_SETS = Object.freeze({ night: "AppIcon", gold: "AppIconGold", paper: "AppIconPaper" });
const ROLES = Object.freeze({ night: "icon-application", gold: "icon-alternate-gold", paper: "icon-alternate-paper" });

const MARKS = /** @type {const} */ ([["mark-primary", PERCHED, "Foldfinch"], ["motif-primary", WING_UP, "Foldfinch, wing up"]]);
const KINDS = /** @type {(keyof typeof TILES)[]} */ (Object.keys(TILES));

/** The drawings this writes as SVG, by path from the repository root. Quick to make. @returns {Map<string, string>} */
export function drawings() {
  /** @type {Map<string, string>} */ const out = new Map();
  for (const [role, pose, name] of MARKS) out.set(`${BUNDLE}/assets/${role}/universal.svg`, markSvg(pose, name));
  for (const kind of KINDS) out.set(`${BUNDLE}/assets/${ROLES[kind]}/universal.svg`, iconSvg(kind));
  return out;
}

/** Where each app icon is written twice: in the bundle, and in the app's asset catalog. */
export const ICON_COPIES = KINDS.map((kind) => /** @type {const} */ ([
  `${BUNDLE}/assets/${ROLES[kind]}/universal-${ICON}x${ICON}.png`, `${CATALOG}/${ICON_SETS[kind]}.appiconset/icon-1024.png`]));

/** Every file this writes, by its path from the repository root. Slow: it draws every picture. @returns {Map<string, string | Buffer>} */
export function files() {
  /** @type {Map<string, string | Buffer>} */ const out = new Map(drawings());
  const size = `${BOX.width * MARK_SCALE}x${BOX.height * MARK_SCALE}`;
  for (const [role, pose] of MARKS) {
    out.set(`${BUNDLE}/assets/${role}/universal-${size}.png`, markPng(pose));
    out.set(`${BUNDLE}/qualification/${role}/universal.png`, proofPng(pose));
  }
  KINDS.forEach((kind, at) => {
    const picture = iconPng(kind);
    for (const path of ICON_COPIES[at]) out.set(path, picture);
    out.set(`${CATALOG}/${ICON_SETS[kind]}.appiconset/Contents.json`, ICON_SET);
  });
  return out;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // The bundle holds only what is written here, so a file that is no longer written does not linger.
  rmSync(resolve(root, BUNDLE), { recursive: true, force: true });
  for (const [path, content] of files()) {
    const to = resolve(root, path);
    mkdirSync(dirname(to), { recursive: true });
    writeFileSync(to, content);
    console.log(path);
  }
}
