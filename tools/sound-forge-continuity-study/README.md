# Continuity Recovery Prototype I

One isolated, research-only realization of the frozen Stage I brief in `docs/sound-forge/direction/continuity-study-v1.md`.

## Reused production mechanisms

- `global_author.score_plan()` for global pedal intervals and note-specific releases.
- `transfer.GuitarBank`, exact-pitch/string/technique assignments and same-string release-overlap rejection.
- Existing `transfer.ensemble()` as a narrow wrapper around the existing recorded-note renderer.
- Existing Manifest v2 operations and `sound-forge-composable/mix.mjs`.

No shared engine, source lock, accepted composition or game project is modified.

## Qualification

The dedicated workflow downloads the pinned practical piano archive, acquires the exact locked Meta Nylon Guitar source files, then disables network access for rendering and verification. It produces one master and two stems, performs one temporary byte-identical deterministic repeat, and publishes only the original master/stems plus score and receipts.

Run locally after preparing the two source directories:

```sh
python tools/sound-forge-transfer/transfer.py acquire \
  tools/sound-forge-transfer/source-lock.json RAW
python tools/sound-forge-continuity-study/qualify.py ARCHIVES RAW OUTPUT
```

`ARCHIVES/practical.zip` must match the existing practical archive SHA-256 in `tools/sound-forge-composable/source-lock.json`.
