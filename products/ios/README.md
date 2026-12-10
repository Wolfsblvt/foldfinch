# iOS app

## Meaning

The Foldfinch app for iPhone and iPad, and the place its Safari Web Extension and Share Sheet extension will live. **Today it is a thin shell, not the product:** it shows the proposed [design direction](../../design/direction/README.md) full screen, so that direction can be judged on a real iPhone Duo with real safe areas and a real fold, and so the build and delivery path is proven before the interface is written natively. Carrying the direction does not make it accepted.

## What the shell does

- Opens the bundled design direction as the prototype alone, edge to edge. The page fills the display, puts its controls where the system keeps room for them, and switches layout as the display changes shape.
- **Looks up real apps.** It downloads the two directories' public data files, [WorksOnDuo and DuoKits](../../docs/providers.md), and keeps the last good copy of each on the device, so a lookup works offline and says how old its data is. It sends the communities nothing about the person or what they look up, keeps no cookies, and has no server of its own. A copy checked in the last 12 hours is not fetched again; **Settings → Check for newer data** asks now.
- **Shows app icons.** Icons come from [Apple's lookup](../../docs/providers.md#apples-lookup-for-app-icons) by App Store ID, up to twenty apps per request and no faster than Apple's stated pace, so a screen of rows fills from one request and then stays: each icon is kept on the device for 30 days. Several apps in one request is [not a form Apple documents](../../docs/providers.md#the-list-form-used-and-not-documented-for-id); it is used by the owner's decision. Apple sees which App Store IDs were asked for, and nothing else. An icon appears in a row, and in an answer beside Apple's "Download on the App Store" badge, which opens the app's store page. An app without an icon keeps its lettered tile. **The badge is not in this repository.** The app fetches it from [the address Apple's own embed uses](../../docs/providers.md#apples-badge) and keeps it as long as Apple's answer allows; while it holds no badge it shows no icons and asks for none.
- The page itself cannot reach the network. It asks the app for a directory's file by provider id, and for icons by App Store ID; the addresses come from the registry in `compat-core`, written into the bundle at build time, and from `IconStore`.
- Keeps the shortlist and the default report site on the device.
- Tells the page which extensions this build carries, and opens Safari's extension settings when the setup screen asks. There are no extensions yet, so the setup screens say so.
- Opens a web link in the browser. Nothing else can leave the page.
- **Settings → Prototype controls** opens the prototype's own controls: surface, app, situation, appearance, text size. On the stand-in Safari and Share Sheet pages, which have no Settings, a round button in the lower corner opens them.
- Launched with `-scene`, it opens one screen directly, for example `-scene "tab=settings&theme=dark"`. The keys are listed in the [design direction](../../design/direction/README.md). This is how one build is photographed on many screens. **A launch that names a scene reads the bundled sample and contacts no one**, so photographs are repeatable and cost the communities nothing.

## What it is not

- No native interface. Everything on screen is the web prototype, so it shows layout, wording, motion and folding, and says nothing about native performance or real Liquid Glass.
- No Safari Web Extension, no Share Sheet extension, no App Group, no entitlements.
- No shared cache. The copies live in the app's own container; the Safari and Share Sheet extensions will need an App Group.
- No decided refresh policy. The intervals are provisional and listed under [Decisions → Open](../../docs/DECISIONS.md#open).
- No app icon. No mark is designed or approved, so the Home Screen shows the system placeholder.
- It does not follow the system's text size. Use the prototype's own text-size control.

## Layout

```text
Foldfinch/
  App/               the app entry, the view that shows the page, and FeedStore, which fetches and keeps the feeds
  Assets.xcassets/   the launch background
  Resources/         generated, not committed: the built page, feeds.json, one sample file per provider
ci/                  runner tools, the simulator photographs and the helper that moves the simulator's hinge
resources.mjs        writes Resources/
project.yml          XcodeGen project; no Xcode project is committed
```

## Build

There is no local Swift toolchain, so the app builds in the [`iOS app` workflow](../../.github/workflows/ios-build.yml). How a run goes is in [Development](../../docs/DEVELOPMENT.md#build-the-ios-app).

On a Mac with Xcode 27 and XcodeGen, from the repository root:

```sh
node products/ios/resources.mjs
cd products/ios && xcodegen generate
```

The build is unsigned. The bundle identifier is fixed in [Decisions](../../docs/DECISIONS.md); signing and delivery to test devices happen outside this repository.

## Photographs

Each run photographs the simulator build with [`ci/screenshots.py`](ci/screenshots.py): every scene on the folded Duo, and a shorter set folded and turned, unfolded, and unfolded and upright. The files are named `duo-<pose>-<scene>.png`.

`simctl` cannot move the Duo simulator's hinge or turn it. [`ci/hinge.c`](ci/hinge.c) does, by posting inside the simulator the event Xcode's own hinge control posts. That event is private and undocumented: an Xcode update can break it, and then the run photographs only the folded pose and says so in its log. The helper is compiled on the runner for the simulator, is never part of the app, and is adapted from [hinge](https://github.com/artemnovichkov/hinge) under the MIT licence its header carries.

## Open

- **Minimum iOS version.** The shell asks for iOS 26, the first release with Liquid Glass. The product's floor is not decided.
- **Swift language mode.** The shell uses Swift 6.
- **App icons were seen on a device with one app per request; several per request has not been.** On the first test build with icons the app reached Apple, the badge and the icons arrived, and the pace was too slow. A request now names up to twenty apps, and rows are asked about from the top of the screen down. Neither has been seen on a device. `IconStore`'s network code is compiled and not exercised by any test: a photograph contacts no one. Also open: the person's own store, and a sharper icon for the answer, neither of which Apple's documentation shows.
- **The network path is unproven on a device.** It compiles, and the bridge between the page and the app is photographed with the sample. Fetching the real files, the conditional requests and the offline copy have only been reasoned about until the app runs on a phone.
