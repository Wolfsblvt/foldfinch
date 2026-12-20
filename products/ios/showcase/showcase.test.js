// @ts-check
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PROVIDERS } from "../../../packages/compat-core/src/index.js";
import { loadSpecimens } from "../../../design/direction/specimens.mjs";
import { MARKS, POSES, canvasOf, captions, card, fileName, layoutOf, photographOf, problems, readShot } from "./lib.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const written = JSON.parse(readFileSync(resolve(here, "shots.json"), "utf8")).shots;
const known = { sources: PROVIDERS.map((provider) => provider.id), apps: [...new Set(loadSpecimens().observations.map((item) => item.appId))] };
const names = Object.fromEntries(PROVIDERS.map((provider) => [provider.id, provider.name]));
const shot = (/** @type {object} */ change = {}) => ({
  id: "one", for: "everyone", title: "A title", caption: "A caption.", marks: ["records"],
  photographs: [{ label: "Folded", shows: "A screen", scene: "tab=lookup" }], ...change,
});

test("the list of shots can be built as it stands", () => {
  assert.deepEqual(problems(written, known), []);
});

test("every source has a picture of its own, and every picture says what on it is real", () => {
  const shots = written.map(readShot);
  for (const source of known.sources) assert.ok(shots.some((item) => item.for === source), `no picture for ${source}`);
  for (const item of shots) assert.ok(item.marks.length > 0 && item.marks.every((/** @type {string} */ mark) => mark in MARKS), item.id);
});

test("a picture that shows an owner's observation says it is an example", () => {
  // The sample's observations are examples; a kept one is in "What I've seen", in "Your report" and in what Siri is told.
  for (const item of written.map(readShot)) {
    const observed = item.photographs.some((photograph) => /part=seen|myreport=|saw=/.test(photograph.scene));
    if (observed) assert.ok(item.marks.includes("example"), `${item.id} shows an observation and does not say it is an example`);
  }
});

test("a list that would mislead or not fit is refused in words", () => {
  const said = (/** @type {object} */ change) => problems([shot(change)], known).join("\n");
  assert.match(said({ marks: [] }), /at least one mark/);
  assert.match(said({ marks: ["true"] }), /unknown mark "true"/);
  assert.match(said({ for: "someone" }), /"for" must be/);
  assert.match(said({ caption: "x".repeat(401) }), /caption must be 1 to 400/);
  assert.match(said({ photographs: [] }), /one to three photographs/);
  assert.match(said({ photographs: [{ label: "Folded", shows: "An app", scene: "detail=1&app=1" }] }), /App Store ID 1 is not in the sample/);
  assert.match(said({ photographs: [{ label: "Folded", shows: "An app", scene: "detail=1&app=netflix" }] }), /by App Store ID/);
  assert.match(said({ photographs: [{ label: "Folded", shows: "A source", scene: "tab=communities&source=nobody" }] }), /"nobody" is not a source/);
  assert.match(said({ photographs: [{ label: "Sideways", shows: "A screen", scene: "tab=lookup", pose: "flat" }] }), /unknown pose "flat"/);
  assert.match(problems([shot(), shot()], known).join("\n"), /used twice/);
  // An action may be asked by a spoken name: that is what it is for.
  assert.deepEqual(problems([shot({ photographs: [{ label: "Asked", shows: "An action", scene: "@app=netflix" }] })], known), []);
});

test("a photograph is found by its scene, pose and appearance, and only on the Duo", () => {
  const taken = [
    { file: "phone-answer.png", kind: "phone", pose: null, scene: "detail=1", appearance: "light" },
    { file: "duo-folded-answer.png", kind: "duo", pose: "folded", scene: "detail=1", appearance: "light" },
    { file: "duo-open-answer.png", kind: "duo", pose: "open", scene: "detail=1", appearance: "light" },
  ];
  const [folded, open] = readShot(shot({ photographs: [{ label: "a", shows: "b", scene: "detail=1" }, { label: "a", shows: "b", scene: "detail=1", pose: "open" }] })).photographs;
  assert.equal(photographOf(taken, folded)?.file, "duo-folded-answer.png");
  assert.equal(photographOf(taken, open)?.file, "duo-open-answer.png");
  assert.equal(photographOf(taken, { ...folded, appearance: "dark" }), null);
  // Taken under the native screens' own name, it is the same photograph; taken of the page, it is not.
  const named = (/** @type {string} */ scene) => [{ file: "duo-folded-native-answer.png", kind: "duo", pose: "folded", scene, appearance: "light" }];
  assert.equal(photographOf(named("native=1&detail=1"), folded)?.file, "duo-folded-native-answer.png");
  assert.equal(photographOf(named("native=0&detail=1"), folded), null);
});

test("one upright photograph sits beside the words; a wide one or several sit in a row that fits", () => {
  for (const item of written.map(readShot)) {
    const canvas = canvasOf(item, "commit 0000000");
    const across = item.photographs.reduce((sum, photograph) => sum + canvas.photograph * POSES[photograph.pose], 0);
    assert.ok(layoutOf(item) === "side" || across + 24 * (item.photographs.length - 1) <= canvas.width - 112, `${item.id} is too wide`);
    assert.ok(canvas.height >= 600 && canvas.height <= 1200, `${item.id} is ${canvas.height} tall`);
  }
  assert.equal(layoutOf(readShot(shot())), "side");
  assert.equal(layoutOf(readShot(shot({ photographs: [{ label: "a", shows: "b", scene: "detail=1", pose: "open" }] }))), "row");
});

test("a picture carries its caption, its marks and the build, and nothing unescaped", () => {
  const one = readShot(shot({ title: "Fish & <chips>", marks: ["records", "example"], for: "duokits" }));
  const html = card(one, ["../photographs/a.png"], { names, stamp: "commit abc1234" });
  assert.match(html, /Fish &amp; &lt;chips&gt;/);
  assert.match(html, /Foldfinch and DuoKits/);
  assert.match(html, /not a real report\. From the build of commit abc1234\./);
  assert.match(html, /<img src="\.\.\/photographs\/a\.png"/);
  // A photograph the run did not take is said, not left as a hole.
  assert.match(card(one, [null], { names, stamp: null }), /Not photographed in this run/);
});

test("the captions to paste name each picture's file in the order of the list", () => {
  const shots = written.map(readShot);
  const text = captions(shots, { names, stamp: null });
  let from = 0;
  for (const [index, item] of shots.entries()) {
    const at = text.indexOf(`## ${fileName(item, index)}.png · ${item.title}`, from);
    assert.ok(at >= from, `${item.id} is missing or out of order`);
    from = at;
  }
  assert.equal(fileName(shots[0], 0), `01-${shots[0].id}`);
});
