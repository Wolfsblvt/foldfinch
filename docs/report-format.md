# Report format

## Meaning

What a Foldfinch report is, field by field: one person's own observation of one app on their iPhone Duo, written down so that a community can be handed it. This is version 1 of the format, as plain text for a form and as JSON, and it is the same shape the code in [`packages/plain-answer/src/report.js`](../packages/plain-answer/src/report.js) writes and its tests hold. It is a proposal: no community has agreed to receive it, and Foldfinch sends it nowhere. It exists so that a maintainer can read exactly what would arrive before deciding whether they want it.

## Where a report comes from

A person keeps what they see an app do on their Duo: one of six things, a note in their own words if they like, and the day. That stays on their device. In the app, "Your report" on that observation shows what a community would get, for one community at a time, as text and as JSON, with Copy and Share. The person takes it to the community themselves, through the community's own form. Foldfinch has no server and makes no request with it.

## The JSON

```json
{
  "format": "foldfinch-report",
  "version": 1,
  "app": {
    "appStoreId": 6776621908,
    "name": "Petit Planet",
    "version": null,
    "url": "https://apps.apple.com/app/id6776621908"
  },
  "seen": {
    "id": "bars",
    "label": "Black bars",
    "text": "stays phone-sized when unfolded, with black bars at the sides",
    "note": "Only when turned sideways.",
    "date": "2026-12-09"
  },
  "device": {
    "model": "iPhone18,4",
    "system": "iOS 27.1"
  },
  "source": {
    "id": "worksonduo",
    "name": "WorksOnDuo",
    "listing": "https://worksonduo.com/apps/petit-planet",
    "term": {
      "field": "status",
      "value": "letterboxed"
    }
  },
  "client": {
    "name": "Foldfinch",
    "version": "0.1.0",
    "build": "45"
  }
}
```

Every field is always present, in this order. **A value that is not known is `null`.** It is never left out and never guessed, so a reader can tell "not known" from "forgotten".

| Field | Type | What it is |
| --- | --- | --- |
| `format` | string | Always `foldfinch-report`. |
| `version` | number | The version of this format. `1` here. |
| `app.appStoreId` | number | The app's numeric App Store ID. **This is the app's identity.** Nothing else in a report identifies the app. |
| `app.name` | string or `null` | The name the app was kept under: Apple's, when the person found it through the App Store search, and otherwise the name a directory lists it under. For reading only. |
| `app.version` | `null` | The version of the app that was seen. Always `null` in version 1: iOS does not let one app read which version of another is installed, and the format does not guess. |
| `app.url` | string | The app's App Store page, built from the ID. |
| `seen.id` | string | Which of the six things was seen. See [the six](#the-six). |
| `seen.label` | string | That thing's label, as the person chose it. |
| `seen.text` | string | The same as a sentence that follows the app's name. |
| `seen.note` | string or `null` | The person's own words, at most 500 characters, on one line. |
| `seen.date` | string | The day it was kept, on the device's clock, as `YYYY-MM-DD`. No time of day. |
| `device.model` | string or `null` | The device's model code, as the system reports it. It names a model, not a device. |
| `device.system` | string or `null` | The system it was seen on, as in `iOS 27.1`. |
| `source` | object or `null` | The community this copy was written for. `null` when it was written for none in particular, as the Siri action's result is. |
| `source.id`, `source.name` | string | That community, by Foldfinch's id for it and by its own name. |
| `source.listing` | string or `null` | The community's own page for this app, when its data gives one. |
| `source.term` | object or `null` | The community's own word for what was seen. See [each source's own words](#each-sources-own-words). |
| `client` | object or `null` | What wrote the report. `null` when nothing says. |
| `client.name` | string | Its name. |
| `client.version`, `client.build` | string or `null` | Its version and build number, where it knows them. |

### The six

These ids are stored on people's devices and do not change.

| `seen.id` | `seen.label` | What the person is shown under it |
| --- | --- | --- |
| `bars` | Black bars | Stays phone-sized, with bars at the sides. |
| `fills` | Fills the display | Fills it, with the same phone layout. |
| `made` | Made for the Duo | A layout of its own: columns or a sidebar. |
| `stretched` | Stretched or blurry | Scaled up, soft or out of shape. |
| `cutoff` | Cut off or covered | Parts are missing, or hidden at the hinge or the edges. |
| `crashes` | Crashes or freezes | It quits, hangs or won't open. |

The person is asked what they see with the Duo unfolded. Every one of the six except `crashes` is about the open inner display. Version 1 has no separate field for folded or unfolded.

## The text

The same report for a form that a person reads:

```text
Petit Planet on iPhone Duo: stays phone-sized when unfolded, with black bars at the sides.
In the words of WorksOnDuo: status "letterboxed".
Note: Only when turned sideways.
Seen on 9 Dec 2026, iOS 27.1 (iPhone18,4).
App Store ID 6776621908: https://apps.apple.com/app/id6776621908
Written with Foldfinch 0.1.0 (45), report format 1.
```

It says what the JSON says and nothing more. A line whose value is not known is left out, because a person reads it: no note, no "Note" line; no word of the community's own, no line about its words.

## Each source's own words

Where a community publishes its own word for how an app uses the display, a report written for it gives that word beside the person's. The word comes from the same table Foldfinch already reads that community's data by, turned around; see [providers](providers.md). A word is given only when exactly one of theirs means that thing.

| `seen.id` | WorksOnDuo `status` | DuoKits `tier` | Is it Duo-ready? | Fits Duo |
| --- | --- | --- | --- | --- |
| `bars` | `letterboxed` | `compatible` | none recorded | none recorded |
| `fills` | `fullscreen` | `adapted` | none recorded | none recorded |
| `made` | `optimized` | `built` | none recorded | none recorded |
| `stretched` | no word | no word | none recorded | none recorded |
| `cutoff` | no word | no word | none recorded | none recorded |
| `crashes` | no word | no word | none recorded | none recorded |

- **A word:** `"term": { "field": "status", "value": "letterboxed" }`.
- **No word:** the community has a vocabulary and it holds nothing for this. `"term": { "field": "status", "value": null }`. WorksOnDuo's `partial` is not used: what it covers has not been established.
- **None recorded:** no vocabulary of that community is known to Foldfinch. `"term": null`. The report keeps the person's words.

`made` is read as "does something made for the Duo". A layout of its own is the part of that an owner can see; a community may draw the line elsewhere, and its own word in the report is an offer, not a ruling.

## What is not in a report

- **No identifier of the person or the device.** No account, no name, no contact, no advertising or device identifier. The id an observation has on the device stays there.
- **No time of day.** A community needs the day.
- **No developer name, icon or store details.** The App Store ID leads to them.
- **Nothing a source says.** A report is the person's own observation. What a directory lists for the app is not repeated in it.
- **No score.** One person saw one thing.

## Changing the format

A change to a field's name, type or meaning is a new `version`, and this document changes with it. Adding a seventh thing to see, or a word a community newly publishes, is not: a reader should treat a `seen.id` or a `term.value` it does not know as unknown, not as an error.

## Open in version 1

- **How a community would rather receive it.** Today the only route is the person pasting text into a form. A documented field for the JSON, or a documented link that fills a form, would be the community's to offer.
- **The app's version.** A community that wants it could ask the person in its form. Foldfinch could show the App Store's current version on the day beside the report; it is not the same as the version that was seen, so it is not in version 1.
- **Is it Duo-ready? and Fits Duo have no vocabulary recorded here.** If they publish one, their word goes beside the person's as it does for the directories.
