# Showcase pictures

## Meaning

The pictures that show someone outside the project what Foldfinch does: a short captioned set for everyone, and one picture for each source that shows its page in the app and the report an owner could bring it. This directory holds the written list of those pictures and the code that makes them from the photographs a build takes. It owns which screens are shown, the words beside them, and the rule that every picture says what on it is real. It makes nothing by itself: the pictures come out of a build, are never committed, and are rebuilt whenever the app or the list changes.

They are not App Store screenshots. Those have Apple's sizes and rules and are made in [`../store/`](../store/README.md), from the same photographs.

## What is in a picture

One or more photographs of the app on the iPhone Duo simulator, a title, a caption in plain words, and a line underneath that says what is real. The frame is deliberately plain and takes nothing from the app's look, so the pictures follow whatever look the photographed build has.

Every picture carries at least one of these marks, and its footnote spells them out:

| Mark | The footnote says |
| --- | --- |
| `records` | The apps and what the sources say about them are real records, from the small sample of the sources' public lists in [`fixtures/`](../../../fixtures/README.md) |
| `example` | The owner's observation was written for the picture and is not a real report |
| `stand-in` | The app shows this inside itself; it was not opened from the App Store, whose page would be behind it |
| `drawn` | The app draws what the action finds, says and shows; it is not a photograph of Siri or Shortcuts |

A test refuses a picture that shows an owner's observation without the `example` mark.

## The list

[`shots.json`](shots.json) is the whole set, in order. A shot has:

- `id`: its name in the file names, lowercase with hyphens.
- `for`: `everyone`, or the id of the source the picture is made for.
- `title`, up to 60 characters, and `caption`, up to 400. The caption says only what the photographs show.
- `marks`: one or more of the four above.
- `photographs`: one to three, each with a `label` printed above it, `shows` as its description for someone who cannot see it, and the `scene` the app is launched with. `pose` is `folded` unless given: `folded-turned`, `open` or `open-upright`. `appearance` is `light` unless `dark`.

A scene is the same query the design direction takes in its address, for example `detail=1&app=363590051` or `tab=communities&source=duokits`; [the direction's README](../../../design/direction/README.md) lists them. Apps are named by App Store ID. A picture shows what a build shows, the native screens: a photograph of the page, taken with `native=0`, is never used.

**Changing the list changes the set.** The build's photograph step reads this file too: a scene it would not photograph anyway is photographed for the showcase, in the pose the list asks for. A new scene costs the hosted build about twenty seconds.

## Make the pictures

Every run of the [`iOS app` workflow](../../../.github/workflows/ios-build.yml) makes them and uploads them as `foldfinch-showcase`:

- `index.html`: every picture with its caption, to look through
- `pictures/`: each picture as a PNG, 2400 pixels wide
- `captions.md`: the captions alone, to paste beside a picture
- `pages/` and `photographs/`: each picture as a page, and the photographs it uses

To make them on your own machine from a run's photographs:

```sh
gh run download <run> --name foldfinch-screenshots --dir artifacts/photographs
npm run showcase
```

The output is in `artifacts/showcase/`. The PNGs need a Chromium-family browser: Chrome, Edge or Chromium where they are usually installed, or the one `SHOWCASE_BROWSER` names. It is run headless, with a profile of its own inside the output that is removed afterwards. Without a browser the pages are still written, and the command says the pictures were not made.

The command fails when the list has a problem, when a photograph the list asks for was not taken, when a photograph shows a screen that had not drawn, or when a picture did not come out at its size. It says which.

**A screen that had not drawn is refused.** The simulator is photographed a few seconds after the app is launched, and now and then that is too early: the photograph is black, or the launch colour. Such a photograph holds only what the system draws at one edge, the clock and the column of controls, and is its ground colour everywhere else; a drawn page reaches across most of the screen. A photograph drawn across less than half its width is taken as undrawn. The picture it belongs to is then left out and named, so a blank picture is never handed on. It cannot see a page that drew only half its layout; the photograph step guards against that by photographing until the screen stops changing.

## Files

| File | What it is |
| --- | --- |
| `shots.json` | The list |
| `lib.mjs` | Reads and checks the list, lays a picture out, writes its page and the captions. No file access |
| `build.mjs` | The command: finds the photographs, writes the pages, runs the browser |
| `browser.mjs` | Finds a Chromium-family browser and has it draw a page as a PNG; the App Store images use it too |
| `showcase.css` | The frame |
| `png.mjs` | Reads a photograph far enough to tell a drawn screen from one whose page had not drawn |
| `showcase.test.js`, `png.test.js` | Hold the list, the layout and the reading of a photograph to the rules above |

## Not settled

- **A source's own page shows the top of the screen.** Its status words and how Foldfinch shows them run below the fold of one photograph. The picture shows where they begin.
- **Only the Duo is shown.** The list cannot ask for an iPhone or iPad photograph.
- **No picture of the Safari section.** The simulator run photographs the app, not Safari, and the section has not been seen on a device.
