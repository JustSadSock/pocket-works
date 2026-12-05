# Director Journal 056 — Mobile Tactical Annotation Readability

**Decision #059**\
**Base** `11874861354430d65b30435e26e6c9a2c8384549`\
**Research branch** `research/mobile-tactical-annotations-20261205`\
**Disposition** ACCEPTED — Mobile Landscape annotation readability.

The original #058 save at 90 seconds reproduced the mobile defect. With swords №2 selected, the existing selection hint covered the terrain caption and the right action panel hid its last words. At 844×390 the caption measured 245×21 CSS px. The intersections on initial selection were approximately 3,803 px² with the guide and 1,195 px² with the right panel.

In compact landscape planning on Alder Reach, the map hides the routine roster and idle guidance. The explicit instruction in the order controls and other map feedback stay available. The terrain caption uses the existing open space between the command rails. It is placed after the flag locations are known, using the actual panel, visible hint and flag bounds. The existing combat-state captions also avoid that occupied area. The route, terrain section and state and contact rules remain the same.

## Matched checks

| Case | Original UI | Candidate at 844×390 |
| --- | --- | --- |
| Select the regiment in congestion | Terrain warning overlaps guide and right panel | Terrain and congestion captions both clear |
| Review the route after a native pan | The same overlays clip the warning | Both captions clear |
| Draw a live route before lifting the pointer | Route prompt visible in the controls, with an ordinary flag overlapping the terrain caption | Prompt remains in place. Terrain and congestion captions clear of HUD, flags and each other |

Chromium 140, DPR 1, 844×390 touch emulation and 1440×900 desktop used the same native #058 checkpoint and the same input sequence within each viewport. The five sampled controls (regiment picker, move, confirm, clear and zoom) had visible hit areas at least 44×44 CSS px. The route committed and undid using native controls. The candidate and baseline recorded identical order geometry, camera states and simulation signatures. The underlying state and history matched the input save. Desktop before/after pairs are pixel-identical. Browser page errors were zero. No broad CI was run.

## Evidence

`decision-059-mobile-tactical-annotation-evidence.zip` contains three original mobile before/after PNG pairs, matched desktop control PNGs, the original checkpoint, and browser and pixel comparison receipts.

The Desktop draft retains the original overlap with one flag. The mobile placement rules are scoped to compact landscape.

Archive SHA-256 \`94d4450ed5cf67aa078c4a467cf8f48d3fdca18f1aefa18508b37cb3c806cf13\`.

## Director acceptance

Decision #059 is accepted. Decision #060 addresses the remaining Desktop draft overlap recorded above. The verified Mobile Landscape presentation is the comparison reference.
