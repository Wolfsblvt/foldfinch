# Contributing

## Meaning

How to contribute to this project, and the one permission it asks of contributors beyond the ordinary open-source baseline. The general guidance comes from the [shared contributing guide](https://github.com/Wolfsblvt/.github/blob/main/CONTRIBUTING.md); this file adds what is specific here and wins where the two differ.

Standing: the owner has accepted the rights section in principle. Its exact wording still gets a check against current app store terms before the first outside contribution is accepted. Outside contributions are not being accepted yet.

## Before you start

- Read [the vision](docs/VISION.md) and [the decisions](docs/DECISIONS.md). Some things are settled on purpose: no backend, no accounts, no score, no second reporting community.
- For anything larger than a fix, open an issue first so we can agree on the direction.
- Compatibility reports about apps do not belong here. Send them to the communities listed in the [README](README.md); this project only displays their data.

## Making a change

- Run `npm test` from the repository root. It must pass.
- A change to a provider adapter updates [docs/providers.md](docs/providers.md) in the same pull request and is tested against a real specimen in `fixtures/`.
- Never include signing material, credentials, device identifiers or private data.
- If generative AI shaped a substantial part of your change, say so in the pull request, along with what you reviewed and tested yourself.

## Rights in your contribution

This project is licensed under the AGPL-3.0 (or any later version) and distributed through app stores. Those two facts need one extra step, because app store terms place conditions on distribution that the AGPL alone does not let us accept on your behalf.

By submitting a contribution, you agree that:

1. **You may submit it.** It is your own work, or you have the right to contribute it.
2. **It is licensed under the repository licence.** You license your contribution to the project and everyone who receives it under the AGPL-3.0 or later, like any contribution to an AGPL project.
3. **It may be distributed through app stores.** You additionally permit the maintainer to distribute your contribution, as part of this project's official builds, through app stores and similar distribution platforms under the terms those platforms require.

You keep the copyright in your contribution. This is not a copyright assignment and not a general right to relicense your work. The source of every official build stays available under the AGPL-3.0.

If you do not agree, please do not submit contributions to this repository.

## Security

Do not report a vulnerability in a public issue. Use [private vulnerability reporting](https://github.com/Wolfsblvt/foldfinch/security/advisories/new) on GitHub.
