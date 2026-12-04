# Director Journal 044 — Battle Execution UX

**Decision #047**  
**Base** `2a12468e06c308002d8cec1afba612f42381e5d2`  
**Research branch** `research/battle-execution-ux-20261204`  
**Disposition** ACCEPTED by the director.

## Execution interface

The Command HUD distinguishes calculation, live execution, pause, round completion and replay. While resolving the round, the controls show a compact calculation status. During playback, the native pause, speed, time slider and end action share a single row, with elapsed round time derived from the actual frame time and round endpoints. The end state points to planning or the result as appropriate. The time slider remains available when the round is complete so the player can scrub back.

The planning prompt, old computation message and undo/redo affordances are removed from the execution view. A selected regiment can still be inspected in the field. The panel uses the existing ivory, brass and dark field palette.

## Matched local Chromium evidence

The local launcher verified original Candidate archive #15244108584, SHA-256 `0ddcfdbf284976394f8100ba9485602356e087f1ea3e5b5271db00ddb4a84d04`. Both builds resumed the same game-authored Alder Reach pre-round save. Full-viewport PNG pairs compare calculation at 90 seconds, pause at 113 seconds and completion at 120 seconds. The camera, authority hashes, saved state and regiment representation match for every pair. The worker response was held briefly for the calculation screenshot, then the original worker ran normally.

| Viewport, DPR 1 | Execution panel before | Execution panel after | Area reduction |
| --- | ---: | ---: | ---: |
| Desktop 1440×900 | 236×212 px | 488×58 px | 43.4% |
| Mobile landscape 844×390 | 182×215 px | 488×58 px | 27.7% |

The four control centers were unobstructed and each hit box measured at least 44×44 CSS pixels. The local browser runs verified playback at 1×, pausing, direct pointer or touch scrub, resuming at 8×, automatic round completion, returning to planning, map pan and zoom, and native regiment selection. The returned round 5 save has the same SHA-256 on both builds and viewports, `70f4558b82ac1835cf27c2c65d5cfc023f58c5df21b65a18fdef23537f6ea98c`.

The evidence archive includes 12 original browser PNGs, four receipts and per-file checksums. Local Chromium desktop and emulated touch landscape were covered.

`decision-047-battle-execution-evidence.zip` SHA-256 `5b3324456875c6f4ba62533adf7c312ea9ec728699605d9e1f1bdffb056b5441`.

## Director acceptance

Decision #047 was accepted. Decision #048 preserves the accepted execution panel and uses the #047 commit as its planning baseline.
