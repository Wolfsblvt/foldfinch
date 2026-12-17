import assert from "node:assert/strict";
import { test } from "node:test";

import { minutesLeft, readReview, readStatus, reviewText, standInLookups, STORE_PER_MINUTE } from "./lookups.js";

const app = (id, name, developer = "Made-up Maker") => ({ id, name, developer });
/** A made-up App Store: two names have an app, the rest have none. */
const answer = async (name) => ({ apps: name === "Tally" ? [app(11, "Tally")] : name === "Kettle" ? [app(12, "Kettle Timer"), app(13, "Kettle")] : [] });

test("what the app says about a lookup is read as input", () => {
  assert.equal(readStatus(null), null);
  assert.equal(readStatus({ job: null }), null);
  assert.equal(readStatus({ job: { total: 3 } }), null, "a lookup without its id is none");
  const read = readStatus({ job: {
    id: "a", total: 3, asked: 9, running: true, problem: "nonsense", retryAt: "2026-12-17T12:00:00Z", resumed: true, review: "{}",
    answers: [["Tally", [app(11, "Tally"), { id: -1, name: "Bad" }, { id: 2.5, name: "Half" }, { id: 3 }]], ["Lone", "not a list"], [5, []]],
  } });
  assert.equal(read?.asked, 3, "never more asked than there are names");
  assert.equal(read?.problem, null, "an unknown problem is none");
  assert.equal(read?.retryAt, Date.parse("2026-12-17T12:00:00Z"));
  assert.deepEqual(read?.answers, [["Tally", [app(11, "Tally")]]], "only whole answers with whole apps are kept");
  assert.equal(read?.resumed, true);
  assert.equal(read?.review, "{}");
});

test("a review is kept as what was read and what the person changed, and read back the same", () => {
  const shots = { pictures: [{ id: "1.1", lines: ["Tally", "Kettle"] }, { id: "1.2", lines: null }], off: new Set([11]), picks: new Map([["Kettle", 13], ["Drift", null]]) };
  const kept = readReview(reviewText(shots));
  assert.deepEqual(kept?.pictures, shots.pictures);
  assert.deepEqual([...(kept?.off ?? [])], [11]);
  assert.deepEqual([...(kept?.picks ?? [])], [["Kettle", 13], ["Drift", null]]);
  assert.equal(readReview("not json"), null);
  assert.equal(readReview(JSON.stringify({ pictures: [] })), null, "a review with no pictures is none");
  const odd = readReview(JSON.stringify({ pictures: [{ lines: ["A", 4, null] }], off: [0, "x", 7], picks: [["A", -2], ["B", 3]] }));
  assert.deepEqual(odd?.pictures, [{ id: "1", lines: ["A"] }]);
  assert.deepEqual([...(odd?.off ?? [])], [7]);
  assert.deepEqual([...(odd?.picks ?? [])], [["B", 3]]);
});

test("the minutes left follow Apple's pace: a minute's worth at once, the rest in the minutes after", () => {
  assert.equal(minutesLeft(0), 0);
  assert.equal(minutesLeft(STORE_PER_MINUTE), 0);
  assert.equal(minutesLeft(STORE_PER_MINUTE + 1), 1);
  assert.equal(minutesLeft(138), 7);
});

test("the stand-in answers every name, and a page asking again gets only what is new", async () => {
  const lookups = standInLookups(answer, { every: 0 });
  const started = await lookups.start(["Tally", "Kettle", "Drift"], "{\"pictures\":[]}");
  assert.equal(started?.total, 3);
  assert.equal(started?.asked, 3);
  assert.equal(started?.running, false);
  assert.deepEqual(started?.answers.map(([name]) => name), ["Tally", "Kettle", "Drift"]);
  assert.deepEqual((await lookups.status(2))?.answers, [["Drift", []]]);
  assert.equal((await lookups.kept())?.review, "{\"pictures\":[]}");
  await lookups.end();
  assert.equal(await lookups.status(0), null);
});

test("a stand-in stopped partway stays on its way, and the person can stop it and go on", async () => {
  const lookups = standInLookups(answer, { every: 0, upTo: 1 });
  const partway = await lookups.start(["Tally", "Kettle", "Drift"], "{}");
  assert.equal(partway?.asked, 1);
  assert.equal(partway?.running, true, "a photograph of a lookup on its way");
  const stopped = await lookups.stop();
  assert.equal(stopped?.running, false);
  assert.equal(stopped?.problem, "stopped");
});

test("handing over more names keeps the answers already had for the names still wanted", async () => {
  let asked = 0;
  const lookups = standInLookups(async (name) => { asked += 1; return answer(name); }, { every: 0 });
  await lookups.start(["Tally", "Kettle"], "{}");
  const more = await lookups.start(["Kettle", "Drift"], "{}");
  assert.equal(asked, 3, "Kettle is not asked twice");
  assert.deepEqual(more?.answers.map(([name]) => name), ["Kettle", "Drift"]);
});

test("Apple not answering stops the stand-in with the reason, and going on asks the rest", async () => {
  let down = true;
  const lookups = standInLookups(async (name) => down ? { apps: [], problem: "unreachable" } : answer(name), { every: 0 });
  const failed = await lookups.start(["Tally", "Kettle"], "{}");
  assert.equal(failed?.problem, "unreachable");
  assert.equal(failed?.asked, 0);
  down = false;
  const again = await lookups.go();
  assert.equal(again?.asked, 2);
  assert.equal(again?.problem, null);
});
