// @ts-check
/**
 * The finch: Foldfinch's mark, as the planes it is folded from.
 *
 * This is the master. Everything that draws the finch, here or in the app, reads these points, and
 * the files in `brand/bundle/foldfinch/` are written from them by `export.mjs`. To change the finch,
 * change it here and export again.
 */

/** The box both poses are drawn in: `x y width height`, as an SVG `viewBox`. */
export const BOX = Object.freeze({ x: -6, y: 2, width: 124, height: 112 });

/**
 * @typedef {"deep" | "body" | "head" | "beak" | "wing" | "hi" | "lo"} Plane
 * @typedef {{ planes: readonly (readonly [Plane, string])[], eye: readonly [number, number, number] }} Pose
 */

/** Perched: a stout finch at rest, six planes, one long diagonal from crown to tail. The icon. @type {Pose} */
export const PERCHED = Object.freeze({
  planes: Object.freeze(/** @type {const} */ ([
    ["deep", "M34 56L4 86 4 100 48 82Z"],
    ["body", "M60 30L34 56 48 82 67 90 84 73 91 49 74 50Z"],
    ["head", "M68 22L78 22 91 35 91 49 74 52 60 30Z"],
    ["beak", "M91 35L108 42 91 49Z"],
    ["wing", "M60 30L76 64 40 78 28 62Z"],
    ["hi", "M60 30L76 64 50 56Z"],
  ])),
  eye: Object.freeze(/** @type {const} */ ([82, 34, 3.4])),
});

/** Wing up: the same finch with its wing lifting, the way the display opens. The second pose. @type {Pose} */
export const WING_UP = Object.freeze({
  planes: Object.freeze(/** @type {const} */ ([
    ["deep", "M36 58L6 88 6 100 50 82Z"],
    ["body", "M62 26L36 58 50 82 68 90 86 72 92 48Z"],
    ["head", "M66 22L80 22 92 34 92 48 72 54 60 30Z"],
    ["beak", "M92 34L110 41 92 48Z"],
    ["wing", "M60 30L20 26 36 58 50 82 72 54Z"],
    ["hi", "M60 30L20 26 46 48Z"],
    ["lo", "M46 48L72 54 50 82Z"],
  ])),
  eye: Object.freeze(/** @type {const} */ ([83, 33, 3.4])),
});

/**
 * The finch's two colourings. Gold is the finch itself. Ink is the finch on a gold ground, where
 * gold would not show.
 * @type {Readonly<Record<"gold" | "ink", Readonly<Record<Plane | "eye", string>>>>}
 */
export const TONES = Object.freeze({
  gold: Object.freeze({ deep: "#D98117", body: "#F5A61B", head: "#FFDC65", beak: "#F08C1A", wing: "#FFC32A", hi: "#FFE882", lo: "#DF8216", eye: "#152C34" }),
  ink: Object.freeze({ deep: "#0C1B20", body: "#152C34", head: "#1F4450", beak: "#152C34", wing: "#FFF9E9", hi: "#FFFFFF", lo: "#E6DCC2", eye: "#FFC32A" }),
});

/** How strongly each plane shows when the finch is drawn in one colour, as a tinted icon is. */
export const MONO = Object.freeze({ deep: 0.42, body: 0.6, head: 0.9, beak: 0.7, wing: 0.8, hi: 1, lo: 0.5 });

/**
 * The three app icons: the ground each is drawn on, top to bottom along a line 160 degrees round
 * from straight up, and which colouring of the finch sits on it.
 */
export const TILES = Object.freeze({
  night: Object.freeze({ tone: /** @type {const} */ ("gold"), stops: Object.freeze([[0, "#1D3B45"], [0.48, "#152C34"], [1, "#0E2026"]]) }),
  gold: Object.freeze({ tone: /** @type {const} */ ("ink"), stops: Object.freeze([[0, "#FFD75A"], [0.52, "#FFC32A"], [1, "#F3A91D"]]) }),
  paper: Object.freeze({ tone: /** @type {const} */ ("gold"), stops: Object.freeze([[0, "#FFFFFF"], [0.55, "#FFF9E9"], [1, "#F4EAD0"]]) }),
});

/** How much of an icon's width the finch's box takes. */
export const TILE_SHARE = 0.74;

/**
 * The finch as SVG markup, for a page. `tone` "mono" draws it in the current colour.
 * @param {Pose} pose @param {"gold" | "ink" | "mono"} [tone] @param {string} [cls]
 */
export function finchSvg(pose, tone = "gold", cls = "") {
  const paths = pose.planes.map(([plane, d]) => tone === "mono"
    ? `<path fill="currentColor" fill-opacity="${MONO[plane]}" d="${d}"/>`
    : `<path fill="${TONES[tone][plane]}" d="${d}"/>`).join("");
  const [cx, cy, r] = pose.eye;
  const eye = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${tone === "mono" ? "#0C1418" : TONES[tone].eye}"/>`;
  return `<svg${cls ? ` class="${cls}"` : ""} viewBox="${BOX.x} ${BOX.y} ${BOX.width} ${BOX.height}" aria-hidden="true">${paths}${eye}</svg>`;
}
