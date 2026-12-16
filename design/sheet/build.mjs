/**
 * Builds the design direction sheet into one self-contained HTML file.
 *
 *   node design/sheet/build.mjs [output file]
 *
 * The screens are not hand-written. They read the provider specimens through the direction's reading
 * rules, the provider registry and the fixed list of sightings, so every word on a screen is one the
 * product uses. The switches on the page are radio inputs read by CSS; the page runs no script.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadSpecimens } from "../direction/specimens.mjs";
import { readApp, PRESENTATION_WORDS, BASIS_WORDS, deviceLine } from "../direction/reading.js";
import { PROVIDERS } from "../../packages/compat-core/src/index.js";
import { reportText } from "../../packages/plain-answer/src/report.js";
import { SIGHTINGS, readSeenList } from "../../packages/plain-answer/src/sightings.js";
import { battery, bookmarkFill, esc, glyph, marks, plate, sym, tile, wifi } from "./lib.mjs";

const here = dirname(fileURLToPath(import.meta.url));
/** A drawing of the name from the identity's own files, for a light or a dark ground. @param {"wordmark" | "lockup-default"} role @param {"on-light" | "on-dark"} appearance */
const named = (role, appearance) => readFileSync(resolve(here, `../../brand/bundle/foldfinch/assets/${role}/${appearance}.svg`), "utf8").trim();
const output = resolve(process.argv[2] ?? resolve(here, "../../artifacts/design-sheet/index.html"));

/* ---------- data ---------- */

const HUES = ["#6A4BC4", "#B23A62", "#2C9C8C", "#5E9F33", "#9A3FB3", "#D2702A", "#3A78D2", "#BF3D3D", "#2D8C59", "#7B6A3A"];
const hue = (name) => HUES[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % HUES.length];
const byId = new Map();
for (const item of loadSpecimens().observations) byId.set(item.appId, [...(byId.get(item.appId) ?? []), item]);
const APPS = [...byId].map(([id, obs]) => ({ id, name: obs[0].appName, developer: obs[0].developer, obs, reading: readApp(obs), letter: obs[0].appName[0].toUpperCase(), color: hue(obs[0].appName) }))
  .sort((a, b) => a.name.localeCompare(b.name));
const app = (name) => APPS.find((item) => item.name.startsWith(name));
const ABSENT = { id: 1441312370, name: "TARGOBANK Banking", developer: "App Store ID 1441312370", obs: [], reading: readApp([]), letter: "T", color: "#7C8A8F" };
const SEEN = readSeenList([
  { id: "example-1", appId: 6776621908, name: "Petit Planet", saw: "bars", note: "Only when turned sideways.", at: "2026-12-09T18:20:00", system: "iOS 27.1" },
  { id: "example-2", appId: 363590051, name: "Netflix", saw: "fills", at: "2026-12-07T09:05:00", system: "iOS 27.1" },
]);
const NAME = "Foldfinch";
const provider = (id) => PROVIDERS.find((item) => item.id === id);

const KCLS = { "duo-specific": "k-duo", "fills-display": "k-fills", letterboxed: "k-letter", partial: "k-mixed", mentioned: "k-said" };
const word = (kind) => PRESENTATION_WORDS[kind].word;
const gloss = (kind) => PRESENTATION_WORDS[kind].gloss;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const day = (iso) => { const [y, m, d] = iso.slice(0, 10).split("-").map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; };
const basis = (item) => item.deviceTested === true ? "Tested on a Duo" : BASIS_WORDS[item.basis].short;
const count = (test) => APPS.filter(test).length;

/* ---------- parts of a screen ---------- */

const TABS = [["lookup", "search"], ["shortlist", "bookmark"], ["communities", "people"], ["settings", "gear"]];
/** The system's column: its clock, then our toolbar, then our tabs at its foot. */
function sys(tab, tools = []) {
  const buttons = tools.map(([name, on]) => `<div class="tool${on ? " on" : ""}">${name === "bookmark" && on ? bookmarkFill("") : sym(name, "")}</div>`).join("");
  const tabs = TABS.map(([id, icon]) => `<div class="tab${id === tab ? " on" : ""}">${sym(icon, "")}</div>`).join("");
  return `<div class="sys"><div class="clock">9:41</div><div class="stat">${wifi}${battery}</div>${buttons}<div class="tabs">${tabs}</div></div>`;
}
const appTile = (item, big = false) => `<div class="apptile${big ? " big" : ""}" style="background:${item.color}">${esc(item.letter)}</div>`;

function row(item, selected = false) {
  const { kind, tested, lead } = item.reading;
  const tail = kind === "disagree" ? `${item.obs.length} sources` : lead ? basis(lead) : "";
  return `<div class="row${selected ? " sel" : ""}">${appTile(item)}<div><div class="nm">${esc(item.name)}</div>
    <div class="ans ${KCLS[kind] ?? ""}">${glyph(kind, tested)}<b>${word(kind)}</b>${tail ? `<span class="tl">${tail}</span>` : ""}</div></div>${sym("chevron", "chev")}</div>`;
}

const CHIPS = ["duo-specific", "fills-display", "mentioned", "letterboxed", "partial", "disagree", "listed"];
function lookup({ selected = null, query = null, cls = "" } = {}) {
  const shown = query ? APPS.filter((item) => item.name.toLowerCase().startsWith(query)) : APPS;
  const tested = count((item) => item.reading.tested);
  const chips = [`<span class="chip on">All <i>${APPS.length}</i></span>`, `<span class="chip">${glyph("fills-display", true)}Tested on a Duo <i>${tested}</i></span>`,
    ...CHIPS.map((kind) => [kind, count((item) => item.reading.kind === kind)]).filter(([, n]) => n)
      .map(([kind, n]) => `<span class="chip ${KCLS[kind] ?? ""}">${glyph(kind)}${word(kind)} <i>${n}</i></span>`)].join("");
  const field = query
    ? `<div class="search focus">${sym("search")}<span>${esc(query)}</span><span class="caret"></span><span class="x">${sym("close", "")}</span></div>`
    : `<div class="search">${sym("search")}<span>App name or App Store link</span></div>`;
  const head = query
    ? `<div class="sech"><span>${shown.length} apps start with “${esc(query)}”</span></div>`
    : `<p class="lede"><strong>${APPS.length} apps</strong> from two directories in this sample. <strong>${tested} tested on a real Duo.</strong> The rest comes from listings and build data. <a>How to read an answer</a></p>
       <div class="chips">${chips}</div><div class="sech"><span>All apps, A to Z</span></div>`;
  const tail = query ? `<p class="foot" style="margin-top:18px">Not listed? Paste the app's App Store link, and ${NAME} looks it up by its ID.</p>` : "";
  return `<div class="pane ${cls}"><div class="lt">Look Up</div>${field}${head}<div class="rows">${shown.map((item) => row(item, item.id === selected)).join("")}</div>${tail}</div>`;
}

function sources(item) {
  const rows = PROVIDERS.map((source) => {
    const said = item.obs.find((entry) => entry.provider === source.id);
    if (said) {
      const kind = said.presentation === "unknown" ? (said.basis === "none" ? "listed" : "mentioned") : said.presentation;
      return `<div class="g"><div><div class="hl">${esc(source.name)}</div><div class="ans ${KCLS[kind] ?? ""}" style="margin-top:4px">${glyph(kind, said.deviceTested === true)}<b>${word(kind)}</b></div>
        <div class="foot" style="margin-top:3px">${basis(said)} · ${deviceLine(said)} · checked ${day(said.checkedAt)}</div></div>${sym("chevron", "chev")}</div>`;
    }
    const line = source.feed ? "Doesn't list this app." : "Owner reports. Read them on their site.";
    return `<div class="g"><div><div class="hl">${esc(source.name)}</div><div class="sub">${line}</div></div><span class="v lnk">${source.feed ? "Suggest it" : "Search"} ${sym("ext", "chev")}</span></div>`;
  }).join("");
  return `<div class="h3">What each source says</div><div class="group">${rows}</div>`;
}

function seenBlock(item) {
  const mine = SEEN.filter((entry) => entry.appId === item.id);
  if (!mine.length) return `<div class="h3">Seen it on your Duo?</div><p class="sub">Keep what you see. It stays on this iPhone as yours, until you report it yourself.</p><div class="btn soft">${sym("plus")}Add what you see</div>`;
  return `<div class="h3"><span>What you saw</span></div><div class="group">${mine.map((entry) => `<div class="g"><div><div class="hl">${yours()} ${SIGHTINGS.find((s) => s.id === entry.saw).word}</div>
    <div class="sub">“${esc(entry.note ?? "")}” · ${day(entry.at)}</div></div><span class="btn gold sm">Report it</span></div>`).join("")}</div>`;
}
const yours = () => `<span class="yours">${marks("mono")}Yours</span>`;

/** The answer: the picture first, at the display's proportions, then the word, what it rests on, and what to do. */
function answer(item, { cls = "", cut = "" } = {}) {
  const { kind, tested, lead, sides } = item.reading;
  let pic, standing;
  if (kind === "disagree") {
    pic = `<div class="pair">${sides.map((side) => `<figure class="${KCLS[side.kind] ?? ""}"><div class="pic">${plate(side.kind, false)}</div>
      <figcaption><b>${word(side.kind)}</b>${side.observations.map((entry) => `${provider(entry.provider).name} · ${basis(entry)}`).join("<br>")}</figcaption></figure>`).join("")}</div>`;
    standing = `<strong>No Duo test yet.</strong> No side is picked. Each one is shown with its source.`;
  } else {
    pic = `<div class="pic">${plate(kind, tested, item)}</div>`;
    standing = kind === "nothing" ? `<strong>That is not a no.</strong> It means nobody has written it down yet.`
      : `<strong>${deviceLine(lead)}.</strong> ${tested ? "Someone ran it on a Duo." : BASIS_WORDS[lead.basis].phrase}`;
  }
  const meta = lead ? `<div class="foot" style="margin-top:3px">${provider(lead.provider).name} · checked ${day(lead.checkedAt)}${lead.appVersion ? ` · version ${esc(lead.appVersion)}` : ""}</div>` : "";
  const owners = `<div class="h3">What owners say</div><p class="sub">Duo owners post how apps run on these sites. ${NAME} can't show their reports yet, so have a look there.</p>
    <div class="group">${PROVIDERS.filter((source) => source.ownerReports).map((source) => `<div class="g"><div><div class="hl">${esc(source.name)}</div><div class="sub">Search for “${esc(item.name)}”</div></div>${sym("ext", "chev")}</div>`).join("")}</div>`;
  const body = cut === "sources" ? `${sources(item)}${seenBlock(item)}` : `${owners}${sources(item)}${seenBlock(item)}`;
  return `<div class="pane ${cls}"><div class="apphead">${appTile(item, true)}<div><div class="t2 nm">${esc(item.name)}</div><div class="dv">${esc(item.developer)}</div></div></div>
    <div class="plate ${KCLS[kind] ?? ""}">${pic}<div class="t1">${word(kind)}</div><p class="sub">${gloss(kind)}</p>
      <div class="stand"><span class="ring${tested ? " full" : ""}"></span><div><div>${standing}</div>${meta}</div></div></div>
    <div class="btn gold">${sym("flag")}${kind === "nothing" ? "Be the first to report it" : "Report how it runs"}</div>${body}</div>`;
}

/** The three sightings that are also answers reuse the answer's drawing; the rest share the trouble mark. */
const SEEN_PICS = { bars: "letterboxed", fills: "fills-display", made: "duo-specific" };

function shortlist({ selected = null, cls = "" } = {}) {
  const saved = [app("Petit"), app("Netflix"), app("Notion")];
  const seen = SEEN.map((entry) => { const item = APPS.find((candidate) => candidate.id === entry.appId); return `<div class="row">${appTile(item)}<div><div class="nm">${esc(entry.name)}</div>
    <div class="ans ${KCLS[SEEN_PICS[entry.saw]] ?? "k-bad"}">${yours()}${glyph(SEEN_PICS[entry.saw] ?? "trouble")}<b>${SIGHTINGS.find((s) => s.id === entry.saw).word}</b><span class="tl">${entry.note ? esc(entry.note) : day(entry.at)}</span></div></div>${sym("chevron", "chev")}</div>`; }).join("");
  return `<div class="pane ${cls}"><div class="lt">Shortlist</div><p class="sub" style="margin-top:6px">Kept on this iPhone.</p>
    <div class="sech"><span>Saved</span></div><div class="rows">${saved.map((item) => row(item, item.id === selected)).join("")}</div>
    <div class="h3"><span>What I've seen</span><span class="tool" style="width:36px;height:36px">${sym("plus", "ic")}</span></div><div class="rows">${seen}</div>
    <p class="foot" style="margin-top:12px">Your own, not a directory's. Open one to report it or remove it.</p></div>`;
}

function seenSheet(item) {
  const options = SIGHTINGS.map((s, i) => `<div class="opt ${KCLS[SEEN_PICS[s.id]] ?? "k-bad"}">${glyph(SEEN_PICS[s.id] ?? "trouble")}<div><div class="hl">${s.word}</div><div class="sub">${s.gloss}</div></div>${i === 0 ? sym("check", "check") : ""}</div>`).join("");
  return `<div class="scrim"></div><div class="sheet"><div class="grab"></div><div class="sheethead"><div><div class="t2">What do you see?</div><div class="sub">${esc(item.name)}, unfolded</div></div><div class="xbtn">${sym("close", "")}</div></div>
    <div style="margin-top:8px">${options}</div><div class="field">Add a note</div><p class="foot" style="margin-top:10px">Kept on this iPhone as yours. Nothing is sent.</p><div class="btn gold">Keep it</div></div>`;
}

function reportSheet(item) {
  const text = reportText(SEEN[0]);
  const routes = PROVIDERS.filter((source) => source.ownerReports).map((source, i) => `<div class="g"><div><div class="hl">${esc(source.name)}</div><div class="sub">${i === 0 ? "Your default" : "Owner reports"}</div></div>
    <span class="btn ${i === 0 ? "gold" : "soft"} sm">${sym("copy")}Copy and open</span></div>`).join("");
  return `<div class="scrim"></div><div class="sheet"><div class="grab"></div><div class="sheethead"><div class="t2">Report on ${esc(item.name)}</div><div class="xbtn">${sym("close", "")}</div></div>
    <p class="sub" style="margin-top:4px">Reports go to the communities, on their own sites.</p><div class="quote">${esc(text)}</div>
    <div class="group" style="background:var(--fill)">${routes}</div><p class="foot" style="margin-top:12px">Your report is copied, so you can paste it into their form. Nothing is sent for you.</p>
    <div class="sech" style="margin-top:16px"><span>Something else</span></div><div class="group" style="background:var(--fill)"><div class="g"><div class="hl">The answer here is wrong</div>${sym("chevron", "chev")}</div></div></div>`;
}

function communities({ selected = null, cls = "" } = {}) {
  const group = (title, owners) => `<div class="sech"><span>${title}</span></div><div class="rows">${PROVIDERS.filter((source) => source.ownerReports === owners).map((source) => `<div class="row${source.id === selected ? " sel" : ""}" style="min-height:76px;padding-block:9px">
    <div class="mono" style="width:44px;height:44px">${esc(source.name[0])}</div><div><div class="hl">${esc(source.name)}</div><div class="sub host">${esc(new URL(source.homepage).host)}</div><div class="sub">${esc(source.collects)}</div></div>${sym("chevron", "chev")}</div>`).join("")}</div>`;
  return `<div class="pane ${cls}"><div class="lt">Communities</div><p class="sub" style="margin-top:6px">Everything here comes from these communities, and your reports go to them.</p>
    ${group("Where Duo owners report", true)}${group(`Directories ${NAME} uses`, false)}
    <div class="sech"><span>My default report site</span></div><div class="group"><div class="g"><div><div class="hl">Is it Duo-ready?</div><div class="sub">A fix to a listing always goes to the directory that has it.</div></div><span class="v">Change ${sym("chevron", "chev")}</span></div></div></div>`;
}

function community(id, cls = "") {
  const source = provider(id);
  const about = source.feed
    ? `<div class="g"><div><div class="hl">What ${NAME} reads</div><div class="sub">Their public app list. Updated 9 Dec 2026, downloaded today.</div></div></div>
       <div class="g"><div><div class="hl">Tested on a Duo</div><div class="sub">${count((item) => item.obs.some((entry) => entry.provider === id && entry.deviceTested === true))} of the ${count((item) => item.obs.some((entry) => entry.provider === id))} apps in this sample. The rest comes from listings, developers and build data.</div></div></div>
       <div class="g"><div><div class="hl">Licence and credit</div><div class="sub">${esc(source.feed.attribution)}</div></div></div>`
    : `<div class="g"><div><div class="hl">Links only, for now</div><div class="sub">They publish nothing ${NAME} can read, so their reports can't be shown here yet. You can read them on their site.</div></div></div>`;
  return `<div class="pane ${cls}"><div class="apphead"><div class="mono" style="width:62px;height:62px;border-radius:16px;font-size:26px">${esc(source.name[0])}</div><div><div class="t2">${esc(source.name)}</div><div class="dv">${source.ownerReports ? "Owner reports" : "Directory"}</div></div></div>
    <p style="margin-top:16px">${esc(source.collects)}</p>
    <div class="btn gold">${sym("flag")}${source.ownerReports ? "Report there" : "Suggest a change"}</div><div class="btn soft" style="margin-top:10px">Visit ${esc(source.homepage.replace(/^https:\/\/|\/$/g, ""))} ${sym("ext")}</div>
    <div class="group" style="margin-top:22px">${about}</div>
    <p class="foot" style="margin-top:14px">${NAME} is not affiliated with ${esc(source.name)}. Their data stays theirs, under their licence.</p></div>`;
}

function settings({ selected = null, cls = "" } = {}) {
  const line = (id, title, sub, right = sym("chevron", "chev")) => `<div class="g${id === selected ? " on" : ""}"><div><div class="hl">${title}</div><div class="sub">${sub}</div></div>${right}</div>`;
  return `<div class="pane ${cls}"><div class="lt">Settings</div>
    <div class="sech"><span>From anywhere</span></div><div class="group">${line("siri", "Siri and Shortcuts", "Check an app, or keep what you see, without opening the app.")}</div>
    <div class="sech"><span>Look</span></div><div class="group">${line("look", "Appearance", "App icon and answer colours.")}</div>
    <div class="sech"><span>In the App Store and Safari</span></div><div class="group">${line("share", "Share Sheet", "Check an app without leaving the App Store.")}${line("safari", "Safari", "For App Store pages in Safari, on an iPad. Does nothing on the Duo by default.")}</div>
    <div class="sech"><span>My default report site</span></div><div class="group">${line("site", "Is it Duo-ready?", "Owner reports")}</div>
    <div class="sech"><span>Directory data</span></div><div class="group">${line("d1", "WorksOnDuo", "Updated 9 Dec 2026, downloaded today.", "")}${line("d2", "DuoKits", "Updated 9 Dec 2026, downloaded today.", "")}</div>
    <div class="btn soft" style="margin-top:10px">${sym("refresh")}Check for newer data</div>
    <div class="sech"><span>About</span></div><div class="aboutname"><span class="d">${named("lockup-default", "on-light")}</span><span class="n">${named("lockup-default", "on-dark")}</span></div><div class="group">${line("version", "Version 0.1.0 (57)", "Diagnostics, for when something is off.")}${line("private", "Private", "What you look up is never sent to us. No server, no analytics.")}${line("free", "Free, for good", "No paid features, no ads, no account.", "")}</div></div>`;
}

function appearance(cls = "") {
  const icon = (kind, name) => `<figure>${tile(kind)}${name}<div class="mk"><span class="tl-${kind}">${sym("check", "check")}</span></div></figure>`;
  const colour = (id, title, sub) => `<div class="g"><div><div class="hl">${title}</div><div class="sub">${sub}</div></div><span class="ac-${id}">${sym("check", "check")}</span></div>`;
  return `<div class="pane ${cls}"><div class="lt">Appearance</div>
    <div class="sech"><span>App icon</span></div><div class="icons">${icon("night", "Night")}${icon("gold", "Gold")}${icon("paper", "Paper")}</div>
    <p class="foot" style="margin-top:10px">Night is the one ${NAME} comes with. iOS confirms a change once.</p>
    <div class="sech"><span>Answer colours</span></div><div class="group">${colour("tint", "Light", "The drawing takes a colour. Words stay in ink.")}${colour("ink", "None", "Drawings and words in ink.")}</div>
    <p class="foot" style="margin-top:10px">Colour is extra. The drawing and the word always say it too.</p></div>`;
}

function shareGuide(cls = "") {
  const step = (n, title, sub) => `<div class="g lead"><span class="mono" style="border-radius:50%;width:30px;height:30px;font-size:14px">${n}</span><div><div class="hl">${title}</div>${sub ? `<div class="sub">${sub}</div>` : ""}</div></div>`;
  return `<div class="pane ${cls}"><div class="lt">Share Sheet</div><p class="sub" style="margin-top:6px">Check an app without leaving the App Store. There is nothing to switch on.</p>
    <div class="group" style="margin-top:18px">${step(1, "Open an app's page in the App Store", "")}${step(2, "Tap Share", "It's beside the app's name.")}${step(3, "Choose Check Duo compatibility", `The answer opens over the store. Done, or a swipe down, takes you back.`)}</div>
    <div class="btn gold">Try it on an App Store page</div>
    <p class="foot" style="margin-top:14px">Not in the list? Scroll the row of actions to the end, tap Edit Actions and add it.</p></div>`;
}

/** The Share Sheet lookup: our view inside the system's sheet, over a stand-in for the App Store. */
function shareLookup(item) {
  const { kind, tested, lead } = item.reading;
  return `<div class="store"><div class="lab">App Store · stand-in</div><div class="bar" style="width:62%"></div><div class="bar" style="width:38%"></div><div class="bar" style="width:80%;height:120px;border-radius:20px"></div></div>
    <div class="sys"><div class="clock">9:41</div><div class="stat">${wifi}${battery}</div></div><div class="scrim"></div><div class="sheet" style="top:54px;overflow:hidden"><div class="grab"></div>
    <div class="sheethead"><div class="hl" style="display:flex;align-items:center;gap:8px"><span style="width:26px;height:26px;display:block">${tile("pick")}</span>Check Duo compatibility</div><span class="lnk">Done</span></div>
    <div class="apphead" style="margin-top:16px;grid-template-columns:44px minmax(0,1fr)">${appTile(item)}<div><div class="hl nm">${esc(item.name)}</div><div class="dv">${esc(item.developer)}</div></div></div>
    <div class="plate ${KCLS[kind] ?? ""}" style="background:var(--fill);margin-top:14px;padding:18px"><div class="pic" style="width:200px">${plate(kind, tested, item)}</div><div class="t2" style="margin-top:14px">${word(kind)}</div><p class="sub" style="color:var(--ink)">${gloss(kind)}</p>
      <div class="stand"><span class="ring${tested ? " full" : ""}"></span><div><div class="sub" style="color:var(--ink)"><strong>${deviceLine(lead)}.</strong> ${BASIS_WORDS[lead.basis].phrase}</div></div></div></div>
    <div class="btn gold">${sym("flag")}Report how it runs</div>
    <div class="group" style="background:var(--fill);margin-top:14px">${PROVIDERS.map((source) => `<div class="g"><div class="hl">${esc(source.name)}</div><span class="v">${item.obs.some((entry) => entry.provider === source.id) ? word(kind) : source.feed ? "Not listed" : "Search"} ${sym("ext", "chev")}</span></div>`).join("")}</div></div>`;
}

/* ---------- frames ---------- */

const dev = (kind, inner, cls = "") => `<div class="dev ${kind === "u" ? "unf" : "fold"} ${cls}" style="--w:${kind === "u" ? 951 : 466};--h:${kind === "u" ? 669 : 678}">${inner}${kind === "u" ? `<div class="hinge"></div>` : ""}</div>`;
const shot = (kind, inner, caption, cls = "") => `<figure class="shot"><div class="stage ${kind}">${dev(kind, inner, cls)}</div><figcaption>${caption}</figcaption></figure>`;
const ANSWER_TOOLS = [["back"], ["bookmark", true], ["share"], ["flag"]];
const OPEN_TOOLS = [["bookmark", true], ["share"], ["flag"]];

const petit = app("Petit"), mcd = app("McDonald"), notion = app("Notion");
const screens = {
  day: shot("f", answer(petit) + sys("lookup", ANSWER_TOOLS), `<b>Day.</b> Ink on a cool light ground. Gold is the one main action.`),
  night: shot("f", answer(petit) + sys("lookup", ANSWER_TOOLS), `<b>Night.</b> The same answer on the mark's own teal. Here the tint turns gold.`, "force-dark"),
  lookup: shot("f", lookup() + sys("lookup"), `<b>Look Up, folded.</b> A plain list on the ground, no cards. Every row carries the same small drawing as its answer.`),
  answer: shot("f", answer(petit) + sys("lookup", ANSWER_TOOLS), `<b>The answer, folded.</b> The picture leads, drawn at the display's true proportions, so the bars are as wide as they are. Hollow, because nobody tested it.`),
  open: shot("u", lookup({ selected: mcd.id, cls: "lead" }) + answer(mcd, { cls: "trail" }) + sys("lookup", OPEN_TOOLS), `<b>Unfolded.</b> The list arrives on the leading half; the answer keeps its place and size. This is the one app in the sample that someone ran on a Duo, so its drawing is solid.`),
  search: shot("f", lookup({ query: "do" }) + sys("lookup"), `<b>Search.</b> Matches as you type, names that start with it first. One focus ring, in the tint.`),
  disagree: shot("f", answer(notion, { cut: "sources" }) + sys("lookup", ANSWER_TOOLS), `<b>Sources disagree.</b> Both drawings, side by side, each under its source, and neither is picked.`),
  nothing: shot("u", lookup({ query: "do", cls: "lead" }) + answer(ABSENT, { cls: "trail" }) + sys("lookup", OPEN_TOOLS), `<b>Nothing known yet.</b> A pasted link for an app no directory lists. An empty, dashed display, and a sentence that says this is not a no.`),
  shortlist: shot("f", shortlist() + sys("shortlist"), `<b>Shortlist and “What I've seen”.</b> Your own observations carry the finch and the word Yours. Gold never marks a directory's statement.`),
  seen: shot("f", answer(petit) + seenSheet(petit) + sys("lookup", ANSWER_TOOLS), `<b>“What do you see?”</b> One question, the six fixed choices, room for a note. The first three reuse the answer drawings; the last three share one mark, the only place red appears.`),
  report: shot("u", shortlist({ selected: petit.id, cls: "lead" }) + answer(petit, { cls: "trail" }) + reportSheet(petit) + sys("shortlist", OPEN_TOOLS), `<b>Reporting what you saw.</b> The sheet stays on the trailing half. It shows the text it copied, then the communities to take it to.`),
  communities: shot("f", communities() + sys("communities"), `<b>Communities, folded.</b> The places owners report come first.`),
  community: shot("u", communities({ selected: "isitduoready", cls: "lead" }) + community("isitduoready", "trail") + sys("communities"), `<b>A community, unfolded.</b> What it collects, how to report there, and what ${NAME} can and can't show from it.`),
  settings: shot("f", settings() + sys("settings"), `<b>Settings, folded.</b> Grouped rows on the ground, the system's shape for settings.`),
  look: shot("u", settings({ selected: "look", cls: "lead" }) + appearance("trail") + sys("settings"), `<b>Appearance.</b> Three icons to choose from, Night by default, and the colour code on or off. Both follow the switches at the top of this page.`),
  setup: shot("u", settings({ selected: "share", cls: "lead" }) + shareGuide("trail") + sys("settings"), `<b>Settings, unfolded.</b> A setup screen opens beside the list.`),
  share: shot("f", shareLookup(petit), `<b>The Share Sheet lookup, folded.</b> The same picture, word and standing line, inside the system's sheet over the App Store.`),
  shareOpen: shot("u", shareLookup(petit), `<b>Unfolded.</b> Where the system puts this sheet on the open display has not been seen on a device; the trailing half is a guess.`),
};

/* ---------- the page ---------- */

const seg = (name, label, options, on = 0) => `<div class="seg"><span>${label}</span><div>${options.map(([id, text], i) => `<input type="radio" name="${name}" id="${id}"${i === on ? " checked" : ""}><label for="${id}">${text}</label>`).join("")}</div></div>`;
const controls = `<div class="ctl"><div class="wrap">
  ${seg("m", "Pose", [["m-b", "Perched"], ["m-c", "Wing up"]])}
  ${seg("t", "Tile", [["t-night", "Night"], ["t-gold", "Gold"], ["t-paper", "Paper"]])}
  ${seg("th", "Screens", [["th-light", "Light"], ["th-dark", "Dark"]])}
  ${seg("g", "Light ground", [["g-day", "Day"], ["g-paper", "Paper"]])}
  ${seg("a", "Answer colours", [["a-tint", "Light"], ["a-ink", "None"]])}
</div></div>`;

const candidate = (id, name, text) => `<div class="card cand">${tile("night", null, id)}<h4>${name}</h4><p>${text}</p></div>`;
const sizes = [120, 60, 40, 29, 20].map((px) => `<figure><div style="width:${px}px">${tile("pick")}</div>${px}</figure>`).join("");
const wall = (cls) => `<div class="wall ${cls}">${[0, 1].map(() => `<div class="ph"></div>`).join("")}<figure>${tile("pick")}Foldfinch</figure>${[0, 1, 2].map(() => `<div class="ph"></div>`).join("")}</div>`;
const swatch = (name, hex, role, fg) => `<div class="sw" style="background:${hex};color:${fg}"><b>${name}</b><code>${hex}</code><span>${role}</span></div>`;
const drawing = (kind, tested, title, text) => `<figure class="${KCLS[kind] ?? ""}">${plate(kind, tested)}<figcaption><b>${title}</b>${text}</figcaption></figure>`;

const page = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>Foldfinch · design direction sheet</title>
<style>${readFileSync(resolve(here, "sheet.css"), "utf8")}</style></head>
<body>
<header class="top"><div class="wrap"><div>
  <h1>Foldfinch, <em>the direction</em></h1>
  <p>One sheet for the app's icon and identity and for its own screens as a native app, folded and unfolded. Wolf's choices are written in at the end, with what is left for the builders. The switches under this header change every drawing on the page, so a choice can be seen everywhere it lands.</p>
  <div class="state"><span class="pill gold">Eleven choices made</span><span class="pill">A direction, not the implementation</span><span class="pill">15 Dec 2026</span></div>
</div><div class="bird">${marks("gold")}</div></div></header>
${controls}

<section id="identity"><div class="wrap">
  <h2>A gold finch, folded from one sheet</h2>
  <p class="intro">Wolf's words for it: “the stylized icon we could make out of it in yellow-gold-ish.” The finch is cut from straight folds, six planes in four golds. It has two poses: perched for the icon, wing up for the moment something moves.</p>
  <div class="idhero"><div class="big">${tile("pick")}</div><div>
    <div class="lockup">${named("lockup-default", "on-light")}<span>Compatibility for iPhone Duo</span></div>
    <div class="sizes">${sizes}</div>
    <p class="note" style="margin-top:14px">Sizes in points, down to the 20 a Settings row gives it.</p>
  </div></div>

  <h3>The name</h3>
  <p>Drawn in Bricolage Grotesque, the typeface Wolf chose for it: the display cut, at weight 700. Its notched joints read as creases beside a folded bird. Only the name is in this face. Every other word, in the app and on the website, stays in the system's.</p>
  <div class="names">
    <div class="n-day"><div class="l">${named("lockup-default", "on-light")}</div><div class="w">${named("wordmark", "on-light")}</div><div class="s">${named("lockup-default", "on-light")}</div></div>
    <div class="n-night"><div class="l">${named("lockup-default", "on-dark")}</div><div class="w">${named("wordmark", "on-dark")}</div><div class="s">${named("lockup-default", "on-dark")}</div></div>
  </div>
  <p class="note">On Paper and on Deep night: the finch beside the name, the name on its own, and the lockup at the size of a page's corner. The letters are outlines in the identity's own files, so nothing is installed or fetched to show them.</p>

  <h3>Two poses</h3>
  <div class="cols c2" style="max-width:820px">
    ${candidate("b", `Perched <span class="pick">the icon</span>`, "A stout finch at rest: thick beak, round head, one long diagonal from crown to tail. Six planes, so it holds at 20 points and splits cleanly into glass layers.")}
    ${candidate("c", `Wing up <span class="pick">the second pose</span>`, "The same finch with its wing lifting, the way the display opens. For motion and empty states, so the icon rests and the app moves.")}
  </div>
  <p class="note">A third candidate, a bird in flight, was set aside.</p>

  <h3>The tile</h3>
  <p>The same bird on three grounds. Night is the icon ${NAME} comes with; the other two can be picked in Settings. Use the <strong>Tile</strong> switch to carry one through the page.</p>
  <div class="cols c3">
    <div class="card cand">${tile("night")}<h4>Night <span class="pick">the default</span></h4><p>Deep teal. The gold glows, the bird stays gold, and the icon needs no second version for the dark Home Screen.</p></div>
    <div class="card cand">${tile("gold")}<h4>Gold</h4><p>The tile is the gold and the bird turns to ink with a paper wing. Loud and rare on a Home Screen, but the finch stops being gold, and it comes close to a magpie.</p></div>
    <div class="card cand">${tile("paper")}<h4>Paper</h4><p>Warm and quiet. The pale wing and head lose their edge against it; better as the store and website ground than as the icon.</p></div>
  </div>

  <h3>On a Home Screen</h3>
  <div class="home">${wall("w-l")}${wall("w-d")}</div>
  <p class="note">Grey tiles stand in for other apps, so nobody else's icon is drawn here.</p>

  <h3>The system's four looks</h3>
  <div class="wall w-d" style="grid-template-columns:repeat(4,minmax(0,1fr));margin-top:22px;max-width:640px">
    <figure>${tile("pick")}Default</figure><figure>${tile("dark")}Dark</figure><figure>${tile("tint")}Tinted</figure><figure>${tile("clear")}Clear</figure>
  </div>
  <p class="note">Approximations drawn in a browser. The real ones come out of Icon Composer from three layers: ground, bird, wing. The flat planes are what the system's glass needs: no gradients or shadows of our own. Three icons to choose from means three of these sets.</p>
</div></section>

<section id="world"><div class="wrap">
  <h2>Gold is Foldfinch. It is never a verdict.</h2>
  <p class="intro">The app must not look as if it rates apps. So gold does one job: it means Foldfinch itself, something that is <strong>yours</strong>, or the one main action. What an answer says is carried by its drawing and its word. A light colour sits in the drawing's lines, as below.</p>
  <div class="swatches">
    ${swatch("Night", "#152C34", "Ink on light. The ground at night.", "#FFF9E9")}
    ${swatch("Deep night", "#0C1B20", "The dark ground behind surfaces.", "#FFF9E9")}
    ${swatch("Finch gold", "#FFC32A", "The main action, Yours, the tint at night. 9.4 to 1 on Night.", "#152C34")}
    ${swatch("Day", "#F2F5F4", "The light ground. Cool, so the gold stays clean.", "#152C34")}
    ${swatch("Paper", "#FFF9E9", "Store, website and print ground. Text on night.", "#152C34")}
    ${swatch("Teal ink", "#0A5A6C", "Links and selection in light. 7.6 to 1 on white.", "#FFFFFF")}
  </div>
  <p class="note">Gold on a light ground is 1.5 to 1, so gold never carries text or a thin line in light. That is why the tint is teal by day and gold by night. Type is San Francisco at the system's text styles and Dynamic Type; this page shows your own system face in its place.</p>

  <h3>The drawings</h3>
  <p>One drawing per kind of answer: the unfolded display with its hinge, at 951 by 669, and how the app sits on it. <strong>Solid only when a source says someone ran it on a Duo.</strong> The <strong>Answer colours</strong> switch turns the light colour code on and off.</p>
  <div class="draw">
    ${drawing("duo-specific", false, "Designed for Duo", "Two panes that meet at the hinge.")}
    ${drawing("fills-display", false, "Fills the display", "One layout across the whole display.")}
    ${drawing("letterboxed", false, "Letterboxed", "Phone-sized, with the bars at their real width.")}
    ${drawing("partial", false, "Mixed", "One half settled, the other not.")}
    ${drawing("letterboxed", true, "Letterboxed, tested", "The same drawing, solid: someone ran it.")}
    ${drawing("mentioned", false, "Support mentioned", "Said to work, with no word on how it looks.")}
    ${drawing("listed", false, "Listed, no details", "In a directory, nothing filled in.")}
    ${drawing("nothing", false, "Nothing known yet", "An empty display, which is different from a no.")}
  </div>

  <h3>A light colour code</h3>
  <p>Wolf's idea: colours people already know, used lightly. Only the lines of the drawing take the colour; every word stays in ink, and a tested, solid drawing stays ink too. A person can turn it off in Settings. A colour says how the app uses the open display. Where nothing is known about that, there is no colour, so grey never looks like a bad mark.</p>
  <div class="code">
    <figure><span style="color:#1F7A4D"><i></i>${glyph("duo-specific", false, "")}</span><b>Green</b>Designed for Duo. Built for the open display.</figure>
    <figure><span style="color:#2B5FD0"><i></i>${glyph("fills-display", false, "")}</span><b>Blue</b>Fills the display, with its phone layout.</figure>
    <figure><span style="color:#A64A1A"><i></i>${glyph("letterboxed", false, "")}</span><b>Orange</b>Letterboxed. It runs, phone-sized, with bars.</figure>
    <figure><span style="color:#7A4BB5"><i></i>${glyph("partial", false, "")}</span><b>Violet</b>Mixed. One part settled, the other not.</figure>
    <figure><span style="color:#BE2A2A"><i></i>${glyph("trouble", false, "")}</span><b>Red</b>Something is wrong: stretched, cut off, crashing. Only an owner's own sighting can say this.</figure>
    <figure><span style="color:#152C34"><i></i>${glyph("mentioned", false, "")}</span><b>No colour</b>Support mentioned, listed, unknown, nothing known, sources disagree.</figure>
  </div>
  <p class="note">No directory reports a broken app today, so red shows up only in “What I've seen”. Orange is the colour nearest to the finch's gold; it is kept toward rust and only ever draws a line, while gold only ever fills a button or a badge. With Reduce Transparency, Increase Contrast or a greyscale display nothing is lost, because the drawing and the word carry the answer on their own.</p>
</div></section>

<section id="screens"><div class="wrap">
  <h2>The screens, as a native app</h2>
  <p class="intro">Drawn at the Duo's measured sizes: 466 by 678 folded, 951 by 669 unfolded, with the system's column on the trailing side. The layout rules are the prototype's and are unchanged: our toolbar under the system's clock, our tabs at the column's foot, two panes that meet at the hinge. What is new is how it looks and reads. All content is the repository's real specimens; lettered tiles stand in for app icons.</p>

  <h3>Day and night</h3>
  <div class="shots ff">${screens.day}${screens.night}</div>

  <h3>Look up, and the answer</h3>
  <div class="shots ff">${screens.lookup}${screens.answer}</div>
  <div class="shots">${screens.open}</div>

  <h3>Search, and when sources differ</h3>
  <div class="shots ff">${screens.search}${screens.disagree}</div>
  <div class="shots">${screens.nothing}</div>

  <h3>What I've seen, and its report</h3>
  <div class="shots ff">${screens.shortlist}${screens.seen}</div>
  <div class="shots">${screens.report}</div>

  <h3>Community and sources</h3>
  <div class="shots ff">${screens.communities}${screens.settings}</div>
  <div class="shots">${screens.community}</div>

  <h3>Settings</h3>
  <div class="shots">${screens.look}</div>
  <div class="shots">${screens.setup}</div>

  <h3>The Share Sheet lookup</h3>
  <div class="shots ff">${screens.share}</div>
  <div class="shots">${screens.shareOpen}</div>
</div></section>

<section id="motion"><div class="wrap">
  <h2>It moves the way the phone does</h2>
  <p class="intro">One signature, used once per answer: the drawing opens on its hinge as the answer arrives. Everything else is the system's own motion, used for what it means.</p>
  <div class="motion"><div><input type="checkbox" id="replay"><div class="demo k-duo">${plate("duo-specific", false, { anim: true })}</div><label class="replay" for="replay">Play it again</label></div>
  <ul class="mlist">
    <li><b>The drawing opens</b><span>Its two halves swing out from the hinge in about 400 ms, then the layout settles in. Once per answer, never on scroll.</span></li>
    <li><b>Row to answer</b><span>Folded, the row's small drawing grows into the large one as the answer pushes in. It is the system's zoom transition with the drawing as its source, so the swipe back shrinks it home.</span></li>
    <li><b>Unfolding</b><span>The list slides in on the leading half. The answer does not move, resize or reload. Selection, scroll, an open sheet and a half-typed note all survive.</span></li>
    <li><b>The finch</b><span>Lifts its wing once, from perched to wing up, when something of yours is kept. Nowhere else.</span></li>
    <li><b>Late sources</b><span>A source that answers late fills its own row in place, so the rows above stay still.</span></li>
    <li><b>Reduce Motion</b><span>The same changes happen as a short fade, and every one of them is also said in words.</span></li>
  </ul></div>
</div></section>

<section id="decide"><div class="wrap">
  <h2>What Wolf chose</h2>
  <ol class="ask">
    <li><b>The bird: perched, with wing up as its second pose.</b><p class="said">“Your recommendation is exactly right. B, with C as second pose.”</p></li>
    <li><b>The tile: Night by default, and all three to choose from in Settings.</b><p class="said">“The Night is the best. But how about giving users options? […] So default is Night, but in settings you can choose one of the three?”</p></li>
    <li><b>Gold's one job: Foldfinch, yours and the one main action.</b><p class="said">“Yep, that works perfectly.”</p></li>
    <li><b>Answers in ink, and colour is a setting.</b><p class="said">“Yeah, I *think* ink is the better option. But same here, why not make it configurable? :D”</p></li>
    <li><b>The light ground: Day in the app, Paper for the website's light mode.</b><p class="said">“Yep, Day reads better for the app. Agreed. And website light mode in paper also makes sense.”</p></li>
    <li><b>The picture leads the answer.</b><p class="said">“Yeah, that still works. We want to use the Duo space :D”</p></li>
    <li><b>A light colour code, on when the app arrives.</b><p class="said">“Maybe we should lightly color-code them? Not like heavy color tinting, as that would distract.” And: “Light is the setting, color in drawing only, words in ink.”</p></li>
    <li><b>The meanings: green, blue, orange, violet, red, and no colour where nothing is known.</b><p class="said">“Yes, the color-coding for the meanings is good as you defined them”</p></li>
    <li><b>No full-colour setting.</b><p class="said">“No, Full should be removed, it makes the app too "colorful" and provides little value.”</p></li>
    <li><b>The name in Bricolage Grotesque, and only the name.</b><p class="said">“Font is good, let's go with Mira's recommendation of A.” Chosen on 16 December, from four candidates.</p></li>
    <li><b>The app shows its name once, as the finch beside it, at the top of About.</b><p class="said">“Yes, in About”. Asked on 16 December whether the app should show the lockup there or nowhere. Every other title stays the system's.</p></li>
  </ol>

  <h3>Left open for the builders</h3>
  <ul class="open">
    <li>Whether “Foldfinch” is free to use as a mark. Nobody has checked.</li>
    <li>Icon Composer layers and the real default, dark, tinted and clear looks, judged on a device, for each of the three icons.</li>
    <li>SF Symbols for every stand-in symbol drawn here, and the system's real glass.</li>
    <li>The upright unfolded pose, the iPad and an ordinary iPhone. They follow the prototype's rules and are not redrawn here.</li>
    <li>Where the system places the Share Sheet lookup on the open display.</li>
    <li>Apple's badge under the name once real icons show. The lettered tiles here carry none.</li>
    <li>The Safari section. It is not restyled on this sheet.</li>
    <li>VoiceOver order, keyboard use, larger text and the motion itself, all on a real Duo.</li>
    <li>The exact colour values, checked on the Duo's display by day and by night.</li>
    <li>Whether the website carries the same colour code.</li>
    <li>The finch's wing lift as drawn motion, with its still fallback.</li>
  </ul>
</div></section>
<footer><div class="wrap"><b>Foldfinch design direction sheet.</b> By Mira with Wolf, 15 December 2026. Built from the repository's specimens. Not affiliated with Apple or the communities named.</div></footer>
</body></html>`;

mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, page);
console.log(`${output} · ${Math.round(page.length / 1024)} KB`);
