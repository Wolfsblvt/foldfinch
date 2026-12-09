# Providers

## Meaning

What each community source actually publishes and how this product may use it: data feed, licence, record identity, reporting route, and how its vocabulary maps onto our observations. It exists so that provider knowledge is maintained in one place beside the adapters, and so that nobody treats a guessed endpoint or query parameter as a supported integration.

Everything here was observed on 2026-12-09 unless marked otherwise. The evidence and numbers behind it are in [the dated survey](reference/2026-12-09-provider-feed-survey.md). Provider sites change without notice; re-check before relying on a detail.

## At a glance

| Provider | Machine-readable data | Licence stated | App Store ID | Standing |
| --- | --- | --- | --- | --- |
| [WorksOnDuo](https://worksonduo.com/) | One JSON file, about 650 KB | CC BY 4.0 | Numeric `id` on every record | Adapter built |
| [DuoKits](https://duokits.com/) | One JSON file, about 3.2 MB | CC BY 4.0, plus a per-listing link in its terms | In `appStoreUrl` on every record | Adapter built |
| [FoldHunt](https://foldhunt.com/) | Paged JSON with an OpenAPI description | None named; asks for credit | **None** | Not usable for matching as published |
| [Is it Duo-ready?](https://isitduoready.com/) | None found | None stated | Shown on app pages only | Report destination only |
| [Fits Duo](https://fitsduo.com/) | None found | None stated | Shown on app pages only | Report destination only |

## What the data is, honestly

The two usable feeds are directories built mostly from store listings and build metadata. **Almost none of it is a test on a real device.**

- WorksOnDuo: 1 of 1,297 records rests on a staff test. 789 rest on build metadata alone.
- DuoKits: 0 of 1,644 records are marked as tested on a device.

The two communities that collect owner reports, Is it Duo-ready? and Fits Duo, publish no feed and state no reuse terms. So today the product can show what directories have inferred, and it can send people to where lived reports are collected, but it cannot yet show those lived reports. That gap is the main reason to talk to those two communities.

## WorksOnDuo

- **Feed:** `https://worksonduo.com/api/v1/apps.json`. Also CSV at `/api/v1/apps.csv`. Served with `Cache-Control: public, max-age=3600` and an `ETag`, so conditional requests work.
- **Licence:** the feed's `license` field reads "CC BY 4.0 … (please link to worksonduo.com)". Its terms exclude app names, icons and App Store metadata, which belong to their owners.
- **Record page:** `https://worksonduo.com/apps/<slug>`, given in each record's `url`.
- **Reporting:** `https://worksonduo.com/submit`. A web form, reviewed by a person. `https://worksonduo.com/report` is a read-only dashboard, although the feed's own `url` field points there. No prefill parameter is documented.

| Their `status` | Our presentation | | Their `confidence` | Our basis |
| --- | --- | --- | --- | --- |
| `optimized` | `duo-specific` | | `verified` | `device-test` |
| `fullscreen` | `fills-display` | | `apple` | `platform-editorial` |
| `letterboxed` | `letterboxed` | | `developer` | `developer-claim` |
| `partial` | `partial` | | `build` | `build-metadata` |
| `unknown` | `unknown` | | `none` | `none` |

Not yet established: WorksOnDuo's own definition of `partial`. Its methodology page did not render for a plain fetch.

## DuoKits

- **Feed:** `https://duokits.com/apps.json`. Served with `max-age=0, must-revalidate`, a `Last-Modified` date and no `ETag` (seen 2026-12-09). The app sends `If-Modified-Since`; whether the server answers it with `304` has not been observed, and if it does not, every refresh downloads the whole 3.1 MB.
- **Licence:** the feed's `license` field is the CC BY 4.0 URL. Its terms say data "may be reused with attribution and a link to the relevant listing page". We link each observation to its listing page, which satisfies both.
- **Record page:** `https://duokits.com/apps/<slug>`, given in each record's `url`.
- **Reporting:** `https://duokits.com/submit`, or email. It is shaped for developers listing an app more than for owners reporting behaviour. No prefill parameter is documented.

| Their `tier` | Their meaning, shortened | Our presentation |
| --- | --- | --- |
| `built` | Does something specific with the hardware | `duo-specific` |
| `adapted` | Resizes to the inner display instead of showing borders | `fills-display` |
| `compatible` | Runs unchanged, with black borders when unfolded | `letterboxed` |
| `claimed` | The developer or listing mentions Duo support | `unknown` |
| `pending` | A product lead with no established evidence | `unknown`, basis `none` |

DuoKits' "Compatible" means letterboxed. Showing it under a word that sounds like "works well" would mislead; our presentation value says what it is.

## FoldHunt

- **Data:** `https://foldhunt.com/data/listings.json`, paged with `limit` (up to 100) and `offset`; described at `https://foldhunt.com/data/openapi.json`.
- **Why it is not an adapter:** records are identified by a slug such as `netflix` and carry no App Store ID or App Store URL field. Some `sources` happen to be App Store URLs; many are not. Under [our matching rule](DECISIONS.md) those records cannot be joined to an app.
- **Reuse terms:** no licence is named. The data page asks to "Credit FoldHunt's editorial summaries and retain source links." A terms page returned 404.
- **Reporting:** no route found.
- **To use it** we would need either a stable App Store ID in their data or their agreement on a mapping. That is a question for them, not something to work around.

## Is it Duo-ready? and Fits Duo

Both collect reports from owners, which is the evidence the feeds lack.

| | Is it Duo-ready? | Fits Duo |
| --- | --- | --- |
| New report | `https://isitduoready.com/add`, and `/quick-report` | `https://fitsduo.com/request` |
| Existing app | `#report` on `https://isitduoready.com/app/<slug>` | "Send report" on `https://fitsduo.com/apps/<slug>` |
| Login | None; anonymous | None seen |
| Data feed | None found | None found |
| Reuse terms | None stated | None stated |

Neither states that its content may be read by other software, so this product does not read them. It links to them.

Neither site addresses an app page by App Store ID: `/app/363590051` and `/apps/363590051` both return 404. Both have a search form of their own that works by plain link, so the quick link for an app opens that search with the app's name:

- Is it Duo-ready?: `https://isitduoready.com/apps?q=<name>`
- Fits Duo: `https://fitsduo.com/?q=<name>`

These are the sites' own search forms, not guessed parameters. The link is a search for the person to look at, never a match.

## Rules for adding or changing a provider

- Use a documented feed or export. No scraping, and no undocumented frontend endpoints.
- Do not ship a prefill parameter that the provider has not documented or does not use in its own links.
- Keep each provider's licence statement and attribution with its data.
- Every provider is one entry in the registry in `compat-core`, with or without a feed.
- A provider that fails or changes shape must not affect the others, and must never turn a known app into "unsupported".
