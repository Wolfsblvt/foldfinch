// @ts-check
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { LEGAL_PAGES, OPERATOR_VARIABLE, build, exampleOperator, fill, isExample, legalPages, readOperator } from "./build.mjs";

const here = resolve(fileURLToPath(import.meta.url), "..");
const served = (/** @type {string} */ path) => readFileSync(resolve(here, "public", path), "utf8");
const HOME = "https://foldfinch.app/";
const SETTLED = Object.freeze({ hostingRetention: "Request logs are kept for a week." });

/** An operator who is nobody, and is not the made-up one either. */
const somebody = () => ({
  ...exampleOperator(), fixture: undefined, operatorId: "test", legalName: "Tess <Tester> & Co", lastReviewedOn: "2026-12-16",
  postalAddress: { streetAddress: "Finch Lane 7", postalCode: "54321", locality: "Testhaven", countryCode: "DE", countryName: "Germany" },
  contacts: { legal: "legal@test.example", impressum: "impressum@test.example", privacy: "privacy@test.example" },
  additionalDirectContact: { label: "Contact form", href: "https://test.example/contact/", standing: "provisioned" },
});
const encode = (/** @type {unknown} */ value) => Buffer.from(JSON.stringify(value)).toString("base64");

test("the front page says what it is, once, and where it lives", () => {
  const page = served("index.html");
  assert.match(page, /^<!doctype html>\n<html lang="en">/);
  const titles = page.match(/<title>([^<]*)<\/title>/g) ?? [];
  assert.equal(titles.length, 1);
  // The name and what it is for: at most three parts, joined by the middle dot.
  assert.deepEqual(titles[0].replace(/<\/?title>/g, "").split(" · "), ["Foldfinch", "Compatibility for iPhone Duo"]);
  assert.equal((page.match(/<meta name="description"/g) ?? []).length, 1);
  assert.ok(page.includes(`<link rel="canonical" href="${HOME}">`));
  assert.ok(page.includes(`<meta property="og:url" content="${HOME}">`));
  assert.ok(page.includes(`<meta property="og:image" content="${HOME}social.png">`));
  assert.doesNotMatch(page, /name="robots"/);
  // What the title calls it is on the page for a person to read: the name as the drawn wordmark, by day and by night, and what it is for.
  assert.match(page, /<h1 class="name"><picture><source media="\(prefers-color-scheme: dark\)" srcset="\/wordmark-on-dark\.svg"><img src="\/wordmark-on-light\.svg" width="[\d.]+" height="[\d.]+" alt="Foldfinch"><\/picture><\/h1>/);
  assert.ok(page.includes(">Compatibility for iPhone Duo</p>"));
});

test("a picture of the name is given the size its own file has, so the page does not jump as it loads", () => {
  const pages = [served("index.html"), served("404.html"), ...legalPages(somebody(), SETTLED, false).values()];
  let seen = 0;
  for (const page of pages) {
    for (const [, light, dark, size] of page.matchAll(/<picture><source media="\(prefers-color-scheme: dark\)" srcset="\/([\w-]+)\.svg"><img src="\/([\w-]+)\.svg" (width="[\d.]+" height="[\d.]+") alt="Foldfinch"><\/picture>/g)) {
      assert.equal(light.replace("on-dark", "on-light"), dark);
      for (const file of [light, dark]) assert.ok(served(`${file}.svg`).includes(` ${size} role="img"`), file);
      seen += 1;
    }
  }
  assert.equal(seen, pages.length);
});

test("a page asks only this site for what it shows, and runs nothing", () => {
  const pages = [served("index.html"), served("404.html"), ...legalPages(somebody(), SETTLED, false).values()];
  for (const page of pages) {
    for (const [, address] of page.matchAll(/<(?:link|img|script|source|iframe)\b[^>]*?\s(?:href|src|srcset)="([^"]+)"/g)) {
      // The address the page gives as its own is a statement, not something fetched.
      if (address === HOME) continue;
      assert.match(address, /^\/[\w.-]+$/, address);
      assert.ok(existsSync(resolve(here, "public", address.slice(1))), address);
    }
    assert.doesNotMatch(page, /<script(?! type="application\/ld\+json")|<iframe|<form|<style|\sstyle=|\son\w+=|@import|url\(/);
  }
  assert.doesNotMatch(served("site.css"), /@import|url\(|@font-face/);
  assert.deepEqual(JSON.parse(served("index.html").match(/<script type="application\/ld\+json">(.*?)<\/script>/)?.[1] ?? ""),
    { "@context": "https://schema.org", "@type": "WebSite", name: "Foldfinch", url: HOME });
});

test("the front page leads to the three places, and the app is not a link until it can be had", () => {
  const page = served("index.html").replace(/<!--[\s\S]*?-->/g, "");
  const links = [...page.matchAll(/<a\b[^>]*\shref="([^"]+)"/g)].map(([, to]) => to);
  assert.deepEqual(links, ["https://github.com/Wolfsblvt/foldfinch", "https://wolfsblvt.works/", "/privacy/", "/impressum/"]);
  assert.match(page, /<div class="door door-soon">\s*<span class="door-title">The app<\/span>/);
});

test("the legal pages carry the operator, as text, and stay out of search results", () => {
  const pages = legalPages(somebody(), SETTLED, false);
  assert.deepEqual([...pages.keys()], LEGAL_PAGES.map((name) => `${name}/index.html`));
  for (const [path, page] of pages) {
    assert.ok(page.includes("Tess &lt;Tester&gt; &amp; Co<br>"), path);
    assert.ok(page.includes("54321 Testhaven<br>"), path);
    assert.ok(page.includes('<meta name="robots" content="noindex, nosnippet">'), path);
    assert.doesNotMatch(page, /\{\{|property="og:|rel="canonical"/, path);
    assert.equal((page.match(/<title>/g) ?? []).length, 1, path);
  }
  const impressum = pages.get("impressum/index.html") ?? "", privacy = pages.get("privacy/index.html") ?? "";
  assert.ok(impressum.includes('<a href="mailto:impressum@test.example">impressum@test.example</a>'));
  assert.ok(impressum.includes('<a href="https://test.example/contact/">Contact form</a>'));
  assert.ok(privacy.includes('<a href="mailto:privacy@test.example">privacy@test.example</a>'));
  assert.ok(privacy.includes("<dd>Request logs are kept for a week.</dd>"));
});

test("the operator is on the legal pages and nowhere else", () => {
  const out = mkdtempSync(join(tmpdir(), "foldfinch-site-"));
  try {
    const { pages } = build({ encoded: encode(somebody()), out, known: SETTLED });
    assert.deepEqual(pages, ["impressum/index.html", "privacy/index.html"]);
    for (const entry of readdirSync(out, { recursive: true, withFileTypes: true })) {
      if (!entry.isFile()) continue;
      const path = join(entry.parentPath, entry.name);
      const held = /Tester|Finch Lane|Testhaven|test\.example/.test(readFileSync(path, "latin1"));
      const isLegal = pages.some((page) => path.endsWith(join(...page.split("/"))));
      assert.equal(held, isLegal, path);
    }
    assert.ok(existsSync(join(out, "index.html")) && existsSync(join(out, "_headers")));
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test("the published site is refused without the operator, with the made-up one, or with a fact missing", () => {
  const out = mkdtempSync(join(tmpdir(), "foldfinch-site-"));
  try {
    assert.throws(() => build({ out, known: SETTLED }), new RegExp(`${OPERATOR_VARIABLE} is not set`));
    assert.throws(() => build({ encoded: "not base64 json", out, known: SETTLED }), /is not JSON in base64/);
    assert.throws(() => build({ encoded: encode(exampleOperator()), out, known: SETTLED }), /made-up operator/);
    assert.throws(() => build({ encoded: encode({ ...somebody(), legalName: "REPLACE_WITH_NAME" }), out, known: SETTLED }), /made-up operator/);
    assert.throws(() => build({ encoded: encode(somebody()), out, known: { hostingRetention: null } }), /how long the host keeps a record/);
    // Nothing was written by a build that was refused.
    assert.deepEqual(readdirSync(out), []);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
  assert.ok(isExample(exampleOperator()));
  assert.ok(!isExample(somebody()));
});

test("a record that lacks something is named by the field, never by its values", () => {
  /** @type {[(operator: any) => void, RegExp][]} */
  const faults = [
    [(operator) => { operator.schemaVersion = 2; }, /schemaVersion 1/],
    [(operator) => { operator.legalName = " "; }, /no legalName/],
    [(operator) => { delete operator.postalAddress.locality; }, /no postalAddress\.locality/],
    [(operator) => { operator.contacts.privacy = "not an address"; }, /contacts\.privacy/],
    [(operator) => { operator.contacts.impressum = 'x@y.z"><b>'; }, /contacts\.impressum/],
    [(operator) => { operator.additionalDirectContact.href = "javascript:alert(1)"; }, /https address/],
    [(operator) => { operator.additionalDirectContact.standing = "planned"; }, /not marked as working/],
    [(operator) => { operator.contactStanding = "adopted-unperformed"; }, /email addresses are not marked as working/],
  ];
  for (const [spoil, says] of faults) {
    const operator = somebody();
    spoil(operator);
    assert.throws(() => readOperator(encode(operator)), (/** @type {Error} */ error) => {
      assert.match(error.message, says);
      assert.doesNotMatch(error.message, /Tess|Finch Lane|Testhaven|test\.example|not an address|javascript/);
      return true;
    });
  }
});

test("a blank is filled as text, and a blank with nothing for it is an error", () => {
  assert.equal(fill('<a href="{{a.b}}">{{c}}</a>', { a: { b: 'x"y' }, c: "<i>&</i>" }), '<a href="x&quot;y">&lt;i&gt;&amp;&lt;/i&gt;</a>');
  assert.throws(() => fill("{{a.missing}}", { a: {} }), /Nothing to put in \{\{a\.missing\}\}/);
  assert.throws(() => fill("{{ spaced }}", {}), /still has a blank/);
});

test("a preview shows the made-up operator and says which fact is not settled", () => {
  const privacy = legalPages(exampleOperator(), { hostingRetention: null }, true).get("privacy/index.html") ?? "";
  assert.ok(privacy.includes("Example Operator<br>"));
  assert.ok(privacy.includes("<dd>Not settled yet."));
});

test("search engines are shown the front page and told to leave the legal pages out", () => {
  assert.equal(served("robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${HOME}sitemap.xml\n`);
  assert.deepEqual([...served("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, at]) => at), [HOME]);
  const headers = served("_headers");
  for (const name of LEGAL_PAGES) assert.ok(headers.includes(`/${name}/*\n  X-Robots-Tag: noindex, nosnippet\n`), name);
  assert.match(headers, /^\/\*\n {2}Content-Security-Policy: default-src 'none'; /);
  assert.match(served("404.html"), /<meta name="robots" content="noindex">/);
});
