# iOS app

## Meaning

The Foldfinch app for iPhone and iPad, its Safari Web Extension, and the place its Share Sheet extension will live. **Today the app is a thin shell, not the product:** it shows the proposed [design direction](../../design/direction/README.md) full screen, so that direction can be judged on a real iPhone Duo with real safe areas and a real fold, and so the build and delivery path is proven before the interface is written natively. Carrying the direction does not make it accepted.

## What the shell does

- Opens the bundled design direction as the prototype alone, edge to edge. The page fills the display, puts its controls where the system keeps room for them, and switches layout as the display changes shape.
- **Looks up real apps.** It downloads the two directories' public data files, [WorksOnDuo and DuoKits](../../docs/providers.md), and keeps the last good copy of each on the device, so a lookup works offline and says how old its data is. It sends the communities nothing about the person or what they look up, keeps no cookies, and has no server of its own. A copy checked in the last 12 hours is not fetched again; **Settings → Check for newer data** asks now.
- **Shows app icons.** Icons come from [Apple's lookup](../../docs/providers.md#apples-lookup-for-app-icons) by App Store ID, up to twenty apps per request and no faster than Apple's stated pace, so a screen of rows fills from one request and then stays: each icon is kept on the device for 30 days. Several apps in one request is [not a form Apple documents](../../docs/providers.md#the-list-form-used-and-not-documented-for-id); it is used by the owner's decision. Apple sees which App Store IDs were asked for, and nothing else. An icon appears in a row, and in an answer beside Apple's "Download on the App Store" badge, which opens the app's store page. An app without an icon keeps its lettered tile. **The badge is not in this repository.** The app fetches it from [the address Apple's own embed uses](../../docs/providers.md#apples-badge) and keeps it as long as Apple's answer allows; while it holds no badge it shows no icons and asks for none.
- The page itself cannot reach the network. It asks the app for a directory's file by provider id, and for icons by App Store ID; the addresses come from the registry in `compat-core`, written into the bundle at build time, and from `IconStore`.
- Keeps the shortlist and the default report site on the device.
- Tells the page which extensions this build carries, and opens Safari's extension settings when the setup screen asks. The Share Sheet extension does not exist yet, so its setup screen says so.
- Opens a web link in the browser. Nothing else can leave the page.
- **Settings → Prototype controls** opens the prototype's own controls: surface, app, situation, appearance, text size. On the stand-in Safari and Share Sheet pages, which have no Settings, a round button in the lower corner opens them.
- Launched with `-scene`, it opens one screen directly, for example `-scene "tab=settings&theme=dark"`. The keys are listed in the [design direction](../../design/direction/README.md). This is how one build is photographed on many screens. **A launch that names a scene reads the bundled sample and contacts no one**, so photographs are repeatable and cost the communities nothing.

## The Safari extension

Embedded in the app as `PlugIns/SafariExtension.appex`. Once it is turned on in Safari's settings and allowed on `apps.apple.com`, an App Store app page in Safari gets one section under the app's name: what the communities say about that app on the Duo, marked as added by Foldfinch and not by Apple. It opens in place to the same rows the app shows, leads to the communities' own report routes, and can be hidden.

- **It asks for App Store pages and nothing wider.** The manifest names `https://apps.apple.com/*` and the permission to talk to its own app. It carries no remote code and loads no font, image or script.
- **It reads which app from the page's address,** by numeric App Store ID. Nothing on the page is read as data, and nothing about the page or the person leaves the device.
- **The page script does no fetching.** It asks the extension's native code, which is the same `FeedStore` the app uses, for each directory's records about that one app. A directory's whole file never enters the page.
- **It works when the app is not running,** and without the App Group: a build signed without one keeps a second copy of each directory in the extension's own container.
- **Apple sends most iPhones past the page.** Asked as an iPhone, `apps.apple.com` redirects an app's address into the App Store app, and Safari shows no page for the section to sit on. Asked as a Mac, which is what "Request Desktop Website" does, it shows the page. What the Duo's Safari is sent has not been seen. The app's setup screen says this plainly.
- **Not seen on a device:** all of it. The section has been looked at in a desktop browser on Apple's real page markup with a stand-in for the native side; the message path, the real page and the real fold have not.

## What it is not

- No native interface. Everything on screen is the web prototype, so it shows layout, wording, motion and folding, and says nothing about native performance or real Liquid Glass.
- No Share Sheet extension.
- No entitlements file. The build is unsigned; whether a signed build has the App Group is settled where it is signed. Until it has, the app and the extension each keep their own copies of the directories.
- No extension icon. No mark is designed or approved, so Safari's settings show the extension with the system's placeholder.
- No decided refresh policy. The intervals are provisional and listed under [Decisions → Open](../../docs/DECISIONS.md#open).
- No app icon. No mark is designed or approved, so the Home Screen shows the system placeholder.
- It does not follow the system's text size. Use the prototype's own text-size control.

## Layout

```text
Foldfinch/
  App/               the app entry, the view that shows the page, and FeedStore, which fetches and keeps the feeds
  Assets.xcassets/   the launch background
  Resources/         generated, not committed: the built page, feeds.json, one sample file per provider
SafariExtension/
  SafariWebExtensionHandler.swift   answers the extension's scripts from FeedStore, one app at a time
  web/               the manifest, the page script's entry, the background script, and their tests
  Resources/         generated, not committed: the manifest with the app's version, the page script
                     built into one file, the background script, feeds.json
ci/                  runner tools, the simulator photographs and the helper that moves the simulator's hinge
resources.mjs        writes both Resources/ folders
project.yml          XcodeGen project; no Xcode project is committed
```

## Build

There is no local Swift toolchain, so the app builds in the [`iOS app` workflow](../../.github/workflows/ios-build.yml). How a run goes is in [Development](../../docs/DEVELOPMENT.md#build-the-ios-app).

On a Mac with Xcode 27 and XcodeGen, from the repository root:

```sh
node products/ios/resources.mjs
cd products/ios && xcodegen generate
```

The build is unsigned. The bundle identifiers of the app and the extension are fixed in [Decisions](../../docs/DECISIONS.md); signing and delivery to test devices happen outside this repository. A run fails if the built app does not hold the extension, whole, under its fixed identifier.

## Photographs

Each run photographs the simulator build with [`ci/screenshots.py`](ci/screenshots.py): every scene on the folded Duo, and a shorter set folded and turned, unfolded, and unfolded and upright. The files are named `duo-<pose>-<scene>.png`.

`simctl` cannot move the Duo simulator's hinge or turn it. [`ci/hinge.c`](ci/hinge.c) does, by posting inside the simulator the event Xcode's own hinge control posts. That event is private and undocumented: an Xcode update can break it, and then the run photographs only the folded pose and says so in its log. The helper is compiled on the runner for the simulator, is never part of the app, and is adapted from [hinge](https://github.com/artemnovichkov/hinge) under the MIT licence its header carries.

## Open

- **Minimum iOS version.** The shell asks for iOS 26, the first release with Liquid Glass. The product's floor is not decided.
- **Swift language mode.** The shell uses Swift 6.
- **The Safari extension has not run anywhere.** It compiles and is embedded. Whether Safari on the Duo is shown an App Store page at all, where the section sits on the real page folded and unfolded, whether Apple's page keeps a block it did not draw, and the path from the page to the native code are all unseen. The photographs cannot show it: the simulator run photographs the app, not Safari.
- **App icons were seen on a device with one app per request; several per request has not been.** On the first test build with icons the app reached Apple, the badge and the icons arrived, and the pace was too slow. A request now names up to twenty apps, and rows are asked about from the top of the screen down. Neither has been seen on a device. `IconStore`'s network code is compiled and not exercised by any test: a photograph contacts no one. Also open: the person's own store, and a sharper icon for the answer, neither of which Apple's documentation shows.
- **The network path is unproven on a device.** It compiles, and the bridge between the page and the app is photographed with the sample. Fetching the real files, the conditional requests and the offline copy have only been reasoned about until the app runs on a phone.
