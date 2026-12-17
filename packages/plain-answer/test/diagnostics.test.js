// @ts-check
import assert from "node:assert/strict";
import { test } from "node:test";
import { diagnostics, diagnosticsText, stamp } from "../src/diagnostics.js";

const held = { name: "WorksOnDuo", state: /** @type {const} */ ("ok"), records: 1297, updated: "2026-12-09", saved: "2026-12-15T19:10:30Z", checked: "2026-12-15T20:02:00Z", problem: null };
const info = {
  app: "Foldfinch", about: { version: "0.1.0", build: "48" }, device: { system: "iOS 27.1", model: "iPhone18,4" }, sample: false,
  directories: [held], built: { safari: true, share: true }, safariOn: /** @type {const} */ ("off"),
};

test("a moment reads the same everywhere, and a bare date stays a date", () => {
  assert.equal(stamp("2026-12-15T20:10:30+01:00"), "2026-12-15 19:10 UTC");
  assert.equal(stamp("2026-12-09"), "2026-12-09");
  assert.equal(stamp("yesterday"), null);
  assert.equal(stamp(null), null);
});

test("the rows say which build, which system and model, each directory's copy, and the extensions", () => {
  assert.deepEqual(diagnostics(info), [
    { title: "Foldfinch", value: "0.1.0 (48)" },
    { title: "System", value: "iOS 27.1" },
    { title: "Device model", value: "iPhone18,4" },
    { title: "WorksOnDuo", value: "1297 apps, their data is from 2026-12-09, downloaded 2026-12-15 19:10 UTC, last answered 2026-12-15 20:02 UTC. Last check: no problem." },
    { title: "Safari section", value: "In this build. Turned off." },
    { title: "Share Sheet action", value: "In this build. The system doesn't tell an app whether it is on." },
  ]);
});

test("the last check's problem is said in words, and one it does not know is shown as it came", () => {
  const line = (/** @type {object} */ change) => diagnostics({ ...info, directories: [{ ...held, ...change }] })[3].value;
  assert.match(line({ problem: "offline" }), /downloaded 2026-12-15 19:10 UTC.*\. Last check failed: the device was offline\.$/);
  assert.match(line({ problem: "teapot" }), /Last check failed: teapot\.$/);
  assert.equal(line({ state: "failed", records: null, problem: "unreachable" }), "No copy on the device. Last check failed: the directory could not be reached.");
  assert.equal(line({ state: "pending" }), "Not loaded yet.");
});

test("what is not known is said to be not known, never guessed", () => {
  const rows = diagnostics({ ...info, about: null, device: null, built: null, safariOn: "unknown", sample: true });
  assert.equal(rows[0].value, "Not an app build");
  assert.equal(rows[1].value, "Not known");
  assert.equal(rows[2].value, "Not known");
  assert.match(rows[3].value, /The bundled sample\. No directory was asked\.$/);
  assert.equal(rows[4].value, "Not known here.");
  assert.equal(diagnostics({ ...info, safariOn: "unknown" })[4].value, "In this build. The system doesn't say whether it is on.");
  assert.equal(diagnostics({ ...info, safariOn: "on" })[4].value, "In this build. Turned on.");
  assert.equal(diagnostics({ ...info, built: { safari: false, share: false } })[5].value, "Not in this build.");
});

test("the copied text is the rows, one a line, and when it was copied", () => {
  const text = diagnosticsText(diagnostics(info), "2026-12-15T20:05:00Z");
  assert.equal(text.split("\n").length, 7);
  assert.match(text, /^Foldfinch: 0\.1\.0 \(48\)\nSystem: iOS 27\.1\nDevice model: iPhone18,4\n/);
  assert.match(text, /\nCopied 2026-12-15 20:05 UTC$/);
  assert.equal(diagnosticsText([{ title: "A", value: "b" }]), "A: b");
});
