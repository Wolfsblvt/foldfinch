# iOS app

## Meaning

The Foldfinch app for iPhone and iPad, its Safari Web Extension, its Share Sheet action and its two actions for Siri and Shortcuts. **The app's screens are native SwiftUI,** rebuilt from the accepted [design direction](../../design/direction/README.md); see [the native screens](#the-native-screens). The direction's page is still inside the app, shown full screen when a photograph asks for it, so each run can set the two side by side. It leaves the app once Wolf has used the native screens on his Duo.

## The page inside the app, while it stays

- Asked for with `native=0` in a photograph's scene, or with `Switches.nativeInterface` off, the app opens the bundled design direction as the prototype alone, edge to edge. The page fills the display, puts its controls where the system keeps room for them, and switches layout as the display changes shape.
- **Looks up real apps.** It downloads the two directories' public data files, [WorksOnDuo and DuoKits](../../docs/providers.md), and keeps the last good copy of each on the device, so a lookup works offline and says how old its data is. It sends the communities nothing about the person or what they look up, keeps no cookies, and has no server of its own. A copy checked in the last 12 hours is not fetched again; **Settings → Check for newer data** asks now.
- **Shows app icons.** They are behind a build switch, `Switches.iconsInApp` in [`Foldfinch/App/Switches.swift`](Foldfinch/App/Switches.swift), on by default; the list Siri offers has its own, off. Icons come from [Apple's lookup](../../docs/providers.md#apples-lookup-for-app-icons) by App Store ID, up to twenty apps per request and no faster than Apple's stated pace, so a screen of rows fills from one request and then stays: each icon is kept on the device for 30 days. Several apps in one request is [not a form Apple documents](../../docs/providers.md#the-list-form-used-and-not-documented-for-id); it is used by the owner's decision. Apple sees which App Store IDs were asked for, and nothing else. An icon appears in a row, and in an answer beside Apple's "Download on the App Store" badge, which opens the app's store page. An app without an icon keeps its lettered tile. **The badge is not in this repository.** The app fetches it from [the address Apple's own embed uses](../../docs/providers.md#apples-badge) and keeps it as long as Apple's answer allows; while it holds no badge it shows no icons and asks for none.
- The page itself cannot reach the network. It asks the app for a directory's file by provider id, and for icons by App Store ID; the addresses come from the registry in `compat-core`, written into the bundle at build time, and from `IconStore`.
- **Wears the chosen look.** The page is drawn to the [design direction sheet](../../design/sheet/README.md): its Day and Night grounds, gold for the one main action and for what is the person's, words in ink, the picture leading the answer, and the light colour code on the drawing's lines. Native symbols, the system's glass and motion are not part of this; they come with the native interface.
- **Has an icon, and two more to choose from.** Night is the one it comes with. **Settings → Appearance** offers Gold and Paper, and the app asks the system to change its icon; the system confirms the change itself. The three are written into the asset catalog by the [identity's exporter](../../brand/README.md). Not seen on a device yet.
- **Settings → Appearance** also turns the colour code off, so every drawing is in ink. The Safari section and the Share Sheet lookup do not follow that choice yet: they always draw with the colour code.
- **Has the Library as its second place:** the apps a person has, each with what the sources say, and beside it what they saw themselves. What was kept in the Shortlist is in it. The library, the default report site and the colour choice are kept on the device, with the name and maker of each kept app that no directory lists.
- **Adds apps from screenshots.** Library → **Add from screenshots** leads to the list of apps in Settings by steps, and its button opens the app's own page in Settings, which is the one page an app may open. The person chooses the screenshots in the system's photo picker (`PHPickerViewController` for the page, SwiftUI's `PhotosPicker` for the native screen), which hands over only what they chose: the app asks for no access to the photo library. [`Screenshots`](Foldfinch/App/Screenshots.swift) reads each picture with the system's text recognition, on the device, one at a time, and keeps none. The core gets each picture's lines of text with where they sit and finds the list by that, in [`shots.js`](../../packages/plain-answer/src/shots.js). Names the directories have are placed on the device. The others go to [Apple's search](../../docs/providers.md#apples-search-for-finding-an-app-by-name), one request each, no faster than Apple's stated pace: [`ApplePace`](Foldfinch/Actions/ApplePace.swift) counts them together with the icon lookups. The screen counts out how far it is, can be stopped and taken up again, and says when Apple asked to wait. [`NameLookups`](Foldfinch/App/NameLookups.swift) does that asking and keeps the names and answers on the device until the apps are added, so it goes on when the person leaves the app, as the system's continued-processing task with its progress in the system's place, and after the app was closed it goes on from where it stopped.
- **Not seen on a device:** all of adding from screenshots. How well a real picture reads, above all: the rules that find the list were written to the look of the two lists on an iPhone Duo on 16 December 2026 and are tested on made-up screens. Also the picker, the button into Settings, and Apple's answers to many names at once. And the looking up with the app behind: whether the system grants its continued-processing task, how its progress shows, whether it holds for a long list, Apple refusing at the real pace, and taking it up after closing the app from the app switcher. In a browser it was checked against a stand-in that keeps the lookup across a reload.
- Tells the page its version and build number, the system's version and the device's model code. **Settings → About → Version** shows the first two in its row and opens "Version and diagnostics", which shows them all with each directory's copy and the extensions, and copies them as text for a tester to send. From iOS 26.2 the system says whether the Safari section is turned on, and the screen says so; it never says whether a Share Sheet action is on, and the screen says that instead of guessing.
- **Declares what it uses.** The app and each extension carry a privacy manifest, `PrivacyInfo.xcprivacy`: no tracking, no collected data, and for the app the two APIs it uses that Apple asks a reason for, its own settings (`CA92.1`) and the age of its cached icon files (`C617.1`). The extensions use neither. [`privacy.test.js`](privacy.test.js) holds the manifests, and the export compliance answer in `project.yml`, to the Swift sources. [Privacy and data](../../docs/PRIVACY-AND-DATA.md) says the same in words.
- Tells the page which extensions this build carries, and opens Safari's extension settings when the setup screen asks. A build without one of them says so on that extension's setup screen.
- Opens a web link in the browser. Nothing else can leave the page by itself.
- **Shares the person's own report.** "Your report" on a kept observation shows all a community would get. Its Share button asks the app for the system's share sheet, with the text, or with the JSON as a file named for the App Store ID. Where it goes from there is the person's choice in that sheet; the app sends nothing. Not seen on a device yet.
- **Settings → Prototype controls** opens the prototype's own controls: surface, app, situation, appearance, text size. On the stand-in Safari and Share Sheet pages, which have no Settings, a round button in the lower corner opens them.
- Launched with `-scene`, it opens one screen directly, for example `-scene "tab=settings&theme=dark"`. The keys are listed in the [design direction](../../design/direction/README.md). This is how one build is photographed on many screens. **A launch that names a scene reads the bundled sample and contacts no one**, so photographs are repeatable and cost the communities nothing.

## The native screens

The app's screens as system views, in [`Foldfinch/Native/`](Foldfinch/Native). A build shows them: `Switches.nativeInterface` in [`Foldfinch/App/Switches.swift`](Foldfinch/App/Switches.swift) is on. The page stays in the app until Wolf has used the native screens on his Duo. A photograph asks for it with `native=0` in its scene, and each run still takes a few of the page, to show that it opens. The design direction shows all of its screens without a simulator.

What the Share Sheet's lookup draws too is in [`Foldfinch/Answer/`](Foldfinch/Answer), which the app and that extension both compile: the core, the look, the two drawings and the parts of an answer.

- **All of them:** Look Up with its search, counts and filters; one app's answer, with both drawings, what each source says and where owners report; the key to the drawings; the sheet that says where a report goes; Communities with each source's page and the default report site; and Settings with its directory data, Appearance, the setup screens for Siri and Shortcuts, the Share Sheet and Safari, Privacy and "Version and diagnostics"; and the Library with its counts, filters and Apple's own apps apart, "What I've seen", "Which app?" with Apple's search when asked, "What do you see?", a note, "Your report", and "What you saw" on an answer; and adding apps from screenshots, every stage of it, with the system's `PhotosPicker`. First use shows the ways in above Look Up's list until the person picks something, as the page does. App icons arrive over the letters as the page has them, and an answer shows Apple's badge beside its icon. SwiftUI cannot draw SVG data, so `Badge.swift` draws the badge's filled paths exactly as Apple's file gives them, and a badge using anything else is not drawn, which keeps every app on its letter.
- **The words and the rules stay in the core.** A native screen asks the core what it shows and gets plain data back: [`screen.js`](../../packages/plain-answer/src/screen.js) in `plain-answer` gives a list its rows, the line above it and its filters, and an answer its parts. Swift decides how a part looks and never what it says. A test holds what the bundled script answers to those functions.
- **The bars are the system's own.** The four places are a `TabView`, each with the system's navigation and toolbars. Apple's guidance for iPhone Duo is that the system then stands those bars in a column beside the display when it is folded, or open and held wide, and lays them along the top and bottom when it is open and held upright. Nothing in the app places a bar by hand.
- **Two panes when there is room.** From 700 points of width the list leads and the answer trails, half the display each, so nothing crosses the fold. Narrower, the answer comes over the list.
- **The drawings are drawn in Swift,** line for line from [`draw.js`](../../packages/web-section/src/draw.js) in `web-section`, and the colours are the [sheet](../../design/sheet/README.md)'s. Symbols, glass, the text sizes and the size a person chose for text are the system's.
- **It keeps what the page keeps.** The saved apps and the default report site are read from, and written to, the same record the page uses, so a person switching between the two interfaces sees the same shortlist.
- **Adding from screenshots looks up as the page does.** The native screen hands the names no directory has to `NameLookups`, so the looking up goes on when the person leaves the app, and a review it was working on is there again after the app was ended. It says how far it is as the page does: what the directories found, a bar of what Apple found, what needs a look and what still waits, the minutes to go or when Apple will be asked again, and what happened while the person was away. What is found so far can be added while the rest is still looked up, and the Library keeps a line about the lookup until its apps are added.
- **What a person meets, against the page:** the bars are the system's, in a column beside the display folded; the page's own Settings → Prototype controls are not there; everything else is in the same place and says the same words. The saved apps and the default report site are the same record, so nothing kept is lost.
- **Motion and larger text:** what moves is what the direction moves, between 150 and 380 ms; with Reduce Motion every change happens at once. App names and the words for answers wrap at larger sizes rather than being cut off, and the photographs show Look Up and an answer at an accessibility size.
- **Not seen on a device:** all of it. The photographs are of the simulator.

## The Safari extension

Embedded in the app as `PlugIns/SafariExtension.appex`. Once it is turned on in Safari's settings and allowed on `apps.apple.com`, an App Store app page in Safari gets one section under the app's name: what the communities say about that app on the Duo, marked as added by Foldfinch and not by Apple. It opens in place to the same rows the app shows, leads to the communities' own report routes, and can be hidden.

- **It asks for App Store pages and nothing wider.** The manifest names `https://apps.apple.com/*` and the permission to talk to its own app. It carries no remote code and loads no font, image or script.
- **It reads which app from the page's address,** by numeric App Store ID. Nothing on the page is read as data, and nothing about the page or the person leaves the device.
- **The page script does no fetching.** It asks the extension's native code, which is the same `FeedStore` the app uses, for each directory's records about that one app. A directory's whole file never enters the page.
- **It works when the app is not running,** and without the App Group: a build signed without one keeps a second copy of each directory in the extension's own container.
- **An iPhone is sent past the page.** Seen on an iPhone Duo on 10 December 2026: App Store links open the App Store app, and Safari shows no page for the section to sit on. Measured from a desktop: asked as an iPhone, `apps.apple.com` redirects an app's address into the App Store app; asked as a Mac, which is what an iPad's Safari says by default and what "Request Desktop Website" does, it shows the page. The extension stays in the build. Wherever the app presents it, the app says that it does nothing on the Duo by default; its setup screen says so first, points to the Share Sheet action, and gives its steps for an iPad. "Request Desktop Website" has not been tried on the Duo, and nobody has looked on an iPad.
- **Not seen on a device:** all of it. The section has been looked at in a desktop browser on Apple's real page markup with a stand-in for the native side; the message path, the real page and the real fold have not.

## The Share Sheet action

Embedded in the app as `PlugIns/ShareExtension.appex`. In the App Store app, Share and then **Check Duo compatibility** opens the lookup for that app over the store: the answer, what each source says, and links to the communities. There is nothing to turn on. On an iPhone this is the way to see the answer from the store, and the app's first-use cards and settings lead with it.

- **It is an action, offered for a link or for text,** and not for files. The system cannot be told to offer it for App Store links only, so it also appears when something else is shared; then the lookup says there is nothing to check and names the site the link goes to.
- **It reads which app from what was shared,** by the numeric App Store ID in a link. A name is never matched. An app no directory lists still gets an answer; its name is read out of the shared link and is only shown.
- **Its screen is native,** [`Lookup.swift`](Foldfinch/Answer/Lookup.swift), made of the same parts as the app's answer and with the words the design direction has for it. The extension carries `core.js` and runs it itself, on each directory's records about that one app, which come from the same `FeedStore` and the same cut as the Safari extension's. It shows no icon, no key to the drawings and no default report site: those are the app's, and the extension reads nothing the app keeps about the person. Drawings are always in colour there for the same reason.
- **A link may not open.** An extension in the Share Sheet is not promised that. A tapped link asks the system to open it; when the system refuses, the link is copied and the lookup says so.
- **Reporting is in the sheet, and may end on a copied link.** The routes are the app's. A tap asks the system to open the community's form; when the system refuses, the form's link is copied and the lookup says to paste it in Safari. When it opens, the app's App Store link is on the clipboard for the form.
- **Done closes it, and so does a pull down from the top.** Done is the system's button in the system's bar, drawn as the ✕ the app's other sheets have; VoiceOver calls it Done. On the first build on a Duo, when the screen was a page, the system's own swipe to close did not get the pull: the page stretched and stayed. `LookupViewController` watches the same pull and closes when it is let go far enough down or flicked. It ends the request whenever its screen goes away, so nothing is left waiting if the system closes the sheet itself.
- **No saving from the sheet yet.** The library is kept by the app where an extension cannot reach until a signed build has the App Group.
- **It works when the app is not running,** and without the App Group, keeping its own copy of each directory.
- **Seen on an iPhone Duo on 10 December 2026:** the action is in the App Store app's Share Sheet, opens, finds the app by its ID and draws its answer.
- **Seen on an iPhone Duo on 10 December 2026, on the next build:** letting go of a pull down closes it. It looked like scrolling while it lasted: the page stretched over a grey gap and nothing said that letting go would close. The screen now moves down with the finger instead of stretching, and a line above it says "Pull down to close", then "Let go to close" with a tap from the device once letting go will.
- **Not seen on a device:** the native screen in the Share Sheet, the screen following the pull and the line above it, where the system puts the sheet folded and unfolded, and whether a link or a community's form opens.

## The actions for Siri and Shortcuts

Two App Intents in the app itself, in [`Foldfinch/Actions/`](Foldfinch/Actions). They need no extension, entitlement or App Group, and they show up in Shortcuts, Siri and Spotlight without the person setting anything up.

| Action | What it does | What it hands a shortcut |
| --- | --- | --- |
| **Check Duo Compatibility** | Finds the app, says what the sources hold, shows it as a card | An answer with the app's name and App Store ID, the answer in a word and in a sentence, Tested on a Duo, Sources Disagree, Listed, and the App Store link |
| **Report How an App Runs** | Does the same, then asks "What do you see?", keeps the choice as the person's own, and asks for a note in their own words | The report as text |

- **What to say:** "Report an app in Foldfinch", "Check an app with Foldfinch", and a few variants; the app also answers to "Fold Finch". Siri then asks which app.
- **In one sentence:** "Report Netflix in Foldfinch", "Check Netflix with Foldfinch". This works for the apps the system was told by name ahead of time, and for no others: a phrase cannot take a name nobody announced. `AppLookup.suggested()` names up to 100 (`AppLookup.named`): the apps the person has an observation about, the ones last asked about, then listed apps, the most widely listed first. Each also answers to its short name, the part before a subtitle. Apple allows an app 1,000 phrases, counting each once for every value; four phrases carry an app. The names reach the system when the app is opened and whenever the list changes, so one sentence does not work before the first launch. The last 40 apps asked about are kept on the device with their names for this, in the app's own settings; nothing of it is sent.
- **Answering "What do you see?":** tap one of the six, say its name or its place ("the second one"), or say it another way. The six are a `SeenChoice`, offered like an app: shown as suggestions, and what is said instead goes to `SeenChoiceQuery`, which has the core read it (`sightingSaid` in [`sightings.js`](../../packages/plain-answer/src/sightings.js), where the phrases are).
  - A label, a phrase or a place, with or without small words around it ("it's just letterboxed"): that choice.
  - A longer sentence holding one choice's phrases: said back first, "I took that as 'Black bars'. Is that right?", and kept as the note. A no shows the six.
  - A sentence naming none, two, or the opposite of one: the six are shown to choose from, and the sentence is kept as the note.
  - `Heard` holds the sentence between the search and the action, because the system hands the action only the choice.
  - **What the phrases cannot place goes to Apple's on-device model** ([`ModelReading.swift`](Foldfinch/Actions/ModelReading.swift)), where the device has one. It may answer one of the six or "unsure", and its reading is said back like any other. It is made ready when the question is asked and given 4 seconds; with no model, a slow one or a refusal, the six are offered and no error is shown. Nothing leaves the device. It is behind a build switch, `Switches.modelReadsSentences`. The hosted build has no such model, so its photographs show the fallback.
- **The note:** after the choice the report action asks "Anything to add, in your own words? Say it, or say no." The observation is kept before that question. A shortcut can fill the note in, or switch the question off with "Ask for a Note".
- **An app no directory lists** is reported like any other. The check action, which ends at the answer, says for such an app how to keep what one sees.
- **Finding the app:** a name, an App Store link or an ID. The directories on the device are searched first, and [Apple's search](../../docs/providers.md#apples-search-for-finding-an-app-by-name) only when they do not hold exactly one app called that. A lone match that is not called exactly what was said is confirmed first. iOS does not tell an action which app is in front.
- **Choosing between several:** up to five apps, each with its maker and its name with a number in front, so the number is read out with it. No icons: Apple's badge cannot sit beside an icon in a list the system draws, so they are off until Apple has answered (`Switches.iconsInPickList`). The list is the system's own; the app gives each entry its number as another name it answers to ("2", "two", "number two", "the second one"), which is how an App Intent says what an entry may be called. Tapping one works wherever the list is shown. Whether Siri takes the number by voice is for a Duo to show.
- **The core runs here natively:** `Core` runs `core.js`, the same `compat-core` the pages use, in JavaScriptCore. `resources.mjs` builds that script from [`Foldfinch/core/core.js`](Foldfinch/core/core.js).
- **What a person saw** is kept by `SeenStore` as one file in the app's Application Support folder, which a device backup includes. The page shows it under "What you saw" on an answer and under "What I've seen" in the Library, and can add, report, copy and remove, and add or change a note. Nothing is sent anywhere.
- **Adding by hand:** the plus on "What I've seen" asks for the app first. The page searches the directories itself. For an unlisted app the person can tap "Look for … in the App Store", and the page asks the app, which asks [Apple's search](../../docs/providers.md#apples-search-for-finding-an-app-by-name) as an action does.
- **The list of six** is the one in [`packages/plain-answer`](../../packages/plain-answer/README.md). A test fails the build if `Sighting.swift` and that list differ by a word.
- **Action button and Control Center** run the same actions through the system's Shortcut slot and the Shortcuts app's own control. The app has no control of its own; that would need a widget extension.
- **Launched with `-action`,** the app shows what an action would say and show instead of the page, for example `-action "app=netflix"` or `-action "app=petit&saw=bars&note=Only_when_turned_sideways"`. It runs the same lookup, core and wording as the action, on the bundled sample, and keeps nothing; `&then=1` shows only what follows the question, and `-action "named=1"` shows the apps the system is told by name. This is how a run photographs the actions, because the simulator's Siri and Shortcuts cannot be driven from a script.
- **Not seen on a device:** all of it. Whether Siri hears the name, how it reads an answer aloud, the confirmation, the choice between several apps, the note question and what Siri makes of a "no", one sentence with an app's name in it, the cards, the Action button, Control Center, and how long the core takes over a 3 MB file.

## What it is not

- Not yet without the page. The page, `DirectionView` and the bridge are still in the app, for photographs.
- No entitlements file. The build is unsigned; whether a signed build has the App Group is settled where it is signed. Until it has, the app and each extension keep their own copies of the directories.
- No extension icons. None is drawn yet, so Safari's settings and the Share Sheet show the system's placeholder.
- No decided refresh policy. The intervals are provisional and listed under [Decisions → Open](../../docs/DECISIONS.md#open).
- No dark, tinted or clear look for the icon. Each of the three icons is one picture, and the system makes of it what it can.
- The page does not follow the system's text size. The native screens do.

## Layout

```text
Foldfinch/
  App/               the app entry, the view that shows the page, FeedStore, which fetches and keeps the feeds,
                     and Device, the system version and model code
  Actions/           the two actions for Siri and Shortcuts, the search by name, what a person saw, and the
                     cards they show
  Answer/            what the app and the Share Sheet's lookup both compile: the core, the look, the two
                     drawings, the parts of an answer, and the lookup itself
  Native/            the app's own screens as system views, and what the core gives each of them
  core/              the entry of the script the core runs, its URL stand-in, and their tests; not compiled
  Assets.xcassets/   the launch background
  PrivacyInfo.xcprivacy   the app's privacy manifest; each extension has its own beside its sources
  Resources/         generated, not committed: the built page, core.js, feeds.json, one sample file per provider
SafariExtension/
  SafariWebExtensionHandler.swift   answers the extension's scripts from FeedStore, one app at a time
  web/               the manifest, the page script's entry, the background script, and their tests
  Resources/         generated, not committed: the manifest with the app's version, the page script
                     built into one file, the background script, feeds.json
ShareExtension/
  LookupViewController.swift   holds the lookup's screen and does what only the extension can: reading
                     what was shared, taking a link out, closing
  Resources/         generated, not committed: core.js, feeds.json
Shared/              AppRecords, one provider's records about one app: what either extension reads
ci/                  runner tools, the simulator photographs and the helper that moves the simulator's hinge
showcase/            the list of showcase pictures and the code that makes them from the photographs
store/               the App Store page: its words, and the code that makes its screenshots from the photographs
resources.mjs        writes the three Resources/ folders
privacy.test.js      holds the privacy manifests and the export compliance answer to the Swift sources
project.yml          XcodeGen project; no Xcode project is committed
```

## Build

There is no local Swift toolchain, so the app builds in the [`iOS app` workflow](../../.github/workflows/ios-build.yml). How a run goes is in [Development](../../docs/DEVELOPMENT.md#build-the-ios-app).

On a Mac with Xcode 27 and XcodeGen, from the repository root:

```sh
node products/ios/resources.mjs
cd products/ios && xcodegen generate
```

The build is unsigned. The bundle identifiers of the app and its extensions are fixed in [Decisions](../../docs/DECISIONS.md); signing and delivery to test devices happen outside this repository. A run fails if the built app does not hold both extensions, whole, under their fixed identifiers, or does not hold `core.js` in the app and in the Share Sheet action, or the two actions in its App Intents metadata.

## Photographs

Each run photographs the simulator build with [`ci/screenshots.py`](ci/screenshots.py): every scene on the folded Duo, and a shorter set folded and turned, unfolded, and unfolded and upright. The files are named `duo-<pose>-<scene>.png`. The `action-*` photographs are the app launched with `-action`: what each action finds, says and shows, laid out on one screen. They are not Siri or Shortcuts. The `native-*` photographs are the [native screens](#the-native-screens), what a build shows. `native-share` and its fellows are the Share Sheet's lookup shown inside the app, over an empty ground, because the extension cannot be opened from a script. The few `page-*` photographs are the page, asked for with `native=0`.

Started by hand with `only` filled in, a run photographs just the scenes whose name starts that way, each in every pose: `native` gives the native screens alone. Such a run makes no showcase pictures.

The `native-screenshots-*` photographs are adding apps from screenshots. Six show the made-up pictures as written: `native-screenshots-asking` and `native-screenshots-back` show a long list's made-up counts while it asks, before and after leaving the app, and `native-screenshots-live` is what was found while it still asks. `native-screenshots-read` is different: there the app draws the made-up screens as pictures and reads them with the system's text recognition, as it reads a person's screenshots, so what it shows is what the reading found. It is given twenty seconds longer than the others. Drawn text on a white ground is the easy case; it shows that the picker's path, the reading and the rules hold together, and says little about a real screenshot.

A screen is photographed six seconds after its launch and then again every two seconds until two photographs show the same, three more times at most; the log names a screen that was still changing. All light scenes are photographed before the dark ones, because the simulator redraws everything when its appearance changes and photographs taken soon after have come out black. Both came from one run in which three photographs showed a screen that had not finished drawing.

Beside the photographs the run writes `photographs.json`, which says which file shows which scene, in which pose and appearance. The [showcase pictures](showcase/README.md) are made from it: a captioned set for people outside the project, uploaded as `foldfinch-showcase`. The [App Store images](store/README.md) are made from it too, uploaded as `foldfinch-app-store`. Either list can ask for a scene this script would not photograph anyway, and it is then photographed for them; the App Store list also asks for scenes on the iPhone and iPad, photographed when the run includes those devices.

`simctl` cannot move the Duo simulator's hinge or turn it. [`ci/hinge.c`](ci/hinge.c) does, by posting inside the simulator the event Xcode's own hinge control posts. That event is private and undocumented: an Xcode update can break it, and then the run photographs only the folded pose and says so in its log. The helper is compiled on the runner for the simulator, is never part of the app, and is adapted from [hinge](https://github.com/artemnovichkov/hinge) under the MIT licence its header carries.

## Open

- **Minimum iOS version.** The shell asks for iOS 26, the first release with Liquid Glass. The product's floor is not decided.
- **Swift language mode.** The shell uses Swift 6.
- **The Safari extension has not been seen working anywhere.** It compiles and is embedded. On an iPhone Duo Safari was shown no App Store page. Whether "Request Desktop Website" changes that, whether an iPad shows the section, where the section sits on the real page, whether Apple's page keeps a block it did not draw, and the path from the page to the native code are all unseen. The photographs cannot show it: the simulator run photographs the app, not Safari.
- **The Share Sheet action has run on a Duo once.** The App Store app offered it, and it opened and drew the right app. The pull down closed it on a second build but looked like scrolling; the page following the finger, opening a link or a form from it, and its place on the folded and unfolded display are still to be seen. The photographs show the lookup's screen inside the app, not the action itself.
- **App icons were seen on a device with one app per request; several per request has not been.** On the first test build with icons the app reached Apple, the badge and the icons arrived, and the pace was too slow. A request now names up to twenty apps, and rows are asked about from the top of the screen down. Neither has been seen on a device. `IconStore`'s network code is compiled and not exercised by any test: a photograph contacts no one. Also open: the person's own store, and a sharper icon for the answer, neither of which Apple's documentation shows.
- **The actions for Siri and Shortcuts have not run on a device.** They compile, the build checks that both are in the app's App Intents metadata, and a run photographs what they find, say and show on the sample. Siri by voice, the Shortcuts app, the Action button and Control Center can only be seen on a Duo.
- **Whether the app should have its own Control Center control.** It would need a widget extension, a new target. Shortcuts' own control runs the same action today.
- **The network path is unproven on a device.** It compiles, and the bridge between the page and the app is photographed with the sample. Fetching the real files, the conditional requests and the offline copy have only been reasoned about until the app runs on a phone.
