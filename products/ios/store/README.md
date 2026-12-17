# App Store page

## Meaning

Foldfinch's App Store page for version 1.0: the words, field by field, in [`listing.md`](listing.md), and the screenshots, made from the photographs a build takes. This directory owns what the page says, which screens it shows, what is drawn around them, and the rule that everything shown is the app as built. Nothing here is entered in App Store Connect: entering and submitting are for Wolf and Ops. The images come out of a build, are never committed, and are rebuilt whenever the app or the list changes.

The [showcase pictures](../showcase/README.md) are a different thing: captioned pictures for people outside the project, with a footnote on what is real. These are store images, held to Apple's sizes and rules.

## What is in an image

A headline, a line under it, and one or two photographs of the app, each in a plain drawn frame, with callouts that point at what matters: a gold ring around part of the screen and a short label just outside it, or joined to it by a line, so the label never hides what the ring marks. The first image carries the Foldfinch lockup from [`brand/`](../../../brand/README.md); the last carries three short points. Apple's review rules allow text and image overlays on screenshots that show the app in use; everything inside a frame is a photograph of the app as built, and the callouts only point at it.

The five images, in order: what a person gets first, then the Library, an answer, the communities and privacy.

| | Headline | Shows |
| --- | --- | --- |
| 1 | Before you install it | An answer, folded in front and unfolded behind |
| 2 | All your apps at once | Apps found in screenshots of an app list, read on the device, with a guess marked for checking |
| 3 | Every answer names its source | Two sources that disagree about Notion, by night, and what each answer rests on |
| 4 | Made with the Duo communities | The communities, each credited, and a report made ready for one of them |
| 5 | Yours stays yours | The privacy page, with no account, no ads and no server of ours |

**What holds:**

- Only what the app does today. A headline or callout that the build does not show is a bug.
- Apps are real records from the sample in [`fixtures/`](../../../fixtures/README.md), named by App Store ID; never apps from anyone's device. Their icons are the app's own letter tiles, not the apps' marks.
- No score and no ranking, in the words or the pictures.
- No web address and no price on an image, as Apple's [asset best practices](https://developer.apple.com/app-store/asset-best-practices/) ask. A test refuses both.
- No stand-in. The Share Sheet, Safari and Siri scenes are drawn by the app to stand for the system's own screens; Apple asks for the app in use, so the list refuses `surface=` and `@` scenes.
- The communities appear by name, as the app shows them, never with their marks.

## The sizes

| Set | Size | Why |
| --- | --- | --- |
| iPhone Duo | 1398 × 2034, the outer display upright | The Duo has screenshot sizes of its own: the outer display, 1398 × 2034, and the inner display, 2007 × 2853 or turned. They earn the "made for iPhone Duo" badge on the product page, and from April 2027 they are required for an app built with the iOS 27.1 SDK or later, which Foldfinch is |
| iPhone | 1206 × 2622 | The required iPhone size, the medium display with Dynamic Island. The photographs come from the largest iPhone simulator; the image is laid out at its own size, so they are drawn to fit |
| iPad | 2064 × 2752 | Required because the app runs on iPad. The 13-inch size; the smaller ones are scaled from it |

**The whole Duo set is upright.** An upright image shows three at a time in search results, where a wide one shows one. The folded and the open Duo are both shown inside it, so the inner display is seen without giving up the upright size. Rejected for now: a second set at the inner display's size, which would show the open Duo at full size but which Apple's page does not say can be mixed with the outer size in one set.

Every image is a PNG with no alpha channel, at exactly its set's size; the build checks both.

## The list

[`images.json`](images.json) is the whole set, in order, at most ten. It names the looks to draw (`night`, `paper`) and the images. An image has:

- `id`, `title` up to 32 characters, `line` up to 80. `lockup: true` puts the lockup above the title. `points`: up to three, each up to 24 characters.
- `sets`: `duo`, `phone` and `tablet`, each a list of photographs. Every image needs all three.

A photograph has:

- `scene`, the query the app is launched with, as in [the showcase](../showcase/README.md#the-list).
- `pose`, on the Duo only: `folded` unless `open`.
- `appearance`: `light` unless `dark`.
- `at`: where the frame's top left corner sits, as shares of the image's width and height.
- `width`: as a share of the image's width.
- `front: true` draws it over the others.
- `callouts`: each with a `box` (x, y, width, height, as shares of the photograph), `say` up to 44 characters, a `label` of `"top"` or `"bottom"` to sit just outside that edge of the box, or a point on the image to join to the box with a line, and `align`: `left`, `right` or `center`.

**A callout is placed on the photograph, not on the screen it shows.** When a screen changes, its callouts may point at the wrong thing. Look at the images after every change to a screen they show.

**Changing the list changes what is photographed.** [`ci/screenshots.py`](../ci/screenshots.py) reads this file: a scene the run would not photograph anyway is photographed on the Duo in the pose asked for, and on an iPhone and iPad when the run photographs those.

## Make the images

Every run of the [`iOS app` workflow](../../../.github/workflows/ios-build.yml) makes them and uploads them as `foldfinch-app-store`. The Duo's are made on every run; the iPhone's and iPad's only on a run started by hand with **all_devices**, because only such a run photographs those devices. Such a run is given longer: the Duo in every pose takes about forty minutes of photographs, and each other device about ten more.

- `index.html`: every image, per look and set, to look through
- `<look>/<set>/NN-<id>.png`: the images to upload, in order
- `listing.md`: the words, as in this folder
- `pages/` and `photographs/`: each image as a page, and the photographs it uses

On your own machine, from a run's photographs:

```sh
gh run download <run> --name foldfinch-screenshots --dir artifacts/photographs
npm run store
```

The output is in `artifacts/app-store/`. It needs a Chromium-family browser, as [the showcase does](../showcase/README.md#make-the-pictures), and shares its code for finding and running one: [`../showcase/browser.mjs`](../showcase/browser.mjs). The command fails when the list or the words have a problem, when a Duo photograph is missing or had not drawn, or when an image did not come out at its size. A missing iPhone or iPad photograph is reported and leaves that image out.

## The looks

Two looks are built while one is chosen: **Night**, the app icon's dark teal with gold callouts, and **Paper**, the warm light ground of the identity with ink. Night is the recommendation: it matches the icon a person sees beside the screenshots, and the app's light screens stand out on it. Apple's product page guidance also asks for one image in dark appearance; the third image is the app by night in both looks. The choice is Wolf's. Until he makes it, `looks` lists both.

## No app preview for 1.0

An app preview is a video of the app, 15 to 30 seconds, made only of screen captures. It plays before the screenshots and replaces them in search results. None is recommended for 1.0:

- Apple gives the Duo only the iPhone video size, 886 × 1920 at 19.5 : 9. The inner display is nearly square, so the open Duo, the thing a preview would be best at showing, would play letterboxed.
- A preview is recorded from the app, by hand, and goes stale with every screen. The screens are being rebuilt in SwiftUI, so one recorded now would be wrong soon.
- The images already show the folded and the open Duo side by side.

Worth revisiting once the native screens are whole and a Duo can be recorded: Share in the App Store, then the answer, in one movement.

## Apple's rules, read on 17 December 2026

Each read from Apple's own page that day:

- [Screenshot specifications](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications): the sizes above, one to ten images per set, `.png` or `.jpeg` with no alpha channel, and the highest required resolution scaled down for the rest when the interface is the same.
- [App preview specifications](https://developer.apple.com/help/app-store-connect/reference/app-information/app-preview-specifications): 15 to 30 seconds, up to three per size, and the Duo's video size.
- [App information](https://developer.apple.com/help/app-store-connect/reference/app-information/app-information): name 2 to 30 characters, subtitle up to 30.
- [Platform version information](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information): promotional text up to 170 characters, description up to 4,000, keywords up to 100 bytes with no other app's or company's name, the support address with contact information, What's New not available for a first version.
- [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/), 2.3: screenshots show the app in use and may carry text and image overlays; previews are screen captures only; no other app's names or trademarks in metadata; images suit 4+; the rights to what is shown are yours.
- [Asset best practices](https://developer.apple.com/app-store/asset-best-practices/): a short phrase that adds to the picture rather than describing it, key content in the centre, no prices, web addresses or copyright symbols, and up to three screenshots in search results.
- [Creating your product page](https://developer.apple.com/app-store/product-page/): the first images are what search shows; include one in Dark Mode; keywords separated by commas with no spaces.
- [Age ratings values and definitions](https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions) and [Categories](https://developer.apple.com/app-store/categories/): the age rating and categories in [`listing.md`](listing.md).

## Files

| File | What it is |
| --- | --- |
| `listing.md` | The words for the page, and the category and age rating |
| `images.json` | The list of images |
| `lib.mjs` | Reads and checks the list and the words, lays an image out. No file access |
| `build.mjs` | The command: finds the photographs, writes the pages, runs the browser, checks every PNG |
| `store.css` | The two looks |
| `store.test.js` | Holds the list, the words and the layout to the rules above |

## Not settled

- **The look.** Night or Paper, above.
- **The iPhone's and iPad's callouts.** Those images carry the headline and the photograph and no callout yet: the callouts are placed by looking at a run's photographs, and the first run with those devices is the one this change starts.
- **The apps named in the photographs.** They are real apps in the communities' public lists, shown as the app shows them, with letter tiles and not their icons. Apple's rules ask for the rights to what is shown and keep other apps' names out of the metadata; an app's name inside a screenshot of Foldfinch at work is not addressed by either. Worth asking App Review if it is raised.
- **The build's version shows in a photograph.** A ready report ends with "Written with Foldfinch" and the build's version; the store images should come from the build that is submitted.
- **The optional creative assets** Apple added with iOS 27, a header for the product page and an image for search results, are not made.
