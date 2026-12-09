# Architecture

## Meaning

The shape of the system: its parts, how data moves between them, and the rules that hold across files. It separates what exists in this repository today from what is planned, because most of the product is still planned. Only the portable core exists so far.

## Today

```text
fixtures/            shared conformance data and real provider specimens
packages/compat-core/   portable core, plain JavaScript, no dependencies
```

`compat-core` does three things, all as pure functions and plain data:

- **Recognize an App Store listing.** `parseAppStoreUrl` and `findAppStoreListing` turn a URL or shared text into a numeric App Store ID and storefront.
- **Normalize a provider feed.** `normalizeWorksOnDuo` and `normalizeDuoKits` turn a parsed feed into a snapshot of [observations](../packages/compat-core/src/observation.js), plus the records they rejected and the provider values they did not recognize.

- **Describe the providers.** `PROVIDERS` is the one registry of community sources. `providerLinks` gives one quick link per provider for an app.

It does no networking and no storage. Whoever calls it fetches the feed and keeps the result.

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
- **No backend.** The only network traffic is to the community providers, and to a provider's site when the user chooses to report.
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

Built today: parse and normalize. Fetch, store, look up and merge are planned.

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

- Cache format (SQLite or atomic snapshot files), refresh intervals and size limits. These wait for measurements on a device.
- The merge policy and the compact vocabulary users see.
- The Share Sheet extension type.
- Everything visual. That belongs to the experience worker.
