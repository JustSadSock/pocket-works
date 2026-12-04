# Director Journal 046 — Order Route Readability

**Decision #049**  
**Base** `238c0e6e25a4d5bd7197184fbfa5617386e07bf9`  
**Research branch** `research/order-route-readability-20261204`  
**Disposition** ACCEPTED by the director.

At the start of the captured fourth round, three assigned orders converge on the same enemy regiment. The old gold dashes gave the routes similar visual weight. Selecting a regiment emphasized its arrowhead while leaving the route itself visually similar to the others.

The Alder Reach planning overlay now draws the full route of the selected regiment in brass and above the surrounding routes. Other assigned routes keep thin outlines and directional arrowheads. A route being drawn has ivory dashes and a hollow endpoint diamond, while the previously assigned route remains visible. The same brush is used in top-down and 60° views. Paths, target visibility and existing formation previews use the native drawing inputs. Exactly coincident segments still share the same screen coordinates, with the selected stroke taking precedence.

## Matched local evidence

The loopback launcher verified Candidate Artifact #15244108584. Desktop 1440×900 and emulated touch landscape 844×390 used Chromium 140, Playwright 1.55.0 and DPR 1. All captures use the same Alder Reach save at 90 s. The archive includes the three requested pairs per viewport plus a pair with one of the regiments at the shared target selected.

The before and after receipts match within each viewport, including camera, orders, authoritative battle state, representation and planning panel layout. Pixel changes were confined to the route region of the map. Native selections, mouse/touch route preparation, release to assign, undo, redo and switching to the 60° view passed. The draft left the save intact until release. The order and resulting save matched the base within each viewport after release. Chromium reported zero page errors. The existing intent and tactical camera tests passed 11/11. Mobile evidence is emulated touch.

Archive `decision-049-order-route-evidence.zip` contains 16 original PNGs, four receipts, pixel differences and checksums. SHA-256 `b9af26078f1a310d9f83649089a4e16449d64e79233a883855cf1d9a4f275a8b`.

## Director acceptance

The director accepted Decision #049 and froze the command interface. Decision #050 reviews the combined battle experience.
