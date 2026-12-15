// @ts-check
import assert from "node:assert/strict";
import { test } from "node:test";
import { PROVIDERS } from "../../compat-core/src/providers/registry.js";
import { REPORT_FORMAT, REPORT_VERSION, report, reportJson, reportLines, reportText } from "../src/report.js";
import { SIGHTINGS, readSeen } from "../src/sightings.js";

const NETFLIX = 363590051;
const kept = { id: "one", appId: NETFLIX, name: "Netflix", developer: "Netflix, Inc.", saw: "bars", note: " Only in\nlandscape ", at: "2026-12-10T12:00:00", system: "iOS 26.2", device: "iPhone18,4" };
const seen = /** @type {import("../src/sightings.js").Seen} */ (readSeen(kept));
const bare = /** @type {import("../src/sightings.js").Seen} */ (readSeen({ id: "x", appId: 5, saw: "crashes", at: "2026-12-10T12:00:00" }));
const client = { name: "Foldfinch", version: "0.1.0", build: "45" };

test("a report has one shape: every field is there, and what is not known is null", () => {
  assert.deepEqual(report(seen, { source: "worksonduo", listing: "https://worksonduo.com/apps/netflix", client }), {
    format: "foldfinch-report",
    version: 1,
    app: { appStoreId: NETFLIX, name: "Netflix", version: null, url: `https://apps.apple.com/app/id${NETFLIX}` },
    seen: { id: "bars", label: "Black bars", text: "stays phone-sized when unfolded, with black bars at the sides", note: "Only in landscape", date: "2026-12-10" },
    device: { model: "iPhone18,4", system: "iOS 26.2" },
    source: { id: "worksonduo", name: "WorksOnDuo", listing: "https://worksonduo.com/apps/netflix", term: { field: "status", value: "letterboxed" } },
    client,
  });
  assert.deepEqual(report(bare), {
    format: REPORT_FORMAT,
    version: REPORT_VERSION,
    app: { appStoreId: 5, name: null, version: null, url: "https://apps.apple.com/app/id5" },
    seen: { id: "crashes", label: "Crashes or freezes", text: "crashes or freezes", note: null, date: "2026-12-10" },
    device: { model: null, system: null },
    source: null,
    client: null,
  });
});

test("the JSON is the report and nothing else, with its fields in one order", () => {
  const made = report(seen, { source: "duokits" });
  assert.deepEqual(JSON.parse(reportJson(made)), made);
  assert.deepEqual(Object.keys(JSON.parse(reportJson(report(bare)))), ["format", "version", "app", "seen", "device", "source", "client"]);
  // A reader sees what was not known: a null is written, never left out.
  assert.match(reportJson(report(bare)), /"model": null/);
  // Nothing of the observation rides along that the format does not name: not its own id, not the developer.
  assert.doesNotMatch(reportJson(made), /"one"|Netflix, Inc/);
});

test("a community gets its own word only where its adapter reads exactly one word as that", () => {
  const term = (/** @type {string} */ source, /** @type {string} */ saw) => report({ ...seen, saw }, { source }).source?.term;
  assert.deepEqual(["bars", "fills", "made"].map((saw) => term("worksonduo", saw)?.value), ["letterboxed", "fullscreen", "optimized"]);
  assert.deepEqual(["bars", "fills", "made"].map((saw) => term("duokits", saw)?.value), ["compatible", "adapted", "built"]);
  // What an owner sees and no directory has a word for keeps the person's words: the field is named, the word is null.
  for (const saw of ["stretched", "cutoff", "crashes"]) {
    assert.deepEqual(term("worksonduo", saw), { field: "status", value: null });
    assert.deepEqual(term("duokits", saw), { field: "tier", value: null });
  }
  // A community with no recorded vocabulary has no term at all.
  for (const source of ["isitduoready", "fitsduo"]) for (const item of SIGHTINGS) assert.equal(term(source, item.id), null);
  // Two of their words read as one thing is no word: the report does not pick between them.
  const twoWords = [{ ...PROVIDERS[0], feed: { .../** @type {any} */ (PROVIDERS[0].feed), words: { field: "status", presentation: { a: "letterboxed", b: "letterboxed" } } } }];
  assert.deepEqual(report(seen, { source: "worksonduo", providers: /** @type {any} */ (twoWords) }).source?.term, { field: "status", value: null });
});

test("every word a report offers a community is one its adapter reads back as the same thing", () => {
  for (const provider of PROVIDERS) {
    for (const item of SIGHTINGS) {
      const term = report({ ...seen, saw: item.id }, { source: provider.id }).source?.term;
      if (!term?.value) continue;
      assert.equal(term.field, provider.feed?.words.field);
      assert.ok(Object.hasOwn(provider.feed?.words.presentation ?? {}, term.value), `${provider.id} has no word ${term.value}`);
    }
  }
});

test("a source that is not known is no source, and a listing is kept only as a web link", () => {
  assert.equal(report(seen, { source: "somewhere-else" }).source, null);
  assert.equal(report(seen, { source: "fitsduo", listing: "javascript:alert(1)" }).source?.listing, null);
  assert.equal(report(seen, { source: "fitsduo", listing: "https://fitsduo.com/apps/netflix" }).source?.listing, "https://fitsduo.com/apps/netflix");
  assert.equal(report(seen, { client: { name: "  " } }).client, null);
  assert.deepEqual(report(seen, { client: { name: "Foldfinch", version: 7 } }).client, { name: "Foldfinch", version: null, build: null });
});

test("the text says what the JSON says, in the person's voice, and leaves out what is not known", () => {
  assert.equal(reportText(seen, { source: "worksonduo", client }), [
    "Netflix on iPhone Duo: stays phone-sized when unfolded, with black bars at the sides.",
    "In the words of WorksOnDuo: status \"letterboxed\".",
    "Note: Only in landscape",
    "Seen on 10 Dec 2026, iOS 26.2 (iPhone18,4).",
    `App Store ID ${NETFLIX}: https://apps.apple.com/app/id${NETFLIX}`,
    "Written with Foldfinch 0.1.0 (45), report format 1.",
  ].join("\n"));
  // No source, no client, nothing known about the device: only what there is.
  assert.equal(reportText(bare), "App Store ID 5 on iPhone Duo: crashes or freezes.\nSeen on 10 Dec 2026.\nApp Store ID 5: https://apps.apple.com/app/id5");
  // A community with no word for it gets no line about its words.
  assert.doesNotMatch(reportText({ ...seen, saw: "cutoff" }, { source: "worksonduo" }), /In the words of/);
  assert.doesNotMatch(reportText(seen, { source: "isitduoready" }), /In the words of/);
  assert.equal(reportLines(report(seen)), reportText(seen));
});

test("the day in a report is the day on the device's clock, without the time", () => {
  assert.equal(report({ ...seen, at: "2026-01-05T12:00:00" }).seen.date, "2026-01-05");
  assert.doesNotMatch(reportJson(report(seen)), /T12|12:00/);
});

// The format's document is what a maintainer reads. Its examples and its table are held to the code,
// so the document cannot describe a report the app does not write.
test("the format's document shows the report the code writes", async () => {
  const { readFileSync } = await import("node:fs");
  const page = readFileSync(new URL("../../../docs/report-format.md", import.meta.url), "utf8").replace(/\r\n/g, "\n");
  const example = /** @type {import("../src/sightings.js").Seen} */ (readSeen({
    id: "example", appId: 6776621908, name: "Petit Planet", saw: "bars", note: "Only when turned sideways.", at: "2026-12-09T12:00:00", system: "iOS 27.1", device: "iPhone18,4",
  }));
  const made = report(example, { source: "worksonduo", listing: "https://worksonduo.com/apps/petit-planet", client });
  assert.equal(page.match(/```json\n([\s\S]*?)\n```/)?.[1], reportJson(made));
  assert.equal(page.match(/```text\n([\s\S]*?)\n```/)?.[1], reportLines(made));
  // Every field of the report has its row, and every one of the six its row with its words.
  const fields = (/** @type {Record<string, any>} */ value, prefix = "") => Object.entries(value)
    .flatMap(([key, inner]) => inner && typeof inner === "object" && key !== "term" ? fields(inner, `${prefix}${key}.`) : [`${prefix}${key}`]);
  for (const field of fields(made)) assert.ok(page.includes(`\`${field}\``), `the document has no row for ${field}`);
  for (const item of SIGHTINGS) {
    assert.ok(page.includes(`| \`${item.id}\` | ${item.word} | ${item.gloss} |`), `the document's list has no ${item.id}`);
    const cell = (/** @type {string} */ source) => {
      const term = report({ ...example, saw: item.id }, { source }).source?.term;
      return term === null ? "none recorded" : term?.value ? `\`${term.value}\`` : "no word";
    };
    assert.ok(page.includes(`| \`${item.id}\` | ${["worksonduo", "duokits", "isitduoready", "fitsduo"].map(cell).join(" | ")} |`), `the document's table of words is wrong for ${item.id}`);
  }
});
