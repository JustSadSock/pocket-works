# Sound Forge — portable research handoff
No production admission. Extract in a clean directory. Node 22, SoX 14.4.2, Python 3.13, NumPy 2.3.5 and SciPy 1.17.0. Verify archive-sha256.json and provenance.json first. Native source archives: original 15274402563, comparison 15281123113, acoustic 15274563928, consumer 15281227200. Retain exact archived masters and comparison externally; this package includes only the flute example and its dependencies, not all instruments or TimGM.
 
## Metal and organic
From acoustic/:
```sh
python engine/production_authoring.py metal metal-package reference-tail.json /tmp/metal-replay
python engine/production_authoring.py organic ujjayi-package ujjayi-custom.json /tmp/organic-replay
sha256sum /tmp/metal-replay/hybrid-master.wav reference-tail/hybrid-master.wav
sha256sum /tmp/organic-replay/gesture.wav ujjayi-authored/gesture.wav
```
The existing manifest v2 is included; optionally use the pinned Pocket Works checkout 626b44ec76e01edd24044b81788dd20ad5335d2d and its existing run_manifest.mjs on the organic output to reproduce the qualified rendered.wav. No new effects requested or approved. Metal CC BY 4.0 attribution travels with derivative; organic CC0 declaration, direction unknown.

## Music
`node music/validate.mjs` validates full plan and mixed-backend contract using only an in-memory synthetic fixture. `node music/replay-flute.mjs` reconstructs exact accepted *technical* excerpt flute in memory; optionally supply a new output path. This is byte-identical replay, not a new audition or full master. Full-score source availability in plan-report.json is a planning receipt, not actual full PCM evidence. The remaining sources are in immutable original/qualified archives. Backend choices and trim are null until director decision; selectBackends translates explicit per-track choices into existing renderer inputs, mixSelectedStems uses the existing hall and integer stem sums. SoundFont approximate expression is not equivalent to recorded release/reattack; research only. No auto authorization, no full rendering command.

## Runtime
`cd runtime && python -m http.server 8765 --bind 127.0.0.1`, open /consumer-example.html. Exact previously qualified Chromium example, rain and cabinet original source hashes, report included. No browser rerun required. Rain artistically accepted in stated ambience scope; cabinet technical research only. No device/game/production clearance.

## Rights
39/39 VSCO SHA256 and Git blob SHA1 verified against pinned archived upstream receipt, exact CC0 license text retained; no independent chain-of-title claim. TimGM not distributed. Technical correctness, reproducibility, art, rights, game context and production admission remain separate.
