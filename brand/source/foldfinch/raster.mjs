// @ts-check
/**
 * Draws flat shapes into a PNG, with nothing but Node.
 *
 * The finch is a handful of straight-edged planes and one round eye, and the name is nine letters,
 * so this is all the drawing they need. Each pixel is sampled sixteen times and every sample takes
 * the colour of the topmost shape under it, so two planes that share an edge meet without a seam.
 */
import { deflateSync } from "node:zlib";

/**
 * @typedef {[number, number, number, number]} Rgba  Each from 0 to 255.
 * @typedef {{ points: number[][], color: Rgba }} Polygon
 * @typedef {{ cx: number, cy: number, r: number, color: Rgba }} Circle
 * @typedef {{ outlines: number[][][], color: Rgba }} Letters  Closed outlines that fill together: one inside another is a hole.
 * @typedef {Polygon | Circle | Letters} Shape
 * @typedef {(x: number, y: number) => Rgba} Ground  The colour behind the shapes at a point, in pixels.
 */

/** @param {string} hex `#RRGGBB` @returns {Rgba} */
export function rgb(hex) {
  const value = Number.parseInt(hex.slice(1), 16);
  return [value >> 16, (value >> 8) & 255, value & 255, 255];
}

/**
 * The points of a path made only of `M`, `L` and `Z` with absolute coordinates, as the finch's are.
 * @param {string} d @returns {number[][]}
 */
export function pathPoints(d) {
  if (!/^M[\d\s.,L-]+Z$/.test(d)) throw new Error(`Not a straight closed path: ${d}`);
  const numbers = d.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  const points = [];
  for (let at = 0; at < numbers.length; at += 2) points.push([numbers[at], numbers[at + 1]]);
  return points;
}

/** How many curve steps stand in for one curve of a letter. Enough that no corner shows at the sizes drawn here. */
const CURVE_STEPS = 8;

/**
 * The closed outlines of a path made of `M`, `L`, `Q` and `Z` with absolute coordinates, as a letter's
 * are, each as points. A curve becomes short straight steps.
 * @param {string} d @returns {number[][][]}
 */
export function pathOutlines(d) {
  if (!/^(?:M[\d\s.,LQ-]+Z)+$/.test(d)) throw new Error(`Not closed outlines of lines and one-point curves: ${d.slice(0, 40)}`);
  return d.split("Z").filter(Boolean).map((part) => {
    /** @type {number[][]} */ const points = [];
    for (const [, command, rest] of part.matchAll(/([MLQ])([^MLQ]*)/g)) {
      const numbers = rest.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
      if (command !== "Q") {
        for (let at = 0; at < numbers.length; at += 2) points.push([numbers[at], numbers[at + 1]]);
        continue;
      }
      for (let at = 0; at < numbers.length; at += 4) {
        const [fx, fy] = points[points.length - 1], [cx, cy, tx, ty] = numbers.slice(at, at + 4);
        for (let step = 1; step <= CURVE_STEPS; step += 1) {
          const t = step / CURVE_STEPS, u = 1 - t;
          points.push([u * u * fx + 2 * u * t * cx + t * t * tx, u * u * fy + 2 * u * t * cy + t * t * ty]);
        }
      }
    }
    return points;
  });
}

/** For letters already asked about: where their outlines cross each height that is sampled. @type {WeakMap<Letters, Map<number, [number, number][]>>} */
const CROSSED = new WeakMap();

/**
 * Where a set of letters' outlines cross the height `y`, and which way each is going there. Letters
 * have many short edges and the same heights are asked about for every pixel across, so each height
 * is worked out once.
 * @param {Letters} shape @param {number} y @returns {[number, number][]}
 */
function crossings(shape, y) {
  let rows = CROSSED.get(shape);
  if (!rows) CROSSED.set(shape, rows = new Map());
  let row = rows.get(y);
  if (!row) {
    row = [];
    for (const points of shape.outlines) {
      for (let at = 0, before = points.length - 1; at < points.length; before = at++) {
        const [ax, ay] = points[before], [bx, by] = points[at];
        if ((ay > y) !== (by > y)) row.push([((bx - ax) * (y - ay)) / (by - ay) + ax, by > ay ? 1 : -1]);
      }
    }
    rows.set(y, row);
  }
  return row;
}

/** @param {Shape} shape @param {number} x @param {number} y */
function holds(shape, x, y) {
  if ("r" in shape) return (x - shape.cx) ** 2 + (y - shape.cy) ** 2 <= shape.r ** 2;
  if ("outlines" in shape) {
    // Counted by direction, as SVG fills a path: an outline drawn the other way round cuts a hole.
    let turns = 0;
    for (const [at, way] of crossings(shape, y)) if (x < at) turns += way;
    return turns !== 0;
  }
  let inside = false;
  const { points } = shape;
  for (let at = 0, before = points.length - 1; at < points.length; before = at++) {
    const [ax, ay] = points[at], [bx, by] = points[before];
    if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}

const GRID = 4;

/**
 * @param {number} width @param {number} height
 * @param {Shape[]} shapes  In pixels, bottom first.
 * @param {Ground | null} ground  Nothing leaves the picture clear behind the shapes.
 * @returns {Uint8Array} `width * height` pixels of red, green, blue and alpha.
 */
export function draw(width, height, shapes, ground) {
  const pixels = new Uint8Array(width * height * 4);
  // The box each shape fits in, so a point far from a shape is not tested against its edges.
  const boxes = shapes.map((shape) => {
    if ("r" in shape) return [shape.cx - shape.r, shape.cy - shape.r, shape.cx + shape.r, shape.cy + shape.r];
    const points = "outlines" in shape ? shape.outlines.flat() : shape.points;
    return [Math.min(...points.map(([x]) => x)), Math.min(...points.map(([, y]) => y)), Math.max(...points.map(([x]) => x)), Math.max(...points.map(([, y]) => y))];
  });
  /** The topmost shape at a point, as its place in the list, or -1. @param {number} x @param {number} y */
  const top = (x, y) => {
    for (let at = shapes.length - 1; at >= 0; at -= 1) {
      const box = boxes[at];
      if (x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3] && holds(shapes[at], x, y)) return at;
    }
    return -1;
  };
  for (let py = 0; py < height; py += 1) {
    for (let px = 0; px < width; px += 1) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < GRID; sy += 1) {
        for (let sx = 0; sx < GRID; sx += 1) {
          const x = px + (sx + 0.5) / GRID, y = py + (sy + 0.5) / GRID;
          const at = top(x, y);
          const color = at >= 0 ? shapes[at].color : ground ? ground(x, y) : null;
          if (!color) continue;
          r += color[0] * color[3]; g += color[1] * color[3]; b += color[2] * color[3]; a += color[3];
        }
      }
      const into = (py * width + px) * 4;
      if (a > 0) { pixels[into] = Math.round(r / a); pixels[into + 1] = Math.round(g / a); pixels[into + 2] = Math.round(b / a); }
      pixels[into + 3] = Math.round(a / (GRID * GRID));
    }
  }
  return pixels;
}

/**
 * A ground that runs through colour stops along a line at `degrees` round from straight up, as CSS
 * draws a linear gradient across a box.
 * @param {number} width @param {number} height @param {number} degrees
 * @param {readonly (readonly [number, string])[]} stops
 * @returns {Ground}
 */
export function gradient(width, height, degrees, stops) {
  const turn = (degrees * Math.PI) / 180;
  const dx = Math.sin(turn), dy = -Math.cos(turn);
  const length = Math.abs(width * dx) + Math.abs(height * dy);
  const colors = stops.map(([at, hex]) => /** @type {const} */ ([at, rgb(hex)]));
  return (x, y) => {
    const along = Math.min(1, Math.max(0, ((x - width / 2) * dx + (y - height / 2) * dy) / length + 0.5));
    let next = colors.findIndex(([at]) => at >= along);
    if (next <= 0) return colors[next === 0 ? 0 : colors.length - 1][1];
    const [fromAt, from] = colors[next - 1], [toAt, to] = colors[next];
    const part = (along - fromAt) / (toAt - fromAt);
    return [from[0] + (to[0] - from[0]) * part, from[1] + (to[1] - from[1]) * part, from[2] + (to[2] - from[2]) * part, 255];
  };
}

/** The two ends of that same line, as an SVG `linearGradient` wants them, in parts of the box. @param {number} degrees */
export function gradientLine(degrees) {
  const turn = (degrees * Math.PI) / 180;
  const dx = Math.sin(turn), dy = -Math.cos(turn);
  const half = (Math.abs(dx) + Math.abs(dy)) / 2;
  const part = (/** @type {number} */ value) => Number(value.toFixed(4));
  return { x1: part(0.5 - dx * half), y1: part(0.5 - dy * half), x2: part(0.5 + dx * half), y2: part(0.5 + dy * half) };
}

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

/** @param {string} type @param {Uint8Array} data */
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "latin1");
  out.set(data, 8);
  let crc = 0xffffffff;
  for (let at = 4; at < 8 + data.length; at += 1) crc = CRC[(crc ^ out[at]) & 255] ^ (crc >>> 8);
  out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, 8 + data.length);
  return out;
}

/**
 * @param {number} width @param {number} height @param {Uint8Array} pixels
 * @param {boolean} [opaque]  Writes no alpha at all, as an app icon must have none.
 * @returns {Buffer}
 */
export function png(width, height, pixels, opaque = false) {
  const each = opaque ? 3 : 4;
  const rows = Buffer.alloc(height * (1 + width * each));
  for (let y = 0; y < height; y += 1) {
    const row = y * (1 + width * each);
    for (let x = 0; x < width; x += 1) {
      const from = (y * width + x) * 4, into = row + 1 + x * each;
      rows[into] = pixels[from]; rows[into + 1] = pixels[from + 1]; rows[into + 2] = pixels[from + 2];
      if (!opaque) rows[into + 3] = pixels[from + 3];
    }
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head.set([8, opaque ? 2 : 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(rows, { level: 9 })), chunk("IEND", new Uint8Array(0))]);
}
