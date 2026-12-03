# Director Journal 035 — Strategic Motion Recovery Diagnosis

## Scope and boundaries

- Branch: `research/alder-relief-browser-strip-budget-20261203`
- Pre-diagnostic baseline: `9c0b0ea81aade2203ab2d02d13345f86d6bfaa04`
- Accepted diagnostic snapshot: `39a9e0c6d25aa4f9c8a7cb69082227175d3d5623`
- Original baseline run: [#47018008874](https://github.com/JustSadSock/pocket-works/actions/runs/47018008874)
- Original Chromium artifact: #15676638661, SHA-256 `fc0e90560170ddca8f226dd8e22d352f4ccf8cd7fbd5812646f7e41924d3d1e9`
- Valid matched A/B/C run: [#47076064940](https://github.com/JustSadSock/pocket-works/actions/runs/47076064940)
- A/B/C artifact: #15704675561, SHA-256 `2a31cd6768e7876b48fa879e51b29c32f08652053bb7377823f9210a12abf165`
- Rejected composite experiment: [#47078002284](https://github.com/JustSadSock/pocket-works/actions/runs/47078002284)
- Composite artifact: #15703484925, SHA-256 `369f788bb5d32833960a865b9841d0f5c90c394511b2c63e5aadf92b26431ef5`

Director acceptance #034 applies only to the tested 35×17 CSS-pixel Chromium native-detail overlap-reuse scenario. It does not constitute full cross-browser qualification.

## Measurement method

The valid comparison used the same 1440×900 Chromium Desktop viewport, DPR 1, camera, geography, army/save state and 4-second motion duration. All variants reset to the same camera; camera delta and scale delta were zero. The existing sustainedMotion camera-handler path was reused: trusted pointerdown/up for Pan, with RAF-synchronized pointermove/wheel events dispatched through the existing DOM handlers. No direct camera-state mutation was used.

The first attempt used separate Playwright mouse/wheel calls. Those calls arrived at roughly 20 Hz and constrained the test input itself. Its FPS results were discarded as input-limited. The valid run instead reused the original RAF-synchronized sustainedMotion path.

The measurement distinguishes:
1. JavaScript composition paint-sequence FPS.
2. RAF callback interval P50/P95.
3. Canvas capture FPS from `captureStream(60)` and `requestVideoFrameCallback`, counting unique composition sequences.
4. App-reported CPU frame time and per-layer drawImage/source/destination pixel areas.

Canvas capture FPS is a compositor-throughput proxy, not a claim about physical monitor scanout.

## A/B/C results

| Variant | Pan app paint FPS | Pan canvas capture FPS | Zoom app paint FPS | Zoom canvas capture FPS |
|---|---:|---:|---:|---:|
| A — full Relief | 49.72 | 27.06 | 60.00 | 34.58 |
| B — vegetation disabled | 59.51 | 57.28 | 60.00 | 50.41 |
| C — miniatures disabled | 59.26 | 35.46 | 60.00 | 41.36 |

CPU frame mean:

| Variant | Pan | Zoom |
|---|---:|---:|
| A | 2.15 ms | 1.97 ms |
| B | 1.93 ms | 1.82 ms |
| C | 1.40 ms | 1.16 ms |

RAF P50/P95:
- A Pan 16.7/33.4 ms; Zoom 16.7/16.7 ms.
- B Pan and Zoom 16.7/16.7 ms.
- C Pan 16.7/16.8 ms; Zoom 16.7/16.8 ms.

The critical distinction: disabling vegetation reduced CPU mean by only 0.22 ms on Pan, but increased canvas capture from 27.06 to 57.28 FPS. This is not a JavaScript CPU bottleneck.

## Surface and draw workload

A full Relief frame composed approximately:
- 816 miniature sprites (816 drawImage calls), backed by 9 surfaces / 28.57 MB. Their source regions total about 2.30 million pixels, but their destination footprint is only about 2,182 pixels.
- 18–19 vegetation band blits per frame, backed by 20 surfaces / 12.66 MB / 3.165 million cached pixels. The visible blits cover about 1.843 million source pixels and 822,652 destination pixels; all 3,198 trees remain represented.
- 2 terrain blits, backed by 15.06 MB of cached surfaces.

A full Relief frame therefore issues about 837 drawImage calls. B removes only vegetation drawing and retains the 816 miniature draws and terrain; capture reaches 57.28/50.41 FPS. C removes miniatures but retains vegetation; capture reaches 35.46/41.36 FPS.

Conclusion: vegetation is the primary browser raster/compositing bottleneck; miniature drawing is secondary. Terrain composition CPU time is about 0.03 ms and is not implicated by this A/B/C comparison.

## Rejected architecture experiment

The minimal candidate combined all visible vegetation bands into one world-space canvas and replaced 18–19 per-frame vegetation blits with one.

Run #47078002284 confirmed that the composite was 1807×1353 (2,444,871 pixels). The resulting per-frame source/destination blit areas increased to about 2.404/1.072 million pixels, roughly 30% above the original band path. Cached vegetation surface memory increased from 12.66 MB to 22.44 MB.

| Variant | Pan canvas capture | Zoom canvas capture |
|---|---:|---:|
| A — coalesced full Relief | 25.25 FPS | 29.16 FPS |
| B — no vegetation | 58.47 FPS | 49.66 FPS |
| C — no miniatures | 34.35 FPS | 33.04 FPS |

Reducing drawImage call count did not solve the bottleneck; the larger rasterized area and memory footprint made the full-Relief result worse. This implementation was rejected and removed from the branch. The branch was reset to the pre-experiment diagnostic snapshot `39a9e0c6d25aa4f9c8a7cb69082227175d3d5623`.

## Decision and next candidate

No production optimization is accepted in this stage. The cause is localized to vegetation pixel-area raster/compositing, but the one attempted coalescing change failed focused performance verification. No further speculative edits were made.

The next candidate is a motion-local vegetation cache built from the existing bands:
- reuse exact native-pixel overlap during integer-aligned pans;
- repaint only exposed edge regions;
- retain a small scale-keyed cache for repeated zoom states;
- fall back to current bands for fractional, large or unsupported camera changes.

This should preserve every tree, source geometry, native density and painter order. Its expected benefit is reducing the repeated vegetation destination area during pans from roughly 0.82 million pixels toward the newly exposed edge area. Zoom reuse remains a hypothesis and requires its own evidence.

No targeted two-browser qualification was launched because no production correction was retained. No shader, geography, physics, vegetation population, miniature population, DPR, strip budget, Tactical/Close profile, PR #1355, `main`, merge or production activation was changed.

**Director status:** Strategic Motion Recovery remains open; cause localized, proposed correction not yet proven.
