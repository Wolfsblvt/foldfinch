// @ts-check
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { CHOICE_SETS, ICON_COPIES, NAME_PICTURES, NAME_SET, SITE_CARD, SITE_COPIES, drawings } from "./export.mjs";
import { APPEARANCES, LOCKUP_SET, NAME, NAME_INK, SPACING, WORD } from "./name.mjs";
import { draw, pathOutlines, pathPoints, png, rgb } from "./raster.mjs";

const root = resolve(fileURLToPath(import.meta.url), "../../../..");
const read = (/** @type {string} */ path) => readFileSync(resolve(root, path));

test("the committed drawings are the ones the master writes", () => {
  for (const [path, svg] of drawings()) assert.equal(read(path).toString("utf8"), svg, path);
});

test("a drawing carries nothing from outside itself", () => {
  for (const [path, svg] of drawings()) {
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="[-\d. ]+"/, path);
    assert.doesNotMatch(svg, /<script|<image|<use|<style|<text|href=|\son\w+=|url\((?!#foldfinch-)/, path);
  }
});

test("each app icon in the app is the bundle's, 1024 square, with no alpha", () => {
  for (const [bundled, inApp] of ICON_COPIES) {
    const picture = read(bundled);
    assert.ok(picture.equals(read(inApp)), inApp);
    assert.deepEqual([...picture.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
    assert.equal(picture.readUInt32BE(16), 1024);
    assert.equal(picture.readUInt32BE(20), 1024);
    // Colour type 2 is red, green and blue with no alpha, which an app icon must not have.
    assert.equal(picture[25], 2);
  }
});

test("the app's pictures for choosing an icon are square and opaque, and its name is drawn for both grounds", () => {
  const catalog = "products/ios/Foldfinch/Assets.xcassets";
  for (const set of Object.values(CHOICE_SETS)) {
    const picture = read(`${catalog}/${set}.imageset/choice.png`);
    assert.equal(picture.readUInt32BE(16), picture.readUInt32BE(20), set);
    assert.equal(picture[25], 2, set);
    assert.deepEqual(JSON.parse(read(`${catalog}/${set}.imageset/Contents.json`).toString()).images.map((image) => image.filename), ["choice.png"]);
  }
  const named = JSON.parse(read(`${catalog}/${NAME_SET}.imageset/Contents.json`).toString()).images;
  assert.deepEqual(named.map((image) => image.filename), APPEARANCES.map((appearance) => `${appearance}.png`));
  assert.deepEqual(named[1].appearances, [{ appearance: "luminosity", value: "dark" }]);
  // A name drawn on nothing: colour type 6 carries alpha, so either ground shows through.
  for (const appearance of APPEARANCES) assert.equal(read(`${catalog}/${NAME_SET}.imageset/${appearance}.png`)[25], 6, appearance);
});

test("the website's finch, icons and shared-link picture are the bundle's, at the sizes a browser asks for", () => {
  for (const [bundled, onSite] of SITE_COPIES) assert.ok(read(bundled).equals(read(onSite)), onSite);
  /** @type {[string, number, number, number][]} Colour type 6 has alpha, for the tab icon's round corners; 2 has none. */
  const pictures = [
    ["products/site/public/favicon-192.png", 192, 192, 6],
    ["products/site/public/apple-touch-icon.png", 180, 180, 2],
    [SITE_CARD.path, SITE_CARD.width, SITE_CARD.height, 2],
  ];
  for (const [path, width, height, colour] of pictures) {
    const picture = read(path);
    assert.deepEqual([picture.readUInt32BE(16), picture.readUInt32BE(20), picture[25]], [width, height, colour], path);
  }
});

test("the name and the lockup are drawn for a light ground and for a dark one, as letters and never as text", () => {
  const written = drawings();
  for (const [role, { width, height }] of Object.entries(NAME_PICTURES)) {
    for (const appearance of APPEARANCES) {
      const svg = written.get(`brand/bundle/foldfinch/assets/${role}/${appearance}.svg`) ?? "";
      assert.ok(svg.includes(`aria-label="${NAME}"`) && svg.includes(`<path fill="${NAME_INK[appearance]}" d="${WORD.d}"/>`), `${role} ${appearance}`);
      const picture = read(`brand/bundle/foldfinch/assets/${role}/${appearance}-${width}x${height}.png`);
      // Colour type 6 has alpha: the name stands on nothing.
      assert.deepEqual([picture.readUInt32BE(16), picture.readUInt32BE(20), picture[25]], [width, height, 6], `${role} ${appearance}`);
    }
  }
  // Every pair of neighbours in the name has its spacing said, and nothing else has.
  assert.deepEqual(Object.keys(SPACING), [...NAME].slice(1).map((letter, at) => NAME[at] + letter));
  // The lockup holds the whole name, and the finch to its left.
  assert.ok(LOCKUP_SET.box.x < WORD.box.x && LOCKUP_SET.box.x + LOCKUP_SET.box.width === WORD.box.x + WORD.box.width);
  assert.ok(LOCKUP_SET.box.y <= WORD.box.y && LOCKUP_SET.box.y + LOCKUP_SET.box.height >= WORD.box.y + WORD.box.height);
});

test("a shape fills what it covers, half-fills an edge it halves, and the topmost shape wins", () => {
  const red = rgb("#FF0000"), blue = rgb("#0000FF");
  const pixels = draw(4, 2, [{ points: pathPoints("M0 0L2.5 0 2.5 2 0 2Z"), color: red }, { points: pathPoints("M0 0L1 0 1 2 0 2Z"), color: blue }], null);
  const at = (/** @type {number} */ x) => [...pixels.subarray(x * 4, x * 4 + 4)];
  assert.deepEqual(at(0), [0, 0, 255, 255]);
  assert.deepEqual(at(1), [255, 0, 0, 255]);
  // Half covered: the colour is the shape's, and the alpha says half.
  assert.deepEqual(at(2), [255, 0, 0, 128]);
  assert.deepEqual(at(3), [0, 0, 0, 0]);
  assert.equal(png(4, 2, pixels).readUInt32BE(16), 4);
});

test("letters fill together: an outline drawn the other way round inside another is a hole", () => {
  const ink = rgb("#152C34");
  // A square of six with a square of two cut out of its middle.
  const ring = { outlines: pathOutlines("M0 0L6 0 6 6 0 6ZM2 2L2 4 4 4 4 2Z"), color: ink };
  const pixels = draw(6, 6, [ring], null);
  const alpha = (/** @type {number} */ x, /** @type {number} */ y) => pixels[(y * 6 + x) * 4 + 3];
  assert.deepEqual([alpha(0, 0), alpha(5, 5), alpha(1, 3), alpha(2, 2), alpha(3, 3)], [255, 255, 255, 0, 0]);
});

test("a letter's curve is read as short straight steps that start and end where it does", () => {
  const [curve] = pathOutlines("M0 0Q10 0 10 10L0 10Z");
  assert.deepEqual([curve[0], curve.at(-2), curve.at(-1)], [[0, 0], [10, 10], [0, 10]]);
  // Half way along, a curve with one control point is three quarters of the way to its corner.
  assert.deepEqual(curve[(curve.length - 2) / 2], [7.5, 2.5]);
  assert.throws(() => pathOutlines("M0 0C1 1 2 2 3 3Z"));
});

test("only straight closed paths are read", () => {
  assert.deepEqual(pathPoints("M1 2L3 4 5.5 -6Z"), [[1, 2], [3, 4], [5.5, -6]]);
  assert.throws(() => pathPoints("M1 2C3 4 5 6 7 8Z"));
});
