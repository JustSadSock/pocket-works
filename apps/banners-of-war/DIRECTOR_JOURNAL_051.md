# Director Journal 051 — Mobile Continuation Qualification

**Decision #054**  
**Base** `86bc39f39057e1fc16e50b1b43a1262d638c69f0`  
**Research branch** `research/mobile-continuation-qualification-20261205`

The native Decision #053 fixtures were loaded through Resume on Alder Reach. The browser was Chromium 140 at 844×390, DPR 1, with emulated touch. Continue, Stop and the ordinary return from playback used trusted touch events. The test used the existing battle worker and native save path.

| Scenario | Completed rounds | Saved history entries | Result |
| --- | ---: | ---: | --- |
| Quiet movement | 2 | 2 | Second round began automatically, then planning resumed. |
| Touch Stop | 1 | 1 | The player returned via the standard playback control. |
| Combat contact | 1 | 1 | Planning showed the contact notice. |
| Terrain delay | 1 | 1 | Planning showed the delay notice. |
| First-round save failure | 1 in memory | 0 new | The storage error remained visible and the second round never started. |

The failure harness threw one `QuotaExceededError` for the native battle save at 30 seconds. The existing save survived byte-for-byte and only one battle worker started. The other scenarios matched the native state, history, intermediate save and final save of manual play. Their save bytes also matched the desktop manual exports from #053.

On the base, after one round the continuation button pushed confirmation into the clipped bottom of the landscape action panel. Confirmation had 36.25 of its 44 CSS px available, with both lower test points blocked. The candidate places the two continuation buttons side by side when available in the compact landscape panel. Confirmation again has the full 44 px. Launch measures 81×47.92 CSS px and Stop measures 476×44 CSS px. The tested controls did not overlap, and contact, delay and storage notices fitted in the viewport without intersecting the action panel. The fix is confined to the planning layout when continuation is available.

**Disposition:** Qualified and frozen in the verified Mobile Landscape Chromium touch-emulation scope, alongside the accepted Desktop scope of #053. The continuation rules and round mechanics remain as accepted. The archive includes original before-and-after captures, full native saves outside the temporary profile, touch and worker observations, and byte comparisons.

Archive `decision-054-mobile-continuation-evidence.zip` contains 10 original PNGs and 27 native save exports, with receipts and checksums. SHA-256 `3009a5580ad0a94e97da4ec1424b80e5b83d62400102705745dc5898cafcce3e`.

## Director acceptance

Decision #054 is ACCEPTED in the verified Alder Reach Desktop Chromium and 844×390 Chromium touch-emulation scope. Decisions #051–054 and the command interface and quiet-round continuation are frozen. No claim is made for other devices or battle modes.
