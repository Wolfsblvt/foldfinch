# Architecture

## Meaning

The shape of the system: its parts, how data moves between them, and the rules that hold across files. It separates what exists in this repository today from what is planned, because most of the product is still planned. What exists is the portable core, a proposed design direction built on it, and a shell app that carries that direction and reads the directories' real data.

## Today

```text
fixtures/               shared conformance data and real provider specimens
packages/compat-core/   portable core, plain JavaScript, no dependencies
design/direction/       the proposed interface, as one web page built on the core
products/ios/           a shell app: shows that page, fetches and keeps the provider feeds
```

`compat-core` does three things, all as pure functions and plain data:

- **Recognize an App Store listing.** `parseAppStoreUrl` and `findAppStoreListing` turn a URL or shared text into a numeric App Store ID and storefront.
- **Normalize a provider feed.** `normalizeWorksOnDuo` and `normalizeDuoKits` turn a parsed feed into a snapshot of [observations](../packages/compat-core/src/observation.js), plus the records they rejected and the provider values they did not recognize.

- **Describe the providers.** `PROVIDERS` is the one registry of community sources. `providerLinks` gives one quick link per provider for an app.

It does no networking and no storage. Whoever calls it fetches the feed and keeps the result.

**The shell app is the first caller that does.** It is not the product's interface, and its fetching is the first cut of the part Swift owns:

- `FeedStore` fetches each provider's documented file over HTTPS, with a conditional request when it holds a copy, and keeps the last good copy of each as a file on the device. Which files exist comes from the registry: the build writes `feeds.json` from `PROVIDERS`, and the app can fetch nothing else.
- The page cannot reach the network. It asks the app for a provider's file by id, runs the text through that provider's adapter, and joins the snapshots by App Store ID in [`design/direction/library.js`](../design/direction/library.js).
- A launch that names a scene reads small bundled sample files instead, so photographing a build causes no traffic to the communities.

The refresh rules it uses are provisional and listed under [Decisions → Open](DECISIONS.md#open).

## Planned system

Nothing in this section is built.

```text
                 ┌────────────────────── iOS / iPadOS app bundle ──────────────────────┐
 App Store page  │  Safari Web Extension          Share Sheet extension    SwiftUI app │
 in Safari ──────┼─▶ content script                (App Store → Share)                 │
                 │      │ messages                          │                    │     │
                 │   background script ── native msg ──▶ ┌──┴────────────────────┴──┐  │
                 │                                       │   shared on-device core  │  │
                 │                                       │   + App Group cache      │  │
                 └───────────────────────────────────────┴────────────┬─────────────┘──┘
                                                                      │ HTTPS, conditional
                                                          community provider feeds
```

- **One app, two extensions.** The containing SwiftUI app, a Safari Web Extension, and an extension reachable from the Share Sheet.
- **Shared cache.** The three targets share a versioned cache and settings through an App Group. Both extensions must work when the app is not running.
- **Safari path.** The content script recognizes the listing and renders the section. It cannot call native code directly; it messages the extension's background script, which uses native messaging to reach the shared core and cache.
- **No backend.** The only network traffic is to the community providers, to Apple for the icons of the apps on screen and for its App Store badge (`itunes.apple.com`, `mzstatic.com`, `toolbox.marketingtools.apple.com`), and to a provider's site when the user chooses to report.
- **Later surfaces.** Chrome on desktop and Safari on macOS reuse the web section and the portable core, with their own storage and packaging.

**The shared on-device core is `compat-core`.** Adapters, merge rules and link rules stay in that one JavaScript package. Browser extensions import it; the native targets run the same file through JavaScriptCore. Swift owns networking, the cache, settings and all UI. The reason and its condition are in [Decisions](DECISIONS.md).

## Data flow

```text
provider feed ─fetch─▶ raw JSON ─normalize─▶ snapshot of observations ─store─▶ cache
                                                                                │
listing URL ─parse─▶ App Store ID ──────────────── look up by ID ───────────────┘
                                                        │
                                          observations from each provider ─merge─▶ what the user sees
```

Built in the core: parse and normalize. Built in the shell app, as a first cut: fetch, store as one file per provider, and look up by ID. The merge shown to users is the design direction's proposal, not an accepted policy.

## Rules that hold everywhere

- **Identity is the numeric App Store ID.** No matching by name.
- **Observations are kept per provider.** The view shown to users is derived from them and can always be traced back.
- **Three questions stay separate:** presentation, basis, and whether a device was used.
- **Three times stay separate:** when we fetched, when the provider last updated, and when the evidence was observed. A fresh download does not make old evidence current.
- **Provider data is untrusted input.** It is validated, bounded, rendered as text, and only `http` and `https` links survive.
- **Failure is isolated.** One bad record does not fail a feed. One failed provider does not affect the others. A failed refresh keeps the last good snapshot.
- **Providers are registry entries.** No surface keeps its own provider list. A provider without a feed is still a full entry: a link and report destination.
- **Unknown stays unknown.** Missing fields are null, unrecognized provider values are reported, and nothing is filled in by guessing.

## Not designed yet

- Cache format, refresh intervals and size limits. The shell keeps one atomically written file per provider and uses provisional intervals; the lasting choice, and the cache the extensions will share through an App Group, wait for measurements on a device.
- The merge policy and the compact vocabulary users see.
- The Share Sheet extension type.
- Everything visual. That belongs to the experience worker.
