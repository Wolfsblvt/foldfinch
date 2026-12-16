// @ts-check
/**
 * Reads the letters of the name out of a typeface's file, as outlines.
 *
 *   node brand/source/foldfinch/typeface/read.mjs <the .ttf file> [<the repository's commit>]
 *
 * It writes `letters.json` beside itself: one outline for each letter of "Foldfinch", how far each
 * letter moves the next one, and where the file came from. The typeface's file is not kept in this
 * repository. This is run once for a cut of the typeface, and again only if the cut changes; the
 * spacing and the colours of the name are in `../name.mjs`, not here.
 *
 * It reads a TrueType file whose outlines are in a `glyf` table, with nothing but Node.
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** The letters the name is made of, each once. */
export const LETTERS = [...new Set("Foldfinch")];

/**
 * @typedef {{ x: number, y: number, on: boolean }} Point  As the file has it: `y` grows upward.
 */

/**
 * One closed outline as an SVG path, with `y` turned to grow downward from the line the letters stand on.
 *
 * A TrueType outline is straight lines and curves with one control point. Two control points in a row
 * have a point on the outline half way between them, which the file leaves out.
 * @param {Point[]} points @returns {string}
 */
export function contourPath(points) {
  const half = (/** @type {Point} */ a, /** @type {Point} */ b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, on: true });
  const at = (/** @type {{ x: number, y: number }} */ p) => `${p.x} ${-p.y}`;
  const first = points.findIndex((point) => point.on);
  // An outline with no point on it starts half way between its first two control points.
  const ring = first < 0 ? [half(points[0], points[1]), ...points.slice(1), points[0]] : [...points.slice(first), ...points.slice(0, first)];
  let d = `M${at(ring[0])}`;
  for (let i = 1; i <= ring.length; i += 1) {
    const point = ring[i % ring.length];
    if (point.on) {
      if (i < ring.length) d += `L${at(point)}`;
      continue;
    }
    const next = ring[(i + 1) % ring.length];
    const end = next.on ? next : half(point, next);
    d += `Q${at(point)} ${at(end)}`;
    if (next.on) i += 1;
  }
  return `${d}Z`;
}

/** @param {Buffer} file */
function tables(file) {
  /** @type {Map<string, number>} */ const out = new Map();
  for (let i = 0; i < file.readUInt16BE(4); i += 1) out.set(file.toString("latin1", 12 + i * 16, 16 + i * 16), file.readUInt32BE(20 + i * 16));
  return (/** @type {string} */ tag) => {
    const offset = out.get(tag);
    if (offset === undefined) throw new Error(`This file has no ${tag} table. It must be a TrueType file with glyf outlines.`);
    return offset;
  };
}

/** Which outline a character has, from the file's Unicode table. @param {Buffer} file @param {number} cmap @param {number} code */
function glyphOf(file, cmap, code) {
  for (let i = 0; i < file.readUInt16BE(cmap + 2); i += 1) {
    const record = cmap + 4 + i * 8;
    const platform = file.readUInt16BE(record), encoding = file.readUInt16BE(record + 2);
    const table = cmap + file.readUInt32BE(record + 4);
    if (!(platform === 0 || (platform === 3 && encoding === 1)) || file.readUInt16BE(table) !== 4) continue;
    const segments = file.readUInt16BE(table + 6) / 2;
    const ends = table + 14, starts = ends + segments * 2 + 2, deltas = starts + segments * 2, ranges = deltas + segments * 2;
    for (let s = 0; s < segments; s += 1) {
      if (code > file.readUInt16BE(ends + s * 2)) continue;
      const start = file.readUInt16BE(starts + s * 2);
      if (code < start) break;
      const range = file.readUInt16BE(ranges + s * 2);
      const glyph = range ? file.readUInt16BE(ranges + s * 2 + range + (code - start) * 2) : code;
      return glyph ? (glyph + file.readUInt16BE(deltas + s * 2)) & 0xffff : 0;
    }
  }
  throw new Error(`No outline for "${String.fromCodePoint(code)}" in this file.`);
}

/**
 * @param {Buffer} file
 * @returns {{ unitsPerEm: number, capHeight: number, xHeight: number, ascender: number, descender: number, letters: Record<string, { advance: number, d: string }> }}
 */
export function read(file) {
  const table = tables(file);
  const head = table("head"), hhea = table("hhea"), os2 = table("OS/2"), hmtx = table("hmtx"), loca = table("loca"), glyf = table("glyf"), cmap = table("cmap");
  const long = file.readInt16BE(head + 50) === 1;
  const metrics = file.readUInt16BE(hhea + 34);
  const where = (/** @type {number} */ glyph) => glyf + (long ? file.readUInt32BE(loca + glyph * 4) : file.readUInt16BE(loca + glyph * 2) * 2);

  /** The closed outlines of one glyph, moved by `dx`, `dy`. @param {number} glyph @param {number} [dx] @param {number} [dy] @returns {Point[][]} */
  function outlines(glyph, dx = 0, dy = 0) {
    const from = where(glyph);
    if (where(glyph + 1) === from) return [];
    const count = file.readInt16BE(from);
    if (count < 0) {
      // Made of other glyphs, each moved into place.
      /** @type {Point[][]} */ const out = [];
      for (let at = from + 10, more = true; more;) {
        const flags = file.readUInt16BE(at), part = file.readUInt16BE(at + 2);
        if (!(flags & 0x2) || flags & 0xc8) throw new Error("A letter is put together in a way this does not read (a scaled or point-matched part).");
        const words = flags & 0x1;
        out.push(...outlines(part, dx + (words ? file.readInt16BE(at + 4) : file.readInt8(at + 4)), dy + (words ? file.readInt16BE(at + 6) : file.readInt8(at + 5))));
        at += words ? 8 : 6;
        more = Boolean(flags & 0x20);
      }
      return out;
    }
    const ends = Array.from({ length: count }, (_, i) => file.readUInt16BE(from + 10 + i * 2));
    const total = ends[count - 1] + 1;
    let at = from + 10 + count * 2;
    at += 2 + file.readUInt16BE(at);
    /** @type {number[]} */ const flags = [];
    while (flags.length < total) {
      const flag = file[at++];
      flags.push(flag);
      if (flag & 0x8) for (let again = file[at++]; again > 0; again -= 1) flags.push(flag);
    }
    /** One axis of every point: each is a step from the one before. @param {number} short @param {number} same */
    const axis = (short, same) => flags.map(((value) => (flag) => {
      if (flag & short) value += flag & same ? file[at++] : -file[at++];
      else if (!(flag & same)) { value += file.readInt16BE(at); at += 2; }
      return value;
    })(0));
    const xs = axis(0x2, 0x10), ys = axis(0x4, 0x20);
    const points = flags.map((flag, i) => ({ x: xs[i] + dx, y: ys[i] + dy, on: Boolean(flag & 0x1) }));
    return ends.map((end, i) => points.slice(i ? ends[i - 1] + 1 : 0, end + 1));
  }

  /** @type {Record<string, { advance: number, d: string }>} */ const letters = {};
  for (const letter of LETTERS) {
    const glyph = glyphOf(file, cmap, /** @type {number} */ (letter.codePointAt(0)));
    letters[letter] = { advance: file.readUInt16BE(hmtx + Math.min(glyph, metrics - 1) * 4), d: outlines(glyph).map(contourPath).join("") };
  }
  return {
    unitsPerEm: file.readUInt16BE(head + 18),
    capHeight: file.readInt16BE(os2 + 88), xHeight: file.readInt16BE(os2 + 86),
    ascender: file.readInt16BE(hhea + 4), descender: file.readInt16BE(hhea + 6),
    letters,
  };
}

/** A name from the file's own name table, in English: its copyright line (0), its family (1 or 16), its style (2 or 17) or its version (5). @param {Buffer} file @param {number} id */
function named(file, id) {
  const name = tables(file)("name");
  const strings = name + file.readUInt16BE(name + 4);
  for (let i = 0; i < file.readUInt16BE(name + 2); i += 1) {
    const record = name + 6 + i * 12;
    // Platform 3 is Windows, and language 0x409 is English as written in the United States, which every such file has.
    if (file.readUInt16BE(record) !== 3 || file.readUInt16BE(record + 4) !== 0x409 || file.readUInt16BE(record + 6) !== id) continue;
    const bytes = Buffer.from(file.subarray(strings + file.readUInt16BE(record + 10), strings + file.readUInt16BE(record + 10) + file.readUInt16BE(record + 8)));
    return bytes.swap16().toString("utf16le");
  }
  return "";
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [path, commit = ""] = process.argv.slice(2);
  if (!path) {
    console.error("Give the typeface's .ttf file, and the commit of its repository it came from.");
    process.exit(1);
  }
  const file = readFileSync(path);
  const out = {
    family: named(file, 16) || named(file, 1), style: named(file, 17) || named(file, 2), version: named(file, 5), copyright: named(file, 0),
    file: basename(path), sha256: createHash("sha256").update(file).digest("hex"), commit,
    ...read(file),
  };
  const to = resolve(dirname(fileURLToPath(import.meta.url)), "letters.json");
  writeFileSync(to, `${JSON.stringify(out, null, 2)}\n`);
  console.log(`${out.family} ${out.style}: ${LETTERS.join(" ")} -> ${to}`);
}
