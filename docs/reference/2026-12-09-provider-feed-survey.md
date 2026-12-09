# Provider feed survey, 9 December 2026

## Meaning

A dated record of what the community compatibility sources published on 9 December 2026, measured from their live feeds and public pages. It is the evidence behind [providers](../providers.md) and behind the finding that the usable feeds contain almost no device-tested evidence. It is a snapshot: it is not updated, and later surveys get their own file.

## Method

- The WorksOnDuo and DuoKits feeds were downloaded once each and counted with a script. Those numbers are exact for that download.
- Reporting routes, terms, robots rules and the FoldHunt, Is it Duo-ready? and Fits Duo facts come from a read-only pass over public pages by a research helper. That pass read pages through a summarising fetch, so its quoted wording is close but not guaranteed verbatim. Nothing was submitted to any site.

## WorksOnDuo feed

`https://worksonduo.com/api/v1/apps.json` · 651,970 bytes · feed `updated`: 2026-12-08 · 1,297 records · no duplicate IDs · every record has a numeric `id`.

| `status` | Records | | `confidence` | Records |
| --- | ---: | --- | --- | ---: |
| letterboxed | 584 | | build | 789 |
| optimized | 363 | | developer | 310 |
| fullscreen | 156 | | none | 144 |
| unknown | 144 | | apple | 53 |
| partial | 50 | | verified | 1 |

Status and confidence move together: `letterboxed` is `build` in 583 of 584 records, `optimized` is `developer` (310) or `apple` (53), and `fullscreen` and `partial` are always `build`.

Evidence items by type: build_metadata 800, app_store_screenshots 336, release_notes 126, apple_showcase 59, press 8, community_report 2, staff_test 1, developer_post 1. Both community reports belong to one app.

Storefronts in `appStoreUrl`: us 1,019, cn 278.

## DuoKits feed

`https://duokits.com/apps.json` · 3,189,966 bytes · `lastUpdated`: 2026-11-24 · 1,644 records · every `appStoreUrl` yields a numeric ID · no duplicate IDs.

| `tier` | Records | | `verified.method` | Records |
| --- | ---: | --- | --- | ---: |
| claimed | 1,126 | | store-text | 867 |
| built | 214 | | directory-listing | 490 |
| pending | 169 | | developer-statement | 277 |
| adapted | 107 | | apple-announcement | 10 |
| compatible | 28 | | | |

`verified.testedOnDevice` is `false` on all 1,644 records. `evidence.deviceTested` is `false` on the 1,528 records that have an `evidence` object.

`evidence.basis` and `evidence.level` are loosely controlled: `basis` holds 15 distinct values including whole sentences, and `level` mixes forms such as `D2`, `D2?` and `claimed`. The adapter therefore reads `tier` and `verified.method`, which are clean.

App Store URL shapes: 1,617 with storefront and slug, 25 with storefront and no slug, 2 with neither.

## Overlap

202 apps appear in both feeds. 1,095 appear only in WorksOnDuo and 1,442 only in DuoKits.

For the 202 shared apps, WorksOnDuo status against DuoKits tier:

| WorksOnDuo → DuoKits | Apps |
| --- | ---: |
| optimized → pending | 64 |
| optimized → claimed | 35 |
| letterboxed → pending | 28 |
| fullscreen → pending | 24 |
| partial → pending | 16 |
| optimized → adapted | 14 |
| optimized → built | 12 |
| optimized → compatible | 5 |
| unknown → pending | 3 |
| unknown → built | 1 |

Five apps are "optimized" in one and letterboxed ("compatible") in the other. Those are the real disagreements in today's data.

## The owner's two example apps

- **Petit Planet** (ID 6776621908): WorksOnDuo lists it as letterboxed, from build metadata. Not in DuoKits.
- **Targobank:** in neither feed.

## Other sources

- **FoldHunt:** 1,151 listings at `https://foldhunt.com/data/listings.json`, paged. Records carry a slug `id` and no App Store ID or App Store URL field. No licence named; the data page asks for credit and retained source links. `/terms/` returned 404.
- **Is it Duo-ready?:** owner reports, anonymous, no account. No feed found (`/api/apps` returned 404). No licence or terms stated. Per-app RSS and badge exist.
- **Fits Duo:** owner reports through one form. No feed found. No licence or terms stated.
- **Prefilled report links:** not documented by any of the five sites.
- **robots.txt:** none of the five disallows its documented feed path. WorksOnDuo explicitly allows `/api/v1/`.

## Not established

- Whether DuoKits answers conditional requests, given it sends no `ETag`.
- WorksOnDuo's definition of `partial`.
- Any rate or usage guidance; none of the sites publishes one.
- Who operates each site. None names a person or organisation.
