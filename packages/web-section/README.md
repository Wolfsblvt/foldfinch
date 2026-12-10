# web-section

## Meaning

The answer as a web page draws it. This package holds the drawing that the app's page and the section on App Store pages share, the section itself, and the code that keeps the section on a page. It exists so that an answer looks and reads the same wherever a browser engine draws it, from one set of files. It decides nothing about what an answer means: observations come from `compat-core`, and the words and reading rules come from the [design direction](../../design/direction/README.md), which is still a proposal.

## What is in it

| File | What it does |
| --- | --- |
| `src/draw.js` | Small DOM helpers, the answer's drawing of the unfolded display, dates and links |
| `src/answer.js` | The rows of an answer: the reading, what owners say, one row per source, and the report routes |
| `src/section.js` | The section: one line that opens in place, drawn in a closed shadow root |
| `src/page.js` | Finds which app a page is about from its address, puts the section under the app's name, and follows the page when it moves to another app |
| `src/styles/` | The styles, in parts. The prototype includes the shared parts in its own stylesheet; `shadow.css` is the section's whole stylesheet |

## How it is used

- **The prototype** imports `draw.js`, `answer.js` and `section.js`. Its stand-in App Store page mounts the real section.
- **The Safari extension** builds `page.js` and everything it imports into one script. See [`products/ios/README.md`](../../products/ios/README.md#the-safari-extension).

There is no build step in this package. Whoever uses it bundles it; [`design/direction/bundle.mjs`](../../design/direction/bundle.mjs) is the bundler both users share, and it hands the section its stylesheet as `SECTION_CSS`.

```js
import { watchPage } from "packages/web-section/src/page.js";

watchPage({ ask: (question) => /* one provider's records about one app */ });
```

`ask` receives `{ feed, want, have, app }`: a provider's id, how fresh an answer is wanted, the date of the copy already held, and a numeric App Store ID. It answers with that provider's file holding only the records that name that app.

## Rules it keeps

- Which app a page is about comes from the page's address, by numeric App Store ID. Nothing on the page is read as data.
- Provider text is set as text. The only markup written as markup is this package's own drawings.
- It fetches nothing and loads no font, image or script. The page's styles do not reach the section, and the section's do not reach the page.
- An app no directory lists still gets a section. Its name is read out of the page's address and is only shown.

## Not done

- **The icons are the prototype's stand-ins,** hand-drawn in the line style of the shared icon set. The shared set is not adopted here yet.
- **The words and reading rules are imported from `design/direction/`.** They move to a package when the direction is accepted.
- **Where the section sits was worked out on Apple's page as a desktop browser is sent it.** It goes after the block that holds the page's first heading, and falls back to the top of the page when there is no heading. No device has shown it.
- **Reporting opens inside the section** and copies the App Store link before a community's form opens. Whether Safari lets a page script copy there has not been seen on a device.
