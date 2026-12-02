# Sound Forge — composition method reset

This is a separate, one-piece composition experiment. It does not modify or rerender The Farther Shore, Copper and Sunlight, The Olive Courtyard, At the Anvil, or any previously accepted or rejected master.

## Stage I

Read the frozen design at `docs/sound-forge/direction/a-light-in-the-window-v1.md`. It defines the hook, eight-bar form, harmony, pulse, and fixed instrument hierarchy before any notes are compiled.

## Stage II

`composition.json` is the authored score input. `qualify.py` reuses the existing piano/guitar compiler, pinned CC0 source banks, recorded-note renderer, and Manifest v2 mixer. It creates one 20.5-second master and two stems. The score is also exported as MusicXML and a readable note map.

The qualification repeats the same render, changes only the operation partition, checks exact integer stem reconstruction, source pins, actual string allocation, note attack probes, and WAV format. These are technical checks, not artistic acceptance.

## Run

```bash
python -m unittest discover -s tools/sound-forge-composition-reset -p 'test_*.py'
python tools/sound-forge-composition-reset/qualify.py ARCHIVE_DIR OUTPUT_DIR
```

`ARCHIVE_DIR` contains the same pinned `transfer.zip`, `living.zip`, and `showcase.zip` source archives used by the existing language qualification.

## Gates

- Exactly one original composition; no alternate versions.
- Human artistic review remains required.
- No game edits, merge, production activation, or production admission.
- No new sound engine, instrument bank, paid service, or microtiming study.
