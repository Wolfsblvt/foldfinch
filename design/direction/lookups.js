// Looking up the names of a person's screenshots in Apple's App Store search, as one piece of work that
// outlives the screen. Inside the app the app does the asking: it keeps the names and Apple's answers on
// the device, goes on when the person leaves the app, and takes it up again when the app was ended. The
// page starts it, asks how far it is, and draws that. In a browser and in a photograph a stand-in here
// does the asking instead, in memory and with made-up answers.

/** Apple states a limit of about twenty questions a minute for its search. The app keeps under it, so a long list waits. */
export const STORE_PER_MINUTE = 18;

/** @typedef {{ id: number, name: string | null, developer: string | null }} Found */
/**
 * How far one lookup is, as the app or the stand-in says it. `answers` are in the order Apple answered,
 * from the count the page asked from, so a page that asks again gets only what is new.
 * @typedef {{
 *   id: string,
 *   total: number,
 *   asked: number,
 *   answers: [string, Found[]][],
 *   running: boolean,
 *   problem: "wait" | "unreachable" | "stopped" | null,
 *   retryAt: number | null,
 *   resumed: boolean,
 *   review: string | null,
 * }} Status
 */
/**
 * What the page can ask of whoever does the looking up. Each resolves to how far it is then, or to
 * nothing when there is no lookup.
 * @typedef {{
 *   start(names: string[], review: string): Promise<Status | null>,
 *   status(from: number): Promise<Status | null>,
 *   kept(): Promise<Status | null>,
 *   save(review: string): Promise<unknown>,
 *   go(): Promise<Status | null>,
 *   stop(): Promise<Status | null>,
 *   end(): Promise<unknown>,
 * }} Lookups
 */

const PROBLEMS = ["wait", "unreachable", "stopped"];
/** A long list of apps fits, with room to spare. */
const MOST_NAMES = 2000;

/**
 * Takes what the app said about a lookup. The app is the page's own host, but its answer still carries
 * Apple's text, so it is checked as input: names and apps as plain values, IDs as positive integers.
 * @param {unknown} reply @returns {Status | null}
 */
export function readStatus(reply) {
  const job = /** @type {any} */ (reply)?.job;
  if (!job || typeof job !== "object" || typeof job.id !== "string") return null;
  const count = (/** @type {unknown} */ value) => Number.isSafeInteger(value) && /** @type {number} */ (value) >= 0 ? /** @type {number} */ (value) : 0;
  /** @type {[string, Found[]][]} */ const answers = [];
  for (const entry of Array.isArray(job.answers) ? job.answers.slice(0, MOST_NAMES) : []) {
    if (!Array.isArray(entry) || typeof entry[0] !== "string" || !Array.isArray(entry[1])) continue;
    answers.push([entry[0].slice(0, 80), entry[1].slice(0, 10).flatMap((/** @type {any} */ app) =>
      Number.isSafeInteger(app?.id) && app.id > 0 && typeof app.name === "string" && app.name
        ? [{ id: app.id, name: app.name.slice(0, 120), developer: typeof app.developer === "string" ? app.developer.slice(0, 120) : null }] : [])]);
  }
  const retryAt = typeof job.retryAt === "string" ? Date.parse(job.retryAt) : NaN;
  const total = count(job.total);
  return {
    id: job.id.slice(0, 80), total, asked: Math.min(count(job.asked), total), answers,
    running: job.running === true, problem: PROBLEMS.includes(job.problem) ? job.problem : null,
    retryAt: Number.isFinite(retryAt) ? retryAt : null, resumed: job.resumed === true,
    review: typeof job.review === "string" ? job.review : null,
  };
}

/**
 * What the page keeps of a review while the names are looked up, so that it can be drawn again after the
 * app was ended: the lines read as the list of apps in each picture, never a picture, and what the person
 * changed. The app keeps it on the device with the names, until the apps are added or the person starts over.
 * @param {Record<string, any>} shots  A review: its `pictures`, `off` and `picks`.
 * @returns {string}
 */
export function reviewText(shots) {
  return JSON.stringify({ pictures: shots.pictures.map((picture) => ({ id: picture.id, lines: picture.lines })), off: [...shots.off], picks: [...shots.picks] });
}

/**
 * Reads a review back. What does not read as one is left out, and a review with no pictures is none.
 * @param {string | null} text
 * @returns {{ pictures: { id: string, lines: string[] | null }[], off: Set<number>, picks: Map<string, number | null> } | null}
 */
export function readReview(text) {
  let kept;
  try { kept = JSON.parse(text ?? ""); } catch { return null; }
  if (!kept || !Array.isArray(kept.pictures)) return null;
  const pictures = kept.pictures.slice(0, 200).flatMap((/** @type {any} */ picture, /** @type {number} */ index) => picture && typeof picture === "object"
    ? [{ id: typeof picture.id === "string" ? picture.id.slice(0, 20) : String(index + 1),
      lines: Array.isArray(picture.lines) ? picture.lines.filter((/** @type {unknown} */ line) => typeof line === "string").slice(0, 400) : null }] : []);
  if (!pictures.length) return null;
  const id = (/** @type {unknown} */ value) => Number.isSafeInteger(value) && /** @type {number} */ (value) > 0;
  const off = new Set(Array.isArray(kept.off) ? kept.off.filter(id) : []);
  /** @type {Map<string, number | null>} */ const picks = new Map();
  for (const pick of Array.isArray(kept.picks) ? kept.picks : []) {
    if (Array.isArray(pick) && typeof pick[0] === "string" && (pick[1] === null || id(pick[1]))) picks.set(pick[0], pick[1]);
  }
  return { pictures, off, picks };
}

/**
 * How long the names still waiting take at Apple's pace, in whole minutes: a minute's worth is asked at
 * once, and the rest waits for the minutes after it.
 * @param {number} left
 */
export const minutesLeft = (left) => left > 0 ? Math.floor((left - 1) / STORE_PER_MINUTE) : 0;

/**
 * A stand-in for the app's looking up, for a browser and a photograph: the same answers, kept in memory,
 * one name after the other.
 * @param {(name: string) => Promise<{ apps: Found[], problem?: string | null }>} answer
 * @param {{ every?: number, upTo?: number | null }} [how]
 *   `every`: milliseconds a name takes, or 0 to answer them all at once. `upTo`: stop answering after this
 *   many, as a photograph of a lookup on its way does.
 * @returns {Lookups}
 */
export function standInLookups(answer, { every = 700, upTo = null } = {}) {
  /** @type {{ id: string, names: string[], answers: Map<string, Found[]>, review: string, problem: Status["problem"], running: boolean } | null} */
  let job = null;
  let turn = 0;
  /** @param {number} from @param {boolean} [withReview] @returns {Status | null} */
  const status = (from, withReview = false) => {
    if (!job) return null;
    // In the order they were answered, so that asking from a count gets only what is new.
    const answered = [...job.answers];
    return { id: job.id, total: job.names.length, asked: answered.length, answers: answered.slice(from),
      running: job.running, problem: job.problem, retryAt: null, resumed: false, review: withReview ? job.review : null };
  };
  async function run(mine) {
    while (job && turn === mine) {
      const name = job.names.find((item) => !job?.answers.has(item));
      if (!name || (upTo !== null && job.answers.size >= upTo)) break;
      if (every) await new Promise((done) => setTimeout(done, every));
      if (!job || turn !== mine) return;
      const reply = await answer(name).catch(() => ({ apps: [], problem: "unreachable" }));
      if (!job || turn !== mine) return;
      if (reply.problem) { job.problem = reply.problem === "wait" ? "wait" : "unreachable"; break; }
      job.answers.set(name, reply.apps);
    }
    if (job && turn === mine && !(upTo !== null && job.answers.size >= upTo && job.answers.size < job.names.length)) job.running = false;
  }
  const go = () => {
    if (!job) return;
    job.problem = null;
    job.running = job.names.some((name) => !job?.answers.has(name));
    turn += 1;
    if (job.running) {
      const going = run(turn);
      // A stand-in that answers at once has answered before anybody asks how far it is.
      if (!every) return going;
    }
  };
  return {
    async start(names, review) {
      const before = job?.answers ?? new Map();
      job = { id: job?.id ?? `stand-in-${Date.now()}`, names: [...new Set(names)], answers: new Map([...before].filter(([name]) => names.includes(name))), review, problem: null, running: false };
      await go();
      return status(0);
    },
    async status(from) { return status(from); },
    async kept() { return status(0, true); },
    async save(review) { if (job) job.review = review; return true; },
    async go() { await go(); return status(0); },
    async stop() { if (job) { turn += 1; job.running = false; job.problem = "stopped"; } return status(0); },
    async end() { turn += 1; job = null; return true; },
  };
}
