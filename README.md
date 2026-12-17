<h1 id="foldfinch">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/bundle/foldfinch/assets/lockup-default/on-dark.svg">
    <img src="brand/bundle/foldfinch/assets/lockup-default/on-light.svg" alt="Foldfinch" height="56">
  </picture>
</h1>

[![License: AGPL-3.0-or-later](https://img.shields.io/badge/license-AGPL--3.0--or--later-2f6f4e)](LICENSE)
[![For iPhone Duo](https://img.shields.io/badge/for-iPhone%20Duo-1d1d1f)](docs/VISION.md)
[![No server, no account](https://img.shields.io/badge/data-on--device%20only-3a6ea5)](docs/ARCHITECTURE.md)
[![Status: early development](https://img.shields.io/badge/status-early%20development-b8860b)](#where-it-stands)

**Compatibility for iPhone Duo.** What is actually known about how this app behaves on it?

Plenty of ordinary apps still letterbox, stretch or stumble on the Duo's inner display, and the App Store listing won't tell you. Several communities already collect that evidence. Foldfinch puts it where you choose apps: beside the App Store listing in Safari, in the App Store's Share Sheet, and in a small native app. Then it sends you back to those communities when you have something to report.

It is free and open source, runs entirely on your device, and has no account, no ads and no server of ours behind it.

## Where it stands

**There is no app to install yet.** The project started on 9 December 2026. What exists today is the portable core that recognizes App Store listings and reads two community feeds, with tests. An iOS shell app carries a proposed design over the communities' real data. A first Safari extension and a first "Check Duo compatibility" action for the Share Sheet are built with it, and two actions for Siri and Shortcuts that check an app and keep what you see on your own Duo. The Share Sheet action has run on an iPhone Duo; the actions for Siri and Shortcuts have not run on a device yet. The Safari extension has not been seen working: on the Duo, App Store links open the App Store app, so Safari has no page to show it on. The product's own interface is not built.

If you want to follow along or help, [the vision](docs/VISION.md) says where this is going and [the decisions](docs/DECISIONS.md) say what is settled.

## What it will do

| Where | What you get |
| --- | --- |
| App Store app | "Check Duo compatibility" in the Share Sheet. On an iPhone Duo this is the way in |
| Safari on iPhone and iPad | A compatibility section on App Store pages, with the evidence behind it, wherever Safari shows the page. An iPhone Duo was seen to open the App Store app instead |
| Siri, Shortcuts, the Action button | Say an app's name to hear what the sources know. Say what you see, and it is kept on your device as your own, ready to report |
| The app | Look up any app, keep a library of the apps you have, filled from screenshots of your list of apps, and what you have seen yourself, and find the communities behind the data |
| Later: Chrome and macOS Safari | The same section on desktop |

## Reading an answer

An answer here is never a score. Each source's statement is shown as what it is, with three things kept apart:

- **How the app presents:** made for the Duo, fills the display, letterboxed, or unknown.
- **What that rests on:** a test on a device, a community report, Apple's own showcase, the developer's claim, the store listing, or build metadata.
- **Whether anyone ran it on a real Duo.**

No report means *unknown*, not broken. A developer saying "supports Duo" is a claim, not a test. When sources disagree, you see them disagree.

Most of what the community feeds hold today comes from store listings and build metadata, not from device tests. [The provider notes](docs/providers.md) show the numbers. That is why reporting matters so much here.

## The communities behind it

The evidence belongs to the people who gather it. This project reads the public data of:

- [WorksOnDuo](https://worksonduo.com/), data under CC BY 4.0
- [DuoKits](https://duokits.com/), data under CC BY 4.0

and links to communities that collect reports from Duo owners, including [Is it Duo-ready?](https://isitduoready.com/) and [Fits Duo](https://fitsduo.com/), with a quick link from every app to each of them. If an app is missing or wrong, report it to them. That helps everyone, with or without this app. What you see on your own Duo can be kept in the app and handed to them as a report, in [a documented format](docs/report-format.md); the app itself sends nothing.

This project is independent. It is not affiliated with or endorsed by Apple or by any of these communities.

## Try the core

You need [Node.js](https://nodejs.org/) 22 or newer. There is nothing to install.

```sh
npm test
```

All tests pass when the run ends with `fail 0`. To use the core directly:

```js
import { parseAppStoreUrl } from "./packages/compat-core/src/index.js";

parseAppStoreUrl("https://apps.apple.com/de/app/netflix/id363590051");
// → { appId: 363590051, storefront: "de" }
```

[Development](docs/DEVELOPMENT.md) covers the rest, including how to run the adapters against the live feeds.

## Privacy

Everything is looked up and stored on your device. The app makes two kinds of request: to the community sources above, to download their public data, and to Apple, for the icons of the apps on screen and for Apple's App Store badge shown beside them. The icon requests go to `itunes.apple.com` and to Apple's image host, `mzstatic.com`, and name apps by their App Store IDs, so Apple sees which apps' icons your device asked for. The badge request goes to `toolbox.marketingtools.apple.com` and names no app. When you ask Siri or Shortcuts about an app by name and the directories on your device do not have exactly one app called that, the name goes to Apple's App Store search at `itunes.apple.com`, with your device's region. None of them carries an account, cookie or device identifier. What you say you saw stays on your device until you copy it or take it to a community yourself. The project collects nothing and has nowhere to send it. A full privacy statement will ship with the first release.

[Privacy and data](docs/PRIVACY-AND-DATA.md) lists every request the app makes and everything it keeps.

## Contributing

Outside contributions are not being accepted yet; that opens with the first public release. [CONTRIBUTING.md](CONTRIBUTING.md) explains how, and the one extra permission this project asks for so the app can be distributed through app stores.

## More

- [Vision](docs/VISION.md): what this is for and where it is going
- [Architecture](docs/ARCHITECTURE.md): how it fits together
- [Providers](docs/providers.md): what each community source publishes
- [Privacy and data](docs/PRIVACY-AND-DATA.md): what leaves your device and what stays
- [Project map](docs/PROJECT-MAP.md): what lives where

## License

Licensed under [AGPL-3.0 or later](LICENSE): you may use, change and share it, and anyone you give a changed version to gets its source too. Community data keeps its own licence and credit. The outlines of the name's letters keep [the typeface's licence](brand/source/foldfinch/typeface/README.md).
