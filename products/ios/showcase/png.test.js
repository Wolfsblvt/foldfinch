// @ts-check
import { test } from "node:test";
import assert from "node:assert/strict";
import { deflateSync } from "node:zlib";
import { UNDRAWN, pixelsOf, reachAcross } from "./png.mjs";

/** A chunk without a true checksum: the reader does not check it. @param {string} name @param {Buffer} body */
const chunk = (name, body) => {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(body.length, 0);
  head.write(name, 4, "latin1");
  return Buffer.concat([head, body, Buffer.alloc(4)]);
};

/**
 * A PNG of the given pixels, each row written with the next of the five filters, as a real encoder mixes them.
 * @param {number} width @param {number} height @param {number} channels @param {(x: number, y: number) => number[]} colour
 */
function png(width, height, channels, colour) {
  const stride = width * channels;
  const pixels = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) pixels.set(colour(x, y), y * stride + x * channels);
  const rows = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const filter = y % 5;
    rows[y * (stride + 1)] = filter;
    for (let x = 0; x < stride; x++) {
      const left = x >= channels ? pixels[y * stride + x - channels] : 0;
      const up = y ? pixels[(y - 1) * stride + x] : 0;
      const corner = x >= channels && y ? pixels[(y - 1) * stride + x - channels] : 0;
      const guess = left + up - corner;
      const [byLeft, byUp, byCorner] = [Math.abs(guess - left), Math.abs(guess - up), Math.abs(guess - corner)];
      const paeth = byLeft <= byUp && byLeft <= byCorner ? left : byUp <= byCorner ? up : corner;
      const predicted = [0, left, up, (left + up) >> 1, paeth][filter];
      rows[y * (stride + 1) + 1 + x] = (pixels[y * stride + x] - predicted) & 255;
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, channels === 4 ? 6 : 2, 0, 0, 0], 8);
  const packed = deflateSync(rows);
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  // Two data chunks, as a large photograph has many.
  return { file: Buffer.concat([signature, chunk("IHDR", header), chunk("IDAT", packed.subarray(0, 10)), chunk("IDAT", packed.subarray(10)), chunk("IEND", Buffer.alloc(0))]), pixels };
}

test("a photograph's pixels are read back whichever filter a row was written with", () => {
  for (const channels of [3, 4]) {
    const made = png(23, 17, channels, (x, y) => [(x * 37 + y * 11) & 255, (x * y) & 255, (255 - x * 9) & 255, 255].slice(0, channels));
    const read = pixelsOf(made.file);
    assert.ok(read);
    assert.deepEqual([read.width, read.height, read.channels], [23, 17, channels]);
    assert.ok(read.pixels.equals(made.pixels));
  }
});

test("a screen that had not drawn is told from one that had", () => {
  const ground = [16, 16, 20, 255];
  // Only the system's column at one edge: what a photograph taken too early looks like.
  const early = png(90, 120, 4, (x, y) => (x > 80 && y % 9 < 5 ? [200, 200, 200, 255] : ground));
  // A nearly white screen with a few lines of text across it is still a drawn page.
  const sparse = png(90, 120, 4, (x, y) => (y % 30 === 4 && x > 6 && x < 76 ? [28, 28, 30, 255] : [255, 255, 255, 255]));
  assert.ok(/** @type {number} */ (reachAcross(early.file)) < UNDRAWN);
  assert.ok(Math.abs(/** @type {number} */ (reachAcross(early.file)) - 9 / 90) < 1e-9);
  assert.ok(/** @type {number} */ (reachAcross(sparse.file)) > UNDRAWN);
});

test("a file that is not such a photograph is not guessed at", () => {
  assert.equal(reachAcross(Buffer.from("not a picture")), null);
  const sixteen = png(4, 4, 4, () => [1, 2, 3, 255]).file;
  sixteen[24] = 16;
  assert.equal(reachAcross(sixteen), null);
});
