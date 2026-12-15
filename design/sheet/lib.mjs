// Drawing primitives for the design direction sheet: the finch, stand-in symbols and the answer drawing.

/* ---------- marks ---------- */

const TONES = {
  gold: { deep: "#D98117", body: "#F5A61B", head: "#FFDC65", cap: "#EA9317", beak: "#F08C1A", wing: "#FFC32A", hi: "#FFE882", lo: "#DF8216", eye: "#152C34" },
  ink: { deep: "#0C1B20", body: "#152C34", head: "#1F4450", cap: "#152C34", beak: "#152C34", wing: "#FFF9E9", hi: "#FFFFFF", lo: "#E6DCC2", eye: "#FFC32A" },
};
const MONO = { deep: .42, body: .6, head: .9, cap: .58, beak: .7, wing: .8, hi: 1, lo: .5 };

/** B: perched. A stout finch at rest, six planes, one diagonal. */
const MARK_B = { box: "-6 2 124 112", eye: [82, 34, 3.4], facets: [
  ["deep", "M34 56L4 86 4 100 48 82Z"], ["body", "M60 30L34 56 48 82 67 90 84 73 91 49 74 50Z"], ["head", "M68 22L78 22 91 35 91 49 74 52 60 30Z"],
  ["beak", "M91 35L108 42 91 49Z"], ["wing", "M60 30L76 64 40 78 28 62Z"], ["hi", "M60 30L76 64 50 56Z"]] };
/** C: wing up. The same finch with its wing lifting, the way the display opens. */
const MARK_C = { box: "-6 2 124 112", eye: [83, 33, 3.4], facets: [
  ["deep", "M36 58L6 88 6 100 50 82Z"], ["body", "M62 26L36 58 50 82 68 90 86 72 92 48Z"], ["head", "M66 22L80 22 92 34 92 48 72 54 60 30Z"],
  ["beak", "M92 34L110 41 92 48Z"], ["wing", "M60 30L20 26 36 58 50 82 72 54Z"], ["hi", "M60 30L20 26 46 48Z"], ["lo", "M46 48L72 54 50 82Z"]] };
const MARKS = { b: MARK_B, c: MARK_C };

/**
 * One mark. `tone` is "gold", "ink" or "mono"; mono draws in the current colour for tinted and clear icons.
 * @param {"b" | "c"} id @param {"gold" | "ink" | "mono"} [tone] @param {string} [cls]
 */
export function mark(id, tone = "gold", cls = "") {
  const m = MARKS[id];
  const paths = m.facets.map(([t, d]) => tone === "mono"
    ? `<path fill="currentColor" fill-opacity="${MONO[t]}" d="${d}"/>`
    : `<path fill="${TONES[tone][t]}" d="${d}"/>`).join("");
  const [cx, cy, r] = m.eye;
  const eye = tone === "mono" ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#0C1418"/>` : `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${TONES[tone].eye}"/>`;
  return `<svg class="${cls}" viewBox="${m.box}" aria-hidden="true">${paths}${eye}</svg>`;
}
/** The finch in both poses, so the sheet's switch can show one. */
export const marks = (tone = "gold") => ["b", "c"].map((id) => mark(id, tone, `mk-${id}`)).join("");

/** An app-icon tile. `kind` is a fixed treatment, or "pick" to follow the sheet's tile switch. */
export function tile(kind, size = null, only = null) {
  const style = size ? ` style="width:${size}px"` : "";
  const draw = (tone) => only ? mark(only, tone) : marks(tone);
  if (kind === "pick") {
    return `<div class="tile t-night tl-night"${style}>${draw("gold")}</div><div class="tile t-gold tl-gold"${style}>${draw("ink")}</div><div class="tile t-paper tl-paper"${style}>${draw("gold")}</div>`;
  }
  const tone = kind === "gold" ? "ink" : kind === "tint" || kind === "clear" ? "mono" : "gold";
  return `<div class="tile t-${kind}"${style}>${draw(tone)}</div>`;
}

/* ---------- symbols: stand-ins for SF Symbols, one stroke weight ---------- */

const SYM = {
  search: `<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>`,
  bookmark: `<path d="M7 4.5h10a1 1 0 0 1 1 1V20l-6-4.2L6 20V5.500a1 1 0 0 1 1-1z"/>`,
  people: `<circle cx="9" cy="8.500" r="3"/><path d="M3.500 19c.4-3 2.600-5 5.500-5s5.100 2 5.500 5"/><path d="M15.300 5.800a2.700 2.700 0 0 1 0 5.300"/><path d="M17.200 14.300c1.900.6 3 2.300 3.300 4.700"/>`,
  gear: `<circle cx="12" cy="12" r="3.200"/><path d="M12 3v2.600M12 18.400V21M3 12h2.600M18.400 12H21M5.600 5.600l1.900 1.900M16.500 16.500l1.900 1.900M5.600 18.400l1.900-1.900M16.500 7.500l1.900-1.900"/>`,
  back: `<path d="M14.500 5.500L8 12l6.500 6.500"/>`,
  chevron: `<path d="M9.500 5.500L16 12l-6.500 6.500"/>`,
  share: `<path d="M12 15V4"/><path d="M8 7.500l4-4 4 4"/><path d="M6.500 11.500v7A1.500 1.500 0 0 0 8 20h8a1.500 1.500 0 0 0 1.500-1.500v-7"/>`,
  flag: `<path d="M6.500 21V4.500H17l-2 3.800 2 3.700H6.500"/>`,
  plus: `<path d="M12 5v14M5 12h14"/>`,
  ext: `<path d="M8 16l8-8M9.500 8H16v6.500"/>`,
  close: `<path d="M6.500 6.500l11 11M17.500 6.500l-11 11"/>`,
  check: `<path d="M5 12.500l4.500 4.500L19 7.500"/>`,
  copy: `<rect x="8.500" y="8.500" width="11" height="11" rx="2.400"/><path d="M5 15V6.500A1.500 1.500 0 0 1 6.500 5H15"/>`,
  voice: `<path d="M6 10v4M10 6.500v11M14 8.500v7M18 10.500v3"/>`,
  compass: `<circle cx="12" cy="12" r="8.500"/><path d="M15.300 8.700l-1.900 4.700-4.700 1.900 1.900-4.700z"/>`,
  refresh: `<path d="M19 12a7 7 0 1 1-2.200-5.100"/><path d="M19.500 4.500v4h-4"/>`,
  pencil: `<path d="M5 19l.8-3.800L16.500 4.500l3 3L8.800 18.200z"/>`,
  info: `<circle cx="12" cy="12" r="8.500"/><path d="M12 11v5.500M12 7.600v.2"/>`,
};
/** @param {keyof typeof SYM} name */
export const sym = (name, cls = "ic") => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SYM[name]}</svg>`;
export const bookmarkFill = (cls = "ic") => `<svg class="${cls}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 3.600h10a1.900 1.900 0 0 1 1.900 1.900v15.700L12 16.400l-6.900 4.800V5.500A1.900 1.900 0 0 1 7 3.600z"/></svg>`;
export const wifi = `<svg viewBox="0 0 22 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M2 5.500a13 13 0 0 1 18 0"/><path d="M5.500 9a8 8 0 0 1 11 0"/><circle cx="11" cy="12" r="1" fill="currentColor" stroke="none"/></svg>`;
export const battery = `<svg viewBox="0 0 22 14" aria-hidden="true"><rect x="1" y="2.500" width="17" height="9" rx="3" fill="none" stroke="currentColor" stroke-opacity=".45" stroke-width="1.200"/><rect x="2.600" y="4.100" width="11.500" height="5.800" rx="1.700" fill="currentColor"/><rect x="19.300" y="5.300" width="1.700" height="3.400" rx=".8" fill="currentColor" fill-opacity=".5"/></svg>`;

/* ---------- the answer drawing ---------- */

/**
 * The small drawing of an answer: the unfolded display, 951 by 669, with its hinge, and how the app sits on it.
 * Solid only when a source says someone ran the app on a Duo. The lines take the answer's colour; a solid fill stays ink.
 * @param {string} kind @param {boolean} [tested]
 */
export function glyph(kind, tested = false, cls = "gl") {
  const dashed = kind === "listed" || kind === "nothing";
  const fill = tested ? `fill="var(--ink, currentColor)"` : `fill="currentColor" fill-opacity=".1"`;
  const st = `stroke="currentColor" stroke-width="1.500"`;
  const frame = `<rect x="1" y="1" width="32" height="22" rx="5.500" fill="none" ${st}${dashed ? ` stroke-dasharray="2.400 2.200"` : ""}/>`;
  const hinge = dashed ? "" : `<path d="M17 1.500v21" stroke="currentColor" stroke-width="1" stroke-dasharray="1.600 1.800" stroke-opacity="${tested ? .0 : .55}"/>`;
  let inner = "";
  if (kind === "duo-specific") inner = `<rect x="4" y="4" width="11" height="16" rx="2.400" ${fill} ${st}/><rect x="19" y="4" width="11" height="16" rx="2.400" ${fill} ${st}/>`;
  else if (kind === "fills-display") inner = `<rect x="4" y="4" width="26" height="16" rx="2.400" ${fill} ${st}/>`;
  else if (kind === "letterboxed") inner = `<rect x="9.200" y="4" width="15.600" height="16" rx="2.400" ${fill} ${st}/><path d="M4.200 14.500l2.600-5M27.200 14.500l2.600-5" ${st} stroke-linecap="round"/>`;
  else if (kind === "partial") inner = `<rect x="4" y="4" width="11" height="16" rx="2.400" ${fill} ${st}/><rect x="21" y="4" width="7" height="16" rx="2.400" fill="none" ${st} stroke-dasharray="2 2"/>`;
  else if (kind === "mentioned") inner = `<circle cx="11" cy="12" r="1.500" fill="currentColor"/><circle cx="17" cy="12" r="1.500" fill="currentColor"/><circle cx="23" cy="12" r="1.500" fill="currentColor"/>`;
  else if (kind === "listed") inner = `<path d="M9 9.500h16M9 14.500h10" ${st} stroke-linecap="round" stroke-opacity=".6"/>`;
  else if (kind === "disagree") inner = `<path d="M11.500 9.500h11M11.500 14.500h11M20 6.500l-6 11" ${st} stroke-linecap="round"/>`;
  else if (kind === "trouble") inner = `<path d="M17 7v6.500" ${st} stroke-width="1.900" stroke-linecap="round"/><circle cx="17" cy="16.900" r="1.250" fill="currentColor"/>`;
  const mid = kind === "mentioned" || kind === "disagree" || kind === "trouble" ? "" : hinge;
  return `<svg class="${cls}" viewBox="0 0 34 24" aria-hidden="true">${frame}${inner}${kind === "fills-display" || kind === "letterboxed" ? "" : mid}</svg>`;
}

/**
 * The large drawing at the head of an answer, at the display's true proportions. A phone-sized app takes
 * 466 of the 951 points, so its bars are drawn as wide as they are.
 * @param {string} kind @param {boolean} [tested] @param {{ letter?: string, color?: string, anim?: boolean }} [app]
 */
export function plate(kind, tested = false, app = {}) {
  const W = 284, H = 200, id = `h${kind}${tested ? "t" : "h"}${app.anim ? "a" : ""}`;
  const ink = "currentColor";
  const paneFill = tested ? `fill="var(--ink, ${ink})"` : `fill="${ink}" fill-opacity=".07"`;
  const line = tested ? `stroke="var(--surface, #fff)" stroke-opacity=".9"` : `stroke="${ink}" stroke-opacity=".34"`;
  const block = tested ? `fill="var(--surface, #fff)" fill-opacity=".92"` : `fill="${ink}" fill-opacity=".2"`;
  const st = `stroke="${ink}" stroke-width="2.200"`;
  const pane = (x, w, cls = "") => `<rect class="${cls}" x="${x}" y="14" width="${w}" height="${H - 28}" rx="13" ${paneFill} ${st}/>`;
  /** A plain skeleton of an app's layout inside a pane: a tile, a heading and lines. */
  const skel = (x, w, rows = 4) => {
    let out = `<rect x="${x + 12}" y="28" width="22" height="22" rx="6" ${app.color && !tested ? `fill="${app.color}"` : block}/>`;
    out += `<path d="M${x + 42} 34h${Math.min(w - 58, 70)}M${x + 42} 44h${Math.min(w - 70, 44)}" ${line} stroke-width="5" stroke-linecap="round"/>`;
    for (let i = 0; i < rows; i += 1) out += `<path d="M${x + 12} ${70 + i * 22}h${w - 24 - (i % 2 ? 26 : 0)}" ${line} stroke-width="5" stroke-linecap="round"/>`;
    return out;
  };
  const hatch = `<defs><pattern id="${id}" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(-58)"><path d="M0 0v9" stroke="var(--hatch, rgba(21,44,52,.2))" stroke-width="3"/></pattern></defs>`;
  const frame = `<rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="24" fill="none" ${st}${kind === "nothing" || kind === "listed" ? ` stroke-dasharray="6 6"` : ""}/>`;
  const hinge = `<path d="M${W / 2} 3v${H - 6}" stroke="${ink}" stroke-width="1.600" stroke-dasharray="3 5" stroke-opacity=".5"/>`;
  const half = W / 2;
  let inner = "", top = hinge;
  if (kind === "duo-specific") {
    inner = `<g class="leaf-l">${pane(14, half - 21)}${skel(14, half - 21, 5)}</g><g class="leaf-r">${pane(half + 7, half - 21)}<rect x="${half + 19}" y="28" width="${half - 45}" height="62" rx="8" ${block}/>${[0, 1, 2].map((i) => `<path d="M${half + 19} ${106 + i * 22}h${half - 45 - (i === 2 ? 40 : 0)}" ${line} stroke-width="5" stroke-linecap="round"/>`).join("")}</g>`;
  } else if (kind === "fills-display") {
    inner = `${pane(14, W - 28)}${skel(14, W - 28, 5)}`;
  } else if (kind === "letterboxed") {
    const w = Math.round((W - 28) * 466 / 951), x = Math.round((W - w) / 2);
    inner = `${hatch}<rect x="14" y="14" width="${x - 20}" height="${H - 28}" rx="11" fill="url(#${id})"/><rect x="${x + w + 6}" y="14" width="${x - 20}" height="${H - 28}" rx="11" fill="url(#${id})"/><g class="fillin" style="transform-box:fill-box;transform-origin:center">${pane(x, w)}${skel(x, w, 5)}</g>`;
  } else if (kind === "partial") {
    inner = `${hatch}<g class="leaf-l">${pane(14, half - 21)}${skel(14, half - 21, 5)}</g><rect x="${half + 7}" y="14" width="${half - 21}" height="${H - 28}" rx="13" fill="url(#${id})" ${st} stroke-dasharray="5 5"/>`;
  } else if (kind === "mentioned") {
    inner = [0, 1, 2].map((i) => `<circle cx="${W / 2 - 26 + i * 26}" cy="${H / 2}" r="6" fill="${ink}" fill-opacity=".7"/>`).join("");
    top = "";
  } else if (kind === "listed") {
    inner = `<path d="M70 82h144M70 108h92" stroke="${ink}" stroke-opacity=".4" stroke-width="6" stroke-linecap="round"/>`;
    top = "";
  }
  return `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${frame}${top}${inner}</svg>`;
}

export const esc = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
