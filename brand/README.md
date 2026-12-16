# Foldfinch's identity

## Meaning

The files that are Foldfinch's own face: the finch, in its two poses, the name as drawn letters, the lockup of finch and name, the three app icons, and the two icons a browser shows for the website. This folder owns them. Anything that needs the finch, the name or an icon takes it from here and does not redraw it. What the finch and the colours mean, and what Wolf chose, is on the [design direction sheet](../design/sheet/README.md) and in [Decisions](../docs/DECISIONS.md); this note says only which file is which and how they are made.

## What is here

| Path | What it is |
| --- | --- |
| `source/foldfinch/finch.mjs` | The master: the finch as the planes it is folded from, its colours, and the three icon grounds |
| `source/foldfinch/name.mjs` | The master for the name: how its letters are spaced, its colour by day and by night, and how the finch stands beside it |
| `source/foldfinch/typeface/` | The nine letters of the name as outlines, read once out of the typeface Wolf chose, with [where they came from and their licence](source/foldfinch/typeface/README.md) |
| `source/foldfinch/export.mjs` | Writes every file below from the masters |
| `source/foldfinch/raster.mjs` | Draws flat shapes and letters into a PNG, with nothing but Node |
| `bundle/foldfinch/` | The written files. The only place anything reads the identity from |

`bundle/` is written, committed, and never edited by hand. To change the finch, the name's spacing or an icon, change the master and write the files again:

```sh
npm run brand:export
```

It takes about a minute, because every picture is drawn. It also writes the three icons into the iOS app's asset catalog, and the finch, the name, the lockup, the browser's icons and the picture a shared link shows into the [website](../products/site/README.md), so both always carry the bundle's. A test holds the drawings to the master, and the app's and the website's copies to the bundle.

## The files, by what they are for

| Role | Files in `bundle/foldfinch/assets/` | Use |
| --- | --- | --- |
| `mark.primary` | `mark-primary/universal.svg`, `universal-1240x1120.png` | The finch, perched. The mark that stands alone |
| `motif.primary` | `motif-primary/universal.svg`, `universal-1240x1120.png` | The finch with its wing up. The second pose, for moments the display opens |
| `wordmark` | `wordmark/on-light.svg`, `on-dark.svg`, and a PNG of each | The name on its own, as drawn letters |
| `lockup.default` | `lockup-default/on-light.svg`, `on-dark.svg`, and a PNG of each | The perched finch to the left of the name. The app shows it once, at the top of About in Settings |
| `icon.application` | `icon-application/universal.svg`, `universal-1024x1024.png` | Night: the icon the app comes with |
| Alternate icon, Gold | `icon-alternate-gold/universal.svg`, `universal-1024x1024.png` | Can be chosen in the app's Settings |
| Alternate icon, Paper | `icon-alternate-paper/universal.svg`, `universal-1024x1024.png` | Can be chosen in the app's Settings |
| `icon.favicon` | `icon-favicon/universal.svg`, `universal-192x192.png` | The website in a browser's tab: the finch on a night tile with round corners, drawn larger than on the app icon so it still reads at tab size |
| `icon.touch` | `icon-touch/universal.svg`, `universal-180x180.png` | The website on a phone's home screen: the night icon as a full square, with no transparency |

- **One finch for light and dark grounds.** The gold finch is the same on both. `bundle/foldfinch/qualification/` shows each pose, large and small, on near white, the app's Day ground, Paper, Night, the app's Night ground and black. That is the evidence for calling it `universal`; it was judged on a desktop screen, not on a device.
- **The name has two drawings, by the ground it stands on.** `on-light` is ink, for a light ground. `on-dark` is the night's ink, for a dark one. The finch in the lockup is the same gold in both. Take the one that fits the ground; do not recolour either. `bundle/foldfinch/qualification/` shows each on three grounds of its kind, at a heading's size and down to the smallest it is meant for. Smaller than about 76 points wide, set the name as text instead.
- **The letters are outlines.** No file here needs a typeface installed, embedded or fetched. The typeface is Bricolage Grotesque, chosen by Wolf for the name only; running text stays in the system face.
- **On a gold ground the finch is drawn in ink,** as on the Gold icon. Gold on gold would not show.
- **An app icon and the touch icon are full squares.** The system rounds their corners. Their PNGs have no transparency, as an app icon must not. The browser's icon is the one exception: nothing rounds it, so it carries its own corners and is clear outside them.
- **The picture a shared link shows** is the finch above the name on the night ground, 1200 by 630. It is written straight into the website and is not part of the bundle: it is a picture for one page, not a piece of the identity. The two website icons were judged in a desktop browser, at tab size on a light and a dark tab bar, not on a phone.

## Not made yet

- **The icons' dark, tinted and clear looks.** Each icon is one picture. The looks the system makes from layers come with the native work.
- **Icons for the two extensions.** They show the system's placeholder.
- **A compact lockup, and the name or the lockup on a gold ground.** Nothing asks for them yet.
- **A role for the two alternate icons.** The shared list of identity roles has one application icon and no name for one a person can choose instead. They sit under a name of their own here until that is settled.
