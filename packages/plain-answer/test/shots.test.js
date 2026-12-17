// @ts-check
import assert from "node:assert/strict";
import { test } from "node:test";
import { blankApp, byApple } from "../src/library.js";
import { EXAMPLE_PICTURES, EXAMPLE_SCREENS, OFFERED, chosenOf, exampleStore, exampleStoreApps, listLines, lookedUp, lookupTally, placeNames, placeStoreAnswer, readDrawn, readNames, reviewOf, stepShots, stillToAsk } from "../src/shots.js";

/** @param {[number, string][]} entries */
function directories(entries) {
  const listed = entries.map(([id, name]) => blankApp(id, name));
  return { apps: new Map(listed.map((app) => [app.id, app])), listed };
}

const library = directories([
  [363590051, "Netflix"],
  [1232780281, "Notion: Notes, Tasks, AI"],
  [805603214, "Asphalt Legends - Racing Game"],
  [6776621908, "Petit Planet"],
  [11, "Maps One"], [12, "Maps Two"], [13, "Maps Three"], [14, "Maps Four"], [15, "Maps Five"], [16, "Maps Six"],
]);

/** @param {string[]} lines */
const names = (...lines) => readNames([{ id: "1", lines }]).names;

test("a line is a name only when it could be one", () => {
  const read = readNames([{ id: "1", lines: ["9:41", "A", "#", "Apps", "Default Apps", "Manage default apps on iPhone", "Search Apps", "Search", "App Library", "Netflix", "  Kettle   Timer ", "363590051", "id363590051", "https://apps.apple.com/app/id363590051", "", /** @type {any} */ (7)] }]);
  assert.deepEqual(read.names, [{ text: "Netflix", cut: false }, { text: "Kettle Timer", cut: false }]);
  assert.deepEqual(read.pictures, [{ id: "1", names: 2 }]);
});

test("a run of digits or a link never reaches the directories as an App Store ID", () => {
  const placed = placeNames(library, names("363590051", "https://apps.apple.com/us/app/netflix/id363590051"));
  assert.deepEqual(placed, { ready: [], choose: [], unplaced: [], builtIn: [], had: [] });
});

test("a name two screenshots share counts once, and a picture that reads as nothing gives none", () => {
  const read = readNames([{ id: "a", lines: ["Netflix", "Notion"] }, { id: "b", lines: null }, { id: "c", lines: ["notion", "Tally"] }]);
  assert.deepEqual(read.names.map((name) => name.text), ["Netflix", "Notion", "Tally"]);
  assert.deepEqual(read.pictures.map((picture) => picture.names), [2, 0, 1]);
  assert.deepEqual(readNames(/** @type {any} */ (null)), { names: [], pictures: [] });
});

test("exactly one app called that, in full or for short, is ready; it is kept by its App Store ID", () => {
  const placed = placeNames(library, names("Netflix", "Notion"));
  assert.deepEqual(placed.ready.map((item) => item.app.id), [363590051, 1232780281]);
  assert.deepEqual(placed.choose, []);
});

test("one app that is not called exactly that is asked about, never taken", () => {
  const placed = placeNames(library, names("Asphalt"));
  assert.deepEqual(placed.ready, []);
  assert.deepEqual(placed.choose.map((item) => [item.name, item.cut, item.apps.map((app) => app.id)]), [["Asphalt", false, [805603214]]]);
});

test("a name that is not certain has the first app chosen for it, when that app's name begins with it", () => {
  const placed = placeNames(library, names("Asphalt", "Maps", "Netflix…"));
  assert.deepEqual(placed.choose.map((item) => item.pick?.id), [805603214, 11, 363590051]);
});

test("a name that only turns up inside an app's name has nothing chosen for it", () => {
  const placed = placeNames(library, names("Racing Game", "Planet"));
  assert.deepEqual(placed.choose.map((item) => [item.name, item.apps.map((app) => app.id), item.pick]), [["Racing Game", [805603214], null], ["Planet", [6776621908], null]]);
});

test("a name that fits several apps offers at most five", () => {
  const placed = placeNames(library, names("Maps"));
  assert.equal(placed.choose.length, 1);
  assert.equal(placed.choose[0].apps.length, OFFERED);
});

test("a name cut short is never certain, and only fits apps that begin with it", () => {
  const placed = placeNames(library, names("Netflix…", "Planet..."));
  assert.deepEqual(placed.ready, []);
  assert.deepEqual(placed.choose.map((item) => [item.name, item.cut, item.apps.map((app) => app.id)]), [["Netflix", true, [363590051]]]);
  assert.deepEqual(placed.unplaced, ["Planet"]);
});

test("an app already in the library is left out, and is not offered again", () => {
  const have = new Set([363590051, 805603214]);
  const placed = placeNames(library, names("Netflix", "Asphalt", "Notion"), have);
  assert.deepEqual(placed.had.map((app) => app.id), [363590051, 805603214]);
  assert.deepEqual(placed.ready.map((item) => item.app.id), [1232780281]);
  assert.deepEqual(placed.choose, []);
});

test("the name of an app that comes with the system is set apart, to be looked up like the rest", () => {
  const placed = placeNames(library, names("Settings", "Camera", "Kettle Timer"));
  assert.deepEqual(placed.builtIn, ["Settings", "Camera"]);
  assert.deepEqual(placed.unplaced, ["Kettle Timer"]);
});

test("the directories are asked before a name is taken for a system app", () => {
  const placed = placeNames(directories([[21, "Camera"]]), names("Camera"));
  assert.deepEqual(placed.ready.map((item) => item.app.id), [21]);
  assert.deepEqual(placed.builtIn, []);
});

test("Apple's answer is placed by the same rule", () => {
  const one = placeStoreAnswer("Kettle Timer", [{ id: 31, name: "Kettle Timer", developer: "A maker" }]);
  assert.deepEqual(one.kind === "ready" && [one.app.id, one.app.developer], [31, "A maker"]);
  const loose = placeStoreAnswer("Kettle", [{ id: 31, name: "Kettle Timer", developer: null }]);
  assert.deepEqual(loose.kind === "choose" && loose.pick?.id, 31);
  const inside = placeStoreAnswer("Timer", [{ id: 31, name: "Kettle Timer", developer: null }]);
  assert.deepEqual(inside.kind === "choose" && inside.pick, null);
  const several = placeStoreAnswer("Tally", [{ id: 41, name: "Tally: Daily Counter", developer: null }, { id: 42, name: "Tally - Habit Tracker", developer: null }]);
  assert.deepEqual(several.kind === "choose" && [several.apps.map((app) => app.id), several.pick?.id], [[41, 42], 41]);
  assert.deepEqual(placeStoreAnswer("Tally", []), { kind: "none" });
  assert.deepEqual(placeStoreAnswer("Tally", [{ id: 43, name: "Something Else", developer: null }]), { kind: "none" });
  assert.deepEqual(placeStoreAnswer("Tally", /** @type {any} */ ([{ id: "41", name: "Tally" }, { id: -1, name: "Tally" }, { id: 44, name: null }])), { kind: "none" });
});

test("Apple's own apps are told by their maker", () => {
  assert.equal(byApple({ developer: "Apple" }), true);
  assert.equal(byApple({ developer: "Apple Inc." }), true);
  assert.equal(byApple({ developer: "Applewood Games" }), false);
  assert.equal(byApple({ developer: null }), false);
  assert.equal(byApple(null), false);
});

test("the made-up pictures show every state the screen has", async () => {
  const read = readNames(EXAMPLE_PICTURES);
  assert.ok(read.pictures.some((picture) => picture.names === 0), "a picture that reads badly");
  assert.ok(read.names.some((name) => name.cut), "a name cut short");
  assert.ok(read.names.some((name) => name.text === "Settings") && !read.names.some((name) => /^(?:apps|search apps|default apps)$/i.test(name.text)), "the list's own words are not names");
  /** @type {Record<string, any[]>} */ const stored = {};
  for (const name of ["Fernweh Maps", "Hausverwaltung 24", "Tally", "Clock", "Camera"]) stored[name] = (await exampleStore(name)).apps;
  const clock = placeStoreAnswer("Clock", stored.Clock);
  assert.ok(clock.kind === "ready" && byApple(clock.app), "one of Apple's own, found");
  assert.equal(placeStoreAnswer("Camera", stored.Camera).kind, "none", "one of Apple's own with no page");
  assert.equal(placeStoreAnswer("Fernweh Maps", stored["Fernweh Maps"]).kind, "ready");
  assert.equal(placeStoreAnswer("Hausverwaltung 24", stored["Hausverwaltung 24"]).kind, "none", "an app nobody knows");
  assert.equal(placeStoreAnswer("Tally", stored.Tally).kind, "choose", "a name that fits several apps");
});

// ───────────────────────── Which lines of a picture are its list ─────────────────────────

/** A line as the device would hand it over. @param {string} text @param {number} x @param {number} y @param {number} [h] */
const at = (text, x, y, h = 0.016) => ({ text, x, y, w: Math.min(1 - x, text.length * 0.012), h });
const namesOf = (/** @type {any} */ pictures) => readNames(pictures).names.map((name) => name.text + (name.cut ? "…" : ""));

test("the made-up screens, read perfectly, give the names of the made-up pictures", () => {
  const read = EXAMPLE_SCREENS.map(readDrawn);
  assert.deepEqual(namesOf(listLines(read)), namesOf(EXAMPLE_PICTURES));
  // The same when the boxes sit tight around the letters, as a real reading's may.
  const tight = read.map((picture) => ({ ...picture, lines: picture.lines.map((line) => ({ ...line, y: line.y + line.h * 0.15, h: line.h * 0.7 })) }));
  assert.deepEqual(namesOf(listLines(tight)), namesOf(EXAMPLE_PICTURES));
  assert.ok(EXAMPLE_SCREENS.every((screen) => screen.texts.every((text) => text.x >= 0 && text.x < 1 && text.y >= 0 && text.y < 0.96)), "every text is on its screen");
  assert.ok(EXAMPLE_SCREENS.some((screen) => screen.texts.length === 0), "a picture with nothing to read");
});

test("unfolded, only the list is taken, and not the sections Settings shows beside it", () => {
  const [picture] = listLines([{ id: "a", aspect: 0.7, lines: [
    at("Siri", 0.1, 0.05), at("Wallpaper", 0.1, 0.11), at("Focus", 0.1, 0.17), at("Screen Time", 0.1, 0.23),
    at("Apps", 0.66, 0.04), at("9:41", 0.82, 0.04), at("A", 0.43, 0.2),
    at("Asphalt", 0.49, 0.25), at("Chiptune", 0.493, 0.305), at("DoorDash", 0.491, 0.36),
  ] }]);
  assert.deepEqual(picture.lines, ["Asphalt", "Chiptune", "DoorDash"]);
});

test("the row that is not an app has a second line under it, in any language, and both are left out", () => {
  const [picture] = listLines([{ id: "a", aspect: 0.7, lines: [
    at("Standard-Apps", 0.49, 0.1), at("Standard-Apps auf dem iPhone verwalten", 0.49, 0.121, 0.011),
    at("Asphalt", 0.49, 0.25), at("Chiptune", 0.49, 0.305), at("DoorDash", 0.49, 0.36),
  ] }]);
  assert.deepEqual(picture.lines, ["Asphalt", "Chiptune", "DoorDash"]);
});

test("a row under the search field, and a row the screen cut off, are left for the next screenshot", () => {
  const [picture] = listLines([{ id: "a", aspect: 0.7, lines: [
    at("Asphalt", 0.49, 0.25), at("Chiptune", 0.49, 0.305), at("DoorDash", 0.49, 0.36),
    // Smeared by the glass, with the field's own words over it.
    at("XqIoJIcep", 0.49, 0.925), at("Apps suchen", 0.465, 0.943),
    at("Edits", 0.49, 0.985),
  ] }]);
  assert.deepEqual(picture.lines, ["Asphalt", "Chiptune", "DoorDash"]);
});

test("a screenshot with too few rows to tell takes the column the others of its shape agree on", () => {
  const side = [at("Siri", 0.1, 0.05), at("Wallpaper", 0.1, 0.11), at("Focus", 0.1, 0.17)];
  const pictures = listLines([
    { id: "a", aspect: 0.703, lines: [...side, at("Asphalt", 0.49, 0.25), at("Chiptune", 0.49, 0.305), at("DoorDash", 0.49, 0.36)] },
    { id: "b", aspect: 0.704, lines: [...side, at("YumYums", 0.49, 0.25)] },
    // Another shape, with no column of its own: nothing is taken from it.
    { id: "c", aspect: 1.4, lines: [at("One line", 0.3, 0.2), at("and another", 0.5, 0.4)] },
  ]);
  assert.deepEqual(pictures.map((picture) => picture.lines), [["Asphalt", "Chiptune", "DoorDash"], ["YumYums"], null]);
});

test("what the app hands over is input: anything that is not text in a box inside the picture is dropped", () => {
  assert.deepEqual(listLines(null), []);
  assert.deepEqual(listLines([null, { lines: "no" }, { id: 7, lines: [{ text: "Asphalt", x: 2, y: 0, w: 0, h: 0 }, { text: 5, x: 0, y: 0, w: 0, h: 0 }] }]).map((picture) => picture.lines), [null, null, null]);
  const [picture] = listLines([{ id: "a", aspect: "wide", lines: [at("Asphalt", 0.2, 0.2), at("Chiptune", 0.2, 0.3), at("DoorDash", 0.2, 0.4), { text: "Edits", x: 0.2, y: Number.NaN, w: 0.1, h: 0.02 }] }]);
  assert.deepEqual(picture.lines, ["Asphalt", "Chiptune", "DoorDash"]);
});

test("adding from screenshots steps through plain values, and adds what is ticked and chosen", () => {
  let shots = stepShots(library, null, { pictures: EXAMPLE_PICTURES });
  assert.equal(shots.stage, "review");
  if (shots.stage !== "review") return;
  // It crosses to the app and back as text, unchanged.
  assert.deepEqual(JSON.parse(JSON.stringify(shots)), shots);
  const ask = stillToAsk(shots);
  assert.ok(ask.includes("Kettle Timer") && ask.includes("Tally") && ask.includes("Clock"), ask.join(", "));
  for (const name of ask) shots = stepShots(library, shots, { stored: name, apps: exampleStoreApps(name) });
  assert.deepEqual(stillToAsk(shots), []);
  if (shots.stage !== "review") return;
  const before = chosenOf(reviewOf(shots), new Set()).map((app) => app.id);
  assert.ok(before.includes(9900000002), "an app only Apple knows is added like the others");
  // Unticking leaves an app out, and ticking it again brings it back.
  shots = stepShots(library, shots, { tick: 363590051 });
  if (shots.stage !== "review") return;
  assert.ok(!chosenOf(reviewOf(shots), new Set()).some((app) => app.id === 363590051));
  shots = stepShots(library, shots, { pick: "Tally", id: null });
  if (shots.stage !== "review") return;
  assert.ok(!chosenOf(reviewOf(shots), new Set()).some((app) => app.name?.startsWith("Tally")));
  const done = stepShots(library, shots, { add: true });
  assert.equal(done.stage, "done");
  if (done.stage === "done") assert.deepEqual(done.added, chosenOf(reviewOf(shots), new Set()));
});

test("pictures added to a review keep what the person changed, and pictures with no names say so", () => {
  let shots = stepShots(library, null, { pictures: [{ lines: ["Netflix", "Kettle Timer"] }] });
  shots = stepShots(library, shots, { tick: 363590051 });
  shots = stepShots(library, shots, { pictures: [{ lines: ["Petit Planet"] }], into: true });
  assert.equal(shots.stage, "review");
  if (shots.stage === "review") {
    assert.deepEqual(shots.off, [363590051]);
    assert.deepEqual(shots.per.map((picture) => picture.id), ["1", "2"]);
  }
  assert.deepEqual(stepShots(library, null, { pictures: [{ lines: null }] }), { stage: "blank" });
  assert.deepEqual(stepShots(library, shots, { stage: "steps" }), { stage: "steps" });
});

test("pictures as the device reads them are placed as their lines are", () => {
  const read = stepShots(library, null, { read: EXAMPLE_SCREENS.map(readDrawn) });
  const lines = stepShots(library, null, { pictures: EXAMPLE_PICTURES });
  assert.ok(read.stage === "review" && lines.stage === "review");
  if (read.stage === "review" && lines.stage === "review") assert.deepEqual(read.placed, lines.placed);
});

test("a review's names are counted by where they stand, and placed again once some were added", () => {
  let shots = stepShots(library, null, { pictures: EXAMPLE_PICTURES });
  assert.equal(shots.stage, "review");
  if (shots.stage !== "review") return;
  const asked = lookedUp(shots.placed);
  for (const name of stillToAsk(shots).slice(0, 3)) shots = stepShots(library, shots, { stored: name, apps: exampleStoreApps(name) });
  if (shots.stage !== "review") return;
  const tally = lookupTally({ ...shots, stored: new Map(shots.stored) }, { running: true });
  assert.deepEqual([tally.total, tally.asked, tally.running], [asked.length, 3, true]);
  assert.equal(tally.found + tally.check + tally.none, 3);
  assert.equal(tally.directories, shots.placed.ready.length + shots.placed.choose.length);

  // An app added while the rest is asked is the person's now, and placed so.
  const first = shots.placed.ready[0].app.id;
  const placed = stepShots(library, shots, { place: true }, new Set([first]));
  assert.ok(placed.stage === "review" && placed.placed.had.length === shots.placed.had.length + 1);
  if (placed.stage === "review") assert.deepEqual([placed.stored, placed.off, placed.picks], [shots.stored, shots.off, shots.picks]);
});
