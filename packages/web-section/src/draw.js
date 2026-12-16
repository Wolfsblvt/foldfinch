// @ts-check
/**
 * The small drawing pieces an answer is made of, wherever it is shown: elements, line icons, the
 * pictogram, and how a date or a link is written.
 *
 * Text only ever reaches the page as text. The only markup set as markup is the fixed drawings in
 * this file.
 */
import { PRESENTATION_WORDS } from "../../../design/direction/reading.js";

/**
 * @param {string} tag
 * @param {Record<string, any> | null} [props]
 * @param {...(Node | string | null | undefined | false)} kids
 * @returns {any}
 */
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === "class") el.className = value;
    else if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
    else el.setAttribute(key, value === true ? "" : String(value));
  }
  for (const kid of kids) if (kid) el.append(kid);
  return el;
}

// Stand-ins in Lucide's line language. The native app uses SF Symbols.
const ICONS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  bookmark: '<path d="M6 4h12v17l-6-4-6 4z"/>',
  people: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17 14.5a5 5 0 0 1 4.5 5"/>',
  // A wheel with eight teeth, as the system's own Settings symbol is. Rays alone read as a sun.
  gear: '<path d="M10.3 4.6L10.6 2.1A10 10 0 0 1 13.4 2.1L13.7 4.6A7.6 7.6 0 0 1 16 5.6L18 4A10 10 0 0 1 20 6L18.4 8A7.6 7.6 0 0 1 19.4 10.3L21.9 10.6A10 10 0 0 1 21.9 13.4L19.4 13.7A7.6 7.6 0 0 1 18.4 16L20 18A10 10 0 0 1 18 20L16 18.4A7.6 7.6 0 0 1 13.7 19.4L13.4 21.9A10 10 0 0 1 10.6 21.9L10.3 19.4A7.6 7.6 0 0 1 8 18.4L6 20A10 10 0 0 1 4 18L5.6 16A7.6 7.6 0 0 1 4.6 13.7L2.1 13.4A10 10 0 0 1 2.1 10.6L4.6 10.3A7.6 7.6 0 0 1 5.6 8L4 6A10 10 0 0 1 6 4L8 5.6A7.6 7.6 0 0 1 10.3 4.6z"/><circle cx="12" cy="12" r="3"/>',
  back: '<path d="m14.5 5-7 7 7 7"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  share: '<path d="M12 15V3M7.5 7.5 12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  out: '<path d="M8 16 17 7M9 7h8v8"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  wifi: '<path d="M3 9.5a13 13 0 0 1 18 0M6.5 13a8 8 0 0 1 11 0M10 16.5a3 3 0 0 1 4 0"/>',
  alert: '<path d="M12 4 2.5 20h19zM12 10v4.5M12 17.5v.2"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1"/>',
  paste: '<rect x="6" y="5" width="12" height="16" rx="2"/><path d="M9 5V3.5h6V5"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  sliders: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  mark: '<rect x="3" y="6" width="18" height="12" rx="3"/><path d="M12 6v12"/>',
  voice: '<path d="M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  // Three spines on a shelf: a person's own apps.
  shelf: '<path d="M5 4v16M10 4v16M14.5 6l4.5 14M3 20h18"/>',
  picture: '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="m5 17.5 4.5-4 3 2.5 3-3 4 4"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
};

/** @param {keyof typeof ICONS} name @param {string} [cls] */
export function icon(name, cls) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  if (cls) svg.setAttribute("class", cls);
  svg.innerHTML = ICONS[name];
  return svg;
}

const GLYPH_BODY = {
  "duo-specific": '<rect class="g-fill" x="5" y="5" width="16" height="24" rx="3.5"/><rect class="g-fill" x="27" y="5" width="16" height="24" rx="3.5"/>',
  "fills-display": '<rect class="g-fill" x="5" y="5" width="38" height="24" rx="3.5"/>',
  letterboxed: '<rect class="g-fill" x="16.5" y="5" width="15" height="24" rx="3.5"/><path class="g-line g-faint" d="M7 24l5-14M36 24l5-14"/>',
  partial: '<rect class="g-fill" x="5" y="5" width="16" height="24" rx="3.5"/><rect class="g-fill g-open" x="30" y="5" width="10" height="24" rx="3.5"/>',
  mentioned: '<path class="g-line" d="M15 9.5h18a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3h-8.5l-5 4v-4H15a3 3 0 0 1-3-3v-6a3 3 0 0 1 3-3z"/>',
  listed: '<path class="g-line g-faint" d="M14 11.5h20M14 17h20M14 22.5h11"/>',
  unrecognized: '<circle cx="17" cy="17" r="1.8" fill="currentColor"/><circle cx="24" cy="17" r="1.8" fill="currentColor"/><circle cx="31" cy="17" r="1.8" fill="currentColor"/>',
  nothing: '<text x="24" y="22.5">?</text>',
  disagree: '<text x="24" y="22.5">≠</text>',
  // Not an answer a source gives: something an owner saw go wrong. Only a person's own observation draws it.
  trouble: '<path class="g-line" d="M24 9v9.5"/><circle cx="24" cy="24" r="1.9" fill="currentColor"/>',
};
const DASHED = new Set(["mentioned", "listed", "unrecognized", "nothing"]);
const NO_HINGE = new Set(["disagree", "nothing", "trouble"]);

/**
 * The pictogram: the Duo's unfolded display, and how the app sits on it. Solid when someone ran it
 * on a device, hollow when it was only said or inferred.
 * @param {string} kind @param {boolean} tested @param {string} [cls]
 */
export function glyph(kind, tested, cls = "") {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 48 34");
  svg.setAttribute("class", `glyph k-${kind} ${tested ? "is-tested" : ""} ${cls}`);
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", spoken(kind, tested));
  svg.innerHTML = `<rect class="g-frame ${DASHED.has(kind) ? "g-dash" : ""}" x="1" y="1" width="46" height="32" rx="7"/>`
    + (NO_HINGE.has(kind) ? "" : '<path class="g-hinge" d="M24 2v30"/>') + GLYPH_BODY[/** @type {keyof typeof GLYPH_BODY} */ (kind)];
  return svg;
}

/** @param {string} kind @param {boolean} tested */
const spoken = (kind, tested) => `${PRESENTATION_WORDS[kind].word}, ${tested ? "tested on a Duo" : "not tested on a device"}`;

/**
 * The drawing for what a person saw themselves. Three of the things they can say are also answers
 * and take the answer's drawing; anything that went wrong takes the trouble mark. The word is always
 * written beside it, so the drawing itself says nothing to a screen reader.
 */
const SEEN_DRAWN = /** @type {Record<string, string>} */ ({ bars: "letterboxed", fills: "fills-display", made: "duo-specific" });

/** @param {string} saw  A sighting's id. */
export const seenKind = (saw) => SEEN_DRAWN[saw] ?? "trouble";

/** @param {string} saw  A sighting's id. @param {string} [cls] */
export const seenGlyph = (saw, cls = "") => glyphOf(seenKind(saw), cls);

/** A pictogram that is only decoration, for a kind that may not be an answer. @param {string} kind @param {string} cls */
function glyphOf(kind, cls) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 48 34");
  svg.setAttribute("class", `glyph k-${kind} ${cls}`);
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = `<rect class="g-frame" x="1" y="1" width="46" height="32" rx="7"/>`
    + (NO_HINGE.has(kind) ? "" : '<path class="g-hinge" d="M24 2v30"/>') + GLYPH_BODY[/** @type {keyof typeof GLYPH_BODY} */ (kind)];
  return svg;
}

const PLATE_W = 284, PLATE_H = 200;

/**
 * The markup of the picture that leads an answer: the Duo unfolded, large, with a plain sketch of an
 * app's layout where the app sits. Filled in when someone ran it on a device. Its lines take the
 * current colour; what is filled in stays in ink.
 * @param {string} kind @param {boolean} [tested]
 */
export function plateMarkup(kind, tested = false) {
  const W = PLATE_W, H = PLATE_H, half = W / 2, id = `plate-${kind}-${tested ? "t" : "h"}`;
  const paneFill = tested ? 'fill="var(--label)"' : 'fill="currentColor" fill-opacity=".07"';
  const line = tested ? 'stroke="var(--surface)" stroke-opacity=".9"' : 'stroke="currentColor" stroke-opacity=".34"';
  const block = tested ? 'fill="var(--surface)" fill-opacity=".92"' : 'fill="currentColor" fill-opacity=".2"';
  const edge = 'stroke="currentColor" stroke-width="2.2"';
  /** One part of the display the app takes. @param {number} x @param {number} w */
  const pane = (x, w) => `<rect x="${x}" y="14" width="${w}" height="${H - 28}" rx="13" ${paneFill} ${edge}/>`;
  /** A plain sketch of a layout in a pane: a tile, a heading and lines. @param {number} x @param {number} w */
  const sketch = (x, w) => {
    let out = `<rect x="${x + 12}" y="28" width="22" height="22" rx="6" ${block}/>`
      + `<path d="M${x + 42} 34h${Math.min(w - 58, 70)}M${x + 42} 44h${Math.min(w - 70, 44)}" ${line} stroke-width="5" stroke-linecap="round"/>`;
    for (let row = 0; row < 5; row += 1) out += `<path d="M${x + 12} ${70 + row * 22}h${w - 24 - (row % 2 ? 26 : 0)}" ${line} stroke-width="5" stroke-linecap="round"/>`;
    return out;
  };
  const hatch = `<defs><pattern id="${id}" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(-58)"><path d="M0 0v9" stroke="var(--hatch)" stroke-width="3"/></pattern></defs>`;
  const dashed = DASHED.has(kind);
  const frame = `<rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="24" fill="none" ${edge}${dashed ? ' stroke-dasharray="6 6"' : ""}/>`;
  let hinge = `<path d="M${half} 3v${H - 6}" stroke="currentColor" stroke-width="1.6" stroke-dasharray="3 5" stroke-opacity=".5"/>`;
  let inner = "";
  if (kind === "duo-specific") {
    const w = half - 21, right = half + 7;
    inner = pane(14, w) + sketch(14, w) + pane(right, w) + `<rect x="${right + 12}" y="28" width="${w - 24}" height="62" rx="8" ${block}/>`
      + [0, 1, 2].map((row) => `<path d="M${right + 12} ${106 + row * 22}h${w - 24 - (row === 2 ? 40 : 0)}" ${line} stroke-width="5" stroke-linecap="round"/>`).join("");
  } else if (kind === "fills-display") {
    inner = pane(14, W - 28) + sketch(14, W - 28);
  } else if (kind === "letterboxed") {
    // The app keeps the shape of the folded phone, in the middle, with the unused display either side.
    const w = Math.round((W - 28) * 466 / 951), x = Math.round((W - w) / 2);
    inner = hatch + `<rect x="14" y="14" width="${x - 20}" height="${H - 28}" rx="11" fill="url(#${id})"/><rect x="${x + w + 6}" y="14" width="${x - 20}" height="${H - 28}" rx="11" fill="url(#${id})"/>`
      + pane(x, w) + sketch(x, w);
  } else if (kind === "partial") {
    inner = hatch + pane(14, half - 21) + sketch(14, half - 21)
      + `<rect x="${half + 7}" y="14" width="${half - 21}" height="${H - 28}" rx="13" fill="url(#${id})" ${edge} stroke-dasharray="5 5"/>`;
  } else if (kind === "mentioned") {
    inner = `<path d="M92 62h100a14 14 0 0 1 14 14v36a14 14 0 0 1-14 14h-48l-26 22v-22H92a14 14 0 0 1-14-14V76a14 14 0 0 1 14-14z" fill="none" ${edge} stroke-linejoin="round"/>`;
    hinge = "";
  } else if (kind === "listed") {
    inner = '<path d="M70 82h144M70 108h92" stroke="currentColor" stroke-opacity=".4" stroke-width="6" stroke-linecap="round"/>';
    hinge = "";
  } else if (kind === "unrecognized") {
    inner = [0, 1, 2].map((dot) => `<circle cx="${half - 26 + dot * 26}" cy="${H / 2}" r="6" fill="currentColor" fill-opacity=".7"/>`).join("");
    hinge = "";
  } else if (kind === "nothing") {
    inner = `<text x="${half}" y="${H / 2 + 20}" fill="currentColor" fill-opacity=".7" font-size="56" font-weight="700" text-anchor="middle">?</text>`;
    hinge = "";
  }
  return frame + hinge + inner;
}

/**
 * The picture that leads an answer, as an element. Without `named` it is decoration beside words
 * that already say it.
 * @param {string} kind @param {boolean} tested @param {{ named?: boolean, cls?: string }} [how]
 */
export function plate(kind, tested, { named = true, cls = "" } = {}) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", `0 0 ${PLATE_W} ${PLATE_H}`);
  svg.setAttribute("class", `plate k-${kind} ${cls}`);
  if (named) { svg.setAttribute("role", "img"); svg.setAttribute("aria-label", spoken(kind, tested)); } else svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = plateMarkup(kind, tested);
  return svg;
}

const DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** A provider's own date, which is a day in UTC. @param {string | null | undefined} iso */
export function fmtDate(iso) {
  const time = iso ? Date.parse(iso) : NaN;
  return Number.isNaN(time) ? null : DATE.format(time);
}

/** @param {string} url */
export function hostOf(url) {
  try { return new URL(url).host.replace(/^www\./, ""); } catch { return url; }
}

/** A link that leaves for another site. @param {string} url @param {Node | string} label @param {string} [cls] */
export function ext(url, label, cls = "link") {
  return h("a", { class: cls, href: url, target: "_blank", rel: "noopener noreferrer" }, label, icon("out"));
}
