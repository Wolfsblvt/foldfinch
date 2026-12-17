# Foldfinch on the App Store: the words

## Meaning

The text of Foldfinch's App Store page for version 1.0, field by field, ready to paste into App Store Connect, with the recommendations for category and age rating that the page needs. Each field holds exactly what is entered and nothing else, in a `text` block under the field's name; a test holds every block to Apple's limits. The pictures that go with these words are made by [`build.mjs`](build.mjs) and described in this folder's [README](README.md).

Nothing here has been entered anywhere. Entering it and submitting are for Wolf and Ops. The words describe the app as built from this repository on 17 December 2026; read them against the build before pasting. Apple's limits and rules were read from Apple's pages on 17 December 2026; the [README](README.md#apples-rules-read-on-17-december-2026) gives each source.

## The fields

### Name

```text
Foldfinch
```

### Subtitle

```text
Compatibility for iPhone Duo
```

Name and subtitle are [Wolf's decision of 16 December 2026](../../../docs/DECISIONS.md#the-store-shows-foldfinch-with-the-subtitle-compatibility-for-iphone-duo). [The TestFlight page](../../../docs/testflight.md#app-name-and-subtitle) gives the trademark reasoning for naming the Duo in a subtitle.

### Promotional text

```text
See how an app runs on iPhone Duo before you install it: what the Duo communities found, who found it and when. Add all your apps at once from screenshots.
```

Promotional text can be changed at any time without a new version, and does not affect search.

### Description

```text
Foldfinch tells you how an app runs on iPhone Duo before you install it.

Some apps are designed for the Duo and use the unfolded display well. Some fill it. Some stay phone-sized, with bars at the sides. Duo owners and directory sites keep track of which is which. Foldfinch brings what they publish to where you choose apps, and shows each source under its own name.

LOOK AN APP UP
• Search by name, or paste an App Store link.
• See what each source says, when it checked, and what its answer rests on: a test on a Duo, a developer's statement, or the app's build data.
• No report means unknown, never broken and never fine.
• Where sources disagree, you see both. Foldfinch makes no score of its own.

YOUR LIBRARY
• Add all your apps at once from screenshots of your app list. The screenshots are read on your device, and are neither kept nor sent.
• Names the directories don't know are looked up in the App Store. Where Foldfinch is not sure which app a name means, it marks its guess for you to check.
• See at a glance which of your apps were tested on a Duo, are designed for it, or are not known yet.

WHAT YOU'VE SEEN
• Note what an app did on your own Duo, in one of six plain observations, with a note if you like.
• Foldfinch writes the report a community would get, as text or JSON, in that community's own words. You copy it and take it there. Nothing is sent for you.

WHERE YOU CHOOSE APPS
• On an app's page in the App Store, tap Share and choose "Check Duo compatibility".
• Ask Siri to check an app with Foldfinch, or use its actions in Shortcuts.

THINKING ABOUT A DUO?
Foldfinch runs on any iPhone or iPad with iOS 26 or later. Every answer is about iPhone Duo, so you can check the apps you rely on before you choose one.

THE COMMUNITIES
Foldfinch reads the public lists of WorksOnDuo and DuoKits, published under CC BY 4.0, and credits them beside every answer. It links to Is it Duo-ready? and Fits Duo, where Duo owners post their own reports. Foldfinch is not a community of its own: your reports belong with them.

PRIVATE BY DESIGN
• No account, no ads, no tracking, no analytics.
• Foldfinch has no server. What you look up is never sent to us.
• Your library and your notes stay on your device.

Foldfinch is open source, with no purchases and no subscriptions. It is an independent project, not affiliated with Apple or with the communities it reads.
```

### Keywords

```text
foldable,fold,unfold,dual screen,letterbox,display,screen size,checker,compatible,library,report
```

The name and subtitle are searched already, so no word from them is repeated here. No other app's or community's name is used: Apple's platform version reference says names of other apps or companies aren't allowed.

### What's New in This Version

Not entered for 1.0. Apple's reference says this field "isn't available for the first version of the app" and is required for every later one.

### Support URL

```text
https://foldfinch.app/
```

Apple asks that the support address lead to actual contact information, such as a legal address, an email address or a phone number, where local law requires it. The front page reaches that through its Impressum, linked at the foot of every page, which gives the operator's contacts; people write to `contact@foldfinch.app`. A short "Help" line on the front page, saying where to report a problem, would make this a better support page; it is a change to [the site](../../site/README.md) and not made here.

### Marketing URL

```text
https://foldfinch.app/
```

## The rest of the page

**Privacy Policy URL, data collection answers, review notes and the contact:** as drafted on [the TestFlight page](../../../docs/testflight.md); they are the same for the App Store. The privacy policy address is required for the App Store.

**Copyright:** required, and the owner's to enter: the year and the name of the person or entity that holds the rights. Apple adds the © itself.

**Category:** primary **Utilities**, secondary **Reference**, as [decided](../../../docs/DECISIONS.md#the-store-shows-foldfinch-with-the-subtitle-compatibility-for-iphone-duo). Apple's category page describes Utilities as apps that "solve a problem or complete a specific task", the check before installing, and Reference as apps "that assist the user in accessing or retrieving information", the communities' evidence. Safari Extensions was considered as well and is not recommended: on an iPhone the extension is rarely shown a page to act on, so leading with it would promise what a person will not usually see.

**Age rating:** every answer in the questionnaire is None or No, which gives **4+**:

| Asked about | Answer | Why |
| --- | --- | --- |
| Parental controls, age assurance | No | Foldfinch has neither |
| Unrestricted web access | No | Links leave the app for Safari; the app's own web view shows only the page bundled with it |
| User-generated content, social media, messaging and chat | No | An owner's notes stay on their device and are shown to no one else. The communities' own sites are linked, not shown |
| Shared location, advertising | No | Neither exists |
| Mature themes, medical or wellness, sexuality or nudity, violence | None | The app shows app names, developers and how each runs on a Duo |
| Gambling, simulated gambling, contests, loot boxes | None | None exist |

Apple's own screenshot rules ask every image to suit 4+ regardless; the images here show app names and a compatibility drawing only.

## Not settled

- **Whether App Review accepts "Compatibility for iPhone Duo"** as a subtitle. It is decided; whether review agrees is not known until it is submitted. The reasoning is on [the TestFlight page](../../../docs/testflight.md#what-could-not-be-settled).
- **The support page.** It meets Apple's words through the Impressum link; whether a reviewer wants a page that says "support" outright is not stated.
- **Copyright holder,** which is the owner's to name.
