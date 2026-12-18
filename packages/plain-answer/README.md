# plain-answer

## Meaning

The answer about an app without a page to draw it on: as one sentence that can be said aloud, as plain data, and as the rows and parts a native screen draws. It also finds an app from a name, a link or an ID, and defines what a person can say they saw and how that is kept. It exists because the actions for Siri and Shortcuts have no web page, and the app's page and those actions must use the same words and the same list.

Plain JavaScript, no dependencies, and no networking or storage. Like `compat-core`, whoever calls it fetches and keeps.

## What is in it

| File | What it does |
| --- | --- |
| `src/index.js` | `openLibrary` reads the providers' files into one library. `findApps` finds apps from a name, an App Store link or an ID, and says whether exactly one is called that. `plainAnswer` gives one app's answer: a word, a sentence, and one line per source |
| `src/reading.js` | The reading rules and the words for each kind of answer: `readApp` sets one app's statements side by side without scoring them, `PRESENTATION_WORDS` and `BASIS_WORDS` name each kind, `deviceLine` and `reportRoutes` say what a source tested and where a report goes |
| `src/library.js` | Every loaded directory joined into apps by App Store ID, with the counts, the filters and the search over them. The same code serves the sample's fifteen apps and the full files |
| `src/diagnostics.js` | `diagnostics` gives the rows a tester copies when something is off: the build, the system, the model code, each directory's copy and the extensions, and nothing about the person. `diagnosticsText` writes them as text to paste |
| `src/screen.js` | What a native screen shows, as data with every word in it: `screenRows` and `screenSearch` for a list, `screenSummary` for the line above it and its filters, `screenAnswer` for one app's answer part by part, `screenLegend` for the key to the drawings, `screenReport` for where a report goes, `screenSources` and `screenSource` for Communities and a source's page, `screenData` for how current each directory's copy is, `screenSettings`, `screenAppearance`, `screenGuide`, `screenPrivacy` and `screenDiagnostics` for Settings and what it opens, and `screenLibrary`, `screenPick`, `screenSeen`, `screenMyReport` and `screenShots` for the Library, "Which app?", what a person saw, "Your report" and adding apps from screenshots, `screenFirstUse` for the ways in on first use, and `screenLookup` for what stands around the answer in the Share Sheet's lookup. A screen made of system views decides how a part looks and never what it says |
| `src/shared.js` | `readShared` finds the App Store app in what the Share Sheet handed over, its links first and then any text, by numeric App Store ID. `LOOKUP_WORDS` are the lookup's own words, which the native lookup and the prototype's both show |
| `src/sightings.js` | `SIGHTINGS`, the fixed list of what a person can say they see, and `seenKind`, the drawing each one takes. `readSeen` and `readSeenList` validate a kept observation |
| `src/shots.js` | From screenshots of a list of apps to apps to add: `listLines` finds the list in what the device read, `readNames` and `placeNames` place each name by the directories, `placeStoreAnswer` places Apple's answer for the rest, and `unsureOf`, `readyOf` and `chosenOf` say what a review adds. `stepShots` steps through it on plain values, for the app's native screen. The made-up pictures and screens a photograph uses are here too |
| `src/examples.js` | The library and the observations a photograph shows, so the page's photographs and the native screens' show the same person |
| `src/report.js` | `report` turns a kept observation into the report a community can be handed, for one source or for none: one shape, with `null` for what is not known. `reportJson` and `reportLines` write it as JSON and as text for a form; `reportText` is the text in one call. `sourceWords` says which of the six a source has a word of its own for. The shape is documented in [`docs/report-format.md`](../../docs/report-format.md), and a test holds that document to this code |

## Rules it keeps

- **The App Store ID is the match.** A name only finds candidates; `findApps` returns IDs, and says `sure` only when one listed app is called exactly that, in full or as the part before its subtitle.
- **One line per source.** `plainAnswer` never folds sources into a score. When they differ, the sentence says so and names each.
- **A person's observation is not a source.** `sightings.js` knows nothing of providers, and nothing here joins an observation into an answer.
- **A report says only what the person said and what the device knows about itself.** `report.js` reads the provider registry for one thing: a source's own word for what was seen, from the table that source's adapter reads by. It gives a word only when exactly one of theirs means that, and `null` otherwise. It sends nothing.
- **The list is fixed and shared.** The page and the native actions offer the same six, word for word; `products/ios/Foldfinch/core/core.test.js` holds the Swift list to this one.
- **A spoken sentence is read here, carefully.** `sightingSaid` says which of the six a sentence means, from each one's `phrases`. It names one only when the sentence holds that one's phrases and no other's, with no "not" or "no" outside them; otherwise it names none and the person is shown the list. A sentence that says more than a choice's name comes back as the note.
- **Kept data is untrusted when read back.** `readSeen` drops anything that is not a whole observation with a known choice, and bounds the note.

## Where the words come from

The reading rules and the words for each kind of answer are here, in `src/reading.js`, and every place that shows an answer takes them from this package: the app's page and the Safari section through `packages/web-section`, the actions, and the native screens through `src/screen.js`. The words are the [design direction](../../design/direction/README.md)'s, which is where they are judged as a whole.

**An answer's sentences are written twice for now.** `packages/web-section` builds them into a page and `src/screen.js` gives them as data, from the same rules and the same words for each kind of answer. A test holds `src/screen.js` to the reading `plainAnswer` gives; nothing holds its sentences to the page's until both draw from one.
