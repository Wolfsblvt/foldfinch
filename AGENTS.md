# Repository instructions

## Meaning

Rules and commands that apply to this repository only: Foldfinch, a community-powered compatibility companion for iPhone Duo. It tells a coworker or agent what to run, what must never be committed, and which product rules are not open to local reinterpretation.

## Commands

| Purpose | Command |
| --- | --- |
| Verify everything | `npm test` from the repository root |
| Verify the core only | `npm test` in `packages/compat-core` |
| Build the design direction | `npm run design:build` |
| Build the design direction sheet | `npm run design:sheet` |
| Write the identity's files and the app's icons | `npm run brand:export` |
| Make the showcase pictures from a run's photographs | `npm run showcase` |
| Make the App Store images from a run's photographs | `npm run store` |
| Build the page at foldfinch.app with a made-up operator, to look at | `npm run site:preview` |

Node.js 22 or newer. No install step: the core has no dependencies. The iOS app builds only in the `iOS app` workflow, unsigned; there is no local Swift toolchain. Details in [Development](docs/DEVELOPMENT.md).

## Branches

```text
main:
  maintainer integration: direct allowed
  external contributions: not currently accepted
  required pre-integration evidence: none
  required approval/review: none
  resolved conversations: no
  automatic CI: `iOS app` builds unsigned on pull requests and on `main` when the app or what it bundles changes; informational
  automatic retained branch effects: none
  other pre-update evidence: `npm test` passes locally
```

Early, founder-controlled and pre-release. Squash is the default landing for pull requests; no merge commits on `main`. Contribution branches are `<type>/<kebab-case-task>`.

## This repository will be public

Write every file as if it already is.

- No signing material, provisioning profiles, device identifiers, credentials or tokens.
- No links to private rooms or private repositories, and no internal infrastructure details.
- No personal data beyond what a contributor chooses to put in a commit.

## Product rules that hold in code

- Match apps by numeric App Store ID only. Never by name.
- Keep provider statements as per-provider observations. Do not merge them into a score.
- A missing value stays null. An unrecognized provider value is reported, not mapped to the nearest guess.
- Provider data is untrusted: validate it, render it as text, keep only `http` and `https` links.
- No backend, database, account or analytics. Proposing one is a decision for Wolf.
- Read provider data only through documented feeds. No scraping, no undocumented endpoints, no guessed prefill parameters.
- Community data keeps its own licence and attribution. Do not relicense it.

Reasons are in [Decisions](docs/DECISIONS.md). Provider facts are in [Providers](docs/providers.md); update that file with any adapter change.

## The name

The product is Foldfinch. Shared code keeps neutral names such as `compat-core`; the product name belongs in documentation, product targets and identity, not in the names of reusable packages. Bundle identifiers are fixed in [Decisions](docs/DECISIONS.md); do not invent others.

## Where things go

See the [project map](docs/PROJECT-MAP.md). Generated output and downloads go under the ignored `artifacts/`.
