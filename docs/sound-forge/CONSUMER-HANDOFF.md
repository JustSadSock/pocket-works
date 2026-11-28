# Sound Forge — research consumer handoff
All examples are research-only. A technically valid asset is not automatically cleared artistically, legally or in a game. Keep the existing CC0 catalog policy; do not put attributed smithy CC BY derivatives in it.

## 1. Metal
Download immutable [acoustic archive 15274563928](https://github.com/JustSadSock/pocket-works/actions/runs/46173551715/artifacts/15274563928), verify its archive-sha256.json. From extracted production-authoring:
```sh
python -I -c 'import sys,runpy;sys.path.insert(0,"engine");sys.argv=["engine/production_authoring.py",*sys.argv[1:]];runpy.run_path(sys.argv[0],run_name="__main__")' metal metal-package reference-tail.json my-metal
```
Use pinned Python 3.13/NumPy 2.3.5/SciPy 1.17.0, SoX, single-thread BLAS. Edit a copy of reference-tail.json (attack/crossfade frames, controls.duration, modalMix, noiseMix, tonalEnvelope, noiseEnvelope, microcontacts, outputGain). Keep source and attribution; output is integer master/stems/receipt, not runtime synthesis. Source CC BY 4.0, artistic verdict pending.

## 2. Organic
In the same extracted production-authoring folder:
```sh
python -I -c 'import sys,runpy;sys.path.insert(0,"engine");sys.argv=["engine/production_authoring.py",*sys.argv[1:]];runpy.run_path(sys.argv[0],run_name="__main__")' organic ujjayi-package ujjayi-custom.json my-organic
node /path/to/pocket-works/tools/audio-forge/run_manifest.mjs --manifest "$PWD/my-organic/manifest.json" --base "$PWD/my-organic"
```
Change flow/short-band curves, seed, duration and gains; generated gesture.wav is an offline dependency; direction unknown. The prior director verified both generated and manifest exports.

## 3. Music
The original score, performance, dependencies and pinned engine are in [Winter River 15274402563](https://github.com/JustSadSock/pocket-works/actions/runs/46173551756/artifacts/15274402563). Original performance rejected, composition accepted. Use excerpt-recipe.json from the new recovery artifact with `renderAuthoredTrack(zones, track, seconds, releaseBank)` exported by winter-recovery.mjs, or directly call existing renderRecordedPerformance. Track.notes specify start, duration, midi, articulation, connected, pressure curve, phraseId, optional expression and recorded release; track.phrases specify independent id, technique, start/end, curve. Note intervals must not overlap; a connected note must start exactly at previous end, same articulation. Reattack only for same-pitch connected notes in the same phrase. Qualified endings must match every chosen take and fit available gap. Backend is explicit per track: recorded morph/discrete; SoundFont control is research-only and not interchangeable with a CC0 delivery. Source dependency receipt and accepted composition must travel together. No blanket rights clearance.

## 4. Runtime
The prior [context archive 15274768049](https://github.com/JustSadSock/pocket-works/actions/runs/46173551715/artifacts/15274768049) contains rain.wav, cabinet.wav, exact hashes and original source manifests. Use rain (owner approved ambience) or cabinet (technical research, artistic gate open). Copy the existing shared/capabilities modules and consumer-example.html into an isolated HTTP-served folder with the verified files. Browser requires a user gesture to resume AudioContext. The example plays the real family event and loop using existing runtime; not a new engine or game integration. Prior fixed-phase runtime capture independently confirmed attenuation and approximate repeatability. Stop releases scene resources. No deployment approval.

## License boundary
VSCO source repository revision 28092772094b2d9f1148d84cea97f4545b8c687d: retained upstream LICENSE in VSCO-CC0-2809277.txt; verify individual source receipts, paths and hashes in the native archive. License declaration is not proof of every contributor's chain of title. TimGM source GPL-2/output clearance remains unresolved, no production authorization. No paid service.
