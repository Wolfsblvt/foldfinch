# Development

## Meaning

How to set up, run and verify this repository, and what cannot be built yet. Today the repository holds only the portable JavaScript core, so setup is small. The iOS build route does not exist yet and this document says so plainly.

## Prerequisites

- [Node.js](https://nodejs.org/) 22 or newer.

That is all. The core has no dependencies, so there is no install step.

## Verify

From the repository root:

```sh
npm test
```

This runs every test under `packages/` and `design/` with Node's built-in test runner. Success ends with `fail 0`.

To run one package:

```sh
cd packages/compat-core
npm test
```

## Build the design direction

```sh
npm run design:build
```

This writes one self-contained HTML file to `artifacts/design-direction/index.html`: a clickable prototype of the proposed experience, drawn from the fixtures through the core. What it is and how to read it is in the [direction's own README](../design/direction/README.md).

## Check the adapters against live feeds

The tests use small specimens in `fixtures/`. To see how the adapters handle what providers publish right now, download the feeds into the ignored `artifacts/` folder and normalize them:

```sh
mkdir -p artifacts/research
curl -sS -o artifacts/research/worksonduo.json https://worksonduo.com/api/v1/apps.json
curl -sS -o artifacts/research/duokits.json https://duokits.com/apps.json
node -e "
import('./packages/compat-core/src/index.js').then(async (core) => {
  const { readFileSync } = await import('node:fs');
  for (const [file, normalize] of [['worksonduo', core.normalizeWorksOnDuo], ['duokits', core.normalizeDuoKits]]) {
    const snapshot = normalize(JSON.parse(readFileSync('artifacts/research/' + file + '.json', 'utf8')));
    console.log(file, snapshot.observations.length, 'observations,', snapshot.rejected.length, 'rejected, unrecognized:', snapshot.unrecognized);
  }
});
"
```

A healthy result has zero rejected records and an empty `unrecognized` list. Anything in `unrecognized` means a provider introduced a value the adapter has no mapping for: update the mapping and [providers](providers.md) together.

This makes two requests to community sites. Do it when you need it, not in a loop or in CI.

## Conventions

- Plain JavaScript modules with JSDoc types. No build step, no framework, no TypeScript toolchain.
- Tests use `node:test` and `node:assert`. Provider tests run against real specimens.
- Generated or downloaded files go under `artifacts/`, which Git ignores.
- Never commit signing material, provisioning profiles, device identifiers or credentials. The ignore rules cover the common file types; they are a net, not a licence to be careless.

## Not available yet

- **iOS build.** There is no Xcode project yet, and no build workflow in this repository.
- **Swift toolchain on the development machine.** Not installed.
- **CI.** None yet.
