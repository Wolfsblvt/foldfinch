// @ts-check
/**
 * App icons, asked of the host in batches and remembered while the page lives.
 *
 * The page cannot reach the network. A host that can fetch icons passes a function to ask it; without
 * one there are no icons and every app keeps its lettered tile. An icon is decoration: nothing an
 * answer says depends on one arriving.
 */

/** @typedef {"row" | "detail"} IconSize */
/**
 * Asks the host for icons by App Store ID. The answer is `{ icons, again, badge }`. `icons` maps an ID
 * to an image, or to `null` when there is no icon to be had. An ID left out is not answered yet: the
 * host may fetch only a few at a time. `again` is how many seconds to leave before asking about those
 * once more. `badge` is Apple's App Store badge as an image, which a host that shows real icons sends
 * with them; a host without the badge sends no icons.
 * @typedef {(ids: number[], size: IconSize) => Promise<unknown>} AskIcons
 */

/** The most IDs in one question. A screen holds fewer rows than this. */
export const BATCH = 40;

// An icon arrives as the image itself. Nothing else is ever put into an image's address.
const IMAGE = /^data:image\/(png|jpeg|svg\+xml)[;,]/;

/**
 * @param {AskIcons} ask
 * @param {{ wait?: number, retryAfter?: number, later?: (run: () => void, ms: number) => unknown }} [how]
 *   `wait` gathers the rows of one screen into one question. `retryAfter` is how long an unanswered ID
 *   rests when the host does not say.
 */
export function iconShelf(ask, how = {}) {
  const wait = how.wait ?? 120, retryAfter = how.retryAfter ?? 60_000;
  const later = how.later ?? ((run, ms) => setTimeout(run, ms));
  /** @type {Map<string, string | null>} */ const known = new Map();
  /** @type {Set<string>} */ const resting = new Set();
  /** @type {Record<IconSize, Set<number>>} */ const queue = { detail: new Set(), row: new Set() };
  // What is on screen now. A row that has left it is not asked about again until it comes back.
  /** @type {Record<IconSize, Set<number>>} */ const wanted = { detail: new Set(), row: new Set() };
  /** @type {Set<(id: number, size: IconSize, image: string | null) => void>} */ const listeners = new Set();
  let busy = false, planned = false;
  /** @type {string | null} */ let badge = null;
  /** @param {number} id @param {IconSize} size */
  const key = (id, size) => `${size}:${id}`;

  const plan = () => {
    if (planned || busy) return;
    planned = true;
    later(run, wait);
  };

  async function run() {
    planned = false;
    if (busy) return;
    // The app someone opened comes before the rows around it, and the rows last scrolled to before older ones.
    /** @type {IconSize | null} */ const size = queue.detail.size ? "detail" : queue.row.size ? "row" : null;
    if (!size) return;
    const ids = [...queue[size]].slice(-BATCH);
    for (const id of ids) queue[size].delete(id);
    busy = true;
    /** @type {Record<string, unknown>} */ let icons = {};
    let rest = retryAfter;
    try {
      const said = /** @type {any} */ (await ask(ids, size));
      if (said?.icons && typeof said.icons === "object") icons = said.icons;
      // Kept before any listener hears of an icon, so the badge can be shown in the same breath.
      if (typeof said?.badge === "string" && IMAGE.test(said.badge)) badge = said.badge;
      if (Number.isFinite(said?.again) && said.again > 0) rest = Math.min(said.again, 600) * 1000;
    } catch {
      // Unanswered. The IDs rest and are asked about again.
    }
    busy = false;
    for (const id of ids) {
      const name = key(id, size);
      if (Object.hasOwn(icons, String(id))) {
        const value = icons[String(id)];
        const image = typeof value === "string" && IMAGE.test(value) ? value : null;
        known.set(name, image);
        wanted[size].delete(id);
        for (const tell of listeners) tell(id, size, image);
        continue;
      }
      // The host sets the pace: it says when to ask again, and a row still on screen then is asked about.
      resting.add(name);
      later(() => {
        resting.delete(name);
        if (!wanted[size].has(id) || known.has(name)) return;
        queue[size].add(id);
        plan();
      }, rest);
    }
    if (queue.detail.size || queue.row.size) plan();
  }

  return {
    /**
     * The image, `null` when there is none to be had, or `undefined` while that is not known.
     * @param {number} id @param {IconSize} size
     */
    have: (id, size) => known.get(key(id, size)),
    /** Apple's App Store badge as an image, or `null` when the host has sent none. */
    badge: () => badge,
    /** @param {number} id @param {IconSize} size */
    want(id, size) {
      const name = key(id, size);
      if (known.has(name)) return;
      wanted[size].add(id);
      if (resting.has(name) || queue[size].has(id)) return;
      queue[size].add(id);
      plan();
    },
    /** A row that scrolled away before it was answered is not asked about. @param {number} id @param {IconSize} size */
    drop(id, size) {
      wanted[size].delete(id);
      queue[size].delete(id);
    },
    /** @param {(id: number, size: IconSize, image: string | null) => void} tell */
    listen(tell) {
      listeners.add(tell);
      return () => { listeners.delete(tell); };
    },
  };
}

/** @type {WeakMap<AskIcons, ReturnType<typeof iconShelf>>} */ const shelves = new WeakMap();

/**
 * One shelf per host, however often the interface is redrawn.
 * @param {AskIcons} ask
 */
export function shelfFor(ask) {
  let shelf = shelves.get(ask);
  if (!shelf) shelves.set(ask, (shelf = iconShelf(ask)));
  return shelf;
}
