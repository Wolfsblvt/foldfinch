// @ts-check
import assert from "node:assert/strict";
import { test } from "node:test";
import { followDirectories } from "./live.js";
import { sampleFiles } from "./specimens.mjs";

const files = sampleFiles();

/**
 * A stand-in for the app: answers from a table of replies per provider and per kind of request.
 * @param {Record<string, Record<string, any>>} table
 */
function host(table) {
  /** @type {any[]} */ const asked = [];
  return { asked, async postMessage(/** @type {any} */ message) { asked.push(message); const reply = table[message.feed]?.[message.want]; if (reply instanceof Error) throw reply; return reply ?? {}; } };
}
const copy = (/** @type {string} */ id, savedAt = "2026-12-09T10:00:00Z") => ({ text: JSON.stringify(files[id]), savedAt, checkedAt: savedAt });

test("the saved copy shows first, then the current one", async () => {
  /** @type {string[]} */ const seen = [];
  const port = host({
    worksonduo: { saved: copy("worksonduo"), current: { savedAt: "2026-12-09T10:00:00Z", checkedAt: "2026-12-09T12:00:00Z" } },
    duokits: { saved: {}, current: copy("duokits", "2026-12-09T12:00:00Z") },
  });
  const following = followDirectories(port, (held) => seen.push(Object.values(held).map((entry) => entry.state).join(",")));
  assert.equal(following.held.worksonduo.state, "pending");
  await following.ready;
  assert.equal(following.held.worksonduo.state, "ok");
  assert.equal(following.held.worksonduo.checkedAt, "2026-12-09T12:00:00Z");
  assert.equal(following.held.duokits.savedAt, "2026-12-09T12:00:00Z");
  assert.ok(following.held.duokits.snapshot && following.held.duokits.snapshot.observations.length > 0);
  assert.ok(seen.includes("ok,pending"), "one directory is shown while the other is still coming");
  // The second request says which copy the page already has, so the app need not send it again.
  assert.equal(port.asked.find((message) => message.feed === "worksonduo" && message.want === "current").have, "2026-12-09T10:00:00Z");
});

test("a failed refresh keeps the last good copy and says why", async () => {
  const following = followDirectories(host({
    worksonduo: { saved: copy("worksonduo"), current: { problem: "offline" } },
    duokits: { saved: copy("duokits"), current: new Error("the app did not answer") },
  }), () => {});
  await following.ready;
  assert.equal(following.held.worksonduo.state, "ok");
  assert.equal(following.held.worksonduo.problem, "offline");
  assert.equal(following.held.duokits.state, "ok");
  assert.equal(following.held.duokits.problem, "unreachable");
});

test("one provider failing outright leaves the other untouched", async () => {
  const following = followDirectories(host({
    worksonduo: { saved: {}, current: { problem: "unreachable" } },
    duokits: { saved: {}, current: copy("duokits") },
  }), () => {});
  await following.ready;
  assert.equal(following.held.worksonduo.state, "failed");
  assert.equal(following.held.worksonduo.snapshot, null);
  assert.equal(following.held.duokits.state, "ok");
  assert.equal(following.held.duokits.problem, null);
});

test("a payload that is not a feed never replaces a good copy", async () => {
  const port = host({
    worksonduo: { saved: copy("worksonduo"), current: {}, fresh: { text: "{\"apps\": 5}", savedAt: "2026-12-10T00:00:00Z" } },
    duokits: { saved: copy("duokits"), current: {}, fresh: { text: "<html>", savedAt: "2026-12-10T00:00:00Z" } },
  });
  const following = followDirectories(port, () => {});
  await following.ready;
  const before = following.held.worksonduo.snapshot;
  await following.refresh();
  for (const id of ["worksonduo", "duokits"]) {
    assert.equal(following.held[id].state, "ok");
    assert.equal(following.held[id].problem, "unreadable");
    assert.equal(following.held[id].savedAt, "2026-12-09T10:00:00Z");
  }
  assert.equal(following.held.worksonduo.snapshot, before);
});

test("a retry after nothing could be read shows as checking again, then recovers", async () => {
  const table = { worksonduo: { saved: {}, current: { problem: "offline" }, fresh: copy("worksonduo") }, duokits: { saved: {}, current: { problem: "offline" }, fresh: copy("duokits") } };
  /** @type {string[]} */ const seen = [];
  const following = followDirectories(host(table), (held) => seen.push(Object.values(held).map((entry) => entry.state).join(",")));
  await following.ready;
  assert.equal(seen.at(-1), "failed,failed");
  const again = following.refresh();
  assert.equal(seen.at(-1), "pending,pending");
  await again;
  assert.equal(seen.at(-1), "ok,ok");
  assert.equal(following.held.duokits.problem, null);
});
