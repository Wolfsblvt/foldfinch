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
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1"/>',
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
};
const DASHED = new Set(["mentioned", "listed", "unrecognized", "nothing"]);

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
  svg.setAttribute("aria-label", `${PRESENTATION_WORDS[kind].word}, ${tested ? "tested on a Duo" : "not tested on a device"}`);
  svg.innerHTML = `<rect class="g-frame ${DASHED.has(kind) ? "g-dash" : ""}" x="1" y="1" width="46" height="32" rx="7"/>`
    + (kind === "disagree" || kind === "nothing" ? "" : '<path class="g-hinge" d="M24 2v30"/>') + GLYPH_BODY[kind];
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
