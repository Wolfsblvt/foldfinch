// @ts-check
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { PRESENTATION_WORDS } from "../../../design/direction/reading.js";
import { SIGHTINGS } from "../../plain-answer/src/sightings.js";
import { plateMarkup, seenKind } from "../src/draw.js";

const tokens = readFileSync(new URL("../src/styles/tokens.css", import.meta.url), "utf8");
const KINDS = Object.keys(PRESENTATION_WORDS);

test("the colour code reaches a drawing only: no kind sets the colour of words", () => {
  for (const kind of [...KINDS, "trouble"]) {
    const rule = new RegExp(`\\.k-${kind}[^{]*\\{([^}]*)\\}`).exec(tokens);
    assert.ok(rule, `.k-${kind} has a rule`);
    assert.match(rule[1], /^\s*--kc:/, `.k-${kind} sets only what its drawing is drawn in`);
  }
});

test("turning the colour code off puts every colour of it back to ink", () => {
  const colours = new Set([...tokens.matchAll(/(--k-[a-z-]+):\s*#/g)].map((found) => found[1]));
  assert.ok(colours.size >= 5);
  const off = /\.app\[data-colour="none"\]\s*\{([^}]*)\}/.exec(tokens)?.[1] ?? "";
  for (const colour of colours) assert.match(off, new RegExp(`${colour}:\\s*var\\(--label\\)`), colour);
});

test("every answer has a picture to lead it, and what is filled in is ink, not the colour", () => {
  for (const kind of KINDS) {
    assert.match(plateMarkup(kind, false), /^<rect /, kind);
    const filled = plateMarkup(kind, true);
    assert.doesNotMatch(filled, /fill="currentColor" fill-opacity="\.07"/, `${kind}, tested, is filled in`);
    if (["duo-specific", "fills-display", "letterboxed", "partial"].includes(kind)) assert.match(filled, /fill="var\(--label\)"/, kind);
  }
});

test("what a person saw is drawn as the answer it matches, and as trouble when something is wrong", () => {
  assert.deepEqual(SIGHTINGS.map((sighting) => [sighting.id, seenKind(sighting.id)]), [
    ["bars", "letterboxed"], ["fills", "fills-display"], ["made", "duo-specific"],
    ["stretched", "trouble"], ["cutoff", "trouble"], ["crashes", "trouble"],
  ]);
  // Trouble is not an answer a source can give: it has a colour and a drawing, and no word of its own.
  assert.equal(PRESENTATION_WORDS.trouble, undefined);
});
