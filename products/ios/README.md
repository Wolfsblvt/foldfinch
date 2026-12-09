# iOS app

## Meaning

The Foldfinch app for iPhone and iPad, and the place its Safari Web Extension and Share Sheet extension will live. **Today it is a thin shell, not the product:** it shows the proposed [design direction](../../design/direction/README.md) full screen, so that direction can be judged on a real iPhone Duo with real safe areas and a real fold, and so the build and delivery path is proven before the interface is written natively. Carrying the direction does not make it accepted.

## What the shell does

- Opens the bundled design direction as the prototype alone, edge to edge. The page keeps clear of the safe areas itself and switches layout as the display changes shape.
- Loads nothing from the network and sends nothing. The page and its data are built into the app from the repository's fixtures.
- Opens a web link in the browser. Nothing else can leave the page.
- The round button in the lower corner opens the prototype's own controls: surface, app, situation, appearance, text size.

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
ci/                  runner tools and the simulator photographs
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

## Open

- **Minimum iOS version.** The shell asks for iOS 26, the first release with Liquid Glass. The product's floor is not decided.
- **Swift language mode.** The shell uses Swift 6.
