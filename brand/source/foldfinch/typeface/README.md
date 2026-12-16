# The typeface of the name

## Meaning

This note says which typeface the letters of "Foldfinch" were read from, exactly which file, where it came from and under what licence. It owns that record and nothing else: how the name is spaced and coloured is in [`name.mjs`](../name.mjs), and why this typeface was chosen is in [Decisions](../../../../docs/DECISIONS.md).

No typeface file is in this repository. `letters.json` holds the outlines of the nine different letters of the name, and that is all the identity's files are drawn from.

## What was read

| | |
| --- | --- |
| Typeface | Bricolage Grotesque, by Mathieu Triay |
| Cut | The display cut, made for 96 points: `Bricolage Grotesque 96pt` |
| Weight and width | Bold, 700, at normal width |
| File | `fonts/ttf/BricolageGrotesque96pt-Bold.ttf`, 114,664 bytes |
| Version, as the file says | 1.001 |
| SHA-256 of the file | `fc59e8859f8c0bc66d4cba8ad8ce425f19090fbf61b1634951d4b8eab74cdc0c` |
| From | [github.com/ateliertriay/bricolage](https://github.com/ateliertriay/bricolage), at commit [`84745e5`](https://github.com/ateliertriay/bricolage/tree/84745e5b96261ae5f8c6c856e262fe78d1d6efdd) |
| Read on | 16 December 2026 |

The letters are F, o, l, d, f, i, n, c and h. `letters.json` keeps each one's outline and its width as the file gives them, with the file's own name, checksum and copyright line. Nothing was redrawn. The spacing between the letters is Foldfinch's own and is set in `name.mjs`.

## Licence

Bricolage Grotesque is licensed under the SIL Open Font License, version 1.1, and declares no reserved font name.

> Copyright 2022 The Bricolage Grotesque Project Authors (https://github.com/ateliertriay/bricolage)

[`OFL.txt`](OFL.txt) is the licence as the typeface's repository carries it, copied without change. It is kept here because the licence asks that its text and the copyright line travel with any copy of the typeface or of a part of it, and nine letters' outlines may count as a part. That is a reading of the licence, not legal advice.

The licence covers `letters.json` only. Everything else in this repository keeps the repository's own licence, and the drawn name and lockup are Foldfinch's identity.

## Reading the letters again

Only needed if the name is ever drawn from another cut. Fetch the file, keep it outside the repository, and run:

```sh
node brand/source/foldfinch/typeface/read.mjs <path to the .ttf> <the commit it came from>
```

This rewrites `letters.json`. Then update this note, check the spacing in `name.mjs` by eye, and run `npm run brand:export`.
