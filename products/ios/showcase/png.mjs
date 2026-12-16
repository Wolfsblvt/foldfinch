// @ts-check
// Reads a photograph far enough to tell a drawn screen from one whose page had not drawn.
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
 * How far across a photograph its drawing reaches, from 0 to 1: the share of its width that holds anything
 * other than its most common colour. A drawn page reaches across most of the screen. A screen photographed
 * before its page drew holds only what the system draws at one edge: the clock and the column of controls.
 * @param {Buffer} file
 * @returns {number | null} null where the file cannot be read as a photograph
 */
export function reachAcross(file) {
  const read = pixelsOf(file);
  if (!read) return null;
  const { width, height, channels, pixels } = read;
  const colourAt = (/** @type {number} */ at) => (pixels[at] << 16) | (pixels[at + 1] << 8) | pixels[at + 2];
  /** @type {Map<number, number>} */ const counts = new Map();
  let ground = 0;
  let most = 0;
  // Every third pixel is plenty to find the ground colour.
  for (let at = 0; at + 3 <= pixels.length; at += channels * 3) {
    const colour = colourAt(at);
    const count = (counts.get(colour) ?? 0) + 1;
    counts.set(colour, count);
    if (count > most) [ground, most] = [colour, count];
  }
  const drawn = new Uint8Array(width);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (!drawn[x] && colourAt((y * width + x) * channels) !== ground) drawn[x] = 1;
  return width ? drawn.reduce((sum, one) => sum + one, 0) / width : null;
}

/**
 * Below this reach, a photograph is taken to show a screen that had not drawn. The one such photograph seen
 * reached across 0.12 of its width; of 163 drawn ones from three builds, none reached across less than 0.77.
 */
export const UNDRAWN = 0.5;
