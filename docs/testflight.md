# TestFlight: what the first outside build needs

## Meaning

What Apple asks for before a Foldfinch build can go to testers outside the team, and the text to paste into each field. It is for whoever does the first upload and fills in App Store Connect: it separates what Apple requires from what is optional, gives a drafted text for every field Foldfinch can answer, and leaves empty every field that needs a person's name, phone number, email address or postal address, because this repository is public. It also answers two questions the [privacy page](PRIVACY-AND-DATA.md) left open: the year-end encryption report, and whether a privacy policy address is needed.

Nothing here has been entered anywhere. The drafts describe the app as built from this repository on the date below; check them against the build before pasting. Apple's requirements were read from Apple's pages on 15 and 16 December 2026, not recalled. Where a page did not say, this document says so instead of guessing, and the open points are gathered [at the end](#what-could-not-be-settled).

## How this was checked

Each statement about Apple names the page it comes from. The pages were read by fetching them; several are long and were read in parts, so statements are given in our own words with a link, not as quotations. Three kinds of statement are kept apart:

- **Apple says:** the linked page states it.
- **Not stated:** the pages read do not say, and no answer is given from memory.
- **Ours:** a draft or a judgement made here, with its reasons.

This is not legal advice. The export question in particular ends in a classification only the app's publisher can make.

## What Apple requires and what is optional

For an external group, in the order App Store Connect asks:

| What | Required? | What Apple says | Source |
| --- | --- | --- | --- |
| An internal group, before any external group | Required | An external group can only be created after an internal one exists | [Invite external testers](https://developer.apple.com/help/app-store-connect/test-a-beta-version/invite-external-testers/) |
| Beta App Description | Required | The description of the beta that testers see; the page marks it required | [Provide test information](https://developer.apple.com/help/app-store-connect/test-a-beta-version/provide-test-information/), [TestFlight](https://developer.apple.com/testflight/) |
| Feedback Email | Required, by the TestFlight page | Where testers reach you from the TestFlight app; it is also the reply-to address of invitation emails. The TestFlight page says an email address must be provided; the help page describes the field without marking it | [TestFlight](https://developer.apple.com/testflight/), [Provide test information](https://developer.apple.com/help/app-store-connect/test-a-beta-version/provide-test-information/) |
| Beta App Review Information: contact first name, last name, phone number, email | Required as a section; per field **not stated** | The TestFlight page says beta app review information is required to share a beta with external testers. The fields are the ones the API lists: the contact's first name, last name, phone and email | [TestFlight](https://developer.apple.com/testflight/), [BetaAppReviewDetail](https://developer.apple.com/documentation/appstoreconnectapi/betaappreviewdetail/attributes-data.dictionary) |
| Beta App Review Information: sign-in details | Only for an app that needs sign-in | A flag for whether sign-in is needed, and a demo account name and password. Foldfinch has no sign-in | [BetaAppReviewDetail](https://developer.apple.com/documentation/appstoreconnectapi/betaappreviewdetail/attributes-data.dictionary) |
| Beta App Review Information: notes | Optional | Anything that helps the review, up to 4,000 characters, without demo account details | [BetaAppReviewDetail](https://developer.apple.com/documentation/appstoreconnectapi/betaappreviewdetail/attributes-data.dictionary) |
| What to Test, per build | **Not stated**; asked when a build is submitted | What you want testers to look at in this build. The submission asks for it; no page read says a build is refused without it | [Invite external testers](https://developer.apple.com/help/app-store-connect/test-a-beta-version/invite-external-testers/), [BetaBuildLocalization](https://developer.apple.com/documentation/appstoreconnectapi/betabuildlocalization/attributes-data.dictionary) |
| Export compliance, per build | Required, and already answered | App Store Connect asks about encryption with each build unless the app's `Info.plist` answers it | [Overview of export compliance](https://developer.apple.com/help/app-store-connect/manage-app-information/overview-of-export-compliance/), [Complying with encryption export regulations](https://developer.apple.com/documentation/security/complying-with-encryption-export-regulations) |
| Marketing URL | Optional | A page about the app, shown to testers in TestFlight | [BetaAppLocalization](https://developer.apple.com/documentation/appstoreconnectapi/betaapplocalization/attributes-data.dictionary) |
| Privacy Policy URL, in the test information | **Not stated** for TestFlight | The field exists. No page read says an external TestFlight build needs it. It is required for the App Store; see [below](#is-a-privacy-policy-address-required-and-what-must-it-name) | [BetaAppLocalization](https://developer.apple.com/documentation/appstoreconnectapi/betaapplocalization/attributes-data.dictionary) |
| Licence agreement for testers | Optional | A text of your own that testers are shown. Not needed to use Apple's | [BetaLicenseAgreement](https://developer.apple.com/documentation/appstoreconnectapi/betalicenseagreement/attributes-data.dictionary) |
| Screenshots and category in the invitation | Optional | A box, ticked by default, that shows the app's approved App Store screenshots and category. Foldfinch has none approved yet; the App Store page's words and images are drafted in [`products/ios/store/`](../products/ios/store/README.md) | [Provide test information](https://developer.apple.com/help/app-store-connect/test-a-beta-version/provide-test-information/) |
| App privacy answers ("data collection") | Required for the App Store; **not stated** for TestFlight | Apple says the answers are required to submit new apps and updates to the App Store. The page does not mention TestFlight | [App privacy details](https://developer.apple.com/app-store/app-privacy-details/) |

What follows from the same pages:

- **The first build is reviewed in full.** Builds added to an external group are sent to TestFlight App Review automatically. The first build of a version gets a full review of the build and its test information; later builds of the same version may not. One build of a version can be in review at a time, and at most six builds can be submitted in 24 hours. ([Invite external testers](https://developer.apple.com/help/app-store-connect/test-a-beta-version/invite-external-testers/), [TestFlight overview](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/))
- **Limits.** Up to 10,000 external testers and 100 internal ones, and a public link can set criteria such as device type and system version for who may join. A build can be tested for up to 90 days. ([TestFlight](https://developer.apple.com/testflight/), [TestFlight overview](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/))
- **A beta follows the App Review Guidelines.** Guideline 2.2 says an app distributed through TestFlight should be meant for public distribution and comply with the guidelines, and that testers may not be compensated. ([App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/))
- **Who can do it.** The Account Holder, an Admin or an App Manager. ([Invite external testers](https://developer.apple.com/help/app-store-connect/test-a-beta-version/invite-external-testers/))

## Text to paste

### Beta App Description

> Foldfinch tells you how an app runs on iPhone Duo before you install it: whether it is designed for the Duo, fills the display, or stays phone-sized with bars at the sides when you unfold.
>
> It reads what community directories publish and shows each source under its own name, with the date it checked and what its answer rests on. Where two sources disagree it shows both. It makes no score.
>
> You can look an app up in Foldfinch, from the App Store's Share Sheet, or by asking Siri. You can keep what you saw on your own Duo and take it to a community as a report. Nothing is sent for you.
>
> No account, no ads, no tracking. Foldfinch is open source: https://github.com/Wolfsblvt/foldfinch

### Feedback Email

Left empty here. It is shown to every tester and is the reply-to address of invitations, so it should be an address made for the project, entered by its owner.

### What to Test, for the first build

> This is the first build outside the team. Everything is worth a look; these are the parts no one has seen enough of:
>
> 1. First launch. Does the list of apps appear, and how long does it take? Try it once without a network connection afterwards.
> 2. Look up apps you use. Is the answer clear, and is it right for what you see on your Duo?
> 3. In the App Store, open an app's page, tap Share and choose "Check Duo compatibility". Does it show the right app, folded and unfolded?
> 4. Say "Check an app with Foldfinch" or "Tell Foldfinch what I see" to Siri, or run the two actions from Shortcuts.
> 5. Under Library, tap "Add from screenshots" and follow the steps: screenshot your list of apps in Settings, then choose the screenshots. Did it find your apps? Tell us which names it read wrongly, missed, or matched to the wrong app. While it looks names up, switch to another app for a while and come back, and once close Foldfinch from the app switcher and open it again: did it go on, and did you see how far it was?
> 6. Under Library, "What I've seen": add what you saw for an app, open it and look at "Your report". Would you send that to a community?
> 7. Safari: the build contains an extension that adds a section to app pages on apps.apple.com. On iPhone those links open the App Store app instead, so you will probably never see it. Tell us if you do.
>
> If something is off, Settings → About → Version → Copy diagnostics gives a few lines to send with your feedback. They contain nothing about you or what you looked up.

Each later build gets its own text: what changed, and what to try again.

### Beta App Review Information

**Contact first name, last name, phone number, email:** left empty here. They name a person and belong to the account's owner. For the App Store's review contact Apple asks for the phone number in international format with a plus sign ([Platform version information](https://developer.apple.com/help/app-store-connect/reference/platform-version-information/)); enter it that way here too.

**Sign-in required:** No. There is no account and nothing to sign in to, so no demo account.

**Notes:**

> Foldfinch tells an iPhone Duo owner how an app runs on the Duo before they install it. It has no account and nothing to sign in to. It has no purchases, no ads and no tracking.
>
> You do not need an iPhone Duo to review it. The answers are about the Duo, but every screen works on any iPhone or iPad with iOS 26 or later.
>
> 1. Open Foldfinch with a network connection. It downloads the public app lists of two community directories, WorksOnDuo and DuoKits, and shows their apps under Look Up.
> 2. Search for "Netflix", or paste an App Store link, and open the answer. It shows what each directory says under that directory's name, with the date it checked.
> 3. Communities lists every source, what is read from it and under which licence.
> 4. Under Library, "Add from screenshots" adds the apps a person has in one go. They choose screenshots of their list of apps in the system's photo picker; the app asks for no access to the photo library. The pictures are read on the device with the system's text recognition and are neither kept nor sent. The app names that neither directory has are looked up in Apple's App Store search, and the screen says so before the pictures are chosen.
> 5. Under Library, "What I've seen": the plus keeps an observation of your own on the device. From it, "Your report" shows as text or JSON what a community would get. Nothing is sent; Copy and Share hand it to you.
> 6. In the App Store app, open any app's page, tap Share and choose "Check Duo compatibility". The same answer appears in a sheet.
> 7. Say "Check an app with Foldfinch" to Siri, or run "Check Duo Compatibility" in Shortcuts.
> 8. The build also contains a Safari extension (Settings, Apps, Safari, Extensions) that adds a section to app pages on apps.apple.com. On iPhone those links open the App Store app, so Safari normally shows no page for it; the app says so where it presents the extension. It is the least tested part of this beta.
>
> Where the content comes from: WorksOnDuo and DuoKits publish their app lists as public data files under CC BY 4.0. Foldfinch downloads those files as published, credits the source beside every answer and links to its page. It shows nothing from the two owner-report sites, Is it Duo-ready? and Fits Duo; it only links to them. App icons come from Apple's public lookup at itunes.apple.com.
>
> Every request the app makes and everything it keeps: https://github.com/Wolfsblvt/foldfinch/blob/main/docs/PRIVACY-AND-DATA.md
>
> Foldfinch is an independent open-source project and is not affiliated with Apple. Source: https://github.com/Wolfsblvt/foldfinch

The notes are well inside the 4,000 characters allowed.

### App name and subtitle

**Not yet ratified.** [Decisions](DECISIONS.md#open) holds them as recommended and open:

- Name: `Foldfinch`
- Subtitle: `Compatibility for iPhone Duo`

Apple says a name has 2 to 30 characters and a subtitle at most 30; this subtitle has 28. The subtitle belongs to the App Store page; no page read asks for it for TestFlight. ([App information](https://developer.apple.com/help/app-store-connect/reference/app-information/app-information), [App Review Guidelines 2.3.7](https://developer.apple.com/app-store/review/guidelines/))

The name is needed before any upload. The dialog that creates the app's record asks for a name, a primary language, a bundle ID and an SKU, and Apple's reference says the bundle ID cannot be changed once a build is uploaded. ([Add a new app](https://developer.apple.com/help/app-store-connect/create-an-app-record/add-a-new-app/)) The bundle identifiers are fixed in [Decisions](DECISIONS.md); use them exactly. Primary language: English, which is what the app and these texts are written in. The SKU is the publisher's own label and is not chosen here.

The subtitle names an Apple product. Apple's [trademark guidelines](https://www.apple.com/legal/intellectual-property/guidelinesfor3rdparties.html) allow an Apple product name in a phrase that says a product is compatible with it, such as "for" or "compatible with", when the Apple name is not part of the product's own name, is less prominent than it, the product does work with the Apple product, and nothing suggests Apple endorses it. "Foldfinch" with "Compatibility for iPhone Duo" beneath it fits that description as written. The page speaks of packaging and promotional material and does not mention App Store subtitles, so whether App Review accepts this subtitle is [not settled](#what-could-not-be-settled).

### Data collection answers

**Answer: no data is collected from this app.** In App Store Connect that is the choice saying the app does not collect data, after which no data types are asked.

The reasoning, against Apple's own definitions on [App privacy details](https://developer.apple.com/app-store/app-privacy-details/):

- **Apple's test.** "Collect" means sending data off the device in a way that lets you or your third-party partners keep it for longer than it takes to answer the request. Data processed only on the device is not collected.
- **Foldfinch has no server.** Nothing the app sends reaches the people who make it. There is no analytics, advertising or third-party code in the app.
- **The directories.** The app downloads each directory's whole public file. The request says nothing about which app a person looks up, and the directories are not partners that receive data from Foldfinch. Like any web server they see the network address of the request. Apple says an address sent on a server call and not retained by the developer need not be disclosed, and Foldfinch never has it.
- **Apple.** Icon lookups send App Store IDs to Apple, and the name search sends a name a person typed or said, or the names read from screenshots they chose that no directory has. Apple says a developer does not disclose data that Apple collects.
- **Screenshots.** A person chooses them in the system's photo picker. They are read on the device and are neither kept nor sent, so they are processed only on the device.
- **What a person keeps.** The library, observations and notes stay on the device. A report leaves only when the person copies or shares it themselves.
- **Tracking.** None. The app's privacy manifests declare no tracking and no tracking domains.
- **TestFlight's own figures.** Crash reports and feedback that testers send through TestFlight are handled by Apple and are not something the app collects.

These answers hold only while the [privacy page](PRIVACY-AND-DATA.md) stays true. A crash reporter, analytics or a server of our own would change them, and each of those is a decision for Wolf.

### Export compliance

Nothing to enter. The app's `Info.plist` sets `ITSAppUsesNonExemptEncryption` to false, which is the answer Apple describes for an app that uses no encryption or only exempt encryption, so App Store Connect should not ask per build. The app contains no cryptography of its own; its only encryption is the system's HTTPS. Apple says encryption built into the operating system is typically exempt from the documentation upload, and its table lists "no documentation required" for an app whose encryption is limited to the operating system's. ([Complying with encryption export regulations](https://developer.apple.com/documentation/security/complying-with-encryption-export-regulations), [Export compliance documentation for encryption](https://developer.apple.com/help/app-store-connect/reference/export-compliance-documentation-for-encryption/)) The build checks the key, and a test holds it to the code.

## The two questions the privacy work left open

### The year-end encryption self-classification report

**As far as the documentation goes: Apple does not ask for it, and says the U.S. government might.**

- **Apple.** Its page on export regulations says that an app using only exempt encryption needs no documentation in App Store Connect, and adds that such an app's developer might instead have to send a year-end self-classification report to the U.S. government. It gives no rule for when, and links to the Bureau of Industry and Security (BIS). A developer who uses non-exempt encryption and gives Apple documentation does not need the report. ([Complying with encryption export regulations](https://developer.apple.com/documentation/security/complying-with-encryption-export-regulations))
- **BIS, on the report itself.** It is required for items exported under License Exception ENC, paragraph 740.17(b)(1), unless a classification request was made for the item. It covers a calendar year and must arrive by 1 February of the next. An item is listed once, in the report for the year it was self-classified; in later years an email saying nothing changed is enough. No report is needed for a year with no exports of such items. ([Annual self-classification](https://www.bis.gov/learn-support/encryption-controls/annual-self-classification), [Mass market](https://www.bis.gov/learn-support/encryption-controls/mass-market))
- **BIS, on what is an encryption item at all.** Its encryption questions and answers say that to be controlled an item must have information security as a primary function, be a digital communication or networking system, or be a computer or have information storage or processing as a primary function. ([Encryption FAQs](https://www.bis.gov/media/documents/encryption-faqs.pdf), answer 15; only part of that document could be read.)

**Not settled:** whether an app that contains no cryptography and only calls the system's HTTPS is such an item. If it is not, no report is owed. If it is, it is a mass-market item and the report, sent by email, would be due by 1 February after the year the app first went to people outside the United States. Neither Apple nor the BIS pages read say which. That classification is the publisher's to make, and it is a legal question.

### Is a privacy policy address required, and what must it name?

- **For the App Store: yes.** Apple's privacy page lists the privacy policy URL as required and describes it as the address of a publicly accessible privacy policy. Guideline 5.1.1 asks for a link to the policy in App Store Connect and inside the app. ([App privacy details](https://developer.apple.com/app-store/app-privacy-details/), [App Review Guidelines 5.1.1](https://developer.apple.com/app-store/review/guidelines/))
- **For TestFlight: not stated.** The test information has a privacy policy URL field. No page read says an external build is refused without it. Since a beta is expected to follow the guidelines, the safe course is to fill it.
- **What the policy must say.** Guideline 5.1.1 asks it to identify what data the app collects, how, and every use of it; to confirm that third parties the data is shared with protect it equally; and to explain retention and deletion and how a person withdraws consent or asks for deletion.
- **What it must name: nothing about the publisher.** The guideline does not ask the policy to name the developer, a company, a contact person, an address or an email. Separately, guideline 1.5 asks that the app and its support address give people an easy way to reach the developer.

**Ours.** The app already links to the [privacy page](PRIVACY-AND-DATA.md) in this repository, at the end of the Privacy screen that Settings → About → Private opens, and that page states what 5.1.1 asks for: what leaves the device, what stays, how long, and how to remove it. Its address can be entered as the privacy policy URL today. It names no operator, on purpose. Apple's guideline does not require one; whether the law that applies to the publisher does, for example an imprint or a named controller, is a separate question for the owner, and a page that names a person belongs on a site the owner runs, not in this repository.

## What could not be settled

- **Which Beta App Review contact fields are mandatory.** Apple's TestFlight page requires the section. The reference page that would list each field's status was not found; the help article links to the App Store's review page instead. App Store Connect itself will show it.
- **Whether What to Test and the test information's privacy policy URL are mandatory for an external build.** Not stated on any page read.
- **Whether the app privacy answers must be given before a TestFlight-only build.** Apple's page speaks only of App Store submissions.
- **Whether a year-end self-classification report is owed.** See [above](#the-year-end-encryption-self-classification-report). The regulation's own text, 15 CFR 740.17, could be read only from an unofficial copy, and BIS's questions and answers only in part.
- **Whether App Review accepts "Compatibility for iPhone Duo" as a subtitle.** Apple's trademark page permits the kind of phrase and does not mention subtitles; the part of the review guidelines on Apple's own product names (5.2.5) was read only in summary.
- **Whether App Review asks for proof of the right to show the directories' data.** The app information reference has a content rights question for apps that show third-party content. The directories' CC BY 4.0 licences are the answer; the wording of the question in App Store Connect was not seen.
- **Character limits** for the beta description, the feedback email and What to Test. Only the 4,000-character limit for the review notes was found.
- **Whether a beta may carry a part that cannot normally be seen.** The Safari extension is in the build and, on an iPhone, Safari is shown no App Store page for it to act on. The review notes say so plainly. Guideline 2.2 holds a beta to the same guidelines as a release; whether a reviewer objects to it is not something a page can answer. Leaving the extension out of the first outside build is the owner's choice to make.

## Keeping this true

Change this page when the app changes what it contacts or keeps, when Apple's pages change, or when a field is seen in App Store Connect to behave differently from what is written here. The drafted texts are starting points; the ones that were actually submitted belong with whoever submitted them, not here.
