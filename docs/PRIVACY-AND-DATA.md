# Privacy and data

## Meaning

What Foldfinch does with data, for someone deciding whether to install it and for whoever reviews it. Foldfinch has no account, no server of its own and no analytics. It downloads two public directories, asks Apple for app icons and, when you ask it to, for an app's name or for the names it read from screenshots you chose. Everything you keep in it stays on your device until you copy or share it yourself. This page lists every request the app makes and everything it keeps. It describes the app as built from this repository, and it changes in the same commit as the code it describes. The technical detail of each request is in the [provider notes](providers.md).

## In short

- **No account.** There is nothing to sign in to.
- **No server of ours.** Foldfinch has none. Nothing you do in the app is sent to the people who make it.
- **No analytics, no ads, no tracking.** The app contains no analytics or advertising code and no third-party code at all.
- **What you look up stays with you.** Looking an app up reads the copy of the directories on your device.
- **What you keep stays with you.** Your library and what you saw yourself are stored on your device. A report leaves only when you copy or share it.
- **Screenshots you choose are read on your device.** The pictures go nowhere and are not kept. Only the app names that the directories on your device do not have are sent to Apple's App Store search.

## What leaves your device

Each of these is a plain web request. None carries an account, a cookie, an advertising identifier or a device identifier. As with any web request, the server that answers sees the network address it came from.

| When | Goes to | What is sent | What for |
| --- | --- | --- | --- |
| The app, the Share Sheet action or the Safari section needs fresh directory data: at most every 12 hours, or when you tap "Check for newer data" | [WorksOnDuo](https://worksonduo.com/) and [DuoKits](https://duokits.com/) | A request for the directory's whole public data file. Nothing about which app you look up | To answer lookups from a copy on your device |
| The app shows a list or an answer with app icons | Apple: `itunes.apple.com`, and Apple's image host | The App Store IDs of the apps on that screen, up to twenty at a time | To show each app's icon |
| Now and then, while icons are shown | Apple: `toolbox.marketingtools.apple.com` | A request for Apple's "Download on the App Store" badge. Nothing else | Apple's terms want the badge beside an app's icon |
| You ask Siri or Shortcuts about an app the directories on your device do not name, or you tap "Look for … in the App Store" when adding what you saw | Apple: `itunes.apple.com` | The app name you said or typed, or its App Store ID, and your device's region | To find the app and its App Store ID |
| You add apps from screenshots of your list of apps | Apple: `itunes.apple.com` | Each app name read from the pictures that the directories on your device do not have, one request for each, and your device's region. Never a picture, and never a name a directory already has | To find those apps and their App Store IDs |
| You tap a link | The site the link names, in your browser | Whatever your browser sends. Foldfinch adds nothing to the link | You asked to go there |

The name search is the one place where something you typed or said, or a name read from a picture you chose, leaves the device. The app says so where it happens: for screenshots, before you choose them.

**Nothing is sent to a community for you.** A report of what you saw is text on your screen. It goes somewhere only when you copy it, share it, or paste it into a community's own form. [The report format](report-format.md) lists exactly what a report contains.

## What stays on your device

| What | Where | How long |
| --- | --- | --- |
| Your library: the App Store IDs of the apps you added, and the name and maker of each one no directory lists. Your default report site, whether the colour code is on, and whether you dismissed the first-use cards | The app's own settings | Until you change them or delete the app |
| Screenshots you choose, to add apps from them | In memory only, one picture at a time while it is read | Not kept. The app writes no picture anywhere, and you can delete the screenshots from Photos afterwards |
| While apps from screenshots are being looked up: the names read from the pictures, which you unticked or chose, and for the names no directory has, what Apple's search answered | The app's own storage, left out of backups, so that leaving or closing the app loses nothing | Until you add the apps or tap Start over |
| Which of the three app icons you chose | The system keeps it with the app | Until you change it or delete the app |
| What you saw yourself: the app, which of six things you saw, your note, the date, the iOS version and the device's model code | The app's own storage. It is part of a device backup, because it is yours and worth keeping | Until you remove an observation or delete the app. At most 500 are kept |
| The names of apps you asked Siri or Shortcuts about, so they can be named and so Siri can offer them | The app's own settings; Siri is given the names on the device | The last 40 you asked about and up to 300 names found through Apple's search from Siri, Shortcuts or "Look for … in the App Store". Names found from screenshots are not among them |
| A copy of each directory's public data | The app's own storage, left out of backups | Until a newer copy replaces it |
| App icons and Apple's badge | The app's cache, which the system may clear | Icons for 30 days, the badge for as long as Apple's answer says |
| A report you share as a file | The app's temporary folder, which the system clears | Until the system clears it |

Deleting the app removes all of it. Foldfinch asks for no permission to your contacts, photo library, location, microphone or camera. The only pictures it is handed are the screenshots you choose yourself, in the system's photo picker, which runs outside the app: it sees no other photo, and asks for no access to your library.

## Siri, Shortcuts and the on-device model

The two actions, "Check Duo Compatibility" and "Report How an App Runs", run inside the app on your device. What you say to Siri is handled by Siri as it is for every app, under Apple's terms; Foldfinch is handed the words.

When you answer "What do you see?" in your own words and the app's own phrases cannot place the sentence, the app asks Apple's on-device language model which of the six choices you meant. The model runs on the device. The sentence is sent nowhere, the model is given no app name, and its reading is said back to you before anything is kept.

## The Safari section and the Share Sheet action

- **The Safari section** runs only on App Store pages, `apps.apple.com`. It reads the app's numeric ID from the page's address and asks Foldfinch's own code on the device what the directories say. It reads no other page, keeps no history and sends nothing about the page anywhere.
- **The Share Sheet action** is handed the link or text you chose to share with it. It reads an App Store ID from that, shows the answer, and keeps nothing.

Both may download the two directories' public files, as in the table above, and nothing else.

## Diagnostics

Settings → About → Version opens "Version and diagnostics", which shows which build and system this is, the device's model code, how many apps each directory's copy lists and when it was downloaded, why the last check failed if it did, and whether the extensions are in the build. "Copy diagnostics" puts that on the clipboard. It contains nothing about you, your library, what you looked up or what you saw. It is sent nowhere unless you send it.

## If you install through TestFlight

TestFlight is Apple's service, not part of Foldfinch. Apple describes on [its TestFlight page](https://testflight.apple.com/) what it shares with an app's developer: crash reports you agree to send, feedback you submit, and usage figures such as how many sessions and crashes there were. Joining through a public link does not show the developer your name or email address; sending feedback by email does show your address. That information is handled by Apple under Apple's terms. Foldfinch itself adds no crash reporting and no usage measurement.

## What the build declares to Apple

- **Privacy manifest.** The app and both extensions each carry one. They declare no tracking, no tracking domains and no collected data. The app declares the two system APIs it uses that Apple asks a reason for: its own settings store, and the age of its cached icon files. The extensions use neither. A test holds the manifests to the code.
- **Export compliance.** The app uses only the encryption built into the system, for HTTPS. It contains no cryptography of its own.

## Questions and changes

This project is open source. Questions about privacy, or a mistake on this page, are welcome as [an issue in the repository](https://github.com/Wolfsblvt/foldfinch/issues). The history of this file is the history of the page.
