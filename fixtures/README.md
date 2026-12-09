# Fixtures

## Meaning

Shared test data that every implementation in this repository must agree with, in any language. It holds two things: a conformance corpus for App Store listing recognition, and small real specimens of provider feeds. The specimens exist so that tests exercise what providers actually publish, including their gaps.

## Contents

| Path | What it is |
| --- | --- |
| `app-store-urls.json` | Inputs and expected results for the listing parser. Ours, under the repository licence. |
| `providers/worksonduo.specimen.json` | Seven records cut from the WorksOnDuo feed on 2026-12-09, with the feed's own top-level fields. |
| `providers/duokits.specimen.json` | Eight records cut from the DuoKits dataset on 2026-12-09, with the feed's own top-level fields. |
| `providers/worksonduo.overlap.specimen.json` | Three more WorksOnDuo records cut on 2026-12-09 for apps DuoKits also lists, so the two sources can be read side by side. |
| `providers/duokits.overlap.specimen.json` | Two more DuoKits records cut on 2026-12-09 for apps WorksOnDuo also lists. Together with the file above they give real cases where the sources differ. |

## Attribution

The provider specimens are not ours and are not covered by this repository's licence.

- **WorksOnDuo** data is from [worksonduo.com](https://worksonduo.com/), licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Records were selected, not altered. This covers both WorksOnDuo files.
- **DuoKits** data is from [duokits.com](https://duokits.com/), licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Each record's `url` field links its listing page. Records were selected and the top-level `count` removed; nothing else was altered. This covers both DuoKits files.

App names, developer names and App Store metadata inside those records belong to their respective owners.
