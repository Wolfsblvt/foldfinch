// @ts-check
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { LETTERS, contourPath } from "./read.mjs";

const on = (/** @type {number} */ x, /** @type {number} */ y) => ({ x, y, on: true });
const off = (/** @type {number} */ x, /** @type {number} */ y) => ({ x, y, on: false });

test("an outline of straight edges is read as it is, turned so that down is down", () => {
  assert.equal(contourPath([on(0, 0), on(10, 0), on(10, 7)]), "M0 0L10 0L10 -7Z");
});

test("a control point makes a curve to the next point, and two in a row meet half way", () => {
  assert.equal(contourPath([on(0, 0), off(10, 0), on(10, 10)]), "M0 0Q10 0 10 -10Z");
  assert.equal(contourPath([on(0, 0), off(10, 0), off(10, 10), on(0, 10)]), "M0 0Q10 0 10 -5Q10 -10 0 -10Z");
  // The last control point curves back to where the outline began.
  assert.equal(contourPath([on(0, 0), on(10, 0), off(10, 10)]), "M0 0L10 0Q10 -10 0 0Z");
  // Wherever the file starts the outline, it is read from a point that is on it.
  assert.equal(contourPath([off(10, 0), on(10, 10), on(0, 0)]), "M10 -10L0 0Q10 0 10 -10Z");
});

test("an outline with no point on it starts half way between two control points", () => {
  assert.equal(contourPath([off(0, 0), off(10, 0), off(10, 10), off(0, 10)]), "M5 0Q10 0 10 -5Q10 -10 5 -10Q0 -10 0 -5Q0 0 5 0Z");
});

test("the letters kept are the name's, from the cut that is written down", () => {
  const kept = JSON.parse(readFileSync(new URL("./letters.json", import.meta.url), "utf8"));
  assert.deepEqual(Object.keys(kept.letters), LETTERS);
  assert.deepEqual(LETTERS, ["F", "o", "l", "d", "f", "i", "n", "c", "h"]);
  for (const { advance, d } of Object.values(kept.letters)) assert.ok(advance > 0 && /^(?:M[-\d. LQ]+Z)+$/.test(d));
  assert.deepEqual([kept.family, kept.style, kept.file], ["Bricolage Grotesque 96pt", "Bold", "BricolageGrotesque96pt-Bold.ttf"]);
  assert.match(kept.commit, /^[0-9a-f]{40}$/);
  assert.match(kept.sha256, /^[0-9a-f]{64}$/);
});
