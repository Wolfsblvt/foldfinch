# Decisions

## Meaning

Durable choices for this product, with the reason for each and the alternatives that were turned down. Git shows what changed; this file keeps why. It separates what is decided from what is proposed and what is still open, so that a proposal is never mistaken for a decision.

Entries are newest first within each section. "Wolf" is the owner and final product authority. "Lead" is the project Lead.

## Decided

### The product is licensed AGPL-3.0

- **Date:** 2026-12-09 · **By:** Wolf
- **Decision:** All of our own code is AGPL-3.0. Wolf: "License will be AGPL-3.0 unless something materially argues against it." Nothing found so far does.
- **Rejected:** MIT, which the planning pass recommended. Wolf chose copyleft.
- **Detail still open:** the manifests say `AGPL-3.0-or-later`, matching Wolf's other AGPL projects. Wolf said "AGPL-3.0" without naming the variant; `-only` is the alternative. See *Open*.
- **Consequences:** no AGPL-incompatible dependencies. Provider data keeps its own licence and attribution and is never relicensed by us. App Store distribution needs the contributor grant proposed below.

### No backend, database or accounts of our own

- **Date:** 2026-12-09 · **By:** Wolf
- **Decision:** Lookup, normalization, merging and caching run on the device. We operate no aggregation server, user database or report store. Wolf: "I don't want to build a DB myself. Ideally not even needing a shared server by us."
- **What would reopen it:** an observed problem, such as provider request volume, a required secret, or a provider asking for an aggregation arrangement. A periodic static cached feed is the first thing to consider then.

### Reports go to the existing communities

- **Date:** 2026-12-09 · **By:** Wolf
- **Decision:** The product never collects, stores or moderates reports. It leads to the right community's own reporting route. A correction to one source's record goes to that source, not to the user's default site.
- **Reason:** the communities own their evidence and their process. A second report store would split the evidence it depends on.

### The product is free, and support buys nothing

- **Date:** 2026-12-09 · **By:** Wolf
- **Decision:** No paid features, subscriptions, ads or sponsor-only access in official distributions. Voluntary support is welcome and grants no priority or benefit. This is a promise for this product, not for every project Wolf makes.

### Apps are matched by numeric App Store ID and nothing else

- **Date:** 2026-12-09 · **By:** Lead
- **Decision:** A provider record joins an app only through its numeric App Store ID. Names are for display. A record without an ID stays unlinked.
- **Reason:** names differ between providers for the same app (WorksOnDuo lists "WhatsApp", DuoKits "WhatsApp Messenger"), and different apps share names across storefronts. A fuzzy title match would manufacture wrong answers.
- **Consequence:** FoldHunt's public data carries no App Store ID field, so it cannot be a matched data source as published today. See [providers](providers.md).

### Provider statements are stored as observations, never as a score

- **Date:** 2026-12-09 · **By:** Lead, implementing the plan's semantic rules
- **Decision:** Each provider statement becomes one observation that keeps three questions apart: how the app presents, what the statement rests on, and whether a physical device was used. The provider's own status is kept verbatim beside our reading of it. Unknown values stay unknown; values we do not recognize are surfaced, not guessed.
- **Rejected:** a single merged rating or confidence percentage. It would hide exactly the difference users need: a developer's claim versus a test on a device.

## Proposed, awaiting Wolf

### Contributors grant the right to distribute through app stores

- **Proposed:** 2026-12-09 · **By:** Lead
- **Problem:** App Store terms and the GPL family do not combine cleanly. Wolf can ship his own AGPL code there because he owns it. He has no such right over an outside contributor's AGPL code.
- **Proposal:** [CONTRIBUTING.md](../CONTRIBUTING.md) adds one narrow grant on top of the shared contribution baseline: contributors license their work under the repository licence and additionally permit the maintainer to distribute it through app stores under those stores' terms. No copyright transfer and no general relicensing right.
- **Alternative:** the broader relicensing grant Wolf uses for Shelfbound. Not proposed here because this product has no proprietary sibling that needs it.
- **Not yet checked:** the exact legal wording against current App Store terms. It needs that before the first outside contribution is accepted.

### One portable core in JavaScript, shared by every surface

- **Proposed:** 2026-12-09 · **By:** Lead
- **Problem:** the plan recommends a Swift core for iOS and a later browser-native reimplementation for Chrome, kept honest by shared fixtures. That is two implementations of the adapters and merge rules, which are the part most likely to change as providers change.
- **Proposal:** keep provider adapters, normalization, merge policy and report-link rules as pure functions in plain JavaScript (`packages/compat-core`). Browser extensions import them directly. The iOS app and Share Sheet extension run the same file through JavaScriptCore. Swift keeps everything that is not portable: networking, the shared cache, settings and all native UI.
- **For:** one implementation for five surfaces; a provider fix lands once; the core is testable on any machine today, without a Mac.
- **Against:** a JavaScriptCore bridge in the native targets; Swift sees the core's results as decoded JSON, not as native types; JavaScriptCore runs without JIT inside apps, which is fine for this workload but unmeasured on a Duo.
- **Low regret either way:** the JavaScript core is needed for Chrome under the plan's design too.
- **Needs before deciding:** a measurement on a real device once a build route exists.

## Open

- **Product name.** "DuoLens" collides with existing App Store apps. Wolf and Nyxara are choosing. It settles the repository name, the bundle-ID stem and the domain, so none of those exist yet.
- **`AGPL-3.0-or-later` or `AGPL-3.0-only`.** See the licence entry above.
- **Merge policy and the compact vocabulary shown to users.** Belongs to the Lead and the experience worker together, after the first rendered design direction.
- **Share Sheet extension type.** A UI Action extension is the leading candidate; it needs a test against the real App Store app.
