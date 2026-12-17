# Experience direction

## Meaning

A **proposed** design direction for the whole product experience: the app, the section on App Store pages in Safari, and the Share Sheet lookup, on iPhone Duo folded and unfolded. It is a rendered, clickable prototype built from the real provider specimens through the real core, plus the words and reading rules it proposes. It exists so the direction can be looked at and reacted to before any native code hardens around it.

Nothing here is ratified. The compact vocabulary and the way several sources sit together are still listed as open in [Decisions](../../docs/DECISIONS.md); this folder holds the proposal for them. Once a direction is accepted, the accepted parts move to their lasting homes and this folder is retired or kept as the reference it was judged from.

## Open it

```sh
npm run design:build
```

That writes one self-contained file, `artifacts/design-direction/index.html`, with no network needs. On a desktop, open it from disk.

- **In a wide window** it is a board: one live device you can fold and unfold, controls for app, situation, appearance, text size, motion and transparency, a wall of the key screens, the proposed words, and the open choices.
- **In a narrow window, or with `#solo` on the address,** it is the prototype alone, filling the window and following its shape. On a Duo this is the honest way to look at it: fold and unfold the device and the layout follows. The same controls open from **Settings → Prototype controls**. An iPhone may preview a local HTML file without running its scripts, so on the device it arrives inside the [iOS shell app](../../products/ios/README.md), which shows exactly this view full screen.

A screen can be opened directly by adding a scene to the address, as in `#solo?tab=settings&theme=dark`:

| Key | Values |
| --- | --- |
| `tab` | `lookup`, `library`, `communities`, `settings` |
| `part` | `seen` shows the Library's "What I've seen" |
| `have` | `none` empties the library |
| `shots` | `steps`, `pick`, `reading`, `asking`, `back`, `live`, `review`, `offline`, `blank` or `done` opens adding from screenshots at that stage, with made-up pictures already read. `asking` and `back` show a long list's made-up counts, before and after leaving the app; `live` is what was found while the App Store is still asked. `offline` is what was found when the App Store cannot be reached. `read` asks whoever hosts the page for the pictures: the app then draws the made-up screens and reads them back, and a browser shows its stand-in picker |
| `detail` | `1` opens the answer for the app |
| `app` | an App Store ID from the specimens |
| `report` | `tried`, `wrong`, `missing` opens the report sheet, or on the Share Sheet surface the lookup's report routes |
| `surface` | `app`, `safari`, `share` |
| `shared` | `other` shows the Share Sheet lookup's answer to a link that is not an app's page |
| `open` | `1` opens the Safari section |
| `guide` | `share`, `safari` or `siri` opens that setup screen; `look` opens Appearance; `privacy` opens Privacy |
| `seen` | `add` opens the "What do you see?" sheet over the answer |
| `myreport` | a provider id opens "Your report" over the answer, written for that source; with `as=json`, as JSON |
| `source` | a provider id opens that community's page |
| `diag` | `1` opens Settings' "Version and diagnostics" |
| `scenario` | `fresh`, `loading`, `down`, `offline`, `first` |
| `icons` | `1` draws stand-in app icons, to show where icons go without showing anyone's |
| `theme`, `text` | `light` or `dark`; `default` or `large` |
| `colour` | `none` draws every drawing in ink, as with the colour code turned off |
| `inset` | `top,right,bottom,left` in points: previews a device's safe areas in a desktop browser, with a stand-in clock |

A Duo's safe areas, measured on a device: `inset=0,84,34,0` at 466 × 678 folded, at 678 × 466 folded and turned, and at 951 × 669 unfolded; `inset=82,0,34,0` at 669 × 951 unfolded and upright.

The device frames on the board are 466 × 678 points folded and 951 × 669 points unfolded. Those come from Apple's published screenshot sizes for the two displays (1398 × 2034 and 2007 × 2853 pixels) at an assumed 3x scale. The aspect ratios are Apple's; the scale factor is an assumption.

## What it proposes

### The answer is a picture

Every answer is a small drawing of the unfolded display with its hinge, showing how the app sits on it: two panes for a layout made for the Duo, one filled frame, a phone-shaped block with borders, and so on. The same drawing appears in lists, in the answer, in the Safari section and in the Share Sheet.

The drawing is **solid only when a source says someone ran the app on a device**. In every other case it is hollow. Today that is one record in the specimens and one in 1,297 in the largest feed, so almost everything is hollow, and that is the truthful picture. There are no tiers, medals, percentages or scores.

### The words

| What a source says | Word shown | The line under it |
| --- | --- | --- |
| A layout made for the Duo | **Designed for Duo** | Made for the Duo. It changes when you fold and unfold, or uses the hinge or the outer display. |
| Resizes, no borders | **Fills the display** | Uses the whole inner display, no bars. It may still be the phone layout, just wider. |
| Support is mentioned, no presentation | **Support mentioned** | Said to support the Duo. No word yet on how it looks unfolded. |
| Phone layout with borders | **Letterboxed** | Stays phone-sized when you unfold, with bars on both sides. |
| Mixed behaviour | **Mixed** | Works in some places and not in others. The directory doesn't say where. |
| Listed with nothing established | **Listed, no details** | It's in a directory, but nobody has filled in how it runs. |
| A status this version does not know | **Unknown status** | The directory's own wording is shown. |
| No source lists the app | **Nothing known yet** | No directory has this app yet. |
| Sources differ | **Sources disagree** | The directories say different things about this one. |

"Designed for Duo" was chosen to stay clear of Apple's "made for" badge wording and of "Built for Duo", which is one directory's own label. A source's own word is shown when it is a status this version cannot place; otherwise its record is one tap away.

What a statement rests on gets its own short words: Tested on a Duo, Owner report, Apple showcase, Developer says, Store listing, Press, Build data, Another directory, No source given. The device line has three values, because "they said no" and "they did not say" are different facts: **Tested on a Duo**, **Not tested on a Duo**, **No Duo test yet**. An answer puts the two together as a person would: "No Duo test yet. Going by the app's build data."

### How it talks

The interface speaks like a person who knows the subject, in short sentences, to "you". It calls itself Foldfinch.

- **One plain sentence, not a caveat on every line.** That almost nothing is tested is said once on Look Up, shown by the filled or outlined drawing on every answer, and explained under "How to read an answer". It is not repeated beside every fact.
- **An untested or unknown answer is never dressed up.** Plain wording is not softer wording: "No Duo test yet" and "Nothing known yet" stay exactly that.
- **Loading and failure say what to do,** not what they do not prove: "Couldn't reach WorksOnDuo. Try again in a moment."
- **Legal and provenance lines live in one place.** Independence from Apple and the communities is in Settings → About. Each directory's credit stays under an answer, as its licence asks.

The words and rules are in [`packages/plain-answer/src/reading.js`](../../packages/plain-answer/src/reading.js), with its tests, so this page, the Safari section, the actions and the native screens read an answer by the same rules.

### Several sources, one screen

- **Agreement** reads as that one statement, led by the source with the strongest basis, then the most recent check.
- **Difference** reads as "Sources disagree". Every side is kept and shown side by side with its source. No side is picked, even when one has the stronger basis.
- **Same source.** When two sources cite the same evidence link, the answer says so. Two directories repeating one announcement are one finding.
- **One row per source, always, in a fixed order.** A community with no readable data has the same row as one with a feed; it holds a link where the statement would be. When that community gains a feed the row fills in and nothing moves. This is the part that lets the product get better without a redesign.
- **A source that is still loading or cannot be reached is never read as "nothing known".** The answer says "Checking" or "Couldn't check" and names the source.

### With the whole directories

In the app the prototype reads the directories' real files, about 2,700 apps on 2026-12-09, and Look Up is built for that size.

- **Search** matches as you type: names that start with what you typed first, then a word that starts with it, then anywhere in the name, then the developer. A pasted App Store link is looked up by its ID, and if no directory lists the app, the name in the link is shown with its App Store ID. The field has one focus ring and a clear button.
- **A row of answers** under the count narrows the list: Tested on a Duo, then each word, each with its number. The better answers come first, so Support mentioned sits before Letterboxed. The numbers are the honest picture in one line: how little is tested, how much is said or inferred.
- **The saved copy shows first.** Answers appear from what is on the device while the app asks for newer data. A directory that arrives later fills in without taking the keyboard or the scroll position.
- **Old data says so.** Offline, or when a directory cannot be read, the last good copy stays and a note says when it was downloaded. Nothing read at all is "Couldn't load the directories", never "no apps".
- **Settings → Directory data** shows when each provider last updated its data and when this copy was downloaded, with **Check for newer data**. An answer no longer repeats it.
- The first-use cards stay until the first app is opened.

The joining, counting and search are in [`packages/plain-answer/src/library.js`](../../packages/plain-answer/src/library.js) and the conversation with the app in [`live.js`](live.js), both with tests.

### App icons are decoration

An app's own icon makes a list of thousands quicker to scan. It never carries meaning: the picture of the answer stays the answer.

- **The letter first, the icon when it arrives.** Every row is drawn at once with its lettered tile. The icon fades in over the letter and moves nothing. An app with no icon keeps its letter and looks finished.
- **Only what is on screen is asked about**, from the top down, the app someone opened before the rows around it. A row that scrolls away unanswered is not asked about, and neither is a row put away by a filter, a search or another tab.
- **In an answer, Apple's badge sits under the name** and opens the app's store page. Apple's terms treat an icon as promotion for its app and ask for the badge beside it. The app fetches the badge from Apple and sends it to the page with the icons; the badge is shown when the icon is, and no real icon is shown without it. Rows carry no badge: a badge on every row would turn the list into a wall of them.
- **The app sets the pace.** It answers with what it holds and says when to ask again, so the page works the same whether icons come one at a time or a screen at a time.
- **Settings → About** opens with the finch beside the name, drawn, once: the only place the app shows its name as its identity. Under it are five short rows, with the version first. **Private** is one line and opens **Privacy**: what leaves the device, which includes that Apple is asked for the icons of the apps on screen and for its App Store badge, and what stays. At its end, **Privacy, in full** opens the repository's privacy page in the browser.
- **Settings → About → Version** names the version and build and opens **Version and diagnostics**: what a tester sends when something is off: which build and system, the model code, how many apps each directory's copy lists, when it was downloaded and why the last check failed if it did, and whether the extensions are in the build and turned on. What the system does not say is shown as not known. **Copy diagnostics** puts the same rows on the clipboard as text, with times in UTC so they read the same for whoever receives them. It holds nothing about the person and is sent nowhere. `diagnostics.js` writes the rows, and its test holds the words.

The asking and remembering are in [`icons.js`](icons.js), with tests. The fetching is the app's, in `IconStore`; this page never holds a real icon.

### Reporting is first-class

"What owners say" sits directly under the answer, above the per-source list, with quick links into the two owner-report communities and one primary action: **Report how it runs**.

The report sheet routes by what the person wants to say. It follows a finger dragging it down and closes when let go far enough, or flicked; a short drag settles back. Their own experience goes to a community that collects owner reports. A correction goes to the source whose record is wrong. A missing app goes to the directory that could list it. The app sends nothing itself and prefills nothing; where a form has no documented prefill, the action is "Copy link and open". A person can choose a default report site.

**Communities is where each source gets its due.** Owner communities come first, then the directories. In the list, each source's address sits under its name, as text, taken from the app's own list of sources. A community's page says what kind of evidence it holds; what the app reads from it, and how many apps; how many of those were tested on a Duo; its reuse terms, the credit shown beside its answers and a link to its licence; and, for a community the app reads nothing from, that and why. A directory's page lists its own words beside what the app shows for each, so its maintainer can check how it is read. "Reporting there" gives the address of its form, what reporting there is like, and what a report from the app says in its words. These lines are the registry's, so no screen keeps its own facts about a source.

### Folded and unfolded

- **The app fills the display, in one colour, to every edge.** The system draws its clock and home indicator over the app; nothing of another colour marks where they are.
- **The controls go where the system keeps room for them.** On three of the Duo's four poses the system keeps a column on one side for vertical bars, with its clock at the top. The toolbar sits in that column under the clock and the tabs at its foot, so the column is used and the content beside it runs the full height, to the bottom edge. Folded and turned on its side, the system shows no clock and the toolbar starts at the top of the column. The column can be on either side; the controls follow it.
- **Unfolded and upright, the bars are horizontal.** The system keeps a tall band at the top with its clock at the trailing end. The toolbar shares that band, and on the list the title does. The tabs float at the bottom.
- **Folded:** one column of content beside the controls.
- **Unfolded:** two equal panes split on the hinge. The list is on the leading half and the answer on the trailing half. Nothing crosses the fold, so half-folding changes nothing.
- **On a device with no such column,** an ordinary iPhone or an iPad, bars are horizontal: toolbar at the top, tabs floating at the bottom. With two panes each bar stays on its own side of the middle.
- **Unfolding adds, it never rearranges.** The answer keeps its place and size; the list arrives beside it. Selection, scroll position, open evidence and an open sheet all survive the fold. Sheets stay on the trailing half.
- **Going back.** With one column, Back is the first button of the toolbar: under the clock in the system's column, or at the leading end of a horizontal toolbar. A swipe to the right on the answer goes back too, and the answer follows the finger while it does. Tapping the tab you are already in also steps back to its list, with the list where it was left; tapping it again goes to the top.
- **Four places:** Look Up, Library, Communities, Settings. The Library took the Shortlist's place, not a fifth.

Apple's guidance used: the Human Interface Guidelines and [Preparing your app for iPhone Duo](https://developer.apple.com/documentation/technologyoverviews/preparing-your-app-for-iphone-duo).

### Motion, glass and accessibility

- Motion carries meaning only: the answer pushes in from the list when folded, evidence opens in place, a late source's row arrives without moving the rows above it. Durations sit between 150 and 380 ms and every transition can be interrupted.
- With reduced motion the same changes happen at once; nothing is conveyed by movement alone.
- Glass is used for controls and navigation only. Content sits on plain surfaces. With reduced transparency the controls become solid.
- Larger text reflows rather than truncates. Light and dark share one hierarchy. Meaning never rests on colour alone: every answer has a drawing, a word and a line of text.

### The Safari section and the Share Sheet

The Safari section is one line under the app's name on its App Store page, marked as community data that an extension added and Apple did not. It opens in place to the same rows as the app, and it can be hidden.

**The section in the prototype is the section the extension ships.** Both draw it from [`packages/web-section`](../../packages/web-section/README.md), which also holds the answer's rows and their styles for the app's own page, so the two cannot drift apart. Only the App Store page around it is a stand-in here. In the real section, reporting opens in place, because a page has no sheet of its own to raise.

The Share Sheet lookup shows the whole answer and the links to the communities without leaving the App Store. **The lookup in the prototype is the lookup the action ships,** drawn from the same package. It has a line at the top that stays, with the action's name and Done. The system does not promise an extension in the Share Sheet that it may open a link, so a tapped link is copied when it cannot open, and the lookup says so. Reporting opens in place with the app's routes, and a community's form gets the same treatment. There is no "Add to library": the library is out of an extension's reach for now. Anything can be shared to the action, so a share that is not an app's page gets "Nothing to check here". The system decides where the sheet sits; the prototype's placement is a guess.

**Turning them on** is its own screen for each, under Settings → In the App Store and Safari, and from the first-use cards. **The Share Sheet comes first everywhere.** Seen on an iPhone Duo on 10 December 2026, App Store links open the App Store app, so on the phone the Share Sheet is the way to see the answer from the store.

- Numbered steps, one action each, with the system's own names for things.
- **A button wherever the app can take the person there.** "Open Settings" opens Safari's extension settings directly on iOS 26.2 and later, which is the first version that lets an app do that; on an older system, or if that fails, it opens the app's own page in Settings, and the written path stays under the button. The Share Sheet has nothing to switch on, so its button opens an App Store page to try it on.
- **A build without the extension says so.** The app tells the page which extensions it carries. Where one is missing, its row and its screen say "Not in this build yet" and show how it will work, instead of sending someone to look for a switch that is not there.
- **Safari carries a note wherever the app presents it:** it does nothing on the Duo by default, because App Store links open the App Store app. Its first-use card and its settings row say so in a line. Its screen says so above its steps, with a way straight to the Share Sheet screen, and gives the steps under "On an iPad".
- **The Share Sheet screen says both ways back:** Done, or a swipe down.
- Not there yet: showing whether the Safari section is on. The system can report that from iOS 26.2, but only for an extension that exists.

### What you saw

A person can keep what they see an app do on their own Duo. It is theirs, and the screens never let it read as a source.

- **On an answer** it sits under its own title, "What you saw", after every source, with a mark that says Yours. Each one shows what was seen, the note, and when. From it: **Your report**; **Add a note** or **Edit note**; and **Remove**.
- **Your report** is a sheet over the app's answer. It shows all a community would get, for one community at a time: the four are chosen across the top, the person's default first. It is shown as text for a form or as JSON, in the shape of [the report format](../../docs/report-format.md), and a line under it says whether that community has a word of its own for what was seen. **Copy** and **Share** take what is shown; Share hands it to the system's share sheet, the JSON as a file. Below, "Take it to" that community: what reporting there is like, **Copy and open their form**, their listing for the app where they have one, and **Make my default**. The sheet says first that nothing is sent. The scene key `myreport=<provider id>` opens it, and `as=json` shows the JSON.
- **Adding one** is a sheet with one question, "What do you see?", six choices and room for a note. The six: Black bars, Fills the display, Made for the Duo, Stretched or blurry, Cut off or covered, Crashes or freezes. Each has a line saying what it looks like. The sheet says it is kept on the device and nothing is sent.
- **In the Library** they are listed under "What I've seen", each with its note and leading to its app. The title has a plus beside it, and it is there when the list is empty too.
- **The plus** opens "Which app?": the search Look Up uses, over the directories on the device, or an App Store link. When the app is not listed, a button offers to look for the name in the App Store and says that this sends the name to Apple. The rows there carry no icons, because Apple's badge is not beside them. Choosing an app leads to "What do you see?". The scene key `pick=<words>` opens it with the words typed.
- **The same six, word for word, are what Siri offers.** The list lives in [`packages/plain-answer`](../../packages/plain-answer/README.md), and a test holds the native list to it.
- In a browser and in the photographs two examples stand in, and a change lasts as long as the page. In the app the list is the person's own, kept by the app.

### Your library, and adding apps from screenshots

**Chosen by the owner on 16 December 2026, and built in the app for the first outside test.** The choices are in [Decisions](../../docs/DECISIONS.md#your-library-takes-the-shortlists-place-and-is-filled-from-screenshots). In the app the picker is the system's and the reading is the system's text recognition on the device; a browser and this board have stand-ins for both and for the App Store search.

A library is the apps a person has, each with what the sources say about it on the Duo. It took the Shortlist's place, because both are the same list: apps I care about, with their answer. What a person kept in the Shortlist is in it.

- **Library** is the second place. Under its title: **Apps** and **What I've seen**, the list the Shortlist had, unchanged.
- **Apps** opens with a count and how many were tested on a real Duo, then the same row of answers Look Up has, counted for these apps, then the apps A to Z. A row shows the sources' answer as everywhere. Where the person kept what they saw, a line under it says so, marked in gold as theirs.
- **An app no directory has** is what the library offers something for: a card says how many there are, narrows the list to them, and says that the person has the app and can be the first to say how it runs. It is counted only once every directory has answered, so "still loading" never reads as "nobody knows".
- **The bookmark became "Add to library".** Keeping what you see of an app puts the app in the library.
- **Empty**, it says so in a line and offers the two ways to fill it: **Add from screenshots**, and **Add one by name**, which is "Which app?" again. Unfolded, the steps are beside it.

**From screenshots** is one screen in stages.

1. **The steps.** Leading a person to their list of apps is steps, because the system gives an app no documented way to open that list. The button opens Foldfinch's own page in Settings, which is the one page an app may open; from there the list is one step back. Then: screenshot the whole list, come back, choose the pictures. The list in the App Library works too, and the screen says what is different about it: it also has apps that are not downloaded right now. Before the pictures are chosen the screen says what goes to Apple: only the names no directory has.
2. **Choosing** is the system's photo picker, so Foldfinch sees only the pictures chosen.
3. **Reading** happens on the device. The pictures go nowhere, and they are not kept.
4. **Looking up** follows by itself. A name no directory has is looked up in Apple's App Store search, with no tap in between: choosing the pictures was the asking. Only those names are sent, one request for each. Apple states how often it may be asked, about twenty times a minute, so a long list takes minutes. The screen counts it out: how many names the directories found, how many are already in the library, and how many go to Apple; then how far Apple is, as one bar and in words, found, to check, not found and waiting; about how long the rest takes and around when it is done; and what happens when the person leaves: it keeps asking, and the system shows how far it is, and an app that was closed goes on from where it stopped when it is opened. Nothing found is lost. Coming back, the screen says how many names were looked up meanwhile, or that the app was closed and went on. **Show what's found so far** shows the review while the asking goes on, and **Stop asking** stops it. Apple's answers are placed by the same rule as the directories'.
5. **What was found** is shown before anything is added. While the App Store is still asked, a card at the top says how far it is, and what it finds comes in below without moving what the person is looking at. Each picture is a small drawing with the number of names it gave; one that gave none is drawn blurred and a note says to take it again. Then, in this order:
   - **Check these**, next: the name fits several apps, or one app that is not called exactly that, or the picture cut it short. Up to five are offered with name and maker, as Siri offers them. The first is chosen for the person and marked with a question mark as a guess; a tap keeps it or chooses another. Where no app's name begins with what was read, nothing is chosen and it starts as left out. This section comes first because a real list is long, and what needs a look would sit far below it.
   - **Found**: exactly one app is called that, in full or for short. Ticked, and a tap unticks it. One that only the App Store has says that no directory has it yet.
   - **Apple's own**: apps made by Apple, found the same way and ticked the same way, in a section of their own. One that has no page in the App Store has no App Store ID, so no directory can list it; those are named in a line and left out.
   - **Not found**: a name neither the directories nor the App Store has, with the way to add the app by its link.
   - **Not looked up yet**, first of all when there are any: the App Store could not be reached, or asked to wait, or the person stopped the asking. What the directories know is still found; these names wait, say which of the three it was, and offer to try again or to look up the rest. What to do comes before the names, because there can be many.
   - **Left out**: apps already in the library.
   - One action stays in reach at the bottom: **Add 13 apps**, with the number as it stands.
6. **Done** says how many were added and how many of those no directory has, and that the screenshots can be deleted from Photos. Added while the App Store is still asked, it says that the rest goes on, and what it still finds waits in the review. Until the apps are added or the person starts over, the Library has a line for it with how far it is.

In the Library itself, Apple's own apps are listed after the others, under their own heading.

**What a Duo's own screens showed** (the owner's screenshots, 16 December 2026; none of them is part of this repository):

- The list in Settings shows each app's name whole, as the Home Screen has it, which is often shorter than the store's name. So most names are placed without a question.
- Apple's own apps are in the list among the others.
- Unfolded, Settings shows its own sections beside the list, to its left. The names of the list start at one left edge, and the list is the rightmost such column: that is how its lines are told from the rest.
- The search field at the bottom lies over the last row and smears its name. A row with other text lying over it is dropped, and the overlap with the next screenshot has it whole.
- The list has a letter for each section, a column of letters at its edge, a title and a clock. None of them is a name, and none starts where the names start. One row of the list in Settings is not an app, and it is the one row with a second, smaller line under it.
- The list in the App Library shows longer names, and apps that are not downloaded, with a cloud beside them.

**A name only finds the app.** Every app that is added is kept by its App Store ID. A line that is a run of digits or a link is never taken for one. The rule that places a name is the one Siri's actions use, `findApps` in [`packages/plain-answer`](../../packages/plain-answer/README.md); the rules from lines to apps, and which apps a review adds, are in [`shots.js`](../../packages/plain-answer/src/shots.js) in the same package, with tests. The app's native screen takes them from there too.

### Asking from anywhere

**Settings → From anywhere → Siri and Shortcuts** is one screen: what to say, how to put the report on the Action button and in Control Center, and what the two actions give back to a person's own shortcut. It says plainly that the app cannot see which app is open, so Siri asks for its name. The first-use cards gain one for it. **Settings → About** ends with the app's version and build number, which a tap copies; a browser has none and shows no row. The scene key `end=1` shows the end of a screen instead of its start, which is how that row is photographed. The steps for the Action button and Control Center are written from Apple's general pattern and have not been checked on a device.

## What is real and what is a stand-in

| Real | Stand-in |
| --- | --- |
| Every observation, normalized by `compat-core` from `fixtures/` | The App Store page and the system share sheet around our parts |
| Provider names, links, record pages and report routes from the registry | Icons: hand-drawn in the line style of the shared icon set. The app uses system symbols; the web section takes the shared set |
| Pasting any App Store link, parsed by the core | App icons: lettered tiles, or drawn stand-ins with `icons=1`, which carry no badge. Real icons and Apple's badge exist only inside the app, which fetches them from Apple; neither is part of this page |
| The counts from the dated feed survey, and in the app the counts of the files it holds | |
| Developer names, as each directory lists them | |
| Layout switching on the real viewport shape | Liquid Glass: a blur approximation in a browser |
| | The steps for turning on the Safari extension: written from Apple's general pattern, not checked on a device. The share action was seen in the App Store app's Share Sheet on a Duo |
| In the app: the directories' whole files, fetched by the app | In a browser, and in the photographs: the specimens |
| The rule that places a name read from a picture, which is the one Siri's actions use | The screenshots: four made-up lists of names, one of them unreadable, and the same four as made-up screens with everything a real one has around its list. No picture is part of this page, and nothing here reads one |
| The rule that finds the list among everything a picture's text holds, by where each line sits. In the app: the system's photo picker and its text recognition | In a browser: the photo picker, and the time reading takes |
| In the app: Apple's App Store search, at the pace Apple states | In a browser, and in the photographs: six made-up apps with made-up IDs, one of them standing in for an app of Apple's |
| | The list of apps that come with the system: a short English list. It only words the line about an app of Apple's that has no page in the App Store; in another language such a name is listed as not found |
| | The steps to the list of apps in Settings: written from Apple's general pattern and from the owner's screenshots of the list itself. The way there from Foldfinch's own page has not been walked on a Duo |

The disagreement cases come from five extra records cut unaltered from the live feeds, in `fixtures/providers/*.overlap.specimen.json`.

## What was checked, and what was not

Checked in a desktop browser at both device sizes, light and dark: the list and the answer, folding with a sheet open, the report sheet, evidence disclosure, all four tabs, the Safari section collapsed and open, the Share Sheet, loading with sources arriving one at a time, a source that cannot be reached, offline, first use, larger text, and that the built file contains no local paths. The reading rules have automated tests.

With the whole directories, checked in a desktop browser against a stand-in for the app and feeds of the real size: first run with the directories arriving one after the other while typing, search and the answer filters, a list of thousands scrolled to its end, offline with a saved copy, nothing readable and then a retry that works, and the shortlist kept between visits. Both real feeds were read once through the adapters on 2026-12-09: 2,941 records, none rejected, no status unrecognized.

App icons, checked in a desktop browser with stand-in icons, a stand-in badge and a stand-in for the app: a screen of rows answered in one go and one app at a time, apps without an icon, scrolling on while answers are still coming, choosing a filter while answers are still coming and seeing only the rows then shown asked about from the top down, the answer with the badge at both device sizes, light and dark, and the badge arriving late, with no icon shown before it. Not checked: a real icon, Apple's real badge, or any request to Apple.

The Library and adding from screenshots, checked in a desktop browser at 466 × 678 and 951 × 669 with the Duo's safe areas: the library with apps and empty, light and dark; the steps; the stand-in picker; reading, then looking up names by itself; the review with one unreadable picture, read through to its end, with the first app chosen and marked as a guess, one name with nothing chosen, and Apple's own in their section; keeping a guess with a tap, and adding, through to "13 apps added" and the library with Apple's own under its heading; the App Store not answering, with the names waiting; nothing readable; larger text in the dark with horizontal bars;. The app's bundled page was built and `npm test` passes. Not checked for these screens: a real picture, a real reading, the real photo picker, Apple's real search, any language but English, VoiceOver, and the keyboard. The owner's four screenshots of the two lists were looked at, not read by any code.

The Library as built in the app, checked on 17 December 2026 in a desktop browser at 466 × 760 against a stand-in for the app that answers the page's ports: the picker's answer read through the rule that finds the list, to the same names the made-up pictures hold; twenty-two names asked for one after the other with the count moving; stopping, with the answer that was on its way kept and no name asked twice when the rest was looked up; the App Store asking to wait, and trying again; adding four apps no directory lists, and their names and makers still there after the page was loaded again. The rule that finds the list has automated tests on made-up screens. Each build photographs the app reading those screens in the simulator. Not checked: a real screenshot read by anything, the system's picker, Apple's real search and its real pace, a list in any language but English, a language written right to left, and anything on a device.

Looking up that outlives the screen, checked on 17 December 2026 in a desktop browser at 420 × 900 against a stand-in for the app that keeps its lookup across a reload, as the app keeps it on the device: the counted-out progress, light and dark; leaving and coming back, with the names looked up meanwhile counted; a reload in the middle, as an app closed and opened again, taken up where it stopped with an untick kept; Apple asking to wait, with the time it asks again; what was found shown while the asking goes on, with new finds coming in; adding while it still asks, and the rest going on; and the kept lookup gone once the apps are added. The system's continued-processing task and its progress are seen only on a device.

Not checked: anything on a physical Duo, including the real fold, the real safe areas and the real glass. The app fetching the real files on a device. VoiceOver and keyboard traversal. Performance on the device. Whether the assumed 3x scale is right. Native SwiftUI: no product interface is written; the iOS app is a shell around this page.

## Open choices

Choices 2 and 8 were settled on 15 December 2026 in the [design direction sheet](../sheet/README.md): the picture leads the answer, and the look has more character than this prototype shows. The Library's four, and two readings of them, were settled on 16 December 2026 and are in [Decisions](../../docs/DECISIONS.md#your-library-takes-the-shortlists-place-and-is-filled-from-screenshots). The others stand as written.

For the owner's taste:

1. **The words.** Especially "Designed for Duo", "Fills the display", "Mixed" and "Support mentioned".
2. **The picture as the answer.** Solid for tested, hollow for said or inferred, and nothing else. Enough at a glance?
3. **Never picking a side** when sources differ, against leading with the stronger basis and noting the other.
4. **Reports above sources.** Too forward, or right?
5. **Unfolding adds, never rearranges**, with an even split on the hinge.
6. **Four places**, with Communities as its own destination.
7. **App icons.** Decided: from Apple's lookup, as decoration. For taste: the icon in the row, and in the answer with Apple's badge under the name.
8. **Temperature.** Calm neutral surfaces, one colour per kind of answer, glass on controls only. More character than this?

For the project lead and the core:

- Where the reading rules and the join by App Store ID live: in `packages/plain-answer`, beside the words; the reason is in [Decisions](../../docs/DECISIONS.md).
- Whether observations should carry an icon reference. They carry the developer name now.
- What happens when one directory lists the same App Store ID twice. Today the first record stands; neither real feed does this.
- Whether a status of "listed with no evidence" and a "mention" stay two words or become one.
- Which icon family the answer drawings are admitted to.
