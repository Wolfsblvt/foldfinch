// @ts-check
import assert from "node:assert/strict";
import { test } from "node:test";
import { blankApp } from "./library.js";
import { EXAMPLE_PICTURES, OFFERED, byApple, exampleStore, placeNames, placeStoreAnswer, readNames } from "./shots.js";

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
  const stored = await exampleStore(["Fernweh Maps", "Hausverwaltung 24", "Tally", "Clock", "Camera"]);
  const clock = placeStoreAnswer("Clock", stored.Clock);
  assert.ok(clock.kind === "ready" && byApple(clock.app), "one of Apple's own, found");
  assert.equal(placeStoreAnswer("Camera", stored.Camera).kind, "none", "one of Apple's own with no page");
  assert.equal(placeStoreAnswer("Fernweh Maps", stored["Fernweh Maps"]).kind, "ready");
  assert.equal(placeStoreAnswer("Hausverwaltung 24", stored["Hausverwaltung 24"]).kind, "none", "an app nobody knows");
  assert.equal(placeStoreAnswer("Tally", stored.Tally).kind, "choose", "a name that fits several apps");
});
