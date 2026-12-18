// @ts-check
/**
 * Holds what the build declares to Apple to what the Swift code does: each target's privacy manifest
 * names the APIs that target uses of the kinds Apple asks a reason for, and no others, and the export
 * compliance answer stays true. There is no Swift toolchain here, so this reads the sources as text.
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

const here = new URL("./", import.meta.url);
/** @param {string} path */
const read = (path) => readFileSync(new URL(path, here), "utf8");

/** Every Swift file under a folder, or the one file named. @param {string} path @returns {string[]} */
function swift(path) {
  if (path.endsWith(".swift")) return [path];
  return readdirSync(new URL(`${path}/`, here), { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".swift"))
    .map((entry) => `${entry.parentPath.replaceAll("\\", "/").split("/products/ios/")[1]}/${entry.name}`);
}

// Each target with the sources project.yml gives it.
const TARGETS = {
  Foldfinch: ["Foldfinch", "Shared"],
  SafariExtension: ["SafariExtension", "Foldfinch/App/FeedStore.swift", "Shared"],
  ShareExtension: ["ShareExtension", "Foldfinch/Answer", "Foldfinch/App/FeedStore.swift", "Shared"],
};

// The API kinds Apple asks a reason for, as its documentation lists them, and how each shows in Swift.
const REQUIRED_REASON = {
  UserDefaults: /\bUserDefaults\b|@AppStorage\b/,
  FileTimestamp: /\.modificationDate\b|\.creationDate\b|contentModificationDate|creationDateKey|fileModificationDate|\b[fl]?stat(at)?\(|getattrlist/,
  SystemBootTime: /systemUptime|mach_absolute_time/,
  DiskSpace: /volume\w*Capacity|systemFreeSize|\.systemSize\b|\bf?statv?fs\(/,
  ActiveKeyboards: /activeInputModes/,
};

// The reasons that are true here: the app's own settings, and the age of files in its own container.
const REASONS = { UserDefaults: ["CA92.1"], FileTimestamp: ["C617.1"] };

/** A target's code without its comments, which may name an API they do not call. @param {string[]} sources */
function code(sources) {
  return sources.flatMap(swift).map((path) => read(path).replace(/\/\/.*$/gm, "")).join("\n");
}

/** @param {string} target */
function manifest(target) {
  const text = read(`${target}/PrivacyInfo.xcprivacy`);
  /** @type {Record<string, string[]>} */ const accessed = {};
  for (const [, kind, reasons] of text.matchAll(/<string>NSPrivacyAccessedAPICategory(\w+)<\/string>\s*<key>NSPrivacyAccessedAPITypeReasons<\/key>\s*<array>([\s\S]*?)<\/array>/g)) {
    accessed[kind] = [...reasons.matchAll(/<string>([^<]+)<\/string>/g)].map(([, reason]) => reason);
  }
  return { text, accessed };
}

for (const [target, sources] of Object.entries(TARGETS)) {
  test(`${target}'s privacy manifest declares the reason-required APIs it uses, and no others`, () => {
    const used = Object.entries(REQUIRED_REASON).filter(([, pattern]) => pattern.test(code(sources))).map(([kind]) => kind).sort();
    const { accessed } = manifest(target);
    assert.deepEqual(Object.keys(accessed).sort(), used);
    for (const kind of used) assert.deepEqual(accessed[kind], /** @type {Record<string, string[]>} */ (REASONS)[kind], `${target}: ${kind}`);
  });

  test(`${target}'s privacy manifest declares no tracking and no collected data`, () => {
    const { text } = manifest(target);
    assert.match(text, /<key>NSPrivacyTracking<\/key>\s*<false\/>/);
    assert.match(text, /<key>NSPrivacyTrackingDomains<\/key>\s*<array\/>/);
    assert.match(text, /<key>NSPrivacyCollectedDataTypes<\/key>\s*<array\/>/);
    // The file is in the bundle only if the project names it as a resource.
    assert.ok(read("project.yml").includes(`- path: ${target}/PrivacyInfo.xcprivacy\n        buildPhase: resources`), "project.yml does not bundle it");
  });
}

test("the extensions keep nothing in settings, so they need no reason for it", () => {
  assert.deepEqual(manifest("SafariExtension").accessed, {});
  assert.deepEqual(manifest("ShareExtension").accessed, {});
});

test("the export compliance answer is true: no cryptography but the system's own for HTTPS", () => {
  assert.match(read("project.yml").replace(/\r\n/g, "\n"), /\n        ITSAppUsesNonExemptEncryption: false\n/);
  const everything = code(["Foldfinch", "SafariExtension", "ShareExtension", "Shared"]);
  assert.doesNotMatch(everything, /import\s+(CryptoKit|CommonCrypto|Security|CryptoTokenKit)\b|\bSecKey|\bCCCrypt|\bSymmetricKey\b/);
  // Every address the Swift code names is HTTPS, so the system's transport security is all there is.
  assert.doesNotMatch(everything, /"http:\/\//);
});
