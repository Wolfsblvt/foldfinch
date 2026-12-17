// @ts-check
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadSpecimens } from "../../../design/direction/specimens.mjs";
import { SETS, calloutOf, fieldsOf, frameOf, imageHtml, listingProblems, photographOf, problems, readImage } from "./lib.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const written = JSON.parse(readFileSync(resolve(here, "images.json"), "utf8"));
const listing = fieldsOf(readFileSync(resolve(here, "listing.md"), "utf8"));
const known = { apps: [...new Set(loadSpecimens().observations.map((item) => item.appId))] };
const photograph = (/** @type {object} */ change = {}) => ({ scene: "detail=1", at: [0.1, 0.3], width: 0.8, ...change });
const image = (/** @type {object} */ change = {}) => ({
  id: "one", title: "A title", line: "A line.",
  sets: { duo: [photograph()], phone: [photograph()], tablet: [photograph()] }, ...change,
});
const said = (/** @type {object} */ change) => problems({ looks: ["night"], images: [image(change)] }, known).join("\n");

test("the images can be built as they stand", () => {
  assert.deepEqual(problems(written, known), []);
});

test("the words for the page fit Apple's limits as they stand", () => {
  assert.deepEqual(listingProblems(listing), []);
  assert.equal(listing.Name, "Foldfinch");
});

test("an image that would mislead or break Apple's rules is refused in words", () => {
  // A stand-in the app draws for the Share Sheet, Safari or Siri is not the app in use.
  assert.match(said({ sets: { duo: [photograph({ scene: "surface=share&app=363590051" })], phone: [photograph()], tablet: [photograph()] } }), /stand-in/);
  // An image shows the native screens a build shows, never the page they replaced.
  assert.match(said({ sets: { duo: [photograph({ scene: "native=0&detail=1" })], phone: [photograph()], tablet: [photograph()] } }), /leave "native" out/);
  assert.match(said({ sets: { duo: [photograph({ scene: "@app=netflix" })], phone: [photograph()], tablet: [photograph()] } }), /names a scene/);
  assert.match(said({ line: "Read more at foldfinch.app" }), /no web address/);
  assert.match(said({ title: "Free for everyone" }), /no price/);
  assert.match(said({ sets: { duo: [photograph()], phone: [photograph()] } }), /needs a photograph for tablet/);
  assert.match(said({ sets: { duo: [photograph({ scene: "detail=1&app=1" })], phone: [photograph()], tablet: [photograph()] } }), /App Store ID 1 is not in the sample/);
  assert.match(said({ sets: { duo: [photograph({ pose: "flat" })], phone: [photograph()], tablet: [photograph()] } }), /folded or open/);
  assert.match(said({ title: "x".repeat(33) }), /title must be 1 to 32/);
  assert.match(said({ points: ["a", "b", "c", "d"] }), /at most 3 points/);
  const callout = (/** @type {object} */ change) => ({ sets: { duo: [photograph({ callouts: [{ box: [0.1, 0.1, 0.5, 0.2], say: "Here", label: "top", ...change }] })], phone: [photograph()], tablet: [photograph()] } });
  assert.equal(said(callout({})), "");
  assert.match(said(callout({ box: [0.6, 0.1, 0.5, 0.2] })), /inside its photograph/);
  assert.match(said(callout({ label: "beside" })), /a point, "top" or "bottom"/);
  assert.match(problems({ looks: ["night"], images: [image(), image()] }, known).join("\n"), /used twice/);
  assert.match(problems({ looks: ["sunset"], images: [image()] }, known).join("\n"), /unknown look/);
});

test("words for the page that do not fit are refused", () => {
  const fields = { ...listing };
  const found = (/** @type {object} */ change) => listingProblems({ ...fields, ...change }).join("\n");
  assert.match(found({ Subtitle: "x".repeat(31) }), /Subtitle must be 1 to 30/);
  assert.match(found({ Keywords: "a".repeat(101) }), /at most 100 bytes/);
  assert.match(found({ Keywords: "fold, unfold" }), /without spaces/);
  assert.match(found({ Keywords: "fold,foldfinch" }), /Foldfinch|name/i);
  assert.match(found({ "Support URL": "foldfinch.app" }), /Support URL/);
});

test("a photograph is found by kind, pose, scene and appearance", () => {
  const taken = [
    { file: "phone-answer.png", kind: "phone", pose: null, scene: "detail=1", appearance: "light" },
    { file: "duo-folded-answer.png", kind: "duo", pose: "folded", scene: "detail=1", appearance: "light" },
    { file: "duo-open-answer.png", kind: "duo", pose: "open", scene: "detail=1", appearance: "light" },
    { file: "tablet-page-answer.png", kind: "tablet", pose: null, scene: "native=0&detail=1", appearance: "light" },
  ];
  const read = readImage(image({ sets: { duo: [photograph({ pose: "open" })], phone: [photograph()], tablet: [photograph()] } }));
  assert.equal(photographOf(taken, "duo", read.sets.duo?.[0] ?? assert.fail())?.file, "duo-open-answer.png");
  assert.equal(photographOf(taken, "phone", read.sets.phone?.[0] ?? assert.fail())?.file, "phone-answer.png");
  assert.equal(photographOf(taken, "tablet", read.sets.tablet?.[0] ?? assert.fail()), null);
  // Taken under the native screens' own name, it is the same photograph; taken of the page, it is not.
  const native = [{ file: "tablet-native-answer.png", kind: "tablet", pose: null, scene: "native=1&detail=1", appearance: "light" }];
  assert.equal(photographOf(native, "tablet", read.sets.tablet?.[0] ?? assert.fail())?.file, "tablet-native-answer.png");
  assert.equal(photographOf(taken, "phone", { ...(read.sets.phone?.[0] ?? assert.fail()), appearance: "dark" }), null);
});

test("a frame keeps the photograph's shape, and a tag sits on the edge of its box", () => {
  const read = readImage(image({ sets: { duo: [photograph({ callouts: [{ box: [0.2, 0.5, 0.4, 0.1], say: "Here", label: "bottom", align: "right" }] })], phone: [photograph()], tablet: [photograph()] } }));
  const item = read.sets.duo?.[0] ?? assert.fail();
  const frame = frameOf("duo", item);
  assert.ok(Math.abs(frame.screen.width / frame.screen.height - 1398 / 2034) < 1e-9);
  assert.ok(Math.abs(frame.width - 0.8 * SETS.duo.width / SETS.duo.scale) < 1e-9);
  const place = calloutOf("duo", item, item.callouts[0]);
  assert.equal(place.tag, true);
  assert.equal(place.label.x, place.box.left + place.box.width);
  assert.equal(place.label.y, place.box.top + place.box.height);
  // What the image says is text, never markup.
  const html = imageHtml({ ...read, title: "<b>x</b>" }, "duo", [null], { look: "night", lockup: null });
  assert.ok(html.includes("&lt;b&gt;x&lt;/b&gt;") && !html.includes("<b>x</b>"));
  assert.match(html, /Not photographed in this run/);
});
