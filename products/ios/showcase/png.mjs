// @ts-check
// Reads a photograph far enough to tell a drawn screen from one that is almost a single colour.
import { inflateSync } from "node:zlib";

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
/** Samples per pixel for the colour types read here: RGB and RGB with alpha. */
const CHANNELS = /** @type {Record<number, number>} */ ({ 2: 3, 6: 4 });

/**
 * The pixels of an 8-bit RGB or RGBA PNG that is not interlaced, which is what the simulator writes.
 * @param {Buffer} file
 * @returns {{ width: number, height: number, channels: number, pixels: Buffer } | null} null for anything else
 */
export function pixelsOf(file) {
  if (file.length < 33 || !file.subarray(0, 8).equals(SIGNATURE)) return null;
  let width = 0;
  let height = 0;
  let channels = 0;
  /** @type {Buffer[]} */ const data = [];
  for (let at = 8; at + 12 <= file.length; ) {
    const length = file.readUInt32BE(at);
    const name = file.toString("latin1", at + 4, at + 8);
    const body = file.subarray(at + 8, at + 8 + length);
    if (name === "IHDR") {
      // Bit depth 8, a colour type read here, no interlace.
      if (body[8] !== 8 || !CHANNELS[body[9]] || body[12] !== 0) return null;
      [width, height, channels] = [body.readUInt32BE(0), body.readUInt32BE(4), CHANNELS[body[9]]];
    }
    if (name === "IDAT") data.push(body);
    at += 12 + length;
  }
  if (!channels || !data.length) return null;
  let rows;
  try {
    rows = inflateSync(Buffer.concat(data));
  } catch {
    return null;
  }
  const stride = width * channels;
  if (rows.length < (stride + 1) * height) return null;
  const pixels = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = rows[y * (stride + 1)];
    const from = y * (stride + 1) + 1;
    const to = y * stride;
    for (let x = 0; x < stride; x++) {
      const left = x >= channels ? pixels[to + x - channels] : 0;
      const up = y ? pixels[to - stride + x] : 0;
      const corner = x >= channels && y ? pixels[to - stride + x - channels] : 0;
      let value = rows[from + x];
      if (filter === 1) value += left;
      else if (filter === 2) value += up;
      else if (filter === 3) value += (left + up) >> 1;
      else if (filter === 4) {
        const guess = left + up - corner;
        const [byLeft, byUp, byCorner] = [Math.abs(guess - left), Math.abs(guess - up), Math.abs(guess - corner)];
        value += byLeft <= byUp && byLeft <= byCorner ? left : byUp <= byCorner ? up : corner;
      } else if (filter !== 0) return null;
      pixels[to + x] = value & 255;
    }
  }
  return { width, height, channels, pixels };
}

/**
 * How much of a photograph is its most common colour, from 0 to 1. A screen that has drawn its page is
 * around half ground colour; one photographed before the page drew is almost all one colour.
 * @param {Buffer} file
 * @returns {number | null} null where the file cannot be read as a photograph
 */
export function oneColourShare(file) {
  const read = pixelsOf(file);
  if (!read) return null;
  const { channels, pixels } = read;
  /** @type {Map<number, number>} */ const counts = new Map();
  let most = 0;
  let total = 0;
  // Every third pixel is plenty to tell.
  for (let at = 0; at + 3 <= pixels.length; at += channels * 3) {
    const colour = (pixels[at] << 16) | (pixels[at + 1] << 8) | pixels[at + 2];
    const count = (counts.get(colour) ?? 0) + 1;
    counts.set(colour, count);
    if (count > most) most = count;
    total++;
  }
  return total ? most / total : null;
}

/** At this share of one colour and above, a photograph is taken to show a screen that had not drawn. */
export const UNDRAWN = 0.95;
