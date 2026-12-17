# Architecture

## Meaning

The shape of the system: its parts, how data moves between them, and the rules that hold across files. It separates what exists in this repository today from what is planned, because most of the product is still planned. What exists is the portable core, a proposed design direction built on it, a shell app that carries that direction and reads the directories' real data, a Safari Web Extension that no device has run yet, a Share Sheet action that has run on an iPhone Duo, and two actions for Siri and Shortcuts that no device has run yet.

## Today

```text
fixtures/               shared conformance data and real provider specimens
packages/compat-core/   portable core, plain JavaScript, no dependencies
packages/web-section/   the answer as a web page draws it, and the section on App Store pages
packages/plain-answer/  the answer in plain words, finding an app by name, and a person's own observation
design/direction/       the proposed interface, as one web page built on the core
products/ios/           a shell app: shows that page, fetches and keeps the provider feeds;
                        a Safari Web Extension that puts the section on App Store pages;
                        a Share Sheet action that looks up a shared app;
                        and two actions for Siri and Shortcuts that check an app and keep what a person sees
```

`compat-core` does three things, all as pure functions and plain data:

- **Recognize an App Store listing.** `parseAppStoreUrl` and `findAppStoreListing` turn a URL or shared text into a numeric App Store ID and storefront.
- **Normalize a provider feed.** `normalizeWorksOnDuo` and `normalizeDuoKits` turn a parsed feed into a snapshot of [observations](../packages/compat-core/src/observation.js), plus the records they rejected and the provider values they did not recognize.

- **Describe the providers.** `PROVIDERS` is the one registry of community sources. `providerLinks` gives one quick link per provider for an app.

It does no networking and no storage. Whoever calls it fetches the feed and keeps the result.

**The shell app is the first caller that does.** It is not the product's interface, and its fetching is the first cut of the part Swift owns:

- `FeedStore` fetches each provider's documented file over HTTPS, with a conditional request when it holds a copy, and keeps the last good copy of each as a file on the device. Which files exist comes from the registry: the build writes `feeds.json` from `PROVIDERS`, and the app can fetch nothing else.
- The page cannot reach the network. It asks the app for a provider's file by id, runs the text through that provider's adapter, and joins the snapshots by App Store ID in [`packages/plain-answer/src/library.js`](../packages/plain-answer/src/library.js).
- A launch that names a scene reads small bundled sample files instead, so photographing a build causes no traffic to the communities.
- **Adding apps from screenshots** is split the same way. `Screenshots` shows the system's photo picker, which hands the app only what the person chose, and reads each picture with the system's text recognition, on the device and one at a time. It keeps no picture. The core gets each picture's lines of text with where they sit, decides which lines are the list of apps in [`packages/plain-answer/src/shots.js`](../packages/plain-answer/src/shots.js), and places the names by the directories on the device. The page and the native screen both use those rules: the native screen keeps the state the core hands back, as text, and only picks, reads and asks. The names no directory has go to [Apple's documented search](providers.md#apples-search-for-finding-an-app-by-name), one request each, through `AppSearch`; `ApplePace` counts those calls with the icon lookups, under the limit Apple states. What is kept is App Store IDs.
- **That looking up outlives the screen.** `NameLookups` in the app does the asking and keeps the names, Apple's answers and the screen's review in Application Support until the apps are added or the person starts over. Leaving the app, it goes on as the system's continued-processing task; after the app was ended it goes on from where it stopped. The page starts it and asks how far it is, through the contract in [`design/direction/lookups.js`](../design/direction/lookups.js), where a stand-in does the asking in a browser and in a photograph. The native screen starts and follows the same `NameLookups` directly. How far a lookup is, in counts and words, is the core's (`lookupTally` and `screenShots`), so both say it alike; the native app only writes the time of day in the person's own format. The page's own process may be ended while the app is behind; the app loads the page again, and the page takes up what the app kept.

The refresh rules it uses are provisional and listed under [Decisions → Open](DECISIONS.md#open).

**The Safari Web Extension is the second caller.** It is built and embedded in the app, and has not been seen working on a device. Seen on an iPhone Duo on 10 December 2026: App Store links open the App Store app, so on an iPhone it does nothing by default: Safari has no page for it to run on. It stays in the build and serves Safari where the page is shown:

```text
App Store page ── page script ──▶ background script ──▶ native handler ──▶ FeedStore ──▶ provider feeds
  address gives     provider id      checks the           cuts the file       the same store
  the App Store ID  + App Store ID   question             to that one app     the app uses
```

- The page script reads the numeric App Store ID from the page's address and nothing from the page. It draws the section from [`packages/web-section`](../packages/web-section/README.md) in a closed shadow root, under the app's name, and follows the page when it moves to another app without loading.
- It does no fetching. It asks the background script for each provider's records about that app; the background script passes on a provider's id, an App Store ID and how fresh an answer is wanted, and nothing else.
- The native handler answers with the provider's file as `FeedStore` holds it, with only the records that name that app. Matching and reading stay with the core's adapters in the page script.
- The extension asks for `apps.apple.com` and for talking to its own app. It carries no remote code.
- Where a signed build has the App Group, the app and the extension keep one copy of each provider's file between them. Where it has not, each keeps its own.

**The Share Sheet action is the third caller,** and on an iPhone the one that reaches the store. "Check Duo compatibility" is built and embedded in the app. Seen on an iPhone Duo on 10 December 2026: the App Store app's Share Sheet offers it, and it opens, finds the app and draws its answer:

```text
what was shared ── the action's page ──▶ its view controller ──▶ FeedStore ──▶ provider feeds
  links and text     finds the App Store    cuts the file          the same store
  as plain strings   ID, asks by ID         to that one app        the app uses
```

- The action is offered when a link or text is shared, and not for files. The system cannot be told to offer it for App Store links only.
- Its screen is one bundled page. The page is handed what was shared as plain strings, finds the listing with `parseAppStoreUrl` and `findAppStoreListing`, and draws the lookup from [`packages/web-section`](../packages/web-section/README.md). A share with no App Store ID in it gets a plain answer saying so.
- The page does no fetching and its own policy forbids it. It asks the view controller for each provider's records about that app, and gets the same cut the Safari extension's page gets, from the same code.
- An extension in the Share Sheet is not promised that it may open a link. A tapped link asks the system; when the system refuses, the link is copied and the lookup says so. Reporting works the same way: a community's form that will not open is copied, and when it opens, the app's App Store link is left on the clipboard for pasting into it.
- The sheet is one page that scrolls, so a pull down from its top is the page's and the system's swipe to close does not get it. The view controller watches the same pull: the page does not stretch, it moves down with the finger, a line above it says "Pull down to close" and then "Let go to close", and letting go far enough down closes the lookup. It ends the request whenever its screen goes away.
- It keeps its own copies of the provider files until a signed build has the App Group, like the Safari extension.

**The actions for Siri and Shortcuts are the fourth caller,** and the first that is native. "Check Duo Compatibility" and "Report How an App Runs" are App Intents in the app itself, not in an extension, so they run in the app's process and use the app's own `FeedStore` and storage. They compile and are in the build; no device has run them:

```text
a name, a link or an ID ──▶ AppLookup ──▶ Core (compat-core in JavaScriptCore) ──▶ FeedStore ──▶ provider feeds
  said, typed, or handed      directories first,     finds, reads and words        the same store
  over by a shortcut          then Apple's search    the answer                    the app uses
                                    │
                                    ▼
                   the answer, spoken and shown ──▶ "What do you see?" ──▶ SeenStore
                                                     six to tap, or a       the person's own, on the device
                                                     sentence the core reads,
                                                     then the on-device model
```

- **The core runs natively here for the first time.** The build bundles `compat-core`, the reading rules and [`packages/plain-answer`](../packages/plain-answer/README.md) into one script, `core.js`, and `Core` runs it in JavaScriptCore. It hands the script each provider's file as text and gets JSON back. JavaScriptCore has no `URL`, so the bundle brings a small stand-in that is tested against the same corpus as the real one.
- **Finding the app.** An App Store link or an ID is exact. A name is looked for in the directories on the device first; [Apple's documented search](providers.md#apples-search-for-finding-an-app-by-name) is asked only when they do not hold exactly one app called that. Whatever finds it, what is kept is the App Store ID. A lone match that is not called exactly what was said is confirmed with the person. Several are offered as a choice of up to five, each with its name, its maker and a number, and each answers to its number as well as its name. The choice shows no icons until Apple has answered whether one may stand there without its badge; see [Decisions](DECISIONS.md).
- **The answer first.** Both actions say what the sources hold, in words from `plain-answer`, and show it as a small card. An action answers from the copy on the device when that was checked in the last three days, and fetches first only when there is none or it is older.
- **The person's own observation.** The report action then asks what they see, from a fixed list of six, and keeps the answer in `SeenStore`: one file in the app's own storage, with the App Store ID, what was seen, an optional note, the date, and the iOS version and model code. It then asks for a note in the person's own words; the observation is already kept by then. An app no directory lists is reported the same way.
- **One sentence.** A phrase can carry an app only when the system was told its name ahead of time. `AppLookup.suggested()` names up to 100: the apps the person has an observation about, the ones last asked about, then listed apps, the most widely listed first. The app says when that list changed. For any other app the phrase without a name asks which app. It is theirs. It never becomes a provider's observation and is not joined into the reading; the page shows it under its own title after every source.
- **Nothing is sent.** A kept observation leaves the device only when the person copies or shares its report, or opens a community's form themselves.
- **One report, two forms.** `report.js` in `plain-answer` turns a kept observation into one object, [documented field by field](report-format.md), and writes it as text for a form or as JSON. The page shows it per source under "Your report"; the report action hands a shortcut the text. A source's own word for what was seen comes from the table its adapter reads by, through the registry, so there is one mapping and it runs both ways.
- **What a tester sends when something is off.** Settings → About → Version opens "Version and diagnostics", which lists the build, the system, the model code, each directory's copy and the last check's problem, and the extensions. `diagnostics.js` in `plain-answer` writes those rows, for the page and the native screen alike, from what each already holds and what the app says about the system; "Copy diagnostics" puts them on the clipboard. Nothing in them is about the person, and the app sends them nowhere.
- **What the build declares to Apple** is held to the code: each target carries a privacy manifest, and [`products/ios/privacy.test.js`](../products/ios/privacy.test.js) fails when a target starts using an API Apple asks a reason for without declaring it, or declares one it does not use. [Privacy and data](PRIVACY-AND-DATA.md) is the same facts in words.
- **Usable as steps.** The check action gives a shortcut an answer with parts it can branch on, and the report action gives it the report as text. Siri, the Shortcuts app, the Action button and Shortcuts' own Control Center control all run these same two actions; the app has no Control Center control of its own, which would need another target.
- **The page and the actions share the observations through the app,** not through a second store: the page asks the app for the list and for changes, and asks again when it comes back into view. Neither extension reads them. That needs the App Group.

## Planned system

Of this section, the Safari path is built as described above; the rest is not.

```text
                 ┌────────────────────── iOS / iPadOS app bundle ──────────────────────┐
 App Store page  │  Safari Web Extension          Share Sheet extension    SwiftUI app │
 in Safari ──────┼─▶ content script                (App Store → Share)                 │
                 │      │ messages                          │                    │     │
                 │   background script ── native msg ──▶ ┌──┴────────────────────┴──┐  │
                 │                                       │   shared on-device core  │  │
                 │                                       │   + App Group cache      │  │
                 └───────────────────────────────────────┴────────────┬─────────────┘──┘
                                                                      │ HTTPS, conditional
                                                          community provider feeds
```

- **One app, two extensions.** The containing SwiftUI app, a Safari Web Extension, and an extension reachable from the Share Sheet.
- **Shared cache.** The three targets share a versioned cache and settings through an App Group. Both extensions must work when the app is not running.
- **Safari path.** For Safari where it shows an App Store page; an iPhone was seen not to, so there the Share Sheet path is the way in. The content script recognizes the listing and renders the section. It cannot call native code directly; it messages the extension's background script, which uses native messaging to reach the shared core and cache.
- **No backend.** The only network traffic is to the community providers, to Apple for the icons of the apps on screen, for its App Store badge, and for an app's name when an action is given one the directories do not have or a person's screenshots hold one (`itunes.apple.com`, `mzstatic.com`, `toolbox.marketingtools.apple.com`), and to a provider's site when the user chooses to report.
- **Later surfaces.** Chrome on desktop and Safari on macOS reuse the web section and the portable core, with their own storage and packaging.

**The shared on-device core is `compat-core`.** Adapters, merge rules and link rules stay in that one JavaScript package. Browser extensions import it; the native targets run the same file through JavaScriptCore. Swift owns networking, the cache, settings and all UI. The reason and its condition are in [Decisions](DECISIONS.md). Today the shell app and both extensions show pages drawn from `packages/web-section`, and the core runs in those pages. The actions for Siri and Shortcuts are the first native callers: they run the core in JavaScriptCore and draw their two small cards in SwiftUI. The app's screens follow them, one place at a time and switched off in a build until they are whole: a native screen asks the same script what it shows, gets rows and parts back as JSON, and draws them with system views. No screen holds a reading rule or a sentence of its own. How fast any of that is on a Duo has not been measured.

## Data flow

```text
provider feed ─fetch─▶ raw JSON ─normalize─▶ snapshot of observations ─store─▶ cache
                                                                                │
listing URL ─parse─▶ App Store ID ──────────────── look up by ID ───────────────┘
                                                        │
                                          observations from each provider ─merge─▶ what the user sees
```

Built in the core: parse and normalize. Built in the shell app, its two extensions and its two actions, as a first cut: fetch, store as one file per provider, and look up by ID. A person's own observation is not in this flow: it is kept beside it and never merged into it. The merge shown to users is the design direction's proposal, not an accepted policy.

## Rules that hold everywhere

- **Identity is the numeric App Store ID.** No matching by name.
- **Observations are kept per provider.** The view shown to users is derived from them and can always be traced back.
- **Three questions stay separate:** presentation, basis, and whether a device was used.
- **Three times stay separate:** when we fetched, when the provider last updated, and when the evidence was observed. A fresh download does not make old evidence current.
- **Provider data is untrusted input.** It is validated, bounded, rendered as text, and only `http` and `https` links survive.
- **Failure is isolated.** One bad record does not fail a feed. One failed provider does not affect the others. A failed refresh keeps the last good snapshot.
- **Providers are registry entries.** No surface keeps its own provider list. A provider without a feed is still a full entry: a link and report destination.
- **Unknown stays unknown.** Missing fields are null, unrecognized provider values are reported, and nothing is filled in by guessing.

## Not designed yet

- Cache format, refresh intervals and size limits. The shell keeps one atomically written file per provider and uses provisional intervals; the lasting choice, and the cache the extensions will share through an App Group, wait for measurements on a device.
- The merge policy and the compact vocabulary users see.
- Everything visual. That belongs to the experience worker.
