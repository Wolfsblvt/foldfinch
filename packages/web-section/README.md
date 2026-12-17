# web-section

## Meaning

The answer as a web page draws it. This package holds the drawing that the app's page, the section on App Store pages and the Share Sheet lookup share, the section and the lookup themselves, and the code that keeps the section on a page. It exists so that an answer looks and reads the same wherever a browser engine draws it, from one set of files. It decides nothing about what an answer means: observations come from `compat-core`, and the words and reading rules come from the [design direction](../../design/direction/README.md), which is still a proposal.

## What is in it

| File | What it does |
| --- | --- |
| `src/draw.js` | Small DOM helpers, the answer's drawing of the unfolded display, dates and links |
| `src/answer.js` | The rows of an answer: the reading, what owners say, one row per source, and the report routes |
| `src/section.js` | The section: one line that opens in place, drawn in a closed shadow root |
| `src/lookup.js` | The Share Sheet lookup: finds the App Store app in what was shared, and draws its whole answer, or a plain line when nothing shared is an app's page |
| `src/follow.js` | Follows what the directories say about one app, for the section and the lookup |
| `src/page.js` | Finds which app a page is about from its address, puts the section under the app's name, and follows the page when it moves to another app |
| `src/styles/` | The styles, in parts. The prototype includes the shared parts in its own stylesheet; `shadow.css` is the section's whole stylesheet and `lookup.css` the lookup's |

## How it is used

- **The prototype** imports `draw.js`, `answer.js`, `section.js` and `lookup.js`. Its stand-in App Store page mounts the real section, and its stand-in Share Sheet the real lookup.
- **The Safari extension** builds `page.js` and everything it imports into one script. See [`products/ios/README.md`](../../products/ios/README.md#the-safari-extension).
- **The Share Sheet action** builds `lookup.js` and everything it imports into one page. See [`products/ios/README.md`](../../products/ios/README.md#the-share-sheet-action).

There is no build step in this package. Whoever uses it bundles it; [`design/direction/bundle.mjs`](../../design/direction/bundle.mjs) is the bundler both users share, and it hands the section its stylesheet as `SECTION_CSS` and the lookup its own as `LOOKUP_CSS`.

```js
import { watchPage } from "packages/web-section/src/page.js";

watchPage({ ask: (question) => /* one provider's records about one app */ });
```

`lookUpShared({ host, shared, ask, open, done })` is the lookup's counterpart: `shared` answers with `{ urls, texts }`, what the Share Sheet handed over as plain strings; `open` takes a link out and answers `"opened"` or `"copied"`; `done` closes.

`ask` receives `{ feed, want, have, app }`: a provider's id, how fresh an answer is wanted, the date of the copy already held, and a numeric App Store ID. It answers with that provider's file holding only the records that name that app.

## Rules it keeps

- Which app a page is about comes from the page's address, by numeric App Store ID. Nothing on the page is read as data.
- Provider text is set as text. The only markup written as markup is this package's own drawings.
- It fetches nothing and loads no font, image or script. The page's styles do not reach the section, and the section's do not reach the page.
- Which app was shared comes from a shared link, by numeric App Store ID. A name is never matched.
- An app no directory lists still gets a section. Its name is read out of the page's address and is only shown.

## Not done

- **The icons are the prototype's stand-ins,** hand-drawn in the line style of the shared icon set. The shared set is not adopted here yet.
- **The words and reading rules come from [`packages/plain-answer`](../plain-answer/README.md).** This package draws them; it does not write its own.
- **Where the section sits was worked out on Apple's page as a desktop browser is sent it.** It goes after the block that holds the page's first heading, and falls back to the top of the page when there is no heading. No device has shown it.
- **The lookup cannot save to the library.** Why is in [Decisions](../../docs/DECISIONS.md).
- **Reporting from the lookup hands the form's link to whatever holds it,** with the app's link to leave on the clipboard once the form has opened. Whether the Share Sheet opens a form has not been seen on a device.
- **Reporting opens inside the section** and copies the App Store link before a community's form opens. Whether Safari lets a page script copy there has not been seen on a device.
