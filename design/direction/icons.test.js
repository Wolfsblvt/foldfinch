// @ts-check
import assert from "node:assert/strict";
import test from "node:test";

import { BATCH, iconShelf } from "./icons.js";

const PNG = "data:image/png;base64,AAAA";
/** @param {number[]} ids */
const all = (ids) => ({ icons: Object.fromEntries(ids.map((id) => [id, PNG])) });

/** A shelf whose waiting is run by hand, so a test decides when a question goes out. */
function rig(/** @type {(ids: number[], size: string) => Promise<unknown>} */ answer) {
  /** @type {{ run: () => void, ms: number }[]} */ const waiting = [];
  /** @type {{ ids: number[], size: string }[]} */ const asked = [];
  const shelf = iconShelf(async (ids, size) => { asked.push({ ids, size }); return answer(ids, size); },
    { later: (run, ms) => waiting.push({ run, ms }) });
  const turn = async () => { for (let n = 0; n < 8; n += 1) await Promise.resolve(); };
  /** Lets every question that is due go out and be answered. A rest of a second or more is not due. */
  const settle = async () => {
    for (;;) {
      const next = waiting.findIndex((item) => item.ms < 1000);
      if (next < 0) return;
      waiting.splice(next, 1)[0].run();
      await turn();
    }
  };
  /** Ends every rest, and says how long each was. */
  const rested = async () => {
    const rests = waiting.splice(0).map((item) => { item.run(); return item.ms; });
    await turn();
    return rests;
  };
  return { shelf, asked, settle, rested };
}

test("the rows of one screen go out as one question", async () => {
  const { shelf, asked, settle } = rig(async (ids) => all(ids));
  shelf.want(1, "row");
  shelf.want(2, "row");
  shelf.want(2, "row");
  await settle();
  assert.deepEqual(asked, [{ ids: [1, 2], size: "row" }]);
  assert.equal(shelf.have(1, "row"), PNG);
  assert.equal(shelf.have(3, "row"), undefined);
});

test("an icon already known is not asked for again", async () => {
  const { shelf, asked, settle } = rig(async (ids) => all(ids));
  shelf.want(1, "row");
  await settle();
  shelf.want(1, "row");
  await settle();
  assert.equal(asked.length, 1);
});

test("an app with no icon is remembered as having none", async () => {
  const { shelf, asked, settle } = rig(async () => ({ icons: { 7: null } }));
  shelf.want(7, "row");
  await settle();
  assert.equal(shelf.have(7, "row"), null);
  shelf.want(7, "row");
  await settle();
  assert.equal(asked.length, 1);
});

test("a host that answers a few at a time is asked again for the rest, when it says", async () => {
  /** @type {number[]} */ const fetched = [];
  const { shelf, asked, settle, rested } = rig(async (ids) => {
    // One new icon per question, as a host that may fetch only one app at a time would answer.
    const next = ids.find((id) => !fetched.includes(id));
    if (next !== undefined) fetched.push(next);
    return { icons: Object.fromEntries(fetched.filter((id) => ids.includes(id)).map((id) => [id, PNG])), again: 3 };
  });
  for (const id of [1, 2, 3]) shelf.want(id, "row");
  await settle();
  assert.deepEqual(asked.map((question) => question.ids), [[1, 2, 3]]);
  assert.equal(shelf.have(1, "row"), PNG);
  assert.equal(shelf.have(2, "row"), undefined);
  assert.deepEqual(await rested(), [3000, 3000], "it rests as long as the host said");
  await settle();
  assert.deepEqual(asked.at(-1)?.ids, [2, 3]);
  await rested();
  await settle();
  assert.deepEqual([1, 2, 3].map((id) => shelf.have(id, "row")), [PNG, PNG, PNG]);
  assert.equal(asked.length, 3);
});

test("an unanswered row that left the screen is not asked about again", async () => {
  const { shelf, asked, settle, rested } = rig(async () => ({ icons: {}, again: 3 }));
  shelf.want(1, "row");
  shelf.want(2, "row");
  await settle();
  shelf.drop(1, "row");
  await rested();
  await settle();
  assert.deepEqual(asked.map((question) => question.ids), [[1, 2], [2]]);
});

test("asking again while an app rests does not hurry the host", async () => {
  const { shelf, asked, settle } = rig(async () => ({ icons: {}, again: 3 }));
  shelf.want(5, "row");
  await settle();
  shelf.want(5, "row");
  await settle();
  assert.equal(asked.length, 1);
});

test("a host that fails leaves every app with its tile, and is asked again after a minute", async () => {
  const { shelf, settle, rested } = rig(async () => { throw new Error("no"); });
  shelf.want(1, "row");
  await settle();
  assert.equal(shelf.have(1, "row"), undefined);
  assert.deepEqual(await rested(), [60_000]);
});

test("only an image is accepted as an icon", async () => {
  const { shelf, settle } = rig(async () => ({ icons: { 1: "https://example.com/a.png", 2: "javascript:alert(1)", 3: { url: PNG }, 4: "data:text/html,<b>", 5: PNG } }));
  for (const id of [1, 2, 3, 4, 5]) shelf.want(id, "row");
  await settle();
  assert.deepEqual([1, 2, 3, 4, 5].map((id) => shelf.have(id, "row")), [null, null, null, null, PNG]);
});

test("the app someone opened is asked about before the rows", async () => {
  const { shelf, asked, settle } = rig(async (ids) => all(ids));
  shelf.want(1, "row");
  shelf.want(9, "detail");
  await settle();
  assert.deepEqual(asked.map((question) => question.size), ["detail", "row"]);
});

test("a long list is asked about a screen at a time, from the top down", async () => {
  const { shelf, asked, settle } = rig(async (ids) => all(ids));
  for (let id = BATCH + 5; id >= 1; id -= 1) shelf.want(id, "row", id);
  await settle();
  assert.equal(asked.length, 2);
  assert.deepEqual(asked[0].ids, Array.from({ length: BATCH }, (_, at) => at + 1));
  assert.deepEqual(asked[1].ids, [BATCH + 1, BATCH + 2, BATCH + 3, BATCH + 4, BATCH + 5]);
});

test("rows are asked about from the top down, whenever each came on screen", async () => {
  /** @type {number[]} */ const fetched = [];
  const { shelf, asked, settle, rested } = rig(async (ids) => {
    // A host that fetches one app per question, the first it is asked about.
    const next = ids.find((id) => !fetched.includes(id));
    if (next !== undefined) fetched.push(next);
    return { icons: Object.fromEntries(fetched.filter((id) => ids.includes(id)).map((id) => [id, PNG])), again: 3 };
  });
  for (const id of [4, 5, 6]) shelf.want(id, "row", id);
  await settle();
  // Scrolled up: three rows above come on screen while the first three are resting.
  for (const id of [1, 2, 3]) shelf.want(id, "row", id);
  await settle();
  await rested();
  await settle();
  // The resting rows go along with the question the new rows start, each in its place.
  assert.deepEqual(asked.map((question) => question.ids), [[4, 5, 6], [1, 2, 3, 5, 6], [2, 3, 5, 6]]);
  assert.deepEqual(fetched, [4, 1, 2]);
});

test("rows put away by a redraw give up their turn to the rows drawn next", async () => {
  /** @type {number[]} */ const fetched = [];
  const { shelf, settle, rested } = rig(async (ids) => {
    const next = ids.find((id) => !fetched.includes(id));
    if (next !== undefined) fetched.push(next);
    return { icons: Object.fromEntries(fetched.filter((id) => ids.includes(id)).map((id) => [id, PNG])), again: 3 };
  });
  for (const id of [1, 2, 3]) shelf.want(id, "row", id);
  await settle();
  // A filter is chosen: the list is drawn afresh with other apps.
  for (const id of [1, 2, 3]) shelf.drop(id, "row");
  for (const id of [7, 8]) shelf.want(id, "row", id);
  for (let round = 0; round < 3; round += 1) {
    await settle();
    await rested();
  }
  await settle();
  assert.deepEqual(fetched, [1, 7, 8]);
});

test("a row asked about again while its question is out is not asked about twice", async () => {
  /** @type {(() => void)[]} */ const answer = [];
  const { shelf, asked, settle } = rig((ids) => new Promise((done) => answer.push(() => done(all(ids)))));
  shelf.want(1, "row", 1);
  await settle();
  // The list is drawn afresh while the host is still answering.
  shelf.drop(1, "row");
  shelf.want(1, "row", 1);
  answer[0]();
  await new Promise((done) => setImmediate(done));
  await settle();
  assert.equal(asked.length, 1);
  assert.equal(shelf.have(1, "row"), PNG);
});

test("a row that scrolled away is not asked about", async () => {
  const { shelf, asked, settle } = rig(async (ids) => all(ids));
  shelf.want(1, "row");
  shelf.want(2, "row");
  shelf.drop(1, "row");
  await settle();
  assert.deepEqual(asked, [{ ids: [2], size: "row" }]);
});

test("the badge is kept from the answer that brings it, before listeners hear of an icon", async () => {
  const BADGE = "data:image/svg+xml;base64,AAAA";
  const { shelf, settle } = rig(async (ids) => ({ ...all(ids), badge: BADGE }));
  assert.equal(shelf.badge(), null);
  /** @type {unknown[]} */ const seen = [];
  shelf.listen(() => seen.push(shelf.badge()));
  shelf.want(1, "detail");
  await settle();
  assert.deepEqual(seen, [BADGE]);
});

test("a badge that is not an image is not kept", async () => {
  const { shelf, settle } = rig(async (ids) => ({ ...all(ids), badge: "https://example.com/badge.svg" }));
  shelf.want(1, "row");
  await settle();
  assert.equal(shelf.badge(), null);
  assert.equal(shelf.have(1, "row"), PNG);
});

test("listeners hear each answer once", async () => {
  const { shelf, settle } = rig(async () => ({ icons: { 1: PNG, 2: null } }));
  /** @type {unknown[]} */ const heard = [];
  const stop = shelf.listen((id, size, image) => heard.push([id, size, image]));
  shelf.want(1, "row");
  shelf.want(2, "row");
  await settle();
  stop();
  assert.deepEqual(heard, [[1, "row", PNG], [2, "row", null]]);
});
