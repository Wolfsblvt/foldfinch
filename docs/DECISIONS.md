# Decisions

## Meaning

Durable choices for this product, with the reason for each and the alternatives that were turned down. Git shows what changed; this file keeps why. It separates what is decided from what is still open.

Entries are newest first within each section. "Wolf" is the owner and final product authority. "Lead" is the project Lead.

## Decided

### The App Store images are made from a build's photographs, upright on the Duo

- **Date:** 2026-12-17 · **By:** Mira, on the Lead's Assignment, which left where they live and how they are made to her. It takes effect when the Lead lands it.
- **Decision:** the store screenshots are designed images (a headline, a line, the app in a plain drawn frame, and callouts) generated from the photographs every `iOS app` run takes of the native screens a build shows, never the page they replace, by [`products/ios/store/`](../products/ios/store/README.md), beside the showcase and sharing its browser code. The Duo set is the outer display's upright size, with the folded and the open Duo shown inside it. No app preview for 1.0.
- **Why:** made from a build, the images follow the app as its screens are rebuilt, and every pixel inside a frame is the app as built. Upright, three images show in search results instead of one. A preview could only show the open Duo letterboxed at the one video size Apple gives the Duo, and would go stale with every native screen.
- **Rejected:** images painted by hand, which drift from the app; a second Duo set at the inner display's size, which Apple's page does not say can share a set with the outer size; stand-in scenes of the Share Sheet, Safari or Siri, which are not the app in use.
- **Still open:** the look (Night recommended, Paper the alternative), which is Wolf's. The words in [`listing.md`](../products/ios/store/listing.md) are drafts; the decision below still leaves the description, keywords and screenshots undecided until he accepts them.

### The reading rules and the words live in `packages/plain-answer`

- **Date:** 2026-12-17 · **By:** Mira, on the Lead's Assignment, which left this open item to her. It takes effect when the Lead lands it.
- **Decision:** `reading.js` (how several sources' statements sit together, and the words for each kind of answer) and `library.js` (the join by App Store ID, the counts and the search) move from `design/direction/` into `packages/plain-answer/src/`. The design direction, `packages/web-section`, the actions and the native screens all import them from there.
- **Why:** they are used by every place that shows an answer, and the native screens made that four. A shared package that imports from a prototype folder makes the prototype a dependency of the product. `plain-answer` already holds the answer in plain words for the actions and the native screens, so the words join the code that says them.
- **Rejected:** `compat-core`, which the direction first suggested. It reads providers into observations and holds no words a person sees; keeping it that way lets it stay a neutral core. Also rejected: a fourth package for the words alone, which would split one reading across two packages that always change together.
- **Still to do:** an answer's sentences are written in `packages/web-section` for the page and in `src/screen.js` for the native screens. The page should draw from the same answer data the native screens get, so the sentences exist once.

### The app's screens are rebuilt in SwiftUI, beside the page until they are whole

- **Date:** 2026-12-17 · **By:** Wolf (the rebuild, and now), on the Lead's Assignment. Mira chose how it is built.
- **Decision:** Every screen of the app becomes native SwiftUI, and stays the experience of the [design direction](../design/direction/README.md) and its [sheet](../design/sheet/README.md): the same places, words and answers, folded and unfolded, by day and by night, with the system's own glass, symbols and text sizes where the direction drew stand-ins. When the native screens are whole, the page in a web view leaves the app.
- **Why:** Wolf: "Place the native SwiftUI rebuild too. I think we are very close to fixing the design and whole architecture, so it makes sense." The Lead's reason beside his: Apple's review can turn down an app whose screens are a web page.
- **What holds:** provider reading and merging stay in the JavaScript core, run through JavaScriptCore, as decided below. The Safari extension stays a web extension. `main` can produce a build to test throughout.
- **How it is built:**
  - **Beside the page, one place at a time.** The native screens were switched off in a build (`Switches.nativeInterface`) until they were whole, and every run photographed them beside the page's screens. Rejected: one change that replaces every screen at once, which nobody could judge until the end and which would leave `main` without a whole interface meanwhile.
  - **The bars are the system's.** The places are a `TabView` with the system's navigation and toolbars. Apple's guidance for iPhone Duo, read on 17 December 2026 ("Preparing your app for iPhone Duo", "Adjusting bar behavior on iPhone Duo"), is that an app using the system's containers has its bars stood in a column beside the display when it is folded, or open and held wide, and laid along the top and bottom when it is open and held upright. Rejected: placing the bars by hand as the page has to. That would rebuild what the system does, and would be wrong on the day the system changes it.
  - **A screen asks the core what it says.** The core gives a list its rows and an answer its parts, as data with every word in it, and Swift draws them. Rejected: writing the words or the reading rules again in Swift.
- **Where it stands:** every place of the app is built, in [`products/ios/Foldfinch/Native/`](../products/ios/README.md#the-native-screens), and a build shows the native screens (`Switches.nativeInterface` on, 2026-12-17, the Lead's call once the last place matched the page in photographs). The page, `DirectionView` and the bridge leave the app after Wolf has used the native screens on his Duo; until then a photograph can still ask for the page. The Share Sheet's lookup is native too (2026-12-18), so a person no longer meets the page anywhere but in the Safari section. Nothing native has been seen on a device.

### Your library takes the Shortlist's place, and is filled from screenshots

- **Date:** 2026-12-16 · **By:** Wolf, on the Lead's Assignment. Mira designed it and asked the four.
- **Decision:** The app's second place becomes the Library: the apps a person has, each with what the sources say about it on the Duo, and beside it what the person saw themselves. It can be filled in one go from screenshots of the list of apps in Settings, or of the list in the App Library.
- **Why:** Wolf's idea: "We have a mode where you can build "your library". Means adding apps you own/have installed and want to check the state. And for easy bulk adding, we support bulk input from the screenshots of that settings page." And on the name read from a picture: "The matching against name is the same thing as adding a report via Siri."
- **What holds:** a name only finds the app, by the rule Siri's actions use. What is kept is the App Store ID of an app the person left ticked or chose. The pictures are read on the device, go nowhere and are not kept. No link into Settings that Apple does not document: leading a person to the list is steps.
- **The four choices, each against what was first proposed:**
  - **The Library replaces the Shortlist** and is called Library. Not a fifth place. Wolf: "Yes, makes sense."
  - **Names no directory has are looked up in Apple's App Store search by themselves.** Wolf: "if you use the function to upload your library screenshots you already acknowledged that this will be sent to Apple. It should be very much automatic, not a separate tap." Rejected: asking only on a tap. The screen says what goes to Apple before the pictures are chosen, and only those names are sent.
  - **A name that is not certain has the first app chosen for it, marked as a guess.** Wolf: "First pick, with a question mark or other uncertain indicator. If no satisfying match can be found, then yes, left out and you pick." Rejected: every such name starting as left out.
  - **Apple's own apps are added too.** Wolf: "Apple apps also Duo support that is better or worse. So I feel like we should add them too. Maybe in its own section though." Rejected: leaving them out. One with no page in the App Store has no App Store ID and cannot be kept.
- **Two readings of those answers, which Wolf kept as built** ("Yes, as built"):
  - The first app is chosen only when its name begins with what was read. A name that only turns up inside an app's name starts as left out. Why: a wrong guess is quiet, and a person adding a hundred apps will not check each one.
  - Apple's own apps also have their own heading in the Library itself, after the other apps. Rejected: mixing them into the A to Z list once added.
- **In the first outside test,** by Wolf on 2026-12-17, when asked whether the native work waits until after it: "Place the native work now, I want it in the first test."
- **How it is built,** by Mira on 2026-12-17; the Lead's Assignment left these to the design seat:
  - **Which lines of a picture are the list is told by where they sit, not by what they say.** The names of a list start at one left edge, and the list is the rightmost such column. A row with a second line under it, a row with other text over it, a row the screen cut off and a single letter are not names. Why: the two lists look the same in every language the system speaks, and their words do not. Rejected: a list of the system's words for each language, which nobody here can check. Not handled: a system set to a language written right to left.
  - **Apple's search and its lookup are counted together, at eighteen calls a minute.** Apple states about twenty for both. Names from screenshots wait their turn, one request for each; the screen says how far it is and why it takes minutes, and it can be stopped and taken up again. When Apple refuses, the names wait and the screen says so. Rejected: sending every name at once, which Apple would refuse for a long list and which would stop the icons as well.
  - **Names found from screenshots are not remembered for Siri.** Siri is given the names of apps a person asked it about. A hundred names read from pictures are not that, and the privacy page says what Siri is given.
  - **The name and maker of a kept app that no directory lists are kept with the library,** in the app's own settings. Without them such an app would show as a number after the next launch.
- **Adding from screenshots goes on when the person leaves the app,** from Wolf's first test on 2026-12-17: "it gets cancelled if tabbed out … Even if I close the app, a provided upload should continue", and "For the progress, can we get better details?" Built by Mira on the Lead's Assignment the same day:
  - **The app does the asking, as one piece of work that outlives the screen.** It keeps the names, Apple's answers and the review (the lines read and what the person changed) on the device until the apps are added or the person starts over, so nothing found is lost. Why: the page is only drawn while the app is in front. Rejected: a server to do the asking, which the product rules exclude.
  - **Leaving the app, it goes on as the system's continued-processing task,** identifier `com.wolfsblvt.foldfinch.names`, which shows its progress in the system's own place. It is asked for when the person starts or resumes it, because only a person's action may ask. Closed from the app switcher, it stops, because the system ends an app's work then without telling it; it goes on from where it stopped the next time the app is opened, and the screen says so. Rejected: promising it goes on after a close, which no app can.
  - **"Show what's found so far" no longer stops the asking.** What is found comes in below while it goes on; **Stop asking** is its own action, and what is added meanwhile does not end the rest.
  - **Progress is counted out:** what the directories placed and what is already in the library, then what Apple found, what needs a look, what it does not have and what still waits, about how long the rest takes at Apple's pace and around when, and what happens when the person leaves.
  - **Apple refusing or not answering is tried again three times, later each time,** and the screen says when; then the names wait and the screen offers to try again.
- **Where it stands:** built in the app. The picker is the system's own, the reading is the system's text recognition on the device, and what a person kept in the Shortlist is in the Library, because both are the same list of App Store IDs. The rules that find the list are tested with made-up screens, and each build photographs the app reading those screens in the simulator. How well a real picture reads, the picker itself and Apple's answers to many names have been seen on no device yet. The design is in [`design/direction/`](../design/direction/README.md#your-library-and-adding-apps-from-screenshots).

### The app shows its name once, in About

- **Date:** 2026-12-16 · **By:** Wolf. Mira asked and drew it.
- **Decision:** The app shows the lockup, the finch beside the drawn name, in one place: at the top of About in Settings, above the version. Asked whether the app should show it there or nowhere, Wolf: "Yes, in About".
- **Why there:** About is where a person looks to see whose app this is. When the name's typeface was chosen, no screen of the app showed the name beside the finch; only the design sheet did.
- **Everything else keeps the system's titles.** No screen takes the drawn name as its heading, and "Foldfinch" in a sentence stays running text.
- **How it is drawn:** from the identity's own files, the one made for a light ground by day and the one for a dark ground by night. It grows with the text size a person has set.
- **Rejected:** showing it nowhere, and leaving the name to the label the home screen puts under the icon.
- **Not checked:** how it sits on a real iPhone Duo. It was seen only in the app's screens as a browser draws them.

### The name is drawn in Bricolage Grotesque, and only the name

- **Date:** 2026-12-16 · **By:** Wolf chose the typeface. Mira proposed four and drew the files.
- **Decision:** "Foldfinch", where it stands as the product's name and not as a word in a sentence, is drawn in Bricolage Grotesque. Wolf, of four candidates shown beside the finch by day and by night: "Font is good, let's go with Mira's recommendation of A."
- **Why this one:** its notched joints read as creases beside a folded bird, and it gives the word a shape of its own without competing with the finch.
- **The cut:** the display cut, made for 96 points, at weight 700 and normal width, from the typeface's own repository. Which file, where it came from and its licence are in [the typeface's note](../brand/source/foldfinch/typeface/README.md).
- **The name is outlines, not text.** The wordmark and the lockup, the finch beside the name, are [identity files](../brand/README.md): each for a light ground and for a dark one, as SVG and PNG. No typeface file is in this repository, none has to be installed, and none is fetched: the page at foldfinch.app still asks no other site for anything.
- **Everything else stays in the system face:** the app's words, the website's and the store's. "Foldfinch" in a sentence is running text.
- **The licence is the SIL Open Font License 1.1.** It lets the typeface be used for this, and it says of itself that it does not cover what is made with a typeface. The letters' outlines kept here were read out of the typeface's file, so its copyright line and the licence's text are kept beside them. This is a reading of the licence, not legal advice.
- **Rejected:** Fraunces, a soft serif; Figtree, the one nearest the system face; and Atkinson Hyperlegible Next, drawn so letters cannot be mistaken. Also rejected: leaving the name in the system face. Apple licenses San Francisco for mock-ups of interfaces on its own systems, so a file of the name could not be made from it.
- **Since:** where the app itself shows the drawn name was decided the same day, above.

### foldfinch.app shows one small page until the whole website exists

- **Date:** 2026-12-16 · **By:** Wolf decided what the address shows. The Lead placed the work; Mira built it and chose the shape below.
- **Decision:** the address shows a tiny landing page with three links: the app, the repository on GitHub and the Wolfsblvt Works website. Wolf: "It should show a tiny landing page linking to testflight/app and the GitHub repo, and Wolfsblvt Works website, for now. That is it. I will build the whole website soon."
- **What is on it:** the finch, the name, "Compatibility for iPhone Duo", one sentence, and the three links, each showing where it leads. The app is shown as coming and is not a link until a public TestFlight link exists; then it becomes the page's one gold action. Paper by day and night by night, as the sheet gives the website. Source and how it is built are in [its README](../products/site/README.md).
- **It carries an Impressum and privacy information of its own,** at `/impressum/` and `/privacy/`, because a public website published from Germany owes them however small it is. Both are kept out of search results and stay reachable.
- **The front page is plain files; the two legal pages are filled when the site is built.** They must show the publisher's name and postal address, and this repository is public and does not hold them. One script with no dependencies puts them in from a record handed over at build time, and refuses to write the published site without it or with a made-up one. **Rejected:** pointing at the legal pages of wolfsblvt.works, whose privacy information describes a different site; and committing the pages filled in.
- **No framework, and nothing that runs in the browser.** Three small pages that are meant to be replaced do not need one. The whole website chooses its own.
- **Nothing is fetched from anywhere else.** No web font, no analytics, no embedded content. The name was set in the system face until its typeface was chosen; it is now the drawn wordmark, a file the site serves itself (above).
- **Not decided here:** where the site is served from and when it goes live, which is the host's work and not this repository's; what the privacy page says about how long the host keeps a record of requests, which is written once the hosting exists; and everything about the whole website.

### The store shows "Foldfinch" with the subtitle "Compatibility for iPhone Duo"

- **Date:** 2026-12-16 · **By:** Wolf.
- **Decision:** the app's name in the store is "Foldfinch" and its subtitle is "Compatibility for iPhone Duo". Its categories are Utilities, then Reference. The address people write to is `contact@foldfinch.app`.
- **Why:** Wolf wants "compatibility" and "for iPhone Duo" prominent in the title and presentation; the name alone does not say what the app is for. "contact" is the name his other sites use.
- **The first outside test keeps the Safari extension.** Wolf: "Safari stays. It's just not a primary focus for the first alpha test. It will be improved upon for sure and be noted as such."
- **Not decided here:** the long description, keywords and screenshots of a public store page.

### Versions below 1.0 are test builds; 1.0.0 is the first public release

- **Date:** 2026-12-16 · **By:** Wolf.
- **Decision:** every build that goes out through TestFlight is an alpha or beta and carries a version below 1.0, starting at 0.1.0. Version 1.0.0 is kept for the first official public release.
- **Why:** a version says to a tester and to a source's maintainer what they are holding. A build numbered 1.0 would read as finished.
- **What follows:** the app's `MARKETING_VERSION` and the version on the App Store Connect record stay equal and below 1.0 until that release. The build number rises with every hosted build and is what tells two builds of one version apart.
- **Not decided here:** when a test version moves from 0.1 to 0.2, and what a build must hold to be called 1.0.0.

### What a tester's build carries: privacy manifests, the export answer, diagnostics and a privacy page

- **Date:** 2026-12-15 · **By:** the Lead placed it as part of the plan for a first outside test; Mira built it and chose the shape below. Each point was checked against Apple's documentation as it read that day.
- **Decision:** the app and both extensions each carry a privacy manifest; the app's `Info.plist` answers export compliance; Settings has "Version and diagnostics" with "Copy diagnostics"; and [Privacy and data](PRIVACY-AND-DATA.md) is the one page a tester or a reviewer is pointed at.
- **The manifests declare what the code uses and nothing else.** No tracking, no tracking domains, no collected data. Apple counts data as collected when it is sent off the device and kept longer than it takes to answer the request; this product has nowhere to send anything, and what the directories and Apple's lookup receive is a request for public data, answered and done. The app declares two of the APIs Apple asks a reason for: its own settings, reason `CA92.1`, and the age of its cached icon files, reason `C617.1`. The extensions compile neither. Apple's documentation asks for a manifest in each bundle whose code uses such an API and does not name extensions one way or the other, so each extension carries one that says plainly it uses none.
- **Held by a test, because nothing else would notice.** A manifest that falls behind the code is found by Apple at upload, or not at all. `products/ios/privacy.test.js` reads the Swift sources per target and fails when a target uses a reason-required API it does not declare, or declares one it does not use. It reads text, not a compiled program, so it knows the spellings it was given; the hosted build also checks that each built bundle holds its manifest.
- **Export compliance is answered no, in the build.** `ITSAppUsesNonExemptEncryption` is `false` because the only encryption is the system's, for HTTPS through `URLSession`, which Apple's documentation gives as its example of exempt use. The same test fails if the code imports a cryptography framework or names an address that is not HTTPS. **Rejected:** leaving the key out and answering in App Store Connect for every build, which makes each upload wait on a person.
- **Diagnostics are copied by the person, never sent.** A tester needs to say which build, which system and how fresh the data was. The product has no server and takes on none for this, so the screen shows the facts and "Copy diagnostics" puts them on the clipboard. They hold nothing about the person: not the library, not what was looked up or seen. Times are in UTC so they read the same for whoever receives them. **Rejected:** a "Send to us" button, which needs somewhere to send it, and a log kept on the device, which nothing yet has needed.
- **What the system does not say is shown as not known.** From iOS 26.2 an app can ask whether its Safari extension is turned on, and the screen asks. No system tells an app whether its Share Sheet action is on, and the screen says so. A build without an extension says that instead.
- **The privacy page lives in the repository** as `docs/PRIVACY-AND-DATA.md`, changes in the same commit as the code it describes, and names no person. It is written for a reader, not as a legal document: a public page with an operator's identity, if a store listing needs one, is a separate thing to publish.
- **Not decided here:** the answers given in App Store Connect about data collection, and any reporting a government asks of apps that use exempt encryption. Both belong to whoever publishes the app.

### The finch, the icon and the colours are chosen, on one sheet

- **Date:** 2026-12-15 · **By:** Wolf, in co-design with Mira. The Lead placed the work.
- **Decision:** the app is built to the [design direction sheet](../design/sheet/README.md). It holds Wolf's choices, each with his words beside it: nine made that day, and the typeface for the name, chosen the day after (above).
- **The mark** is a folded finch, perched, in gold, with a second pose that lifts its wing. Wolf: "B, with C as second pose." **Set aside:** a third candidate, a bird in flight.
- **The app icon** is the finch on a night-teal tile. Gold and Paper tiles can be picked in Settings. Wolf: "I always like when apps give users options for the icons, to make them fit more to their phone home screen style. So default is Night, but in settings you can choose one of the three?"
- **Gold belongs to Foldfinch, to what is yours and to the one main action.** It never marks an answer. **Why:** a gold answer would read as a medal, and the product gives no scores.
- **A light colour code.** Green for designed for Duo, blue for fills the display, orange for letterboxed, violet for mixed, red only for something a person saw go wrong, and no colour where nothing is known about the display. Only the lines of the drawing take the colour; words stay in ink. It is on when the app arrives and can be turned off. Wolf: "Maybe we should lightly color-code them? Not like heavy color tinting, as that would distract."
  - **Why this does not break the rule above it:** a colour says how the app uses the open display, which is the same thing the drawing and the word say. It is not a grade, and where nothing is known there is none.
  - **Rejected:** a setting that colours the words too. Wolf: "it makes the app too "colorful" and provides little value."
  - **Rejected:** red for letterboxed. The app runs; red is kept for what is broken.
- **Day is the app's light ground; Paper is the website's light mode.** Wolf: "Day reads better for the app."
- **The picture leads the answer,** large and at the display's own proportions. Wolf: "We want to use the Duo space :D"
- **Limits:** chosen on a desktop screen, not on a Duo. The colour values are the sheet's and are to be checked on the device. The icons' dark, tinted and clear looks are not made; the sheet lists what is left. The identity's own files and the name's typeface came after (above).
- **Since, 2026-12-15:** the finch and the three icons exist as [files of their own](../brand/README.md), and the app's current screens wear the chosen look: the grounds, gold's one job, words in ink, the picture leading the answer and the colour code with its setting. Still judged on a desktop screen only.

### An app can be checked and reported from anywhere, and what a person sees is kept as theirs

- **Date:** 2026-12-10 · **By:** Wolf chose the outcome; the Lead placed it; Mira built it and chose the shape below
- **Wolf's reason:** inside an app that shows black bars, he wants to say so to Siri, be told first whether an answer already exists, and if not report what he has, "as easy as possible".
- **Decision:** two actions in the app, "Check Duo Compatibility" and "Report How an App Runs". Both find the app, say what the sources hold, and show it. The report action then asks one question, "What do you see?", and keeps the answer on the device as the person's own observation. Siri, the Shortcuts app, the Action button and Shortcuts' Control Center control all run these two.
- **A person's observation is not a source.** It is stored apart from the providers' files, is never joined into a reading and never changes what a source is shown to say. In the app it sits under its own title after every source, marked as theirs. The reason is the rule the whole product stands on: a provider's statement stays a provider's statement.
- **Nothing is sent.** Reports still go to the existing communities, by the person, on the communities' own sites: the app copies the report's text and opens their form. Sending for the person needs a route a community documents, and there is none yet. Wolf's sequence: with this built, there is something to show the communities when asking for one.
- **The fixed list** is six things a person can see without knowing a term: black bars, fills the display, made for the Duo, stretched or blurry, cut off or covered, crashes or freezes. "Fills the display" is there instead of "works fine" because it says what was seen, not a verdict. The list is not mapped onto any provider's vocabulary; that mapping belongs with a provider's documented route when one exists.
- **"Made for the Duo" apart from "Fills the display", by Wolf, 2026-12-10,** after trying the first build: "I personally figure there is a distinction between 'fills the screen' and 'optimized/native on Duo'." Both directories keep the two apart (WorksOnDuo `optimized` against `fullscreen`, DuoKits `built` against `adapted`), and the core has `duo-specific` beside `fills-display`. So the list gained a sixth choice: an app that only grows to the display, against one that changes its layout for it.
- **A note in the person's own words, by Wolf, 2026-12-10:** "Describing what works and not works can be helpful, not just the type/state. So reports later are easier to do." The report action asks for one after the choice and takes "no" for none; the observation is kept before that question, so leaving at it loses nothing. In the app a note can be typed, changed and removed. It is the person's text: shown as text beside what they saw, carried into their report, never part of what a source says.
- **Other words for each choice, by Wolf, 2026-12-10.** On the first build he answered "What do you see?" with a sentence that named none of the choices, and Siri said nothing at all; nothing was kept. The action then asked for one of a fixed set that the system matches by itself, which hands an action the choice or nothing, never the sentence. Offered the alternative of asking in free words first, which takes the six off the screen, he chose: "I would pick A, the six choices should still show up, that is relevant. The options are what a user might click quickly instead of using their words. Words should be optional to select any of those." So the six stay, and each also answers to other things a person might say for it ("letterboxed", "full screen", "optimized", "blurry"). The phrases are in `packages/plain-answer/src/sightings.js`, are never shown, and each may mean only one choice; a phrase that could mean two is left out, because a wrong choice kept is worse than being asked again. "No Duo support" is taken as black bars, which Wolf confirmed on 2026-12-11: "Yes, Black bars".
- **The six are offered the way an app is, so a sentence reaches the app. By Wolf's look at a Duo, 2026-12-11.** Asked whether a list is already on screen under "Which app?", he said: "Yes, she shows a longer list of apps. And anything she doesn't understand makes her repeat 'which one?'" That question hands what is said to the app's own search, and it found an unlisted app by its spoken name on the first build. So "What do you see?" now works the same way: the six are the suggestions on screen, and what a person says instead comes to the app, which reads it (`sightingSaid`). A sentence that is a label, a phrase or a place in the list ("the first one") is that choice. A sentence that says more and holds one choice's phrases is said back first, "I took that as 'Black bars'. Is that right?", and kept as the person's note. A sentence that names none, two, or the opposite of one ("no black bars") names none: the six are shown to choose from and the sentence is still kept as the note. The reading is careful on purpose and uses only the phrases; whether the on-device language model should read what they miss is not decided. What this costs: the system's own guess at a loose sentence is gone. It took "works perfectly on the Duo" as one of the choices on the first build; now that sentence shows the six, because it does not say which of two it means.
- **The on-device model reads what the phrases miss, by Wolf, 2026-12-11.** He first asked on 2026-12-10: "Have you, btw, looking into using the local language model on the phone to analyze and decide and free speech?", and again while the build with the phrase reading was being signed: "What about the AI language model now...? Is that out of the question, for natural speech to our result?" So a sentence the phrases cannot place is read by Apple's on-device model. The rules that hold: phrases first, and the model is not asked when they decide; the model may answer only one of the six or "unsure"; its reading is said back and kept only after a yes, never silently; the sentence is kept as the note either way; nothing leaves the device; and with no model, a slow one or a refusal, the person gets the six with no error. It waits 4 seconds for the model, which is made ready while the question is being asked; that number is a first guess until a Duo has been tried. It is behind `Switches.modelReadsSentences`. The phrases stay because they answer at once, work on every device, and are tested; the model's answers cannot be tested in the hosted build and can change with a system update.
- **A report is one documented shape a maintainer can judge, placed by the Lead on 2026-12-15** after Wolf asked for a plan to a closed alpha: "Remember the goal is to have something to show to message the creators of the real important Duo status pages." Before this an observation's report was four lines of text with no stated shape. Now it is [version 1 of a format](report-format.md), as text and as JSON, written for one source at a time and shown whole under "Your report" on the observation, with Copy and Share. Chosen by Mira while building it: grouped field names (`app`, `seen`, `device`, `source`, `client`); every field always present and `null` when not known; the day without the time, and no id of the observation, because a community needs neither; the app's version always `null`, because iOS does not let an app read another app's version and the App Store's current version is not the version that was seen. A source's own word is given beside the person's only where that source's adapter reads exactly one word as that thing: three of the six have one at WorksOnDuo and DuoKits, and "stretched", "cut off" and "crashes" have none anywhere. Rejected: mapping those three to WorksOnDuo's `partial`, whose meaning is not established. "Your report" replaced "Report it" and "Copy report" on the observation: one way in, to a sheet that shows the report before it offers a form. Still nothing is sent, and no form is filled. Not seen on a device when written: the share sheet.
- **An app no directory lists can be reported like any other, by Wolf, 2026-12-10,** after asking about one: "It said it was in no database. Which then also meant it didn't allow me to add my feedback for myself, in any way. That is a bit sad." The report action asks its question whether or not a directory lists the app. The check action ends at the answer, so for an unlisted app it now says how to keep what one sees. In the app, the plus on "What I've seen" adds an observation by hand for any app: the directories are searched as in Look Up, and for an unlisted app the person can have the App Store searched for the name, which is the only step there that sends what was typed anywhere.
- **One sentence where the system allows it, by Wolf, 2026-12-10:** "Is it possible to allow a single-call instead of two steps? Check in Foldfinch: Netflix / Report Netflix in Foldfinch." A phrase can carry an app only if the app was named to the system ahead of time; Apple's own sessions say a phrase "cannot gather an arbitrary string" and give an app at most 1,000 phrases, counting each once for every value ([Implement App Shortcuts with App Intents](https://developer.apple.com/videos/play/wwdc2022/10170/), [Spotlight your app with App Shortcuts](https://developer.apple.com/videos/play/wwdc2023/10102/)). So the app names up to 100 apps: the ones the person has an observation about, then the ones they last asked about, then listed apps, the most widely listed first. Four phrases carry an app, which is 400 of the 1,000. For those apps "Report Netflix in Foldfinch" is one sentence; for any other the plain phrase asks "Which app?", and from then on that app is named too. The names reach the system only once the app has been opened. The apps last asked about are kept on the device for this, with their names, and go nowhere else.
- **The app is found by name, and matched by ID.** iOS does not tell an action which app is in front, so the person says or types its name. The directories on the device are searched first. Apple's documented search is asked only when they do not hold exactly one app called that, which is the one case where something a person typed leaves the device; [providers](providers.md#apples-search-for-finding-an-app-by-name) says what is sent. What is kept is always the App Store ID. A lone match that is not called exactly what was said is confirmed before going on.
- **Choosing between several, by Wolf, 2026-12-10,** after a trial of ten of his own apps found the intended one first for nine: "We don't need 100% success. What we need is showing the top 3 or 5 apps with name **and** icon", and "Siri should be able to be confirmed by saying the number or tapping one result. So hands free is possible." So a name that fits several apps offers up to five, each with name, maker and a number, and each answers to its number. The list itself is the system's; how well Siri takes a spoken number is not known until a Duo shows it.
- **No icons in that list for now, by Wolf, 2026-12-10:** "Remove the icons for now, let us craft a support mail via the developer program to ask apple in detail about our app and what we can do and should not do." The first build of the list showed icons. Apple's terms for the icons want the badge near one, and nothing of ours can sit beside a list the system draws. So the list shows no picture and asks Apple's image host for none, until Apple has answered. Icons inside the app, beside the badge, are unchanged. The code for the list's icons stays, behind a switch.
- **Two switches for icons, by Wolf, 2026-12-10:** "just keep the icons behind an app feature switch, so it is very easy to turn on and off", and "we should have two switches. The in-app list is turned on by default, the Siri picker off by default. This is from our rough understanding of Apple's guidelines. More when they reply, or during Apple validation." Both are in `products/ios/Foldfinch/App/Switches.swift`: `iconsInApp`, on, and `iconsInPickList`, off. They are build switches for us, not settings a person sees. The defaults rest on a rough reading of Apple's terms and are looked at again when Apple replies or at App Review.
- **Why the actions are in the app and not an extension:** an action in the app runs in the app's process, so it reads the same copies of the directories and writes to the app's own storage. No new target, no entitlement, and no App Group. An extension would have needed the App Group to share anything.
- **Why observations are in the app's own storage:** they are the person's and worth keeping, so they sit in Application Support, which a device backup includes, not in the cache. The Share Sheet action and the Safari section cannot read them until a signed build has the App Group; nothing works around that with a second copy.
- **Why the core runs in JavaScriptCore here:** the earlier decision below already chose it for native callers. This is its first use. The alternative, re-reading provider files in Swift, would be a second implementation of the part most likely to change.
- **Usable in a person's own shortcut:** the check action returns an answer with parts a shortcut can branch on (tested on a Duo, sources disagree, listed, the App Store link), and the report action returns the report as text. Both take a name, an App Store link or an ID, so a shortcut can hand over an exact app.
- **Not built, and why:** a Control Center control of the app's own. It needs a widget extension, which is a new target; Shortcuts' control runs the same action without one. Whether to add it is Wolf's choice.
- **Not seen on any device when this was written:** whether Siri hears "Foldfinch" (the app also answers to "Fold Finch"), how Siri reads the answer aloud, the Action button and Control Center, how long JavaScriptCore takes over a 3 MB file on a Duo, and whether a shortcut can find out which app is in front and pass it in.

### On an iPhone the Share Sheet action is the way into the store, and the app leads with it

- **Date:** 2026-12-10 · **By:** Wolf, after his first look at a signed build on his iPhone Duo; the Lead placed the change
- **Observed on an iPhone Duo on 10 December 2026:** App Store links open the App Store app. Safari was shown no App Store page, so the Safari section has no page to sit on there. The App Store app's Share Sheet offered the action; it opened, found the app by its App Store ID and drew its answer.
- **Decision:** the Share Sheet action is the main route, and the app's first-use cards, its settings and its setup screens lead with it. The Safari extension stays in the build. Wherever the app presents it, it says that it does nothing on the Duo by default, because App Store links open the App Store app; its setup screen says so first and points to the Share action, and its steps are for an iPad.
- **Why:** leading with the Safari section sends a Duo owner to turn on something that then shows nothing.
- **Why the Safari extension stays:** Wolf chose to keep it, with a note: "it does nothing on the Duo by default, because apps open in the App Store by default." The destination in the [Vision](VISION.md) is unchanged: the section belongs wherever Safari shows an App Store page.
- **Not known:** which pose the Duo was in, and whether "Request Desktop Website" gets it the page. That an iPad's Safari is shown the page rests on a measurement from a desktop, asking as a Mac, which is what an iPad's Safari says by default; nobody has looked on an iPad.

### The Safari section asks the app's own code, one app at a time

- **Date:** 2026-12-10 · **By:** Mira, building the extension the Lead placed
- **Decision:** on an App Store page the extension's page script does no fetching. It reads the numeric App Store ID from the page's address and asks the extension's background script, which asks the extension's native code, for each provider's records about that one app. The native code is the same `FeedStore` the app uses.
- **Why one app at a time:** a provider's file is about 3 MB. Handing the whole file to every App Store page would be slow and would spend a phone's memory on a page that shows one app. The native code keeps the file as the provider sent it and leaves out the records that name other apps; the core's adapters in the page script still do the matching and the reading.
- **Why not fetch from the page:** a page script's requests run under the page's own rules, Apple's in this case, and would need permission for the providers' sites. The extension asks for `apps.apple.com` and nothing else.
- **What the page gives away:** nothing. The question that leaves the page is a provider's id and an App Store ID, and it goes no further than the device. The providers see the same request for their whole file that the app makes.
- **The section draws in a closed shadow root,** so Apple's styles do not reach it and its own do not leak. Provider text is set as text. It loads no font, image or script.
- **No entitlements file is committed.** The build is unsigned, and what a signed build may do is settled where it is signed. The code asks for the App Group's container and, where a build has none, each part keeps its own copies: a second download, and nothing else is lost.
- **Not seen on any device when this was written:** the section inside Apple's real page, the message path from page to native code, and whether Apple's page keeps a block it did not draw.

### App icons come from Apple's documented lookup, shown as decoration

- **Date:** 2026-12-09 · **By:** Wolf
- **Decision:** show each app's icon in list rows and in the detail view. No popularity sorting for now.
- **Source:** Apple's documented lookup interface, by numeric App Store ID, in batches, cached on the device. It needs no key. No SDK or authenticated Apple route returns another developer's app metadata to an app: StoreKit only presents Apple's own page, and the App Store Connect and Server APIs cover a developer's own apps.
- **Conditions from Apple's terms for that interface:** an icon is promotional content for the app it depicts, so it appears only with that app and near an Apple-approved "Download on the App Store" badge that links to its store page. The stated rate limit is approximately 20 calls a minute.
- **Why no popularity sorting:** the App Store Review Guidelines forbid an interface that presents third-party apps like the App Store, and allow a collection for a specific need. Icons beside a compatibility answer are the second; a ranked, rated grid drifts toward the first.
- **Not established:** a maximum number of IDs per lookup request; whether an icon URL may be requested at another size; whether Apple's terms, written for websites and marketing, are meant to cover use inside an app.
- **Consequence:** Apple becomes a third party the app contacts. The privacy text must say so, and names the addresses.
- **The badge, decided 2026-12-09 by Wolf:** shown the way Apple's own embed shows it. The app fetches the badge from the address Apple's App Store Marketing Tools embed loads it from, keeps it as long as Apple's answer allows, and links it to the app's store page. No badge file is in this repository.
  - **Rejected:** the artwork download from Apple's marketing guidelines, which is licensed to members of the developer programme, is not transferable, and would put Apple's file in or beside a public repository. And showing no real icon until the App Store release.
  - **Still open:** whether Apple means the badge and the icons to be used inside an app at all. Its tool calls the embed an accommodation and grants no permission with it.
  - **Where it is first judged:** a test build on Wolf's devices. No build had shown a real icon or the real badge when this was written.
  - **Seen on a device, 2026-12-09:** on the first test build with icons the app reached Apple, the badge arrived and sat under the name, icons arrived, and Wolf did not read the result as store-like. The pace was too slow.
- **The list form, decided 2026-12-09 by Wolf:** one lookup request names several App Store IDs, as `id=a,b,c`.
  - **Why:** with one app per request, about three of nine rows had an icon by the time he had looked round the first screen.
  - **What it is, said plainly:** this form is not documented for `id`. Apple's examples show `id` with one app, and show the comma-separated list for the lookup's other ID parameters. It has answered for App Store IDs every time it was tried. It is used by the owner's decision, knowing that.
  - **How many:** twenty per request, chosen while building. No screen of the app holds more rows, so a screen fills from one request, and one answer stays near 210 KB. The 3.2 seconds between requests stay, under Apple's stated pace.
  - **Unchanged, and still off:** the `country` parameter and the 512 pixel icon.
  - **Order:** what is on screen is asked about first, from the top down. In the first build, rows that had left the screen through a filter, a search or another tab kept their turn, so the rows on screen waited behind them. That is removed.
- **Established while building, 2026-12-09:**
  - The system link-preview framework does return an app's icon for an App Store link, but only as a wide card with the icon in its middle, one whole page load of two to four seconds per app, with no batching. Measured on macOS, not on iOS. The Lead kept the lookup.
  - Apple's documentation shows the lookup for one App Store ID per request. The list form is documented only for other kinds of ID, though it answers for App Store IDs when tried. So "in batches" was not established. The first build with icons asked about one app per request; the list form was chosen after it, as above.
  - Apple documents icons of 60 and 100 pixels. A 512 pixel address comes back too, undocumented and unused.
  - Apple's marketing tools hand out, for any app and without signing in, an embed that loads the badge from Apple's server. Read from the tool's own page; the address answers with an SVG that says it may be kept a week.
  - Details are in [Providers](providers.md#apples-lookup-for-app-icons).

### Bundle identifiers and the first delivery path

- **Date:** 2026-12-09 · **By:** the signing owner (identifiers), Lead (adoption)
- **Identifiers:** app `com.wolfsblvt.foldfinch`; Safari Web Extension `com.wolfsblvt.foldfinch.SafariExtension`; Share extension `com.wolfsblvt.foldfinch.ShareExtension`; App Group `group.com.wolfsblvt.foldfinch`. Use these exactly.
- **Build and signing are split.** This repository builds an unsigned app in a workflow that holds no secrets. Signing and delivery to registered test devices happen outside this repository. Nothing signing-related is ever committed here.
- **Toolchain floor:** Xcode 27 with the iOS 27.1 SDK or later. The Duo gives its inner display only to apps built with that SDK.
- **Entitlements:** the App Group only. Anything further (push, iCloud, associated domains) is a decision to raise before it is used.
- **First build:** a thin shell app that shows the design direction full screen on a real Duo. It exists to prove the build and delivery path and to give real safe areas and folding; it is not the product.

### The product is named Foldfinch

- **Date:** 2026-12-09 · **By:** Wolf, in a naming conversation with Nyxara
- **Decision:** The product, the repository and the bundle-identifier stem are `foldfinch`. Wolf: "Foldfinch it is. I like it."
- **Replaced:** the working name "DuoLens", already used by other App Store apps.
- **Limits:** the name was screened for conflicts, not legally cleared. The device name appears only descriptively, as in "for iPhone Duo"; it is not part of the brand, and nothing claims Apple affiliation.

### Providers are entries in one registry, and can be link-only

- **Date:** 2026-12-09 · **By:** Wolf (direction), Lead (shape)
- **Decision:** Every community source is one entry in the provider registry in `compat-core`. An entry can carry a data feed, or only a homepage, a report route and the site's own search form. Attribution, report actions, quick links and data loading all read that registry.
- **Reason:** Wolf: "Make sure to build it in a way that we can easily extend for their data sources in the future." The communities that hold owner reports publish no data today. They are present from the first build as link and report destinations, and gain a feed by adding one field and one adapter.
- **Quick links:** each app gets one link per provider. The provider's own page for that app wins. Otherwise the link opens the provider's own search for the app's name. A search link is something the person looks at; it is not a match and claims nothing about the result. The rule that apps are matched only by App Store ID is unchanged.
- **Sequence:** the built app, on TestFlight, is what we show those communities when we ask about integrating their data. Outreach comes after there is something to show.

### One portable core in JavaScript, shared by every surface

- **Date:** 2026-12-09 · **By:** Wolf, on the Lead's proposal
- **Decision:** Provider adapters, normalization, merge policy and link rules are pure functions in plain JavaScript (`packages/compat-core`). Browser extensions import them directly. The iOS app and Share Sheet extension run the same file through JavaScriptCore. Swift keeps everything that is not portable: networking, the shared cache, settings and all native UI.
- **Condition:** Wolf: "Javascript core is fine if it does not impact the performance or look of the app." The core never renders anything, so it cannot affect the look. Performance is to be measured on a real Duo once a build exists; a result that hurts the experience reopens this.
- **Rejected:** the plan's Swift core with a later browser reimplementation kept honest by fixtures. That is two implementations of the part most likely to change as providers change.
- **Cost accepted:** a JavaScriptCore bridge in the native targets, and Swift seeing results as decoded JSON.

### The Share Sheet lookup is an action with its own screen

- **Date:** 2026-12-10 · **By:** Lead (the frame: draw from `packages/web-section` or its native equal, one home for the answer's words and rules), experience worker (the choices inside it)
- **Decision:** "Check Duo compatibility" is a UI Action extension (`com.apple.ui-services`), embedded as `PlugIns/ShareExtension.appex`. It is offered when a link or text is shared and never for files. Its screen is one bundled page that draws the lookup from `packages/web-section`, the module the prototype's Share Sheet scene mounts; the core runs in that page.
- **Reason:** an action has its own screen and its own name in the sheet, which is what a lookup is. A share extension is a place to post something. Drawing from `web-section` keeps one home for the answer while the interface is still a proposal; a native copy now would be a second one.
- **What follows from the platform:** the system cannot be told to offer an action for App Store links only, so the lookup says plainly when what it was handed is not an app's page. Apple documents opening a link from an extension for other kinds of extension, not this one. So every link in the lookup asks the system first, and one the system will not open is copied, with a line saying which happened. The report action stays in the sheet, as the direction has it, and gets the same treatment: a community's form that will not open is copied, and the lookup says to paste it in Safari. When the form does open, the app's App Store link is left on the clipboard for pasting into it. Whether the system opens either is not decided at the desk by leaving the action out.
- **Superseded in part on 2026-12-18 by the experience worker, under the decision that every screen becomes native:** the screen is no longer the bundled page. It is SwiftUI, compiled from the same files as the app's answer, with the core run through JavaScriptCore in the extension; the words, the order and what each link does are the ones above.
  - **One copy of the answer's parts.** The app and the extension compile `products/ios/Foldfinch/Answer/`. Rejected: a second set of views for the extension, and a framework for two targets.
  - **The system's bar holds Done,** where the page drew its own row. On a Duo the system then places it as it places every sheet's button. It is drawn as the ✕ the app's other sheets have and VoiceOver calls it Done, so the Share Sheet screen in Settings says "Close it, or swipe down, to go back" where the direction says "Done, or a swipe down, takes you back": nobody would find a button that reads Done.
  - **The pull that closes it stays as it was seen to work.** The screen is a system one now, so the system's own swipe might do; only a Duo can show that, and until then the proven pull is kept.
- **Seen on an iPhone Duo on 10 December 2026:** the App Store app's Share Sheet offers the action, and it opens, finds the app by its ID and draws. So the App Store app hands over something the lookup finds the ID in. A pull down from the top of the sheet stretched the page and did not close it: the sheet is one page that scrolls, and the page took the pull. The extension now watches that pull and closes on it, and it ends the request whenever its screen goes away.
- **Not seen on a device:** that pull closing the sheet, whether a link or a community's form opens, and where the sheet sits folded and unfolded.

### Contributors grant the right to distribute through app stores

- **Date:** 2026-12-09 · **By:** Wolf, on the Lead's proposal
- **Decision:** [CONTRIBUTING.md](../CONTRIBUTING.md) adds one narrow grant on top of the shared contribution baseline: contributors license their work under the repository licence and additionally permit the maintainer to distribute it through app stores under those stores' terms. No copyright transfer and no general relicensing right.
- **Reason:** App Store terms and the GPL family do not combine cleanly. Wolf can ship his own AGPL code there because he owns it; he has no such right over an outside contributor's AGPL code without this grant.
- **Rejected:** the broader relicensing grant used for Shelfbound. This product has no proprietary sibling that needs it.
- **Still to do:** check the exact wording against current App Store terms before the first outside contribution is accepted.

### The product is licensed AGPL-3.0-or-later

- **Date:** 2026-12-09 · **By:** Wolf
- **Decision:** All of our own code is `AGPL-3.0-or-later`. Wolf: "License will be AGPL-3.0 unless something materially argues against it." Nothing found so far does. Asked which variant, he confirmed `-or-later`: "That's what I meant."
- **Rejected:** MIT, which the planning pass recommended. Wolf chose copyleft.
- **Consequences:** no AGPL-incompatible dependencies. Provider data keeps its own licence and attribution and is never relicensed by us. App Store distribution needs the contributor grant above.

### No backend, database or accounts of our own

- **Date:** 2026-12-09 · **By:** Wolf
- **Decision:** Lookup, normalization, merging and caching run on the device. We operate no aggregation server, user database or report store. Wolf: "I don't want to build a DB myself. Ideally not even needing a shared server by us."
- **What would reopen it:** an observed problem, such as provider request volume, a required secret, or a provider asking for an aggregation arrangement. A periodic static cached feed is the first thing to consider then.

### Reports go to the existing communities

- **Date:** 2026-12-09 · **By:** Wolf
- **Decision:** The product never collects, stores or moderates reports. It leads to the right community's own reporting route. A correction to one source's record goes to that source, not to the user's default site.
- **Reason:** the communities own their evidence and their process. A second report store would split the evidence it depends on.
- **Amended 2026-12-10, by Wolf:** what a person sees themselves may be kept on their own device, as theirs, so they can report it later; see [the decision above](#an-app-can-be-checked-and-reported-from-anywhere-and-what-a-person-sees-is-kept-as-theirs). The product still collects nothing: it has no server, the observation leaves the device only when the person takes it to a community, and it is never shown as a source.

### The product is free, and support buys nothing

- **Date:** 2026-12-09 · **By:** Wolf
- **Decision:** No paid features, subscriptions, ads or sponsor-only access in official distributions. Voluntary support is welcome and grants no priority or benefit. This is a promise for this product, not for every project Wolf makes.

### Apps are matched by numeric App Store ID and nothing else

- **Date:** 2026-12-09 · **By:** Lead
- **Decision:** A provider record joins an app only through its numeric App Store ID. Names are for display. A record without an ID stays unlinked.
- **Reason:** names differ between providers for the same app (WorksOnDuo lists "WhatsApp", DuoKits "WhatsApp Messenger"), and different apps share names across storefronts. A fuzzy title match would manufacture wrong answers.
- **Consequence:** FoldHunt's public data carries no App Store ID field, so it cannot be a matched data source as published today. See [providers](providers.md).

### Provider statements are stored as observations, never as a score

- **Date:** 2026-12-09 · **By:** Lead, implementing the plan's semantic rules
- **Decision:** Each provider statement becomes one observation that keeps three questions apart: how the app presents, what the statement rests on, and whether a physical device was used. The provider's own status is kept verbatim beside our reading of it. Unknown values stay unknown; values we do not recognize are surfaced, not guessed.
- **Rejected:** a single merged rating or confidence percentage. It would hide exactly the difference users need: a developer's claim versus a test on a device.

## Open

- **Whether the Duo's Safari can be shown an App Store page at all.** Seen on an iPhone Duo on 10 December 2026: App Store links open the App Store app. Measured the same day from a desktop: asked as an iPhone or as an iPad's mobile Safari, `apps.apple.com` answers an app's address with a redirect into the App Store app, and no page. Asked as a Mac, which is what an iPad's Safari says by default and what "Request Desktop Website" says, it answers with the page. Whether "Request Desktop Website" works on the Duo has not been tried. The extension stays in the build either way.
- **Domain.** `foldfinch.app` is registered (Wolf, 16 December 2026). `foldfinch.com` belongs to someone else. What the address shows for now, and that people write to `contact@foldfinch.app`, are decided, above. The page went public at `https://foldfinch.app/` on 16 December 2026, on Wolf's yes.
- **Merge policy and the compact vocabulary shown to users.** Belongs to the Lead and the experience worker together, after the first rendered design direction. A proposal now exists in [`design/direction/`](../design/direction/README.md); it is not accepted until the owner has reacted to the rendered direction.
- **What the App Store app hands to the Share Sheet, and whether it offers the action at all.** The action asks to be offered for a link or text, and reads the App Store ID from whichever it gets. Nothing found says what the App Store app shares. Only a Duo can show it.
- **Whether a community's form opens from the Share Sheet.** The report action is there; a form the system will not open is copied instead. Only a Duo shows which happens. Showing a community's site inside the sheet, in the system's own browser view, might work and has not been tried or chosen.
- **Saving to the library from the Share Sheet.** Needs the App Group in a signed build, and the app reading what it keeps from there.
- **How often the directories are fetched, and how they are kept.** The shell app uses provisional values, chosen to be gentle on the communities' servers and not yet measured on a device: a copy checked within 12 hours counts as current; "Check for newer data" asks again at most once a minute; every request is conditional when a copy is held; a failed refresh keeps the last good copy and says so. Each provider's file is kept whole, one file per provider, outside device backups. When a provider lists one App Store ID more than once, the first record stands. None of this is decided for the product.
