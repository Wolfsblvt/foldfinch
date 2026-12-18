import assert from "node:assert/strict";
import { test } from "node:test";
import { sampleFiles } from "../../../design/direction/specimens.mjs";
import { searchApps } from "../src/library.js";
import { PRESENTATION_WORDS } from "../src/reading.js";
import { PROVIDERS } from "../../compat-core/src/index.js";
import { openLibrary, plainAnswer } from "../src/index.js";
import { SIGHTINGS } from "../src/sightings.js";
import { screenAnswer, screenAppearance, screenData, screenDiagnostics, screenFirstUse, screenGuide, screenLegend, screenLibrary, screenLookup, screenMyReport, screenPick, screenSeen, screenShots, screenPrivacy, screenReport, screenRows, screenSearch, screenSettings, screenSource, screenSources, screenSummary, screenWords } from "../src/screen.js";

const texts = Object.fromEntries(Object.entries(sampleFiles()).map(([id, file]) => [id, JSON.stringify(file)]));
const { library } = openLibrary(texts);
const empty = openLibrary({}).library;
const NETFLIX = 363590051, NOTION = 1232780281, MCDONALDS = 922103212, UNLISTED = 1441312370;
const FEEDS = PROVIDERS.filter((provider) => provider.feed);

test("a list has one row per listed app, in the list's order, and says what each reading rests on", () => {
  const rows = screenRows(library);
  assert.deepEqual(rows.map((row) => row.id), library.listed.map((app) => app.id));
  for (const row of rows) {
    assert.ok(row.kind in PRESENTATION_WORDS, row.name);
    assert.equal(row.tested, library.apps.get(row.id)?.reading.tested);
  }
  const by = new Map(rows.map((row) => [row.id, row]));
  assert.deepEqual([by.get(MCDONALDS)?.kind, by.get(MCDONALDS)?.tested, by.get(MCDONALDS)?.sub], ["letterboxed", true, "Tested on a Duo"]);
  assert.deepEqual([by.get(NOTION)?.kind, by.get(NOTION)?.sub], ["disagree", "2 sources"]);
  assert.deepEqual(screenRows(empty), []);
});

test("the Share Sheet's lookup says which app was shared, or plainly that none was", () => {
  const shown = screenLookup({ urls: ["https://apps.apple.com/de/app/petit-planet/id999999999"] }, { label: "Foldfinch" });
  assert.deepEqual(shown.app, { id: 999999999, storefront: "de", name: "Petit Planet", sub: "App Store ID 999999999" });
  assert.equal(shown.nothing, null);
  assert.equal(shown.from, "Foldfinch shows community data. It is not from Apple.");
  const other = screenLookup({ urls: ["https://example.com/x"] });
  assert.deepEqual([other.app, other.nothing?.foot], [null, "The shared link goes to example.com."]);
  assert.equal(screenLookup(null).nothing?.foot, "No link was shared.");
});

test("in the Share Sheet a report keeps no default site, and says when the link is copied", () => {
  const inApp = screenReport(library, NETFLIX, "tried"), shared = screenReport(library, NETFLIX, "tried", { shared: true });
  assert.ok(inApp.groups.some((group) => group.routes.some((route) => route.makeDefault)));
  assert.ok(shared.groups.every((group) => group.routes.every((route) => route.makeDefault === null)));
  assert.match(shared.note, /^When their form opens,/);
  assert.deepEqual(shared.groups.map((group) => group.routes.map((route) => route.open)), inApp.groups.map((group) => group.routes.map((route) => route.open)));
});

test("the words a drawing is read by are the product's words", () => {
  const words = screenWords();
  assert.equal(words.kinds, PRESENTATION_WORDS);
  assert.deepEqual([words.tested, words.untested], ["tested on a Duo", "not tested on a device"]);
});

test("a name finds rows in the search's own order, and the line above them counts them", () => {
  const found = screenSearch(library, " not ");
  assert.deepEqual(found.ids, searchApps(library.listed, "not").map((app) => app.id));
  assert.equal(found.title, `${found.ids.length} ${found.ids.length === 1 ? "match" : "matches"}`);
  assert.equal(screenSearch(library, "netflix").title, "1 match");
  assert.deepEqual([screenSearch(library, "").title, screenSearch(library, "").ids.length], ["All apps, A to Z", library.listed.length]);
});

test("narrowing keeps to one answer, and a filter with nothing under it is dropped", () => {
  const narrowed = screenSearch(library, "", "letterboxed");
  assert.equal(narrowed.title, "Letterboxed, A to Z");
  assert.ok(narrowed.ids.length > 0);
  for (const id of narrowed.ids) assert.equal(library.apps.get(id)?.reading.kind, "letterboxed");
  assert.deepEqual([screenSearch(library, "", "tested").title, screenSearch(library, "", "tested").ids], ["Tested on a Duo, A to Z", [MCDONALDS]]);
  assert.deepEqual([screenSearch(library, "", "no such answer").filter, screenSearch(library, "", "no such answer").ids.length], [null, library.listed.length]);
});

test("a name that finds nothing says where to go next", () => {
  assert.deepEqual(screenSearch(library, "no app is called this").empty, { line: "Not in the directories. Paste its App Store link to see what owners say.", all: null });
  assert.deepEqual(screenSearch(library, "netflix", "letterboxed").empty, { line: "Nothing by that name under “Letterboxed”.", all: "Search all apps" });
  // With nothing read there is no list to be empty.
  assert.deepEqual([screenSearch(empty, "netflix").empty, screenSearch(empty, "netflix").title], [null, null]);
});

test("an App Store link names exactly one app, listed or not, and nothing is searched", () => {
  const listed = screenSearch(library, `https://apps.apple.com/us/app/netflix/id${NETFLIX}`, "letterboxed");
  assert.deepEqual([listed.title, listed.ids, listed.link?.id, listed.link?.name, listed.link?.named], ["From your link", [], NETFLIX, "Netflix", null]);
  const unlisted = screenSearch(library, `https://apps.apple.com/de/app/targobank-banking/id${UNLISTED}`);
  assert.deepEqual(unlisted.link, { id: UNLISTED, name: "Targobank Banking", named: "Targobank Banking", letter: "T", storefront: "de", sub: `From your link · App Store ID ${UNLISTED}` });
  const bare = screenSearch(library, `https://apps.apple.com/app/id${UNLISTED}`).link;
  // With no name at all the tile has no letter to show, and never the "A" of "App Store ID".
  assert.deepEqual([bare?.name, bare?.letter, screenAnswer(library, UNLISTED).letter], [`App Store ID ${UNLISTED}`, "#", "#"]);
  // Read nothing yet, and a link still names its app.
  assert.equal(screenSearch(empty, `https://apps.apple.com/app/id${UNLISTED}`).link?.id, UNLISTED);
});

test("above the list: how much there is, how little is tested, and only the answers that occur", () => {
  const summary = screenSummary(library, {}, true);
  assert.equal(summary.truth?.apps, `${library.listed.length} apps`);
  assert.equal(summary.truth?.from, " from two directories in this sample. ");
  assert.equal(summary.truth?.tested, "1 tested on a real Duo.");
  assert.equal(screenSummary(library).truth?.from, " from two directories. ");
  assert.deepEqual(summary.filters[0], { id: null, label: "All", count: String(library.listed.length) });
  assert.deepEqual(summary.filters[1], { id: "tested", label: "Tested on a Duo", count: "1" });
  for (const filter of summary.filters.slice(1)) assert.ok(Number(filter.count) > 0, filter.label);
  assert.deepEqual([summary.loading, summary.failed], [null, null]);
});

test("nothing read yet is not no apps: it is still loading, or it could not be loaded", () => {
  const pending = Object.fromEntries(FEEDS.map((provider) => [provider.id, "pending"]));
  const loading = screenSummary(empty, pending);
  assert.deepEqual([loading.total, loading.truth, loading.failed, loading.filters], [0, null, null, []]);
  assert.equal(loading.loading, "Loading WorksOnDuo and DuoKits…");
  const failed = screenSummary(empty, Object.fromEntries(FEEDS.map((provider) => [provider.id, "failed"])));
  assert.deepEqual([failed.loading, failed.failed?.strong], [null, "Couldn't load the directories."]);
  // One read and one on its way: the list is there, and says what is still to come.
  const partial = openLibrary({ worksonduo: texts.worksonduo }).library;
  const still = screenSummary(partial, { duokits: "pending" });
  assert.deepEqual([still.truth?.from, still.truth?.still], [" from one directory. ", "Still loading DuoKits."]);
});

test("an answer says in its parts what the plain answer says in a sentence", () => {
  for (const app of library.listed) {
    const screen = screenAnswer(library, app.id, { label: "Foldfinch" }), plain = plainAnswer(library, app.id);
    assert.deepEqual([screen.name, screen.reading.kind, screen.reading.word, screen.reading.tested, screen.storeUrl],
      [plain.name, plain.kind, plain.word, plain.tested, plain.storeUrl], plain.name);
    // One row per provider, in registry order, whether or not it publishes a file.
    assert.deepEqual(screen.sources.map((source) => source.provider), PROVIDERS.map((provider) => provider.id));
    for (const line of plain.sources) {
      const source = screen.sources.find((item) => item.provider === line.provider);
      assert.deepEqual([source?.meta ?? null, source?.tested, source?.link?.url ?? null], [line.meta, line.tested, line.url], `${plain.name}, ${line.name}`);
      if (source?.state === "stated" && source.kind !== "unrecognized") assert.equal(source.word, line.says);
      if (source?.state === "absent") assert.equal(source.quiet, line.says);
    }
  }
});

test("sources that differ are each shown with who says it, and neither is picked", () => {
  const { reading } = screenAnswer(library, NOTION);
  assert.equal(reading.kind, "disagree");
  assert.deepEqual(reading.sides.map((side) => [side.kind, side.names]), [["duo-specific", "WorksOnDuo"], ["letterboxed", "DuoKits"]]);
  assert.equal(reading.standing?.strong, "Neither tested it on a Duo.");
  assert.match(reading.standing?.foot ?? "", /^WorksOnDuo checked version \S+ on \d+ \w+ \d{4}; DuoKits checked it on \d+ \w+ \d{4}\.$/);
});

test("a reading says whether a Duo was used, and what it rests on when none was", () => {
  const tested = screenAnswer(library, MCDONALDS).reading.standing;
  assert.deepEqual([tested?.tested, tested?.strong, tested?.rest], [true, "Tested on a Duo.", ""]);
  const said = screenAnswer(library, NETFLIX).reading.standing;
  assert.deepEqual([said?.tested, said?.rest], [false, " Going by Apple's showcase."]);
  assert.match(said?.strong ?? "", /^(Not tested on a Duo|No Duo test yet)\.$/);
});

test("an app nobody lists is known by its ID, and nothing known is said without a standing line", () => {
  const answer = screenAnswer(library, UNLISTED, { name: "TARGOBANK Banking", storefront: "de" });
  assert.deepEqual([answer.name, answer.sub, answer.storeUrl], ["TARGOBANK Banking", `App Store ID ${UNLISTED}`, `https://apps.apple.com/de/app/id${UNLISTED}`]);
  assert.deepEqual([answer.reading.state, answer.reading.kind, answer.reading.standing], ["read", "nothing", null]);
  assert.deepEqual(answer.sources.filter((source) => source.state === "absent").map((source) => source.action), FEEDS.map((provider) => ({ label: `Suggest it to ${provider.name}`, does: "missing" })));
  assert.equal(screenAnswer(library, UNLISTED).name, `App Store ID ${UNLISTED}`);
});

test("a file still on its way or not to be had is never read as nothing known", () => {
  const pending = Object.fromEntries(FEEDS.map((provider) => [provider.id, "pending"]));
  const checking = screenAnswer(empty, NETFLIX, { status: pending }).reading;
  assert.deepEqual([checking.state, checking.word, checking.notes], ["checking", "Checking", [{ text: "Checking WorksOnDuo and DuoKits.", busy: true }]]);
  const unreached = screenAnswer(empty, NETFLIX, { status: Object.fromEntries(FEEDS.map((provider) => [provider.id, "failed"])) });
  assert.deepEqual([unreached.reading.state, unreached.reading.word, unreached.reading.again], ["unreached", "Couldn't check", "Try again"]);
  assert.deepEqual(unreached.sources.filter((source) => source.state === "failed").map((source) => source.action?.does), ["retry", "retry"]);
  // One provider read and the other not: its part is named as missing, and only what was read is read.
  const partial = screenAnswer(library, NOTION, { status: { duokits: "failed" } });
  assert.equal(partial.reading.kind, "duo-specific");
  assert.deepEqual(partial.reading.notes, [{ text: "Couldn't reach DuoKits, so their part is missing.", busy: false }]);
  assert.equal(partial.sources.find((source) => source.provider === "duokits")?.state, "failed");
});

test("a link a screen may open is a web address, wherever it came from", () => {
  const poisoned = JSON.parse(texts.worksonduo);
  const record = poisoned.apps.find((/** @type {any} */ app) => JSON.stringify(app).includes(String(NETFLIX)));
  for (const key of Object.keys(record)) if (typeof record[key] === "string" && /^https?:/.test(record[key]) && !record[key].includes("apps.apple.com")) record[key] = "javascript:alert(1)";
  const { library: read } = openLibrary({ ...texts, worksonduo: JSON.stringify(poisoned) });
  const answer = screenAnswer(read, NETFLIX);
  const links = [answer.storeUrl, ...answer.owners.links.map((link) => link.url), ...answer.sources.flatMap((source) => [source.link?.url, ...source.evidence.map((item) => item.url)])];
  for (const link of links) if (link != null) assert.match(link, /^https?:\/\//);
  for (const group of screenReport(read, NETFLIX, "wrong").groups) {
    for (const route of group.routes) for (const link of [route.open.url, route.listing?.url]) if (link != null) assert.match(link, /^https?:\/\//);
  }
});

test("the key shows each drawing once, hollow, and then what solid means", () => {
  const legend = screenLegend(library);
  assert.deepEqual(legend.sections[0].rows.map((row) => [row.kind, row.tested, row.word]),
    ["duo-specific", "fills-display", "mentioned", "letterboxed", "partial", "nothing", "disagree"].map((kind) => [kind, false, PRESENTATION_WORDS[kind].word]));
  assert.deepEqual(legend.sections[1].rows.map((row) => row.tested), [true, false]);
  assert.match(legend.tested, /^Right now 1 of \d+ apps in WorksOnDuo and 0 of \d+ apps in DuoKits were tested on a real Duo\. /);
  assert.equal(screenLegend(empty).tested, "The directories haven't loaded yet.");
});

test("a report goes to a community, the kind asked about first, and the default before the rest", () => {
  const report = screenReport(library, NETFLIX, "wrong", { defaultSite: "fitsduo" });
  assert.equal(report.title, "Report on Netflix");
  assert.deepEqual(report.groups.map((group) => group.intent), ["wrong", "tried"]);
  assert.equal(report.copies, plainAnswer(library, NETFLIX).storeUrl);
  const tried = report.groups[1].routes;
  assert.deepEqual(tried.map((route) => [route.provider, route.badge, route.makeDefault]), [["fitsduo", "Your default", null], ["isitduoready", null, "Make my default"]]);
  assert.equal(tried[0].line, "Opens their form at fitsduo.com.");
  for (const route of report.groups[0].routes) assert.deepEqual([route.line, route.makeDefault], [`Fixes to this listing go to ${route.name}.`, null]);
  // An app no directory lists can be suggested to each, and reported by an owner.
  assert.deepEqual(screenReport(library, UNLISTED, "missing").groups.map((group) => group.intent), ["missing", "tried"]);
  assert.equal(screenReport(library, NETFLIX, /** @type {any} */ ("else")).groups[0].intent, "tried");
});

test("communities list every source once, owners' sites first, and offer them as the default report site", () => {
  const sources = screenSources();
  const listed = sources.groups.flatMap((group) => group.sources.map((source) => source.id));
  assert.deepEqual([...listed].sort(), PROVIDERS.map((provider) => provider.id).sort());
  assert.ok(sources.groups[0].sources.every((source) => PROVIDERS.find((provider) => provider.id === source.id)?.ownerReports));
  assert.equal(sources.site.choices[0].id, null);
  assert.deepEqual(sources.site.choices.slice(1).map((choice) => choice.id), sources.groups[0].sources.map((source) => source.id));
});

test("a source's page counts what was read from it, and says how its words are shown", () => {
  const opened = openLibrary(texts);
  for (const provider of FEEDS) {
    const page = screenSource(opened, provider.id, { sample: true });
    assert.ok(page, provider.id);
    const apps = [...library.apps.values()].filter((app) => app.observations.some((item) => item.provider === provider.id)).length;
    assert.match(page.facts[0].lines[1], new RegExp(`^${apps} apps in this sample\\. `), provider.id);
    assert.ok(page.words && page.words.rows.length > 0, provider.id);
    for (const row of page.words.rows) assert.ok(row.ours.length > 0);
    for (const link of page.reporting.links) assert.match(link.url, /^https?:\/\//);
  }
  const unread = screenSource(openLibrary({}), FEEDS[0].id, { status: { [FEEDS[0].id]: "failed" } });
  assert.deepEqual(unread?.facts[1].lines, ["Not loaded yet."]);
  assert.equal(screenSource(opened, "nobody"), null);
  const reporting = PROVIDERS.find((provider) => !provider.feed);
  if (reporting) assert.equal(screenSource(opened, reporting.id)?.words, null);
});

test("directory data says when each copy was updated and saved, and what is still loading or failed", () => {
  const opened = openLibrary(texts);
  const now = Date.parse("2026-12-17T10:00:00");
  const [first, second] = FEEDS;
  const data = screenData(opened, { saved: { [first.id]: "2026-12-17T09:30:00" }, status: { [second.id]: "pending" }, now });
  assert.deepEqual(data.rows.map((row) => row.id), FEEDS.map((provider) => provider.id));
  assert.match(data.rows[0].line, /downloaded today at 09:30\.$/);
  assert.equal(data.rows[1].line, "Loading…");
  assert.equal(screenData(openLibrary({}), { status: { [first.id]: "failed" } }).rows[0].line, "Couldn't load it. Try again when you're online.");
});

test("settings say which setup parts this build lacks, and open only what has a screen", () => {
  const without = screenSettings({ built: { share: false, safari: false } });
  const rows = [...without.groups.flatMap((group) => group.rows), ...without.about.rows];
  assert.deepEqual(rows.filter((row) => row.opens).map((row) => row.opens), ["siri", "look", "share", "safari", "privacy"]);
  assert.equal(without.groups[2].rows[0].line, "Not in this build yet. See how it will work.");
  const known = screenSettings({ built: { share: true, safari: true }, about: { version: "1.0", build: null } });
  assert.equal(known.groups[2].rows[0].line, "Check an app without leaving the App Store.");
  assert.deepEqual(known.about.rows[0], { title: "Version 1.0", line: "Diagnostics, for when something is off.", opens: "diagnostics" });
});

test("privacy links only a web page, and every guide's step says one thing to do", () => {
  assert.equal(screenPrivacy({ page: "javascript:alert(1)" }).link, null);
  assert.equal(screenPrivacy({ page: "https://example.org/privacy", label: "Example" }).lead.includes("Example has no server"), true);
  for (const which of /** @type {const} */ (["siri", "share", "safari"])) {
    const guide = screenGuide(which, { built: {} });
    assert.ok(guide.sections.length > 0, which);
    for (const section of guide.sections) for (const item of section.items) assert.ok(item.title, which);
  }
  assert.equal(screenGuide("share", { built: { share: true } }).soon, null);
  assert.match(screenGuide("safari", { built: {} }).soon, /you'll turn it on/);
  const store = screenGuide("share", { app: { id: 363590051, name: "Netflix", storefront: "gb" } }).sections[0].items[0].action;
  assert.deepEqual(store, { kind: "store", title: "Open Netflix", url: "https://apps.apple.com/gb/app/id363590051" });
  assert.equal(screenGuide(/** @type {any} */ ("elsewhere")), null);
});

test("appearance names the three icons in order and shows one drawing of each colour", () => {
  const look = screenAppearance();
  assert.deepEqual(look.icons.choices.map((choice) => choice.id), ["night", "gold", "paper"]);
  assert.deepEqual(look.colours.choices.map((choice) => choice.id), ["light", "none"]);
  for (const shown of look.colours.shown) assert.equal(shown.word, PRESENTATION_WORDS[shown.kind].word);
  assert.ok(screenDiagnostics().copy);
});

test("the library lists what the person keeps, A to Z, with counts, filters and Apple's own apart", () => {
  const none = screenLibrary(library, { saved: [] });
  assert.equal(none.apps.empty.title, "No apps here yet");
  assert.deepEqual(none.apps.sections, []);
  assert.equal(none.seen, null);

  const known = { [UNLISTED]: { name: "Zebra Notes", developer: "Apple Inc." }, 1441312371: { name: "A Stranger", developer: "Someone" } };
  const kept = screenLibrary(library, { saved: [NOTION, MCDONALDS, NETFLIX, UNLISTED, 1441312371, NOTION, -4], known });
  assert.equal(kept.apps.truth.count, "5 apps");
  const listed = kept.apps.sections[0].rows.map((row) => row.name);
  assert.deepEqual(listed, [...listed].sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" })));
  assert.equal(kept.apps.sections[0].title, "Your apps, A to Z");
  assert.deepEqual(kept.apps.sections[1], { title: "Apple's own", rows: [kept.apps.sections[1].rows[0]] });
  assert.equal(kept.apps.sections[1].rows[0].name, "Zebra Notes");
  assert.equal(kept.apps.open.title, "No directory has 2 of your apps yet");
  assert.deepEqual(kept.apps.filters.map((chip) => chip.id).slice(0, 1), [null]);
  assert.equal(kept.apps.filters.at(-1).id, "nothing");
  assert.equal(kept.apps.filters.at(-1).count, "2");

  const narrowed = screenLibrary(library, { saved: [NOTION, MCDONALDS, UNLISTED], known, filter: "nothing" });
  assert.equal(narrowed.apps.filter, "nothing");
  assert.equal(narrowed.apps.open, null);
  assert.ok(narrowed.apps.nothing);
  assert.deepEqual(narrowed.apps.sections.flatMap((section) => section.rows.map((row) => row.id)), [UNLISTED]);
  assert.equal(screenLibrary(library, { saved: [NOTION], filter: "letterboxed" }).apps.filter, null);
});

test("while a directory loads, nothing known is not yet a finding, and a row says it is checking", () => {
  const loading = Object.fromEntries(FEEDS.map((provider) => [provider.id, "pending"]));
  const kept = screenLibrary(library, { saved: [UNLISTED], status: loading });
  assert.equal(kept.apps.open, null);
  assert.equal(kept.apps.sections[0].rows[0].state, "Checking");
  const failed = Object.fromEntries(FEEDS.map((provider) => [provider.id, "failed"]));
  assert.equal(screenLibrary(library, { saved: [UNLISTED], status: failed }).apps.sections[0].rows[0].state, "Couldn't check");
  assert.equal(screenLibrary(library, { saved: [MCDONALDS] }).apps.sections[0].rows[0].state, null);
});

test("what the person saw is listed newest first, read like any input, and marks the app's row", () => {
  const seen = [
    { id: "a", appId: NETFLIX, name: "Netflix", developer: null, saw: "bars", note: null, at: "2026-12-01T10:00:00Z", system: "iOS 27.1", device: null },
    { id: "b", appId: UNLISTED, name: "Zebra Notes", developer: null, saw: "made", note: "Two columns", at: "2026-12-10T10:00:00Z", system: null, device: null },
    { id: "c", appId: "not a number", saw: "bars", at: "2026-12-11T10:00:00Z" },
  ];
  const part = screenLibrary(library, { seen, part: "seen" });
  assert.equal(part.apps, null);
  assert.deepEqual(part.seen.rows.map((row) => row.id), ["b", "a"]);
  assert.equal(part.seen.rows[0].name, "Zebra Notes");
  assert.equal(part.seen.rows[0].note, "Two columns");
  assert.match(part.seen.rows[1].line, /^Black bars · /);
  assert.equal(screenLibrary(library, { part: "seen" }).seen.empty.startsWith("Nothing yet."), true);
  assert.equal(screenLibrary(library, { saved: [NETFLIX], seen }).apps.sections[0].rows[0].saw, "You saw: Black bars");
});

test("which app: the directories first, a link names one app, and Apple is asked only when the person asks", () => {
  assert.equal(screenPick(library, "").line, "Type the app's name, or paste its App Store link.");
  const named = screenPick(library, "netflix", { canAsk: true });
  assert.equal(named.section, "In the directories");
  assert.ok(named.rows.some((row) => row.id === NETFLIX));
  assert.ok(named.store?.ask?.startsWith("Look for “netflix”"));
  assert.equal(named.store?.asking, null);
  const link = screenPick(library, `https://apps.apple.com/us/app/zebra-notes/id${UNLISTED}`, { canAsk: true });
  assert.deepEqual([link.section, link.rows[0].id, link.store], ["From your link", UNLISTED, null]);
  assert.equal(screenPick(library, "zzzz", { canAsk: false }).store?.hint, "Not listed? Paste its App Store link.");
  assert.equal(screenPick(library, "zzzz", { canAsk: true, store: { query: "zzzz", apps: null } }).store?.asking, "Asking the App Store");
  const answered = screenPick(library, "zzzz", { canAsk: true, store: { query: "zzzz", apps: [{ id: NETFLIX, name: "Netflix" }, { id: 77, name: "Zzzz Pro", developer: "Z" }] } });
  assert.deepEqual(answered.store?.rows.map((row) => [row.id, row.named]), [[77, "Zzzz Pro"]]);
  assert.match(screenPick(library, "zzzz", { canAsk: true, store: { query: "zzzz", apps: [], failed: true } }).store?.empty ?? "", /^Couldn't ask/);
});

test("what the person saw of one app is theirs, with the words of the sheets that keep it", () => {
  const seen = [{ id: "a", appId: NETFLIX, name: "Netflix", developer: null, saw: "bars", note: "Sideways only", at: "2026-12-01T10:00:00Z", system: "iOS 27.1", device: "iPhone18,4" }];
  const mine = screenSeen(library, NETFLIX, { seen });
  assert.deepEqual(mine.items.map((item) => [item.word, item.edit]), [["Black bars", "Edit note"]]);
  assert.match(mine.items[0].line, / · iOS 27\.1$/);
  assert.equal(mine.add, "Add another");
  assert.deepEqual(mine.sheet.choices.map((choice) => choice.id), SIGHTINGS.map((sighting) => sighting.id));
  const none = screenSeen(library, UNLISTED, { name: "Zebra Notes" });
  assert.equal(none.empty?.title, "Seen it on your Duo?");
  assert.equal(none.sheet.lead, "Zebra Notes, on your Duo, unfolded.");
});

test("your report is written for one community at a time, as text or JSON, and only names web links", () => {
  const seen = [{ id: "a", appId: NETFLIX, name: "Netflix", developer: null, saw: "bars", note: null, at: "2026-12-01T10:00:00Z", system: null, device: null }];
  assert.equal(screenMyReport(library, "nope", { seen }), null);
  const text = screenMyReport(library, "a", { seen });
  assert.ok(text);
  assert.equal(text.source, text.sources[0].id);
  assert.match(text.text, /^Netflix on iPhone Duo: /);
  const other = text.sources.at(-1)?.id ?? "";
  const json = screenMyReport(library, "a", { seen, source: other, form: "json", defaultSite: other });
  assert.equal(json?.source, other);
  assert.equal(JSON.parse(json?.text ?? "{}").app.appStoreId, NETFLIX);
  assert.equal(json?.take.isDefault, "Your default");
  assert.equal(json?.take.makeDefault, null);
  for (const made of [text, json]) assert.ok(made?.take.url === null || /^https:\/\//.test(made?.take.url ?? ""));
});

test("adding from screenshots says every stage, from the steps to what was added", async () => {
  const { EXAMPLE_PICTURES, exampleStoreApps, stepShots, stillToAsk } = await import("../src/shots.js");
  const steps = screenShots(library, null);
  assert.equal(steps.stage, "steps");
  assert.deepEqual(steps.steps?.items.map((item) => item.action), ["settings", null, "choose"]);
  assert.equal(screenShots(library, null, { reading: true }).reading?.title, "Reading your screenshots");
  const made = screenShots(library, null, { show: "made", now: 0 }).asking;
  assert.equal(made?.lead, "254 names from 6 screenshots.");
  assert.deepEqual(made?.rows.map((row) => row.count), ["36", "8", "210"]);
  assert.equal(made?.section, "The App Store · 72 of 210");
  assert.deepEqual(made?.progress.key.map((part) => part.words), ["51 found", "12 to check", "9 not found", "138 waiting"]);
  // The time of day is the app's to write; the words say where it goes.
  assert.deepEqual(made?.progress.time, { words: "About 7 minutes to go, done around {clock}.", at: 7 * 60_000 });
  assert.deepEqual(made?.facts.map((item) => item.title), ["You can leave", "If Foldfinch is closed"]);
  assert.equal(screenShots(library, null, { show: "asking" }).stage, "steps", "nothing is asked without a lookup");
  assert.equal(screenShots(library, { stage: "blank" }).blank?.title, "No app names found");

  let shots = stepShots(library, null, { pictures: EXAMPLE_PICTURES });
  const first = screenShots(library, shots).review;
  assert.equal(first?.waiting?.again, "Try again");
  for (const name of stillToAsk(shots)) shots = stepShots(library, shots, { stored: name, apps: exampleStoreApps(name) });
  const review = screenShots(library, shots).review;
  assert.equal(review?.title, "Found in your screenshots");
  assert.equal(review?.waiting, null);
  assert.ok(review?.unread, "the picture that reads as nothing is said");
  assert.ok(review?.check?.items.some((item) => item.name === "Tally" && item.options.at(-1)?.title === "Leave it out"));
  assert.match(review?.add.label ?? "", /^Add \d+ apps$/);
  const done = screenShots(library, stepShots(library, shots, { add: true }), { saved: [1, 2, 3] }).done;
  assert.match(done?.title ?? "", /^\d+ apps added$/);
  assert.equal(done?.lead, "Your library has 3 apps now.");
  assert.equal(done?.going, null);
});

test("a lookup on its way says how far it is on every screen of it, and the Library offers the way back", async () => {
  const { EXAMPLE_PICTURES, exampleStoreApps, stepShots, stillToAsk } = await import("../src/shots.js");
  let shots = stepShots(library, null, { pictures: EXAMPLE_PICTURES });
  const [first, ...rest] = stillToAsk(shots);
  shots = stepShots(library, shots, { stored: first, apps: exampleStoreApps(first) });
  const review = JSON.stringify(shots);
  const going = { review, running: true, problem: null, retryAt: null };
  const context = (/** @type {object} */ adding) => ({ adding: { ...adding, review: JSON.parse(review) }, now: 0 });

  const asking = screenShots(library, shots, { ...context(going), show: "asking" }).asking;
  assert.equal(asking?.section, `The App Store · 1 of ${rest.length + 1}`);
  assert.equal(asking?.status, "Asking, one name after the other");
  assert.equal(asking?.progress.time?.words, "Under a minute to go.");
  const waiting = screenShots(library, shots, { ...context({ ...going, problem: "wait", retryAt: 90_000 }), show: "asking" }).asking;
  assert.equal(waiting?.status, "Waiting for the App Store");
  assert.deepEqual(waiting?.progress.time, { words: "The App Store asked to wait. Asking again at {clock}.", at: 90_000 });
  assert.equal(screenShots(library, shots, { ...context(going), show: "asking", away: { closed: true } }).asking?.away,
    "Foldfinch was closed while it was asking. It went on from where it stopped, and nothing found was lost.");
  assert.equal(screenShots(library, null, { show: "made", away: { more: 38 } }).asking?.away, "While you were away, 38 more names were looked up.");
  assert.equal(screenShots(library, shots, { ...context(going), away: { more: 0 } }).review?.away, "It kept asking while you were away.");
  assert.equal(screenShots(library, shots, { ...context({ ...going, running: false }), away: { more: 0 } }).review?.away, "It finished while you were away.");

  // What's found so far, while it keeps asking: how far it is comes first, and the names on their way are not "waiting".
  const soFar = screenShots(library, shots, context(going)).review;
  assert.equal(soFar?.going?.title, `Still asking the App Store · 1 of ${rest.length + 1}`);
  assert.equal(soFar?.waiting, null);
  const stopped = screenShots(library, shots, context({ ...going, running: false, problem: "stopped" })).review;
  assert.equal(stopped?.going, null);
  assert.equal(stopped?.waiting?.title, `Not looked up yet · ${rest.length}`);

  // Added while it keeps asking: the rest goes on, and the screen after adding says so.
  const added = screenShots(library, stepShots(library, shots, { add: true }), context(going)).done;
  assert.deepEqual([added?.going?.running, added?.going?.line], [true, "What it finds waits for you, to add too."]);
  const finished = screenShots(library, { stage: "done", added: [] }, context({ ...going, running: false })).done;
  assert.equal(finished?.going?.title, "Done asking the App Store");
  assert.match(finished?.going?.line ?? "", /^(\d+ apps? ready to add|Nothing found to add yet)\.$/);

  const line = screenLibrary(library, { saved: [NETFLIX], ...context(going) }).apps?.going;
  assert.deepEqual(line, { title: "Adding apps from screenshots", line: `Asking the App Store · 1 of ${rest.length + 1}` });
  assert.equal(screenLibrary(library, { saved: [] , ...context(going) }).apps?.going?.title, "Adding apps from screenshots");
  assert.equal(screenLibrary(library, { saved: [NETFLIX] }).apps?.going, null);
});

test("first use offers the ways in, each opening its place, and says pasting a link", () => {
  const { ways } = screenFirstUse({ label: "Foldfinch" });
  assert.deepEqual(ways.map((way) => way.action), [null, "shots", "guide:share", "guide:siri", "guide:safari"]);
  assert.equal(ways[3].line, "“Report an app in Foldfinch”, or the Action button.");
});
