# Director Journal 045 — Planning Command Hierarchy

**Decision #048**  
**Base** `d85f327b51a346bb1142efdd5f25a65c92f980c7`  
**Research branch** `research/planning-command-hierarchy-20261204`  
**Disposition** ACCEPTED by the director.

In the original mobile landscape captures, the regiment toolbar clipped its labels, while the orders panel obscured the march instruction. The selected regiment was presented in one corner and its main orders in the center of the playfield. The planning HUD now uses one left-hand column for identity, strength, condition, and the four native orders. The current route command is highlighted, with its map instruction below the orders and an explicit cancel label. Formation, parameters, and detailed regiment state remain available through the secondary disclosure. With no selection, the tools at the left are limited to roster and group selection.

| Local Chromium, DPR 1 | Empty selection before → after | Round action panel height before → after |
| --- | ---: | ---: |
| Desktop 1440×900 | 194×133 → 132×54 px | 182 → 134 px |
| Emulated touch landscape 844×390 | 168×127 → 132×54 px | 230 → 134 px |

The local launcher used original Candidate Artifact #15244108584, SHA-256 `0ddcfdbf284976394f8100ba9485602356e087f1ea3e5b5271db00ddb4a84d04`. All six planning pairs use the same native Alder Reach save at 90 s, the same camera for each viewport, and matching authoritative state, regiment representation, and selection. Top-level planning panels do not intersect in the tested states. Primary targets have a minimum height of 44 CSS px, with reachable centers and no horizontal clipping. Native mouse and touch flows selected light cavalry regiment 4 on the field, primed and cancelled a march, recorded a route, exercised undo and redo, confirmed the orders, and returned to planning. Draft and final saves match for each viewport. The existing intent tests passed 9/9. No browser page errors were recorded.

The accepted #047 execution panel is pixel-identical in both paused-playback comparisons and measures 488×58 CSS px. The desktop execution image matches throughout. The landscape execution image differs in 328 pixels in the map region, with matching camera, authoritative frame, and saved state. The mobile result is from emulated Chromium touch. The expanded formation controls can be scrolled on the short viewport.

Evidence: `decision-048-planning-command-evidence.zip` contains 12 original planning PNGs, four original playback PNGs, four receipts, and per-file checksums. Archive SHA-256 `bbec880072d429094cacd66d6ad6d64c277467d7c06070d3f55e1107a2691c2e`.

## Director acceptance

Decision #048 was accepted. The planning and execution panels are frozen.

Mobile qualification covered Chromium touch emulation at 844×390, DPR 1. Real handsets and WebKit were outside that qualification.
