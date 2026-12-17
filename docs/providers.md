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

## Apple's lookup, for app icons

Not a compatibility source and not in the provider registry: it says nothing about how an app runs. It is where the app gets an app's icon, by [Wolf's decision](DECISIONS.md). Read on 2026-12-09 from Apple's [lookup examples](https://developer.apple.com/library/archive/documentation/AudioVideo/Conceptual/iTuneSearchAPI/LookupExamples.html) and its [Search API page and terms](https://performance-partners.apple.com/search-api).

- **Request:** `https://itunes.apple.com/lookup?id=<App Store ID>`, with up to twenty IDs separated by commas. No key. Apple's examples include an app looked up by one ID in this form. Several IDs in one `id` are not documented; see [the list form](#the-list-form-used-and-not-documented-for-id).
- **What we read:** `trackId`, to match the answer to the app asked about, and `artworkUrl100`, the icon at 100 × 100 pixels. Apple documents `artworkUrl60` and `artworkUrl100`. The picture is fetched from the address in that field, only over HTTPS and only from Apple's image host, and is kept only if its bytes are a JPEG or PNG.
- **Pace:** Apple states a limit of about 20 calls a minute, and says it may change. The app leaves 3.2 seconds between lookups however many apps each names, waits a minute after a failed one and five after a refusal. The lookups are counted together with [the searches](#apples-search-for-finding-an-app-by-name), at most eighteen calls in any minute: with no room left, the icons wait.
- **Order:** the page names the rows on screen from the top down, the app someone opened before the rows, and the lookup asks about the first twenty of them. Rows that have left the screen are not asked about.
- **Kept on the device:** each icon for 30 days, and "no icon" for 7, in the app's cache folder. Apple's page asks large sites to cache.
- **Apple's conditions:** its terms treat an app icon as promotional content. It may appear only where the app it belongs to is being promoted, near an Apple-approved "Download on the App Store" badge that links to the store, not as entertainment in its own right, and not to promote anything else. Apple may ask for its removal. So an icon appears only with its own app, and in an answer beside the badge, which opens the app's store page.
- **Addresses contacted:** `itunes.apple.com` for the lookup, and Apple's image host, a name ending in `mzstatic.com`, for the picture.
- **What Apple learns:** which App Store IDs were asked for, from which network address. One request names the apps of one screen together. The requests carry no account, cookie or device identifier.

### The list form: used, and not documented for `id`

Apple's examples show `id` with one App Store ID. They show a comma-separated list only for the lookup's other ID parameters, as in `amgArtistId=468749,5723`. The app sends `id=a,b,c` all the same, by [the owner's decision](DECISIONS.md) of 2026-12-09: on a test build, one app per request filled about three of nine rows in the time it took to look round the first screen.

- **What was observed.** On 2026-12-09, `id=a,b,c` answered for each app and left an unknown ID out. On 2026-12-10, from a desk and not from the app, requests naming 9, 20 and 40 apps each came back with every app, in the order asked, at about 10.5 KB per app, in 0.5, 0.7 and 1.0 seconds.
- **Twenty per request.** No screen of the app holds more rows than that: the tallest, the unfolded Duo held upright, holds about fourteen. So a screen fills from one request, and one answer stays near 210 KB. `IconStore` has one constant for it.
- **If Apple stops answering it.** Nothing documented promises this form. A refused or failed request makes the app wait and try again; an app missing from an answer is taken to have no icon for a week. In either case rows keep their lettered tiles, and nothing an answer says depends on an icon.

**Not documented, and not used:**

| What | Documented | Observed on 2026-12-09 |
| --- | --- | --- |
| `country`, for the person's own store | For search, not in any lookup example | Not tried. Without it the lookup reads the US store, and an app absent there gets no icon |
| `artworkUrl512` | No | Returned alongside the documented fields |

### Apple's badge

An icon in an answer sits beside Apple's "Download on the App Store" badge, which opens the app's store page. The badge is Apple's artwork: not part of this repository, not under its licence, and not committed here. By [Wolf's decision](DECISIONS.md) the app shows it the way Apple's own embed does. Apple's [App Store Marketing Tools](https://toolbox.marketingtools.apple.com/app-store/) hand out, for any app and without signing in, an embed that is a link to the store page around an image loaded from Apple's server. The app fetches that image itself. Read on 2026-12-09 from the tool's own page code and from the address's answer.

- **Request:** `https://toolbox.marketingtools.apple.com/api/v2/badges/download-on-the-app-store/black/en-us`. No key, account or cookie. It says nothing about the person or the apps on screen.
- **What comes back:** an SVG of about 11 KB, 120 × 40. It is kept only if it came from that host and its bytes begin as an SVG, and it is shown as a picture, where a drawing can run nothing and load nothing.
- **Kept on the device:** as long as Apple's answer says, which was a week when read, then fetched again. While the app holds no badge it shows no icons and asks for none.
- **Drawn:** the page shows the file as an image. iOS has no public way to draw SVG data, so the native screens draw the file's filled paths themselves, each in the colour the file gives it, unaltered. The file as read on 2026-12-17 is 25 filled paths in plain groups. A file with anything else, such as a transform, a gradient or another kind of element, is not drawn, and the app then shows no icons, as it does while it holds no badge.
- **The link:** the app's plain store page. Apple's embed adds its campaign parameters to the link; the app does not.
- **Apple's conditions:** the tool says its embeds and artwork are provided as an accommodation and grant no permission for any app's artwork. Apple's [marketing guidelines](https://developer.apple.com/app-store/marketing/guidelines/) ask for the black badge, at least 40 px high on screen, clear space of a quarter of its height, and no alteration, and the app keeps to those. Neither page says whether the badge may sit inside an app. That is open, and a test build on the owner's devices is where it is first judged.
- **Not used:** the artwork download in those guidelines. It is licensed to members of Apple's developer programme and is not transferable, so it is not something to commit to a public repository.

## Apple's search, for finding an app by name

Not a compatibility source and not in the provider registry. It is how the two actions for Siri and Shortcuts turn a name someone said or typed into an App Store ID, when the directories on the device cannot, how the app finds an unlisted app when a person adds what they see by hand, and how it finds the apps in a person's screenshots that no directory has. Read on 2026-12-10 from Apple's [search examples and parameters](https://developer.apple.com/library/archive/documentation/AudioVideo/Conceptual/iTuneSearchAPI/Searching.html) and its [Search API page and terms](https://performance-partners.apple.com/search-api).

- **When it is asked:** only from an action, and only when the directories on the device do not hold exactly one app called what was said. A name that one listed app has, in full or as the part before its subtitle, is answered from the device and Apple is not asked. Opening the app, looking an app up in it, the Share Sheet action and the Safari section never search by name at Apple.
- **From the app, on a tap:** the plus on "What I've seen" searches the directories on the device as the person types, and sends nothing. For an app that is not listed it offers "Look for … in the App Store", with a line saying that this sends the name to Apple. Only that tap asks, with the same request as below.
- **From screenshots:** a person adds apps from screenshots of their list of apps. The pictures are read on the device and never sent. Each name read that the directories on the device do not have is searched for, one request for each, with the same request as below. The screen says that those names go to Apple before the pictures are chosen, by [Wolf's decision](DECISIONS.md#your-library-takes-the-shortlists-place-and-is-filled-from-screenshots). A name of fewer than two characters is not sent, and a name a directory has never is.
- **Request:** `https://itunes.apple.com/search?term=<what was said>&country=<region>&media=software&entity=software&limit=5`. No key. `term`, `country`, `media`, `entity` and `limit` are the parameters Apple documents. `country` is the device's region as a two-letter code, so the names are the ones in the person's own App Store.
- **What we read:** `trackId`, `trackName` and `artistName`. The App Store ID is the match; the name and developer are shown and spoken so the person can say whether it is the app they meant. A lone match that is not called exactly what was said is confirmed first.
- **No icons in the choice, until Apple has answered.** When several apps fit, the person chooses from up to five, each with its name, its maker and a number, and no picture. The list is the system's, so Apple's badge cannot sit beside an icon there, and Apple's terms want the badge near one. By [Wolf's decision](DECISIONS.md) the icons are off until Apple has said whether an icon may stand in such a list. While they are off, `artworkUrl100` is not used and no picture is asked for.
- **If they are turned on again** (`Switches.iconsInPickList`): the picture comes from the address in `artworkUrl100`, only over HTTPS and only from Apple's image host, and is kept only if its bytes are a JPEG or PNG; an icon the app already holds is used first. The list waits 1.5 seconds for icons and shows an app without one after that. Apple's image host is then contacted as well.
- **An App Store link or a bare ID** needs no search. When no directory names that app, the action asks Apple's lookup for its name: `https://itunes.apple.com/lookup?id=<App Store ID>`, the same documented form the icons use, with one ID. Without `country` the lookup reads the US store, so an app that is not sold there is shown by its number.
- **Pace:** a name of fewer than three characters is not sent. The action waits 0.4 seconds for typing to settle and sends only the latest. These calls count against the same limit of about 20 a minute as the icon lookups, and the app counts the two together (`ApplePace`): at most eighteen calls in any minute. A name someone said or typed is sent at once and counted. Names from screenshots wait their turn, so the first eighteen or so go at once and a longer list takes a minute for each eighteen after that; the screen says how far it is and can be stopped. A 403 or 429 from Apple: nothing waits its turn for less than a minute after it, the name is asked again after one, two and three minutes, and the screen says when; after the third the names wait and the screen offers to try again. No answer at all is asked again after 15, 30 and 45 seconds, the same way. The asking goes on while the person is in another app, and after the app was closed it goes on from where it stopped when it is opened. Nothing has measured this against Apple's servers.
- **Kept on the device:** the answers to the last searches for as long as the app runs, and the names of up to 300 apps found from an action or by hand, so an app someone observed keeps its name. An app added from screenshots that no directory lists keeps its name and maker with the library. No search term is kept.
- **Addresses contacted:** `itunes.apple.com`.
- **What Apple learns:** the name that was said or typed, or the App Store ID, the device's region, and the network address. No account, cookie or device identifier is sent. This is the one place where something a person typed into this product leaves the device, and the app's Settings say so.
- **Apple's conditions:** the same terms as the lookup. The results are used to find and name the app and to link to its store page, nothing else.


## Apple's on-device model, for reading a spoken sentence

Not a compatibility source, not in the provider registry, and not a network call. It is listed here because it is a new kind of processing of something a person said. Read on 2026-12-11 from Apple's [Foundation Models documentation](https://developer.apple.com/documentation/foundationmodels).

- **When it is asked:** only from the report action, only about what a person says to "What do you see?", and only when the phrases in [`sightings.js`](../packages/plain-answer/src/sightings.js) cannot place the sentence. A sentence the phrases decide is never given to the model. It is asked only while that question is open, which ends with the answer and after five minutes at the latest, so what is typed into a search field while a shortcut is put together is not given to it.
- **What it is given:** the sentence, and the six choices with their labels and lines. No app name, no App Store ID, nothing from the directories.
- **What it may answer:** the id of one of the six, or `unsure`. The answer's form allows nothing else, and a test holds that form to the shared list.
- **What happens with the answer:** it is said back, "I took that as 'Black bars'. Is that right?", and kept only after a yes. On a no, or on `unsure`, the six are offered. The model never decides alone.
- **Where it runs:** on the device. The app uses `SystemLanguageModel.default`, which Apple documents as "the on-device text foundation model", and selects no other model. The app sends the sentence nowhere.
- **When there is no model:** a device that is not eligible, Apple Intelligence turned off, a model still downloading, an answer that takes longer than 4 seconds, a refusal, or the system's limit on use in the background. In each case the six are offered as without it, and the person is shown no error.
- **Kept on the device:** nothing by the model's doing. The sentence is kept as the person's note, as it is without the model.
- **Not tested here:** what the model answers. The hosted build has no such model, so its photographs show the fallback. Apple updates the model with the system, so its answers can change without a change here.
- **Off in one line:** `Switches.modelReadsSentences`. Off, the model is never asked or loaded.

## What a report says in a source's own words

A person's own observation becomes a report they can hand a community; its shape is in [the report format](report-format.md). Where a source publishes a word for how an app uses the display, a report written for that source gives the word beside the person's own. It is the table above for that source, turned around, and it is the adapter's own table in code, not a second copy.

| The person saw | WorksOnDuo `status` | DuoKits `tier` |
| --- | --- | --- |
| Black bars | `letterboxed` | `compatible` |
| Fills the display | `fullscreen` | `adapted` |
| Made for the Duo | `optimized` | `built` |
| Stretched or blurry, cut off or covered, crashes or freezes | no word | no word |

- A word is given only when exactly one of the source's words is read as that thing. DuoKits' `claimed` and `pending` are both read as "no statement", and no report uses either.
- WorksOnDuo's `partial` is not offered for anything, because what it covers is not established.
- Is it Duo-ready? and Fits Duo have no vocabulary recorded here, so a report for them is in the person's words alone.
- The app's page for each source shows this, and that source's words against what the app shows for them, so a maintainer can check how they are read.

Nothing is sent to any source. The report is text the person copies or shares, and the form is the source's own.

## Rules for adding or changing a provider

- Use a documented feed or export. No scraping, and no undocumented frontend endpoints.
- Do not ship a prefill parameter that the provider has not documented or does not use in its own links.
- Keep each provider's licence statement and attribution with its data.
- Every provider is one entry in the registry in `compat-core`, with or without a feed. The entry carries what the app says about it: what is read, its reuse terms, and what reporting there is like. Change them here and there together.
- A provider that fails or changes shape must not affect the others, and must never turn a known app into "unsupported".
