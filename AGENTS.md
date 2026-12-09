# Repository instructions

## Meaning

Rules and commands that apply to this repository only: a community-powered compatibility companion for iPhone Duo, working name "DuoLens". It tells a coworker or agent what to run, what must never be committed, and which product rules are not open to local reinterpretation.

## Commands

| Purpose | Command |
| --- | --- |
| Verify everything | `npm test` from the repository root |
| Verify the core only | `npm test` in `packages/compat-core` |

Node.js 22 or newer. No install step: the core has no dependencies. There is nothing to run yet beyond the tests, and no iOS build route. Details in [Development](docs/DEVELOPMENT.md).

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

## The name is not final

"DuoLens" is a working name. Keep it out of identifiers, package names, bundle IDs and file paths, so the rename touches documentation only.

## Where things go

See the [project map](docs/PROJECT-MAP.md). Generated output and downloads go under the ignored `artifacts/`.
