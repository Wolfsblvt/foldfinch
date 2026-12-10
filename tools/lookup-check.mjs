// Shows what Apple's App Store search finds for a name, the way a person saying that name would be
// offered it: up to five apps, numbered, each with its maker and App Store ID.
//
//   node tools/lookup-check.mjs --country de "Netflix" "net flicks"
//   node tools/lookup-check.mjs --country us "Netflix=363590051" "net flicks=363590051"
//
// A name followed by `=` and an App Store ID says which app was meant. The check then marks where
// that app came, and ends with a count: how often it was the first suggestion, and how often it was
// in the list at all.
//
// The request is the documented Search API in the form docs/providers.md gives, and nothing else is
// called. It is for checking by hand how well real names, and names as they are misheard, find their
// app. It makes one request per name with a pause between them; do not run it in a loop or in CI.

const MOST = 5;
const PAUSE_MS = 3500;
const LARGEST = 512 * 1024;

const args = process.argv.slice(2);
let country = "us";
const names = [];
for (let index = 0; index < args.length; index += 1) {
  if (args[index] === "--country") {
    country = (args[index + 1] ?? "").toLowerCase();
    index += 1;
  } else {
    names.push(args[index]);
  }
}

if (!/^[a-z]{2}$/.test(country) || names.length === 0) {
  console.error('Usage: node tools/lookup-check.mjs [--country <two letters>] "<app name>" ["<another>" ...]');
  process.exit(2);
}

/** @param {unknown} value */
const text = (value) => (typeof value === "string" ? value.slice(0, 120) : null);

/**
 * @param {string} name
 * @returns {Promise<{ id: number, name: string, maker: string | null, icon: boolean }[] | string>}
 *   The apps found, in Apple's order, or what went wrong.
 */
async function search(name) {
  const url = new URL("https://itunes.apple.com/search");
  url.search = new URLSearchParams({ term: name, country, media: "software", entity: "software", limit: String(MOST) }).toString();
  let response;
  try {
    response = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(12000) });
  } catch (error) {
    return `no answer (${error instanceof Error ? error.name : "error"})`;
  }
  if (response.status !== 200) return `HTTP ${response.status}`;
  const body = await response.text();
  if (body.length > LARGEST) return "answer too large";
  let results;
  try {
    results = JSON.parse(body).results;
  } catch {
    return "answer is not JSON";
  }
  if (!Array.isArray(results)) return "answer has no results";
  const apps = [];
  for (const result of results) {
    const id = result?.trackId;
    const found = text(result?.trackName);
    if (!Number.isSafeInteger(id) || id <= 0 || !found) continue;
    // An icon counts only when its address is on Apple's own image host, as in the app.
    let icon = false;
    try {
      const address = new URL(String(result?.artworkUrl100));
      icon = address.protocol === "https:" && address.hostname.endsWith(".mzstatic.com");
    } catch {
      icon = false;
    }
    apps.push({ id, name: found, maker: text(result?.artistName), icon });
  }
  return apps;
}

let meant = 0;
let first = 0;
let listed = 0;
for (const [index, given] of names.entries()) {
  if (index > 0) await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
  // "name=1234567" names the app that was meant. A name with no ID is only listed.
  const expected = /^(.+)=(\d{5,12})$/.exec(given);
  const name = expected ? expected[1] : given;
  const wanted = expected ? Number(expected[2]) : null;
  const found = await search(name);
  console.log(`\n"${name}" (${country})`);
  if (typeof found === "string") {
    console.log(`  ${found}`);
  } else if (found.length === 0) {
    console.log("  nothing found");
  } else {
    for (const [place, app] of found.entries()) {
      console.log(`  ${place + 1}. ${app.name} · ${app.maker ?? "no maker given"} · ${app.id}${app.icon ? "" : " · no icon"}${app.id === wanted ? "  <- meant" : ""}`);
    }
  }
  if (wanted === null) continue;
  meant += 1;
  const place = typeof found === "string" ? -1 : found.findIndex((app) => app.id === wanted);
  if (place === 0) first += 1;
  if (place >= 0) listed += 1;
  if (place < 0) console.log("  the app that was meant is not in the list");
}
if (meant > 0) console.log(`\nThe app that was meant came first for ${first} of ${meant}, and was in the list for ${listed} of ${meant}.`);
