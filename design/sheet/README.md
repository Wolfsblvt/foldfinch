# Design direction sheet

## Meaning

The look Foldfinch is built to: its finch and app icon, its colours and what each one is allowed to say, and the app's own screens on iPhone Duo, folded and unfolded. Wolf chose it in co-design on 15 December 2026, and the typeface for the name the day after; his choices are below in his words. It is a direction for the people who build the native app, not the app. Everything it leaves to them is listed at the end.

It does not replace the [experience direction](../direction/README.md). That folder holds the working prototype, the words and the reading rules. This sheet takes those as they are and settles how they look.

## Open it

```sh
npm run design:sheet
```

This writes one self-contained file to `artifacts/design-sheet/index.html`. It opens straight from disk and runs no script.

The switches along the top change the whole page:

| Switch | What it shows |
| --- | --- |
| Pose | The finch perched, or with its wing up |
| Tile | The three app icons: Night, Gold, Paper |
| Screens | Every device frame by day or by night |
| Light ground | Day, the app's light ground, or Paper, the website's |
| Answer colours | The light colour code on, or off |

The screens are not hand-written. The build reads the provider specimens through the direction's reading rules, the provider registry and the fixed list of sightings, so a word on a screen is a word the product uses. The two entries under "What I've seen" are the prototype's own examples, not anyone's report.

## What Wolf chose

1. **The bird is the perched finch, with wing up as its second pose.** "Your recommendation is exactly right. B, with C as second pose." A third candidate, a bird in flight, was set aside.
2. **The icon is the Night tile, and a person can pick Gold or Paper in Settings.** "The Night is the best. But how about giving users options? I always like when apps give users options for the icons, to make them fit more to their phone home screen style. So default is Night, but in settings you can choose one of the three?"
3. **Gold has one job: Foldfinch itself, what is yours, and the one main action.** It never marks an answer. "Yep, that works perfectly."
4. **Words are in ink, and colour is a setting.** "Yeah, I *think* ink is the better option. But same here, why not make it configurable? :D"
5. **Day is the app's light ground. Paper is the website's light mode.** "Yep, Day reads better for the app. Agreed. And website light mode in paper also makes sense."
6. **The picture leads the answer,** drawn large at the display's own proportions. "Yeah, that still works. We want to use the Duo space :D"
7. **A light colour code, on when the app arrives.** "Maybe we should lightly color-code them? Not like heavy color tinting, as that would distract." And: "Light is the setting, color in drawing only, words in ink."
8. **The meanings of the colours are the ones in the table below.** "Yes, the color-coding for the meanings is good as you defined them"
9. **No setting that colours the words too.** "No, Full should be removed, it makes the app too "colorful" and provides little value."
10. **The name is drawn in Bricolage Grotesque, and only the name.** "Font is good, let's go with Mira's recommendation of A." Chosen on 16 December 2026, from four candidates shown as lockups by day and by night. The display cut at weight 700; every other word stays in the system face.
11. **The app shows its name once, as the finch beside it, at the top of About in Settings.** "Yes, in About", asked on 16 December 2026 whether the app should show the lockup there or nowhere. Every other title in the app stays the system's.

## The colour code

A colour says how an app uses the open display. Only the lines of the drawing take it. The word stays in ink, and so does the filled drawing of an app someone tested. Where nothing is known about the display there is no colour, so grey never reads as a bad mark.

| Colour | Means | By day | By night |
| --- | --- | --- | --- |
| Green | Designed for Duo | `#1F7A4D` | `#7FD6A4` |
| Blue | Fills the display | `#2B5FD0` | `#9DBBFF` |
| Orange | Letterboxed: it runs, phone-sized, with bars | `#A64A1A` | `#F5A27A` |
| Violet | Mixed | `#7A4BB5` | `#CDB0F7` |
| Red | Something is wrong: stretched, cut off, crashing | `#BE2A2A` | `#FF8E85` |
| None | Support mentioned, listed, unknown, nothing known, sources disagree | ink | ink |

- **Red is for what a person saw go wrong.** No directory reports a broken app today, so red appears only on a person's own observation.
- **Orange is the colour nearest the finch's gold.** It is kept toward rust and only ever draws a line. Gold only ever fills a button or a badge.
- **Colour is extra.** The drawing and the word carry the whole answer, so nothing is lost with the code off, in greyscale or with Increase Contrast.

## The other values

| Role | By day | By night |
| --- | --- | --- |
| Ground | Day `#F2F5F4` | Deep night `#0C1B20` |
| Surface | `#FFFFFF` | Night `#152C34` |
| Ink | `#152C34` | `#F7F4EA` |
| Tint, for links and the selected tab | Teal `#0A5A6C` | Gold `#FFCC46` |
| Main action | Gold `#FFC32A`, label in ink | the same |
| Website's light ground | Paper `#F6F0E0` | |

The values were chosen on a desktop screen. They have not been judged on a Duo.

The finch's geometry and its gold and ink colourings are in [`lib.mjs`](lib.mjs). The screens' full set of values is at the top of the device rules in [`sheet.css`](sheet.css).

## What is a stand-in

- **Symbols.** Drawn by hand here; the app uses SF Symbols.
- **Glass.** A browser's blur, not the system's material.
- **App icons.** Lettered tiles, so nobody else's icon is drawn on the sheet. Where real icons come from is settled in [Decisions](../../docs/DECISIONS.md).
- **The App Store behind the Share Sheet lookup.** Grey bars.
- **The device frames.** 466 by 678 points folded and 951 by 669 unfolded, with the system's column of 84 points on the trailing side. The layout rules are the prototype's and are unchanged.

## What was checked, and what was not

Checked in a desktop browser on 15 December 2026: every frame by day and by night, both poses, the three tiles, both grounds, the colour code on and off, no sideways scroll down to 390 points wide, and no console errors. The first draft went through the design studio's detector once and its real findings were fixed: one text colour too faint, a coloured glow under the gold button.

Not checked: anything on a device. Colour contrast was worked out by hand for the text colours. For the colour code it was computed afterwards, when the app took the look: every colour is at least 4.4 to 1 against each ground it is drawn on, by day and by night. The detector was not run again on the final sheet. No screen reader, no keyboard pass, no larger text.

## Left open for the builders

- Whether "Foldfinch" is free to use as a mark. Nobody has checked. The finch, the name, the lockup and the icons exist as [files of their own](../../brand/README.md), and this sheet draws them from there.
- Icon Composer layers and the real default, dark, tinted and clear looks, judged on a device, for each of the three icons.
- SF Symbols for every stand-in symbol, and the system's real glass.
- The upright unfolded pose, the iPad and an ordinary iPhone. They follow the prototype's rules and are not redrawn on the sheet.
- Where the system places the Share Sheet lookup on the open display.
- Apple's badge under the name once real icons show.
- The Safari section. It is not restyled on the sheet.
- VoiceOver order, keyboard use, larger text and the motion itself, all on a real Duo.
- The exact colour values, checked on the Duo's display by day and by night.
- Whether the website carries the same colour code.
- The finch's wing lift as drawn motion, with its still fallback.
