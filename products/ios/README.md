# iOS app

## Meaning

The Foldfinch app for iPhone and iPad, and the place its Safari Web Extension and Share Sheet extension will live. **Today it is a thin shell, not the product:** it shows the proposed [design direction](../../design/direction/README.md) full screen, so that direction can be judged on a real iPhone Duo with real safe areas and a real fold, and so the build and delivery path is proven before the interface is written natively. Carrying the direction does not make it accepted.

## What the shell does

- Opens the bundled design direction as the prototype alone, edge to edge. The page fills the display, puts its controls where the system keeps room for them, and switches layout as the display changes shape.
- Loads nothing from the network and sends nothing. The page and its data are built into the app from the repository's fixtures.
- Opens a web link in the browser. Nothing else can leave the page.
- **Settings → Prototype controls** opens the prototype's own controls: surface, app, situation, appearance, text size. On the stand-in Safari and Share Sheet pages, which have no Settings, a round button in the lower corner opens them.
- Launched with `-scene`, it opens one screen directly, for example `-scene "tab=settings&theme=dark"`. The keys are listed in the [design direction](../../design/direction/README.md). This is how one build is photographed on many screens.

## What it is not

- No native interface. Everything on screen is the web prototype, so it shows layout, wording, motion and folding, and says nothing about native performance or real Liquid Glass.
- No Safari Web Extension, no Share Sheet extension, no App Group, no entitlements.
- No live provider data. It shows the specimens cut on the date the page states.
- No app icon. No mark is designed or approved, so the Home Screen shows the system placeholder.
- It does not follow the system's text size. Use the prototype's own text-size control.

## Layout

```text
Foldfinch/
  App/               the app entry and the one view that shows the page
  Assets.xcassets/   the launch background
  Resources/         the built design direction; generated, not committed
ci/                  runner tools, the simulator photographs and the helper that moves the simulator's hinge
project.yml          XcodeGen project; no Xcode project is committed
```

## Build

There is no local Swift toolchain, so the app builds in the [`iOS app` workflow](../../.github/workflows/ios-build.yml). How a run goes is in [Development](../../docs/DEVELOPMENT.md#build-the-ios-app).

On a Mac with Xcode 27 and XcodeGen, from the repository root:

```sh
node design/direction/build.mjs products/ios/Foldfinch/Resources/direction.html
cd products/ios && xcodegen generate
```

The build is unsigned. The bundle identifier is fixed in [Decisions](../../docs/DECISIONS.md); signing and delivery to test devices happen outside this repository.

## Photographs

Each run photographs the simulator build with [`ci/screenshots.py`](ci/screenshots.py): every scene on the folded Duo, and a shorter set folded and turned, unfolded, and unfolded and upright. The files are named `duo-<pose>-<scene>.png`.

`simctl` cannot move the Duo simulator's hinge or turn it. [`ci/hinge.c`](ci/hinge.c) does, by posting inside the simulator the event Xcode's own hinge control posts. That event is private and undocumented: an Xcode update can break it, and then the run photographs only the folded pose and says so in its log. The helper is compiled on the runner for the simulator, is never part of the app, and is adapted from [hinge](https://github.com/artemnovichkov/hinge) under the MIT licence its header carries.

## Open

- **Minimum iOS version.** The shell asks for iOS 26, the first release with Liquid Glass. The product's floor is not decided.
- **Swift language mode.** The shell uses Swift 6.
