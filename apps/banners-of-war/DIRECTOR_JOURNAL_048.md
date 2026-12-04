# Director Journal 048 — Terrain-aware Order Feedback

**Decision #051**  
**Base** `5eb446a5ccabdeaf782385d22f3fa759755fbed1`  
**Research branch** `research/terrain-order-feedback-20261204`  
**Disposition** ACCEPTED by the director in the verified scope.

A warm edge marks the affected parts of the selected regiment's direct march, for both draft and assigned routes. Existing route colours, dashes, destination marks and command panels remain in place. The strongest marked section gets a short cause caption.

The preview samples the intended centreline at intervals of at most 4 m and multiplies native terrain movement, mount surface and directional grade factors. It marks combined values below 0.60. The original simulation's terrain-delay flag still uses base terrain movement below 0.60. Shared surface and grade calculation is a mechanical extraction with arithmetic order preserved. The preview uses public terrain and the selected friendly regiment. It does not use either side's positions beyond that regiment's origin. The route colour conveys no estimated arrival time or guarantee about congestion, manoeuvres or opposition. Scope is a single selected direct March or Run. Navigation detours, conditional stages, pursuit and group movement are outside the preview.

| Matched Desktop route, 155 m ordered | Draft and assigned warning | Actual movement in one 30 s round |
| --- | --- | ---: |
| Open ground | None | 152.8 m |
| Ford | None | 128.5 m |
| Off-ford river | Wet ground and riverbed, caption “Русло · сильное замедление” | 62.1 m |

The controlled native-format fixture put three identical cavalry regiments at the route starts with an opposing army outside sight. All three orders were entered on the map through the normal UI. The same Alder Reach case was checked on Desktop Chromium 1440×900 and emulated touch landscape 844×390, DPR 1. Only the Desktop run committed the round, and none of the three regiments entered contact. The ford still reduced displacement relative to open ground. In the river route, the sampled progress between seconds 20 and 30 fell to approximately 9.3 m as the regiment entered the off-ford water. All 31 round frames from the baseline and refactored engine were identical. The browser final state matched the baseline, and removing the other regiments from preview input did not affect the forecast. Targeted existing tests passed 54/54.

Original art archive #15244108584 was verified by the launcher. Evidence includes 13 original PNGs, full native saves exported outside the Chromium profile, and the route and frame receipts. Archive `decision-051-terrain-order-evidence.zip`, SHA-256 `3aa4eb453ecfbeaddce2c4a62cc76bc5ef2ac4878aac20ff812e5686cf14830c`.

## Director acceptance

Decision #051 was accepted for the verified single-regiment direct route preview on Alder Reach. Its terrain evidence and limitations remain the acceptance boundary.
