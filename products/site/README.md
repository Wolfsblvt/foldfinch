# The page at foldfinch.app

## Meaning

The small page that stands at `foldfinch.app` until Foldfinch has a whole website: the finch, the name, one sentence, and three places to go. With it come the two pages a public website published from Germany owes, an Impressum and privacy information, and a page for an address that has nothing. This folder owns those pages and the one script that puts them together. It does not publish anything; where the site is served from and how it gets there is not in this repository.

## What a visitor gets

- **The front page.** The finch, the name as its drawn wordmark, "Compatibility for iPhone Duo", one sentence, and three rows: the app, the source on GitHub, and Wolfsblvt Works. Each row shows where it leads.
- **`/privacy/` and `/impressum/`.** Linked from the foot of every page.
- **Paper by day, night by night,** following the device. The colours are the chosen look's, from the [design direction sheet](../../design/sheet/README.md).
- **Nothing that runs and nothing from elsewhere.** No script, no web font, no analytics, no cookie of the site's own. Every picture and the stylesheet come from the site itself, and the name is a picture too: letters drawn as outlines, one file for the light page and one for the dark. A test holds that.

## What is here

| Path | What it is |
| --- | --- |
| `public/` | Everything served as it is: the front page, `404.html`, the stylesheet, `robots.txt`, `sitemap.xml`, `_headers` |
| `public/finch.svg`, `wordmark-on-light.svg`, `wordmark-on-dark.svg`, `lockup-on-light.svg`, `lockup-on-dark.svg`, `favicon.svg`, `favicon-192.png`, `apple-touch-icon.png`, `social.png` | The finch, the name, the finch beside the name, the browser's icons and the picture a shared link shows. Written by `npm run brand:export` from the [identity](../../brand/README.md); never edited here |
| `legal/impressum.html`, `legal/privacy.html` | The two legal pages, with blanks where the operator's name, address and contacts go |
| `legal/operator.example.json` | A made-up operator, for previews and tests |
| `legal/facts.json` | What the privacy page states that only the hosting can settle |
| `build.mjs` | Copies `public/` and fills the legal pages |
| `build.test.js` | Holds the pages to what this note says |

## Look at it

```sh
npm run site:preview
```

This writes the site to `artifacts/site-preview/` with the made-up operator. Serve that folder with any static file server and open it. The front page, the stylesheet and the pictures can also be opened straight from `public/` through a server; they need no build.

## The site that is published

```sh
npm run site:build
```

This writes the site to `artifacts/site/`, and it is the only folder meant to be served.

The front page needs no build. The legal pages do, for one reason: they must show the name and postal address of the person who publishes the site, and this repository is public and does not hold them. Whoever publishes hands them over at build time, in the environment variable `WOLFSBLVT_LEGAL_OPERATOR_B64`: one JSON record, in base64, shaped like `legal/operator.example.json` without `"fixture"`.

The build refuses, and writes nothing, when:

- the variable is missing or is not JSON in base64;
- the record lacks a name, an address line, an email address or the second way to be reached, or is not marked as working;
- the record is the made-up one, or still holds one of its values;
- `legal/facts.json` does not yet say how long the host keeps a record of requests.

It names the field that is wrong and never prints a value. Nothing it writes is committed: `artifacts/` is ignored.

## Before it is published the first time

The privacy page says things about the hosting that were written before any hosting existed. Three are to be checked against what is really set up, and the page changed if they differ:

1. **Who serves it.** The page names Cloudflare, Inc., as a processor, with possible processing in the United States.
2. **How long a record of requests is kept.** This is the one value in `legal/facts.json`, written as a sentence a visitor reads. It was set on 16 December 2026 from the zone's own settings at Cloudflare: no access log of our own, and sampled request and security-event data kept for up to 31 days. Set it to `null` when the hosting changes, until someone who knows writes the new sentence; the published build then refuses and the preview shows "Not settled yet".
3. **Whether a security check may set a cookie.** The page says the host's security layer may set a short-lived one if a challenge is ever shown.

The page's "Last updated" date is in `legal/privacy.html` and changes with its words.

## What the host is asked to do

- **Serve `artifacts/site/` as static files,** with `/privacy/` and `/impressum/` answered by the `index.html` in each folder, and `404.html` with status 404 for any address that has nothing.
- **Apply `_headers`.** It keeps the two legal pages out of search results with `X-Robots-Tag: noindex, nosnippet`, which the pages also say themselves, and sets a content security policy for every page.
- **Leave `robots.txt` open.** A search engine has to be able to fetch a legal page to read that it should not list it.
- **Send `www.foldfinch.app` to `foldfinch.app`.** The pages name `https://foldfinch.app/` as their own address.

The policy allows scripts from the site itself although the site has none. That is on purpose: a host that hides email addresses from harvesters does it with a small script of its own, served from the same site, and the legal pages' addresses must stay readable when it does.

## When the app can be had

The first row is not a link yet, and says so. When a public TestFlight link exists, replace that row in `public/index.html` with the one written in the comment above it: the row turns gold, which is the one main action, and becomes "Get the app". Change the test that says the app is not a link in the same commit.

## Deliberately not here

- **A whole website.** Wolf builds it. This page holds the address until then and is meant to be replaced.
- **A site framework.** Three small pages do not need one. The website that replaces this will choose its own.
- **A web app manifest, a search box, a cookie notice.** Nothing here installs, there is nothing to search, and nothing needs consent.
