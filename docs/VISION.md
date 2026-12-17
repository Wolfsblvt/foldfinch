# Vision

## Meaning

This is the product dream for Foldfinch, a community-powered compatibility companion for iPhone Duo: what it is for, who it serves, how it should feel, and the whole destination it grows toward. It exists so that the destination survives every narrow slice of code that serves it.

Status: Provisional. Wolf has not ratified this exact text. It carries his selected direction in his own words where they exist, and the rest is the project Lead's rendering of the plan he commissioned.

## Origin

The project began on 9 December 2026 in a co-design conversation between Wolf and Nyxara. Wolf owns an iPhone Duo, and ordinary apps and games still behaved poorly on it. The two he named were Petit Planet and the Targobank app. What he wanted was something like ProtonDB, sitting directly beside an App Store listing, before he installed or bought anything.

Communities already collect this evidence. So the idea was never to start another one:

> "I don't want to build a DB myself. Ideally not even needing a shared server by us."

> "We should have a big attribution section in the SwiftUI app and link to their communities, and especially highlight that you can report there."

Nyxara wrote the full plan from that conversation. Juno leads the build.

The working name was "DuoLens", which other App Store apps already used. Wolf chose **Foldfinch** the same day, in a naming conversation with Nyxara: "Foldfinch it is. I like it. Including the stylized icon we could make out of it in yellow-gold-ish."

## What it is

One free, open-source app for iPhone and iPad that answers a single question honestly: **what is actually known about how this app behaves on iPhone Duo?**

It answers where people choose apps:

- **In Safari**, as a section on an App Store listing page, expandable into the evidence behind it.
- **In the App Store app**, through the Share Sheet: "Check Duo compatibility".
- **In the app itself**: paste or open a link, search what the communities know, keep a library of your own apps.

And it sends people back to the communities that hold the evidence. When something is missing, wrong or out of date, the app leads to the right place to report it and makes that easy.

Later, the same section comes to Chrome on desktop and Safari on macOS, from the same repository.

## Who it serves

- **Duo owners** deciding whether an app is worth installing or paying for.
- **People considering a Duo**, on an ordinary iPhone or an iPad, checking whether the apps they depend on are ready. Every answer is about iPhone Duo, whatever device shows it.
- **The communities** that maintain compatibility evidence. They get attribution beside every answer and a stream of people arriving ready to report.

## How it should feel

Fast, native and considered. The app should show the care we wish more Duo apps had: layouts that use the unfolded display well and stay comfortable folded, and continuity when the device changes shape. Wolf asked for "modern, sexy UI, great transitions, performance", following Apple's guidance for Duo layout and Liquid Glass.

It should also feel honest. An answer says what is known and what it rests on, and no more.

## What it never pretends

- **No report means unknown.** Never broken, never fine.
- **Filling the screen is not the same as a good layout.**
- **A developer's claim or build metadata is not a test on a device.**
- **Several directories repeating one announcement are one piece of evidence.**
- **A provider being unreachable says nothing about the app.**
- **Sources that disagree are shown disagreeing.** No invented confidence score.

## What it stays out of

- No database of our own, no accounts, no analytics, no server we operate. Lookup, merging and caching happen on the device.
- No second reporting community. Reports go to the communities that already exist, through their own process.
- Free, for good: no paid features, subscriptions, ads or sponsor-only access. Voluntary support for the project is welcome and buys nothing.
- No claim of Apple affiliation or certification.

## The whole destination

| Surface | What a person gets |
| --- | --- |
| Safari on iPhone and iPad | A compatibility section on App Store listing pages, with evidence, dates, source differences and report actions |
| App Store app, via Share Sheet | A complete lookup for the shared app |
| The app | Lookup, search, a library of your own apps, reporting preferences including "My default report site", and a substantial Community & Sources section |
| iPad and ordinary iPhone | Research before buying or upgrading |
| Chrome on desktop | The same section on App Store listings |
| Safari on macOS | The same section, packaged for macOS |

The iOS surfaces come first. The desktop extensions follow from the same repository and are part of the product, not an optional extra.

**Success looks like this:** Wolf opens an app listing, immediately understands what is actually known about its Duo experience, can see where that judgment came from, and can send a useful report to the right community with little friction.
