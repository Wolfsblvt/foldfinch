import assert from "node:assert/strict";
import { test } from "node:test";
import { sampleFiles } from "../../../design/direction/specimens.mjs";
import { PROVIDERS } from "../../compat-core/src/index.js";
import { findApps, openLibrary, plainAnswer } from "../src/index.js";
import { NOTE_MAX, SIGHTINGS, readSeen, readSeenList, reportText } from "../src/sightings.js";

const texts = Object.fromEntries(Object.entries(sampleFiles()).map(([id, file]) => [id, JSON.stringify(file)]));
const { library, unread } = openLibrary(texts);
const NETFLIX = 363590051, NOTION = 1232780281, MCDONALDS = 922103212;

test("the sample opens whole", () => {
  assert.deepEqual(unread, []);
  assert.ok(library.listed.length > 10);
});

test("one provider's unreadable file leaves the other's apps as they are", () => {
  const partial = openLibrary({ ...texts, duokits: "<html>Sign in</html>" });
  assert.deepEqual(partial.unread, ["duokits"]);
  assert.equal(findApps(partial.library, "netflix").apps[0]?.id, NETFLIX);
  assert.match(plainAnswer(partial.library, NETFLIX, { unread: partial.unread }).spoken, /Couldn't read DuoKits, so their part is missing\.$/);
});

test("an App Store link or an ID names exactly one app, listed or not", () => {
  for (const query of [`${NETFLIX}`, `id${NETFLIX}`, `https://apps.apple.com/us/app/netflix/id${NETFLIX}?uo=4`, `Look: https://apps.apple.com/app/id${NETFLIX}.`]) {
    const { by, sure, apps } = findApps(library, query);
    assert.deepEqual([by, sure, apps.length, apps[0].id, apps[0].name], ["id", true, 1, NETFLIX, "Netflix"], query);
  }
  assert.deepEqual(findApps(library, "https://apps.apple.com/de/app/id1441312370").apps, [{ id: 1441312370, name: null, developer: null, storefront: "de" }]);
});

test("a name finds candidates, and is sure only when one app is called exactly that", () => {
  assert.deepEqual([findApps(library, "netflix").sure, findApps(library, "  NETFLIX ").apps[0].id], [true, NETFLIX]);
  // "Notion: Notes, Tasks, AI" is called Notion for short.
  assert.deepEqual([findApps(library, "notion").sure, findApps(library, "notion").apps[0].id], [true, NOTION]);
  assert.equal(findApps(library, "not").sure, false);
  assert.equal(findApps(library, "a").apps.length, 5);
  assert.equal(findApps(library, "a", 2).apps.length, 2);
  assert.deepEqual(findApps(library, "no app is called this"), { by: "name", sure: false, apps: [] });
  for (const nothing of ["", "   ", null, 12]) assert.deepEqual(findApps(library, /** @type {any} */ (nothing)).apps, []);
});

test("a short number is a name to look for, not an ID", () => {
  assert.equal(findApps(library, "1234").by, "name");
});

test("every provider is named with what it says, and sides that differ are both said", () => {
  const notion = plainAnswer(library, NOTION);
  assert.equal(notion.spoken, "Notion: Notes, Tasks, AI. Sources disagree. WorksOnDuo says: Designed for Duo. DuoKits says: Letterboxed. Neither tested it on a Duo.");
  assert.deepEqual([notion.kind, notion.disagree, notion.tested, notion.listed], ["disagree", true, false, 2]);
  const netflix = plainAnswer(library, NETFLIX);
  assert.equal(netflix.spoken, "Netflix. WorksOnDuo and DuoKits say: Designed for Duo. No Duo test yet. Going by Apple's showcase.");
  assert.equal(netflix.storeUrl, `https://apps.apple.com/us/app/id${NETFLIX}`);
});

test("a device test is said, and only where a provider said it", () => {
  const tested = plainAnswer(library, MCDONALDS);
  assert.equal(tested.spoken, "McDonald's. WorksOnDuo says: Letterboxed. Tested on a Duo.");
  assert.equal(tested.tested, true);
  assert.deepEqual(tested.sources.map((source) => source.tested), [true, false]);
});

test("there is one line per provider with a feed, in registry order, listed or not", () => {
  const answer = plainAnswer(library, MCDONALDS);
  assert.deepEqual(answer.sources.map((source) => source.provider), PROVIDERS.filter((provider) => provider.feed).map((provider) => provider.id));
  assert.equal(answer.sources[1].says, "Not listed here.");
  assert.equal(answer.sources[1].url, null);
  assert.match(String(answer.sources[0].meta), /^Tested on a Duo · /);
});

test("an app nobody lists is unknown, never unsupported", () => {
  const answer = plainAnswer(library, 1441312370, { name: "TARGOBANK Banking" });
  assert.deepEqual([answer.kind, answer.word, answer.listed], ["nothing", "Nothing known yet", 0]);
  assert.equal(plainAnswer(library, 1441312370).name, "App Store ID 1441312370");
});

test("with no source readable the answer is that it could not check", () => {
  const answer = plainAnswer(library, NETFLIX, { unread: ["worksonduo", "duokits"] });
  assert.deepEqual([answer.kind, answer.word, answer.listed], ["unreached", "Couldn't check", 0]);
  assert.equal(answer.spoken, "Netflix. Couldn't read WorksOnDuo and DuoKits just now. Try again in a moment.");
});

const seen = { id: "one", appId: NETFLIX, name: "Netflix", developer: "Netflix, Inc.", saw: "bars", note: " Only in\nlandscape ", at: "2026-12-10T12:00:00Z", system: "iOS 26.2", device: "iPhone18,4" };

test("a kept observation is read back as it was kept", () => {
  assert.deepEqual(readSeen(seen), { ...seen, note: "Only in landscape" });
  assert.deepEqual(readSeen({ id: "two", appId: 5, saw: "fills", at: "2026-12-10" }), { id: "two", appId: 5, name: null, developer: null, saw: "fills", note: null, at: "2026-12-10", system: null, device: null });
  assert.equal(readSeen({ ...seen, note: "x".repeat(900) })?.note?.length, NOTE_MAX);
});

test("what is not an observation is nothing", () => {
  for (const bad of [null, "bars", [], {}, { ...seen, id: "" }, { ...seen, appId: "363590051" }, { ...seen, appId: -1 }, { ...seen, saw: "works fine" }, { ...seen, at: "yesterday" }]) {
    assert.equal(readSeen(bad), null);
  }
});

test("a kept list is read newest first, without what cannot be read and without repeats", () => {
  const list = readSeenList([{ ...seen, id: "old", at: "2026-12-01T08:00:00Z" }, null, { ...seen, id: "new" }, { ...seen, id: "new", saw: "fills" }, { saw: "bars" }]);
  assert.deepEqual(list.map((item) => item.id), ["new", "old"]);
  assert.equal(list[0].saw, "bars");
  assert.deepEqual(readSeenList("nothing"), []);
});

test("a report says what was seen, when, on what, and which app by its ID", () => {
  assert.equal(reportText(/** @type {any} */ (readSeen({ ...seen, at: "2026-12-10T12:00:00" }))), [
    "Netflix on iPhone Duo: stays phone-sized when unfolded, with black bars at the sides.",
    "Note: Only in landscape",
    "Seen on 10 Dec 2026, iOS 26.2 (iPhone18,4).",
    `App Store ID ${NETFLIX}: https://apps.apple.com/app/id${NETFLIX}`,
  ].join("\n"));
  assert.equal(reportText(/** @type {any} */ (readSeen({ id: "x", appId: 5, saw: "crashes", at: "2026-12-10T12:00:00" }))),
    "App Store ID 5 on iPhone Duo: crashes or freezes.\nSeen on 10 Dec 2026.\nApp Store ID 5: https://apps.apple.com/app/id5");
});

test("the list a person chooses from is short, and every entry can be stored and said", () => {
  assert.ok(SIGHTINGS.length <= 6);
  // An app that only grows to the display and one made for it are told apart, as the directories do.
  assert.ok(SIGHTINGS.some((item) => item.id === "fills") && SIGHTINGS.some((item) => item.id === "made"));
  assert.match(reportText(/** @type {any} */ (readSeen({ id: "y", appId: 5, name: "An App", saw: "made", note: "  Two columns   when open. ", at: "2026-12-10T12:00:00" }))),
    /^An App on iPhone Duo: is made for the Duo: it changes its layout for the open inner display\.\nNote: Two columns when open\.\n/);
  assert.equal(new Set(SIGHTINGS.map((item) => item.id)).size, SIGHTINGS.length);
  for (const item of SIGHTINGS) assert.ok(/^[a-z-]+$/.test(item.id) && item.word && item.gloss && item.sentence);
});
