// @ts-check
/**
 * The App Store screenshots: what the list in `images.json` may say, which photograph each image needs, and
 * how one image is laid out. Nothing here reads a file; `build.mjs` does.
 *
 * An image is a designed picture around photographs of the app: a headline, a line under it, the device
 * drawn as a plain frame around each photograph, and callouts that point at what matters on the screen.
 * Everything in a frame is a photograph of the app as built. What is drawn around it is said to be drawn.
 */

/**
 * The sizes App Store Connect takes for each set, in pixels, and the scale a browser draws them at: the
 * image is laid out at the size divided by the scale. Read from Apple's screenshot specifications on
 * 17 December 2026; see the README.
 */
export const SETS = /** @type {const} */ ({
  duo: { name: "iPhone Duo, outer display", width: 1398, height: 2034, scale: 3 },
  phone: { name: "iPhone with Dynamic Island, medium display", width: 1206, height: 2622, scale: 3 },
  tablet: { name: "iPad, 13-inch display", width: 2064, height: 2752, scale: 2 },
});

/** Width over height of a photograph, by the device kind and the pose it was taken in. */
export const PHOTOGRAPHS = /** @type {const} */ ({
  duo: { folded: 1398 / 2034, open: 2853 / 2007 },
  phone: { null: 1320 / 2868 },
  tablet: { null: 2064 / 2752 },
});

/** The two looks an image can be drawn in, from Foldfinch's own colours. */
export const LOOKS = /** @type {const} */ (["night", "paper"]);

/** How long the words may be, so that they stay a phrase and fit the image at its smallest. */
export const LIMITS = /** @type {const} */ ({ title: 32, line: 80, say: 44, point: 24, points: 3, images: 10 });

// The frame drawn around a photograph, as shares of the frame's width: the Duo by its pose, the others by
// device. The iPad's corners are far tighter than a phone's; a phone's would cut into its status bar.
const SHAPES = {
  folded: { bezel: 0.026, round: 0.1 },
  open: { bezel: 0.016, round: 0.05 },
  phone: { bezel: 0.03, round: 0.13 },
  tablet: { bezel: 0.022, round: 0.045 },
};

/**
 * A callout's label is either a point on the image, joined to the box by a line, or "top" or "bottom": a tag just
 * outside that edge of the box, with no line, so it never covers what the box marks.
 * @typedef {{ box: [number, number, number, number], say: string, label: [number, number] | "top" | "bottom", align: "left" | "right" | "center" }} Callout
 * @typedef {{ scene: string, pose: "folded" | "open" | null, appearance: "light" | "dark", at: [number, number], width: number, front: boolean, callouts: Callout[] }} Photograph
 * @typedef {{ id: string, title: string, line: string, lockup: boolean, points: string[], sets: Partial<Record<keyof typeof SETS, Photograph[]>> }} Image
 * @typedef {{ file: string, kind: string, pose: string | null, scene: string, appearance: string }} Taken
 */

/**
 * An image as written, with what it leaves out filled in. A Duo photograph is folded unless it says
 * otherwise; an iPhone or iPad photograph has no pose.
 *
 * @param {any} written
 * @returns {Image}
 */
export function readImage(written) {
  /** @type {Image["sets"]} */ const sets = {};
  for (const [kind, photographs] of Object.entries(written.sets ?? {})) {
    sets[/** @type {keyof typeof SETS} */ (kind)] = (photographs ?? []).map((/** @type {any} */ item) => ({
      appearance: "light", front: false, ...item, pose: kind === "duo" ? item.pose ?? "folded" : null,
      callouts: (item.callouts ?? []).map((/** @type {any} */ callout) => ({ align: "left", ...callout })),
    }));
  }
  return { lockup: false, points: [], ...written, sets };
}

/**
 * Everything wrong with the list, in words. An empty list means it can be built.
 *
 * @param {any} written The list as `images.json` has it.
 * @param {{ apps: number[] }} known The App Store IDs in the sample.
 * @returns {string[]}
 */
export function problems(written, known) {
  /** @type {string[]} */ const found = [];
  for (const look of written.looks ?? []) if (!LOOKS.includes(look)) found.push(`unknown look "${look}"`);
  if (!written.looks?.length) found.push("name at least one look");
  const images = written.images ?? [];
  if (!images.length || images.length > LIMITS.images) found.push(`one to ${LIMITS.images} images, as Apple takes`);
  const ids = new Set();
  for (const [index, raw] of images.entries()) {
    const image = readImage(raw);
    const at = `image ${index + 1} (${image.id ?? "no id"})`;
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(image.id ?? "")) found.push(`${at}: the id must be lowercase words joined by hyphens`);
    if (ids.has(image.id)) found.push(`${at}: the id is used twice`);
    ids.add(image.id);
    if (!image.title || image.title.length > LIMITS.title) found.push(`${at}: the title must be 1 to ${LIMITS.title} characters`);
    if (!image.line || image.line.length > LIMITS.line) found.push(`${at}: the line must be 1 to ${LIMITS.line} characters`);
    if (image.points.length > LIMITS.points) found.push(`${at}: at most ${LIMITS.points} points`);
    for (const point of image.points) if (!point || point.length > LIMITS.point) found.push(`${at}: a point must be 1 to ${LIMITS.point} characters`);
    // Apple's guidance for store images: no addresses, no prices.
    for (const text of [image.title, image.line, ...image.points]) {
      if (/https?:|www\.|\.(app|com)\b/i.test(text ?? "")) found.push(`${at}: no web address on an image`);
      if (/[$€£¥]|\bfree\b|\bprice/i.test(text ?? "")) found.push(`${at}: no price on an image`);
    }
    for (const kind of Object.keys(SETS)) if (!image.sets[/** @type {keyof typeof SETS} */ (kind)]?.length) found.push(`${at}: needs a photograph for ${kind}`);
    for (const [kind, photographs] of Object.entries(image.sets)) {
      if (!(kind in SETS)) { found.push(`${at}: unknown set "${kind}"`); continue; }
      for (const item of photographs ?? []) {
        if (item.appearance !== "light" && item.appearance !== "dark") found.push(`${at}: unknown appearance "${item.appearance}"`);
        if (kind === "duo" && item.pose !== "folded" && item.pose !== "open") found.push(`${at}: a Duo photograph is folded or open`);
        if (!Array.isArray(item.at) || item.at.length !== 2 || !(item.width > 0)) found.push(`${at}: each photograph has "at" and "width"`);
        if (typeof item.scene !== "string" || !item.scene || item.scene.startsWith("@")) { found.push(`${at}: each photograph names a scene of the app`); continue; }
        // An image shows the app in use, so never what the app draws to stand for something else.
        if (/surface=|^@/.test(item.scene)) found.push(`${at}: "${item.scene}" is drawn as a stand-in, not the app in use`);
        // An image shows what a build shows, the native screens. Asking for the page, or for either by name, is refused.
        if (/(^|&)native=/.test(item.scene)) found.push(`${at}: "${item.scene}" picks the screens; an image shows what a build shows, so leave "native" out`);
        const app = new URLSearchParams(item.scene).get("app");
        if (app && !known.apps.includes(Number(app))) found.push(`${at}: App Store ID ${app} is not in the sample`);
        for (const callout of item.callouts) {
          if (!callout.say || callout.say.length > LIMITS.say) found.push(`${at}: a callout says 1 to ${LIMITS.say} characters`);
          const [x, y, w, h] = callout.box ?? [];
          if (!(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= 1 && y + h <= 1)) found.push(`${at}: a callout's box lies inside its photograph`);
          if (!["left", "right", "center"].includes(callout.align)) found.push(`${at}: a callout aligns left, right or center`);
          const label = callout.label;
          if (!(label === "top" || label === "bottom" || (Array.isArray(label) && label.length === 2))) found.push(`${at}: a callout's label is a point, "top" or "bottom"`);
        }
      }
    }
  }
  return found;
}

/**
 * The photograph of a scene among those a run took, or null when the run did not take it. A run may have taken
 * it under the native screens' own name, `native=1&` before the scene, which is what a build shows.
 *
 * @param {Taken[]} taken
 * @param {keyof typeof SETS} kind
 * @param {Photograph} wanted
 */
export function photographOf(taken, kind, wanted) {
  return taken.find((item) => item.kind === kind && (kind !== "duo" || item.pose === wanted.pose)
    && item.scene.replace(/^native=1&/, "") === wanted.scene && item.appearance === wanted.appearance) ?? null;
}

/** `01-before-you-install`: an image's place in the list and its id, as a file name. @param {Image} image @param {number} index */
export const fileName = (image, index) => `${String(index + 1).padStart(2, "0")}-${image.id}`;

/** @param {unknown} text */
export const esc = (text) => String(text).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch] ?? ch);

/**
 * Where a photograph's frame and screen sit on an image, in the image's own CSS pixels.
 *
 * @param {keyof typeof SETS} kind
 * @param {Photograph} item
 */
export function frameOf(kind, item) {
  const set = SETS[kind];
  const width = set.width / set.scale;
  const height = set.height / set.scale;
  const pose = /** @type {"folded" | "open" | "null"} */ (String(item.pose));
  const frame = item.width * width;
  const shape = SHAPES[item.pose ?? /** @type {"phone" | "tablet"} */ (kind)];
  const bezel = frame * shape.bezel;
  const screen = { width: frame - 2 * bezel, height: (frame - 2 * bezel) / /** @type {Record<string, number>} */ (PHOTOGRAPHS[kind])[pose] };
  return {
    left: item.at[0] * width, top: item.at[1] * height, width: frame, height: screen.height + 2 * bezel,
    bezel, radius: frame * shape.round, screen,
  };
}

/**
 * A callout's highlight and its label, in the image's CSS pixels: the box around what it points at, the
 * label's anchor, and the point on the box the line from the label meets.
 *
 * @param {keyof typeof SETS} kind
 * @param {Photograph} item
 * @param {Callout} callout
 */
export function calloutOf(kind, item, callout) {
  const set = SETS[kind];
  const frame = frameOf(kind, item);
  const [x, y, w, h] = callout.box;
  const box = {
    left: frame.left + frame.bezel + x * frame.screen.width, top: frame.top + frame.bezel + y * frame.screen.height,
    width: w * frame.screen.width, height: h * frame.screen.height,
  };
  const tag = callout.label === "top" || callout.label === "bottom";
  const across = { left: box.left, center: box.left + box.width / 2, right: box.left + box.width }[callout.align];
  const label = Array.isArray(callout.label)
    ? { x: callout.label[0] * set.width / set.scale, y: callout.label[1] * set.height / set.scale }
    : { x: across, y: callout.label === "top" ? box.top : box.top + box.height };
  const meet = tag ? label : {
    x: Math.min(Math.max(label.x, box.left), box.left + box.width),
    y: Math.min(Math.max(label.y, box.top), box.top + box.height),
  };
  return { box, label, meet, tag };
}

/**
 * One image as HTML.
 *
 * @param {Image} image
 * @param {keyof typeof SETS} kind
 * @param {(string | null)[]} sources Where each photograph is, or null for one the run did not take.
 * @param {{ look: typeof LOOKS[number], lockup: string | null }} about `lockup` is where the lockup for this look is.
 */
export function imageHtml(image, kind, sources, about) {
  const set = SETS[kind];
  const width = set.width / set.scale;
  const height = set.height / set.scale;
  const photographs = image.sets[kind] ?? [];
  const px = (/** @type {number} */ value) => `${Math.round(value * 100) / 100}px`;
  const frames = photographs.map((item, index) => {
    const frame = frameOf(kind, item);
    const picture = sources[index]
      ? `<img src="${esc(sources[index])}" alt="" style="width:${px(frame.screen.width)};height:${px(frame.screen.height)};border-radius:${px(frame.radius - frame.bezel)}">`
      : `<div class="missing" style="width:${px(frame.screen.width)};height:${px(frame.screen.height)}">Not photographed in this run</div>`;
    const style = `left:${px(frame.left)};top:${px(frame.top)};width:${px(frame.width)};height:${px(frame.height)};padding:${px(frame.bezel)};border-radius:${px(frame.radius)}`;
    return `<div class="frame ${item.pose ?? kind}${item.front ? " front" : ""}" style="${style}">${picture}${item.pose === "open" ? '<i class="hinge"></i>' : ""}</div>`;
  });
  const callouts = photographs.flatMap((item) => item.callouts.map((callout) => ({ callout, place: calloutOf(kind, item, callout) })));
  const lines = callouts.filter(({ place }) => !place.tag).map(({ place }) => `<line x1="${place.label.x}" y1="${place.label.y}" x2="${place.meet.x}" y2="${place.meet.y}"/><circle cx="${place.meet.x}" cy="${place.meet.y}" r="3.5"/>`).join("");
  const boxes = callouts.map(({ place }) => `<div class="box" style="left:${px(place.box.left)};top:${px(place.box.top)};width:${px(place.box.width)};height:${px(place.box.height)}"></div>`).join("");
  const labels = callouts.map(({ callout, place }) => `<p class="say ${callout.align}${place.tag ? ` tag ${callout.label}` : ""}" style="left:${px(place.label.x)};top:${px(place.label.y)}">${esc(callout.say)}</p>`).join("");
  const points = image.points.length ? `<ul class="points">${image.points.map((point) => `<li>${esc(point)}</li>`).join("")}</ul>` : "";
  const lockup = image.lockup && about.lockup ? `<img class="lockup" src="${esc(about.lockup)}" alt="Foldfinch">` : "";
  const words = `<header class="words">${lockup}<h1>${esc(image.title)}</h1><p class="line">${esc(image.line)}</p>${points}</header>`;
  const back = frames.filter((_, index) => !photographs[index].front).join("");
  const front = frames.filter((_, index) => photographs[index].front).join("");
  return `<main class="image ${about.look} ${kind}" style="width:${width}px;height:${height}px">${words}${back}${front}${boxes}<svg class="lines" viewBox="0 0 ${width} ${height}">${lines}</svg>${labels}</main>`;
}

/** An image alone on a page, the size a browser photographs it at. @param {string} body @param {string} css */
export const page = (body, css) => `<!doctype html><html lang="en"><meta charset="utf-8"><title>Foldfinch App Store image</title><style>${css}</style><body>${body}</body></html>\n`;

/**
 * Every field of the App Store page as `listing.md` writes it: a `###` heading with the field's name and
 * a fenced `text` block under it with exactly what is entered.
 *
 * @param {string} markdown
 * @returns {Record<string, string>}
 */
export function fieldsOf(markdown) {
  /** @type {Record<string, string>} */ const fields = {};
  for (const match of markdown.replace(/\r\n/g, "\n").matchAll(/^### (.+)\n\n```text\n([\s\S]*?)\n```$/gm)) fields[match[1].trim()] = match[2];
  return fields;
}

/**
 * What is wrong with the fields against Apple's limits, in words.
 *
 * @param {Record<string, string>} fields
 * @returns {string[]}
 */
export function listingProblems(fields) {
  /** @type {string[]} */ const found = [];
  const chars = (/** @type {string} */ text) => [...text].length;
  const within = (/** @type {string} */ name, /** @type {number} */ most, /** @type {number} */ least = 1) => {
    const text = fields[name];
    if (text === undefined) found.push(`${name} is missing`);
    else if (chars(text) < least || chars(text) > most) found.push(`${name} must be ${least} to ${most} characters, and is ${chars(text)}`);
  };
  within("Name", 30, 2);
  within("Subtitle", 30);
  within("Promotional text", 170);
  within("Description", 4000);
  const keywords = fields.Keywords;
  if (keywords === undefined) found.push("Keywords is missing");
  else {
    if (Buffer.byteLength(keywords, "utf8") > 100) found.push(`Keywords must be at most 100 bytes, and is ${Buffer.byteLength(keywords, "utf8")}`);
    if (/,\s|\s,/.test(keywords)) found.push("Keywords are separated by commas without spaces");
    const words = keywords.split(",");
    for (const word of words) if (word.length <= 2) found.push(`Keyword "${word}" is not longer than two characters`);
    if (new Set(words).size !== words.length) found.push("A keyword is given twice");
    const named = `${fields.Name ?? ""} ${fields.Subtitle ?? ""}`.toLowerCase().split(/\W+/);
    for (const word of words) if (named.includes(word)) found.push(`Keyword "${word}" is already in the name or subtitle`);
    if (words.includes("app") || words.includes("apps")) found.push('Apple asks not to use "app" as a keyword');
  }
  for (const name of ["Support URL", "Marketing URL"]) if (!/^https:\/\/\S+$/.test(fields[name] ?? "")) found.push(`${name} must be a whole address with its protocol`);
  return found;
}
