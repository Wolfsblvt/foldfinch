# Development

## Meaning

How to set up, run and verify this repository, and what cannot be built yet. The portable JavaScript core and the design direction run anywhere Node does, so setup is small. The iOS app builds only in a hosted workflow, and this document says so plainly.

## Prerequisites

- [Node.js](https://nodejs.org/) 22 or newer.

That is all. The core has no dependencies, so there is no install step.

## Verify

From the repository root:

```sh
npm test
```

This runs every `*.test.js` file in the repository with Node's built-in test runner. Success ends with `fail 0`.

There is no Swift toolchain here, so one test reads the app's Swift sources as text: `products/ios/privacy.test.js` holds each target's privacy manifest to the APIs that target uses, and the export compliance answer to there being no cryptography in the code. When it fails after a Swift change, the manifest or [Privacy and data](PRIVACY-AND-DATA.md) is what needs changing, not the test.

To run one package:

```sh
cd packages/compat-core
npm test
```

## Build the design direction

```sh
npm run design:build
```

This writes one self-contained HTML file to `artifacts/design-direction/index.html`: a clickable prototype of the proposed experience, drawn from the fixtures through the core. What it is and how to read it is in the [direction's own README](../design/direction/README.md).

## Build the design direction sheet

```sh
npm run design:sheet
```

This writes one self-contained HTML file to `artifacts/design-sheet/index.html`: the chosen look of the app, its icon and its colours, with the app's screens drawn folded and unfolded. What Wolf chose and what is left for the builders is in the [sheet's own README](../design/sheet/README.md).

## Write the identity's files

```sh
npm run brand:export
```

This writes the finch, the name, the lockup, the three app icons and the website's two icons, as SVG and PNG, into `brand/bundle/foldfinch/`, the app icons into the iOS app's asset catalog, and the website's pictures into `products/site/public/`. All three are committed, so run it only after changing a master in `brand/source/foldfinch/` (`finch.mjs` for the finch, `name.mjs` for the name), and commit what it writes. It draws every picture itself and takes about a minute. Which file is which is in the [identity's own README](../brand/README.md).

## Look at the page at foldfinch.app

```sh
npm run site:preview
```

This writes the site to `artifacts/site-preview/`, with a made-up operator on the two legal pages. Serve that folder with any static file server to look at it. `npm run site:build` writes the site that is published, to `artifacts/site/`; it needs the operator's record in an environment variable and refuses without it, so it is not something to run here. What it refuses and why is in the [page's own README](../products/site/README.md).

## Make the showcase pictures

```sh
gh run download <run> --name foldfinch-screenshots --dir artifacts/photographs
npm run showcase
```

This turns the photographs one hosted run took into captioned pictures under `artifacts/showcase/`: `index.html` to look through, each picture as a PNG, and the captions to paste. The photographs come from a run because there is no simulator here. The PNGs need Chrome, Edge or Chromium; without one the pages are still written. Which pictures there are and what each says is one file, described in the [showcase's own README](../products/ios/showcase/README.md).

## Check the adapters against live feeds

The tests use small specimens in `fixtures/`. To see how the adapters handle what providers publish right now, download the feeds into the ignored `artifacts/` folder and normalize them:

```sh
mkdir -p artifacts/research
curl -sS -o artifacts/research/worksonduo.json https://worksonduo.com/api/v1/apps.json
curl -sS -o artifacts/research/duokits.json https://duokits.com/apps.json
node -e "
import('./packages/compat-core/src/index.js').then(async (core) => {
  const { readFileSync } = await import('node:fs');
  for (const [file, normalize] of [['worksonduo', core.normalizeWorksOnDuo], ['duokits', core.normalizeDuoKits]]) {
    const snapshot = normalize(JSON.parse(readFileSync('artifacts/research/' + file + '.json', 'utf8')));
    console.log(file, snapshot.observations.length, 'observations,', snapshot.rejected.length, 'rejected, unrecognized:', snapshot.unrecognized);
  }
});
"
```

A healthy result has zero rejected records and an empty `unrecognized` list. Anything in `unrecognized` means a provider introduced a value the adapter has no mapping for: update the mapping and [providers](providers.md) together.

This makes two requests to community sites. Do it when you need it, not in a loop or in CI.

## Check how names find their app

A person who names an app aloud is offered what Apple's App Store search finds for that name. To see what real names find, and names as they are misheard, give them to the lookup check with the store they should be looked up in:

```sh
node tools/lookup-check.mjs --country de "Netflix" "net flicks"
```

It prints up to five apps per name, numbered in Apple's order, each with its maker and App Store ID. Write a name as `"net flicks=363590051"`, with the App Store ID of the app that was meant, and it marks where that app came and ends with a count: how often it was the first suggestion, and how often it was in the list at all. Read the lists as a person would: is the app they meant first, is it in the list at all, and can the listings be told apart by name and maker. Names differ by store, so use the country of the person whose apps they are.

It asks Apple's documented Search API once per name, with a pause between names, and calls nothing else. Do it when you need it, not in a loop or in CI. Which apps a person has is theirs: pass the names on the command line and do not commit a list of them.

## Conventions

- Plain JavaScript modules with JSDoc types. No build step, no framework, no TypeScript toolchain.
- Tests use `node:test` and `node:assert`. Provider tests run against real specimens.
- Generated or downloaded files go under `artifacts/`, which Git ignores.
- Never commit signing material, provisioning profiles, device identifiers or credentials. The ignore rules cover the common file types; they are a net, not a licence to be careless.

## Build the iOS app

The app builds in the [`iOS app` workflow](../.github/workflows/ios-build.yml) on a hosted macOS runner. It runs on a pull request and on `main` when the app or what it bundles changes, and by hand from the Actions tab. Each run:

1. runs `npm test`;
2. writes what the app and its two extensions bundle with `node products/ios/resources.mjs`: the design direction, the list of provider feeds from the registry, one small sample file per provider from the fixtures, the Safari extension's manifest and scripts, with the page script built into one file, and `core.js`, the core as one script for the native screens, the Share Sheet's lookup and the actions for Siri and Shortcuts;
3. generates the Xcode project from [`products/ios/project.yml`](../products/ios/project.yml) with a digest-pinned XcodeGen;
4. builds the Release device app unsigned, checks that it holds both extensions whole under their fixed identifiers, that the Share Sheet action is offered for links and text and nothing wider, that the app and that action each hold `core.js`, that the app's App Intents metadata names both actions for Siri and Shortcuts, that its icon and the two a person can choose are in the icon list the system reads, and that the app and each extension carry a privacy manifest and the app its export compliance answer, and uploads it as `foldfinch-unsigned`, with its SHA-256 in the run summary;
5. builds for the simulator and uploads photographs of the app on the Duo simulator as `foldfinch-screenshots`: each screen folded, and a shorter set folded and turned, unfolded, and unfolded and upright, with what each action for Siri and Shortcuts finds, says and shows. A run started by hand can add an iPhone and an iPad. Unfolding and turning the simulator rely on a private interface, described in the [app's README](../products/ios/README.md#photographs); if it stops working, only the folded pose is photographed. Every photograph is taken from a launch that names a scene, which makes the app read its bundled sample: a run sends nothing to the communities' servers. The photographs are evidence for people; a failure there does not fail the run.
6. makes the [showcase pictures](../products/ios/showcase/README.md) from those photographs and the written list of shots, and uploads them as `foldfinch-showcase`: a captioned set that shows someone outside the project what the app does, with one picture for each source. The runner's own Chrome draws them, headless. If a photograph the list asks for was not taken, or shows a screen that had not drawn, that picture is left out and the step says which; it does not fail the run.

The workflow holds no secrets and signs nothing. An unsigned build cannot be installed; signing and delivery to test devices happen outside this repository. What the app is today is in [its README](../products/ios/README.md).

## Not available yet

- **Swift toolchain on the development machine.** Not installed, so the workflow run is the only compile check.
- **Tests in CI on their own.** `npm test` runs only inside the iOS workflow.
