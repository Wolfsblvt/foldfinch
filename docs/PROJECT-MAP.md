# Project map

## Meaning

What lives where in this repository and why it is arranged that way, so a newcomer can find the right place before reading code. It covers what exists now and names the places planned parts will go, without creating them early.

## Layout today

| Path | What it holds | Why it is here |
| --- | --- | --- |
| `README.md` | The front door | |
| `AGENTS.md` | Repository rules and commands for coworkers and agents | |
| `CONTRIBUTING.md` | How to contribute, and the one extra rights grant this project asks for | Root, where GitHub looks for it |
| `LICENSE` | AGPL-3.0 text | |
| `package.json` | Root test command, the two design builds, the identity export, the showcase pictures, the App Store images and the website's two builds | One command verifies the repository |
| `docs/` | Durable project documentation | |
| `docs/providers.md` | What each community source publishes and how we map it | Provider knowledge sits in one maintained place |
| `docs/report-format.md` | The report a person can hand a community, field by field, as text and as JSON | What a maintainer reads to judge it; a test holds it to the code |
| `docs/PRIVACY-AND-DATA.md` | Every request the app makes and everything it keeps, for a tester and for whoever reviews the app | One page to point at; it changes in the same commit as the code it describes |
| `docs/testflight.md` | What Apple asks for before a build goes to outside testers, with the text to paste and what Apple's pages leave open | One page for whoever does the first upload; it names no person |
| `docs/reference/` | Dated evidence, never rewritten | Evidence keeps its date |
| `fixtures/` | Conformance corpus and real provider specimens | Shared by every implementation, in any language, so it sits above any one package |
| `packages/compat-core/` | Portable core: listing recognition and provider adapters | Reused by every surface |
| `packages/web-section/` | The answer as a web page draws it: the drawing shared by the prototype and the section on App Store pages, the section itself and what keeps it on a page, and the prototype's Share Sheet lookup | Shared by the app's page and every browser target, so it sits beside the core |
| `packages/plain-answer/` | The answer as a sentence and as plain data, what a native screen shows as rows and parts, finding an app by a name, a link or what the Share Sheet handed over, and a person's own observation with its fixed list, and the report written from it | Shared by the actions for Siri and Shortcuts and the native screens, which have no page, and by the page that shows a person's observations |
| `design/direction/` | A proposed, not yet ratified, design direction: a clickable prototype of the app, the Safari section and the Share Sheet lookup, with the proposed words and reading rules | Judged as a whole before native code exists; it reads the fixtures through the core, so it sits beside both rather than inside a product |
| `design/sheet/` | The chosen look: the finch and app icon, the colours and what each may say, and the app's screens folded and unfolded, as one built page | The reference the native app is built to. It draws its screens from the direction's words and rules, so it sits beside it |
| `brand/` | Foldfinch's identity: the finch, the name and the lockup of both, the three app icons and the website's two icons, as masters in `source/` and the written SVG and PNG files in `bundle/` | One place owns the mark and the name, so the app, the sheet and the website all draw the same finch and the same letters |
| `products/ios/` | The iOS app. SwiftUI screens over the directories' real data, which it fetches and keeps, a Safari Web Extension that puts the section on App Store pages, and a Share Sheet action that looks up a shared app. It still carries the design direction as a page, for photographs, until the native screens have been used on a device | Where the SwiftUI app, the Safari Web Extension and the Share Sheet extension live |
| `products/site/` | The small page at `foldfinch.app`: the finch, the name, one sentence and three links, with the Impressum and privacy pages a public website owes. Plain files and one script that fills the legal pages; it stands until the whole website replaces it | What a person visits, so it sits with the products |
| `tools/` | Checks a person runs by hand against a live service, such as the lookup check for app names | They make requests, so they sit outside the packages and outside `npm test` |
| `.github/workflows/ios-build.yml` | The unsigned iOS build | Where GitHub looks for it |
| `artifacts/` | Untracked generated output and research downloads | Ignored by Git |

## Entry points

- **Core API:** [`packages/compat-core/src/index.js`](../packages/compat-core/src/index.js)
- **The observation shape:** [`packages/compat-core/src/observation.js`](../packages/compat-core/src/observation.js)
- **The provider registry:** [`packages/compat-core/src/providers/registry.js`](../packages/compat-core/src/providers/registry.js)
- **One adapter per provider with a feed:** `packages/compat-core/src/providers/<provider>.js`
- **Tests:** `packages/compat-core/test/`, `packages/web-section/test/`, `packages/plain-answer/test/`, and `*.test.js` beside the files they test elsewhere
- **The section on App Store pages:** [`packages/web-section/README.md`](../packages/web-section/README.md)
- **The design direction:** [`design/direction/README.md`](../design/direction/README.md), built with `npm run design:build`
- **The design direction sheet:** [`design/sheet/README.md`](../design/sheet/README.md), built with `npm run design:sheet`
- **The identity's files:** [`brand/README.md`](../brand/README.md), written with `npm run brand:export`
- **The iOS app:** [`products/ios/README.md`](../products/ios/README.md)
- **The page at foldfinch.app:** [`products/site/README.md`](../products/site/README.md), looked at with `npm run site:preview`
- **The showcase pictures:** [`products/ios/showcase/README.md`](../products/ios/showcase/README.md): the written list of shots and the code that makes captioned pictures from a build's photographs, with `npm run showcase`
- **The App Store page:** [`products/ios/store/README.md`](../products/ios/store/README.md): the words for the page, field by field, and the code that makes the store screenshots from a build's photographs, with `npm run store`
- **The Safari extension:** `products/ios/SafariExtension/`: its manifest and two scripts in `web/`, and the Swift that answers them
- **The actions for Siri and Shortcuts:** `products/ios/Foldfinch/Actions/`, and the script they run, built from `products/ios/Foldfinch/core/core.js`
- **The native screens:** `products/ios/Foldfinch/Native/`, with what the Share Sheet's lookup also uses in `products/ios/Foldfinch/Answer/`, and what they draw, from [`packages/plain-answer/src/screen.js`](../packages/plain-answer/src/screen.js) through the same script
- **A person's own observation:** [`packages/plain-answer/src/sightings.js`](../packages/plain-answer/src/sightings.js)
- **The report written from it:** [`packages/plain-answer/src/report.js`](../packages/plain-answer/src/report.js), documented in [the report format](report-format.md)

## Where planned parts will go

Created when the work starts, not before.

| Path | For |
| --- | --- |
| `products/chrome/` | The Chrome extension |
| `products/safari-macos/` | The macOS Safari extension |

`products/` holds what users install or visit. `packages/` holds what those products share.

## Adding a provider

1. Record what it publishes, its licence and its reporting route in [providers](providers.md).
2. Cut a small real specimen into `fixtures/providers/` and credit it in `fixtures/README.md`.
3. Add its entry to `packages/compat-core/src/providers/registry.js`. A provider with no readable data stops here: it is a link and report destination.
4. For a data feed, add `packages/compat-core/src/providers/<provider>.js` and set it as the entry's `feed.normalize`.
5. Add tests against the specimen.
