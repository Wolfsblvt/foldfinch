// @ts-check
/**
 * The name: "Foldfinch" as drawn letters, and the lockup of the finch with the name.
 *
 * This is the master for how the name is spaced, what colour it takes by day and by night, and how
 * the finch stands beside it. The letters themselves are outlines read once out of the typeface Wolf
 * chose, in `typeface/letters.json`; `typeface/README.md` says which cut, where it came from and
 * under what licence. Nothing here needs the typeface installed.
 */
import { readFileSync } from "node:fs";
import { BOX, PERCHED } from "./finch.mjs";
import { pathOutlines, pathPoints } from "./raster.mjs";

/** @type {{ unitsPerEm: number, capHeight: number, letters: Record<string, { advance: number, d: string }> }} */
const FACE = JSON.parse(readFileSync(new URL("./typeface/letters.json", import.meta.url), "utf8"));

export const NAME = "Foldfinch";

/** The name's colour: ink on a light ground, the night's ink on a dark one. */
export const NAME_INK = Object.freeze({ "on-light": "#152C34", "on-dark": "#F7F4EA" });
/** @typedef {keyof typeof NAME_INK} Appearance */
export const APPEARANCES = /** @type {Appearance[]} */ (Object.keys(NAME_INK));

/**
 * How much nearer or farther each letter stands to the one before it than the typeface's own widths
 * put it, in thousandths of the letter size. Set by eye, for this word at the sizes a name is shown.
 *
 * The cut is made for very large sizes and sets tight, so every pair is opened by 10. The typeface's
 * own adjustment is kept on top of that: F and o stand 22 nearer, d and f 2 farther. The bar of the f
 * reaches out to both sides, so it is given 4 more room toward the d and 10 more toward the i, where
 * it would otherwise stand half as far from its neighbour as the upright strokes do from theirs.
 * @type {Readonly<Record<string, number>>}
 */
export const SPACING = Object.freeze({ Fo: -12, ol: 10, ld: 10, df: 16, fi: 20, in: 10, nc: 10, ch: 10 });

/**
 * How the finch stands beside the name, each in heights of the capital F: how tall the finch is from
 * crown to tail, how far its beak stops short of the F, and how far below the letters' line its tail
 * reaches.
 */
export const LOCKUP = Object.freeze({ tall: 1.3, gap: 0.5, below: 0.15 });

/** @typedef {{ x: number, y: number, width: number, height: number }} Box */

/** The box a set of outlines just fits in, widened to whole units. @param {number[][][]} outlines @returns {Box} */
function fit(outlines) {
  const points = outlines.flat();
  const left = Math.floor(Math.min(...points.map(([x]) => x))), top = Math.floor(Math.min(...points.map(([, y]) => y)));
  return { x: left, y: top, width: Math.ceil(Math.max(...points.map(([x]) => x))) - left, height: Math.ceil(Math.max(...points.map(([, y]) => y))) - top };
}

/** A path moved sideways. @param {string} d @param {number} dx */
const moved = (d, dx) => d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, x, y) => `${Number((Number(x) + dx).toFixed(2))} ${y}`);

/**
 * The name, set: one path of all nine letters, in the typeface's own units, with the line the letters
 * stand on at 0 and `y` growing downward; each letter's outlines as points; and the box the ink just
 * fits in. `em` is the letter size in those units.
 */
export const WORD = (() => {
  const per = FACE.unitsPerEm / 1000;
  let x = 0;
  const paths = [...NAME].map((letter, at) => {
    if (at) x += (SPACING[NAME[at - 1] + letter] ?? 0) * per;
    const d = moved(FACE.letters[letter].d, x);
    x += FACE.letters[letter].advance;
    return d;
  });
  const letters = paths.map(pathOutlines);
  return Object.freeze({ d: paths.join(""), letters, box: fit(letters.flat()), capHeight: FACE.capHeight, em: FACE.unitsPerEm });
})();

/** What of the finch's own box the perched finch covers. */
const FINCH = fit(PERCHED.planes.map(([, d]) => pathPoints(d)));

/**
 * The lockup, in the name's units: how much larger the finch is drawn than in its own box, where the
 * corner of that box goes, and the box finch and name together just fit in.
 */
export const LOCKUP_SET = (() => {
  const cap = WORD.capHeight;
  const scale = (LOCKUP.tall * cap) / FINCH.height;
  // The finch's own box, placed so its beak stops `gap` short of the F and its tail reaches `below` the line.
  const left = WORD.box.x - LOCKUP.gap * cap - (FINCH.x + FINCH.width - BOX.x) * scale;
  const top = LOCKUP.below * cap - (FINCH.y + FINCH.height - BOX.y) * scale;
  const finchLeft = left + (FINCH.x - BOX.x) * scale, finchTop = top + (FINCH.y - BOX.y) * scale;
  const x = Math.floor(finchLeft), y = Math.floor(Math.min(finchTop, WORD.box.y));
  const bottom = Math.ceil(Math.max(LOCKUP.below * cap, WORD.box.y + WORD.box.height));
  return Object.freeze({ scale, left, top, box: Object.freeze({ x, y, width: WORD.box.x + WORD.box.width - x, height: bottom - y }) });
})();
