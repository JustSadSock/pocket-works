# Genesis projected surface — research pass 1 (not release)

Base: PR #1495 HEAD 033dd77ceeceefb8352dd2c118b96a2f805d0333. Research branch only. Original art, geography, default renderer, release tests and thresholds unchanged. All switches require localhost, atlas-review=1, and an explicit camera-research mode.

## Stage A: one-factor diagnostics

- baseline: original behavior.
- no-install-finish: skip only the constructor's gl.finish. uploadMs is submission-only in this case (not completion time).
- no-viewport-query: replace the hot-path VIEWPORT query with the commanded rectangle. The experiment verifies the real GL viewport independently, outside each timed segment. Do not interpret commanded coordinates as an independent measurement.
- camera-unthrottle: admit changed Genesis camera poses between the normal 75 ms simulation-driven map updates. No change to simulation stepping, other maps, or unchanged-camera cadence. This is not the final camera/simulation separation.

Run both unit test modules from repository root:
```sh
node --test apps/crown-and-marches/atlas-camera-research.test.mjs apps/crown-and-marches/atlas-projected-tiles.test.mjs
```

Run the repository's original local QA server on port 4210 and generate or obtain the same frozen-exemplars.json used by atlas-camera-presentation-qa.mjs. Do not substitute a different DEM. Example from repository root:
```sh
GENESIS_ENGINE=chromium GENESIS_COMPOSITION=direct GENESIS_FACTOR=no-viewport-query node apps/crown-and-marches/atlas-camera-research-qa.mjs
GENESIS_ENGINE=webkit GENESIS_COMPOSITION=direct GENESIS_FACTOR=no-install-finish node apps/crown-and-marches/atlas-camera-research-qa.mjs
GENESIS_ENGINE=webkit GENESIS_COMPOSITION=copy GENESIS_FACTOR=camera-unthrottle GENESIS_WIDTH=844 GENESIS_HEIGHT=390 node apps/crown-and-marches/atlas-camera-research-qa.mjs
```
Optional GENESIS_DEM_FIXTURE points to the frozen DEM; PW_QA_OUTPUT_DIR controls output. Each run uses four fresh browser contexts (ABBA), identical seed/scene, 60 inputs each for warm pan, zoom crossing and simulation-running pan. Reports retain original paired presentation evidence, raw RAF intervals, p50/p95/p99/max and >=100ms counts, independent viewport checks, install and query telemetry. A factor without relevant events (e.g. no installations) cannot support a causal conclusion. RAF and frame receipts are not physical scanout. Report the original gate result; do not change the gate or claim release qualification from this harness.

## Stage B: first actual GPU tile prototype

atlas-projected-tiles.mjs creates color textures with a shared depth framebuffer, a two-pixel gutter and a bounded nominal memory budget. It calls the real BakedTerrainGL to rasterize each fixed-scale projected-world tile once. During the warmed test, drawing uses only a textured-quad shader and already prepared color textures. It fails closed for missing tiles, insufficient source coverage or unsafe depth clipping. It is not a full quadtree or a streaming/eviction implementation yet.

On the localhost atlas review page with camera-research=baseline, launch the original Atlas Lab from the frozen fixture, select a paused full-map settled scene (use the original camera QA scene setup), then in the browser console:
```js
await window.__atlasReview.projectedTileProbe({core:128})
await window.__atlasReview.projectedTileProbe({core:256})
await window.__atlasReview.projectedTileProbe({core:512})
```

Each probe uses a separate GL context, fixed scale, 60 small fractional pan poses, reference / cached / cached / reference. It records actual device identity, construction completed time, nominal cache bytes, per-frame tiles, RAF and CPU submission distributions. Pixel differences at two poses are measured outside timed loops. The FBO depth format, tile raster phase and resampling can change pixels; this is not a claim of raster equivalence. Coverage refusal at a regional edge is a result, not permission to remove the guard. Try the smaller tile size or a different full-map scene. The prototype intentionally does not render live overlays, expose hidden geography, replace exact receipts, install production tiles, or implement parent fallback. No performance claims yet.

## Evidence and next admission

Local Node tests: six test cases passed, including 3,000 projected viewport coverage poses. Earlier independent model: 15,000 projection checks and 3,200 tile resolution requests. Local native run blocked: repository checkout DNS unavailable; Chromium WebGL2 initialization unavailable. GPU paths and original app integration have not been run here. Run Stage A and B on an actual GPU before selecting a policy; then add coarse coverage, revision-isolated hierarchy, asynchronous tile admission and paired overlays only if the fixed-scale proof is favorable.

## Iteration 2 (2026-12-14): manual quality and hierarchical streaming

Genesis has two independently persisted selectors in the existing campaign menu. Image resolution: Original (unchanged legacy behavior), Economy (DPR cap 0.75), Balanced (1), High (1.5), Ultra (2), limited by native DPR. The old general graphics selector still controls the other canvases. Terrain detail: Full (original micro uniform 1), Balanced (0.5, skips near-field extra noise block), Economy (0, retains baked color). Water shader, contours, source material and terrain geometry are not removed or replaced. Surface and resident raster identity include the material setting; restoring Full restores the original shader path. No auto-device classification or automatic quality degradation yet. Defaults remain Original/Full. The menu is implemented on the research branch; native full campaign UI validation is pending.

ProjectedHierarchy pins a coarse covering set for a *finite, primed domain*. Higher levels overlay ready textures; they never clear the fallback. Resource accounting includes all color slots and per-level shared depth attachments, but not driver overhead or the original renderer. At most one unconfirmed tile is scheduled; its fence is polled with zero timeout. The real-terrain probe skips background submissions after frame intervals >=34 ms. All GPU work still shares a graphics queue; the bound does not guarantee latency. Visible tiles and roots are protected from eviction. Exhausted budgets, missing coverage and rejected identity fail safely. This is not yet global campaign coverage: only paused full-map Atlas review with the original active region is admitted. No partial-knowledge rendering, overlay integration, persistent cross-region texture pool, or camera production switch has been qualified.

### Reproduction and receipts

From repository root:
```sh
node --test apps/crown-and-marches/atlas-camera-research.test.mjs apps/crown-and-marches/atlas-projected-tiles.test.mjs apps/crown-and-marches/atlas-projected-hierarchy.test.mjs apps/crown-and-marches/atlas-genesis-quality.test.mjs
GENESIS_ENGINE=chromium node apps/crown-and-marches/atlas-projected-streaming-smoke-qa.mjs
GENESIS_ENGINE=chromium node apps/crown-and-marches/atlas-genesis-material-smoke-qa.mjs
# For a software-only diagnostic on Linux with a virtual display:
xvfb-run -a env GENESIS_HEADFUL=1 GENESIS_SWIFTSHADER=1 GENESIS_CHROMIUM_EXECUTABLE=/usr/bin/chromium node apps/crown-and-marches/atlas-projected-streaming-smoke-qa.mjs
```

Actual local receipt: 13/13 Node cases, including 3,000 original projection poses and 3,000 new hierarchical movement/zoom cases. Local test sources matched Git blob SHA. Headful Chromium under Xvfb + SwiftShader made a real WebGL2 context available after headless creation had failed. The isolated actual-WebGL streaming test used a synthetic linear surface: 4 x 98,304 pixels, no magenta holes, max color delta 0 at the anchor and 1/255 at the other poses. 16 root and 12 refined tiles, 25 nonblocking fence polls, 28 actual textures, 2,021,184 nominal bytes against 3,554,496 budget, no pending tile/failure and identity refusal passed. This is functional GPU API evidence, not a timing or Genesis visual qualification.

Actual material smoke used the real changed fragment shader (2,693 characters; SHA256 788ea165bcd0caa524f73eb90859fa68617de8728781ea74cc5096fb6153a56f); the previous shader differs only by the near-detail guard. 16 combinations of scale 8/16/64/125 and landscape 0/1/2/3 using synthetic textures, 262,144 compared pixels: Full versus prior shader 0 differing pixels; Balanced versus Full 96,416 differing pixels; Economy versus Full 191,717 differing pixels. Software raster only, no claim of settled Genesis visual parity across real devices.

Full-repo checkout is still DNS-blocked here; local browser HTTP navigation was blocked, so GPU smoke used in-memory modules on a blank page. Run the original local server and frozen DEM before the actual game qualification:
```sh
GENESIS_TASK=quality GENESIS_ENGINE=chromium node apps/crown-and-marches/atlas-genesis-stage-b-qa.mjs
GENESIS_TASK=quality GENESIS_ENGINE=webkit node apps/crown-and-marches/atlas-genesis-stage-b-qa.mjs
GENESIS_TASK=streaming GENESIS_ENGINE=chromium node apps/crown-and-marches/atlas-genesis-stage-b-qa.mjs
GENESIS_TASK=streaming GENESIS_ENGINE=webkit node apps/crown-and-marches/atlas-genesis-stage-b-qa.mjs
```
Quality runner changes real menu controls and inspects actual shader uniforms, framebuffer dimensions, camera/day/terrain identity, settings persistence and exact restored canvas hash. Streaming runner attempts three tile sizes and records each coverage refusal, real terrain timing and resource inventory. These runners are prepared but have not been executed against the actual game. Original strict camera/Geography QA remains unchanged and no native performance winner or release approval is claimed. Next admission: real frozen-fixture quality and streaming results, then global fog-safe root coverage, async source generation, coordinated overlay projection and final settled image.

## Iteration 3: opt-in measured quality and root coverage planning

The third selector (manual / automatic) is persisted separately. Manual remains the default, and its two preferences are preserved when Auto is enabled. Auto starts at original full detail with legacy high terrain DPR. Its five steps are original/full, high/balanced, balanced/balanced, balanced/economy and economy/economy. Ultra remains manual. No device identifiers, user-agent heuristics or remote analytics.

Samples are consecutive RAF intervals while the camera moves on a paused, foreground, settled Genesis map. Loading, battle, running simulation, open menus, renderer/region or knowledge changes, background tabs and experimental workloads interrupt the measurement. The 48-interval window is slow at p95 >36 ms, mean >34 ms or at least three >50 ms gaps. Two slow windows schedule one lower tier; four fast windows (p95 <20 ms, mean <18 ms, no stalls) schedule one higher tier. Commit only after 300 ms without a changed camera pose and a 5 s cooldown. These thresholds are experimental policy parameters, NOT modifications to original release gates. Short gestures may yield no adjustment. Actual render and full campaign timing are not yet qualified. Stable 30 Hz alone does not cause a downshift. Auto intentionally excludes simulation because of the existing 75 ms map-update cap and simulation CPU work.

New pure root planning calculates a bounded projected domain from public world bounds, viewport, minimum scale and an explicit conservative public elevation range. It reserves at most half of the nominal texture budget for coarse coverage by default. Roots outside the world are paper only. Source requests are scoped to the campaign, geography object, player faction, full-map flags, chart array and revision, art and projection/material settings. Late async jobs are rejected, at most one build at a time; restricted preparation must retain original masked source state and cannot use the revealed material cache. These are planning and identity guarantees, not a proof of hidden-terrain pixel equivalence or a deployed global GPU cache.

Local Node verification: 25/25 tests (13 previous + 7 auto + 5 root/scope), 3,000 new legal camera coverage cases across three world sizes and four viewport sizes. All four new test/module blobs verified against the local Git hashes. Native automatic UI runner and root preflight are prepared, not run against actual Genesis. Full checkout remains DNS-blocked.

Reproduce:
```sh
node --test apps/crown-and-marches/atlas-camera-research.test.mjs apps/crown-and-marches/atlas-projected-tiles.test.mjs apps/crown-and-marches/atlas-projected-hierarchy.test.mjs apps/crown-and-marches/atlas-genesis-quality.test.mjs apps/crown-and-marches/atlas-genesis-auto.test.mjs apps/crown-and-marches/atlas-projected-root-plan.test.mjs
GENESIS_ENGINE=chromium node apps/crown-and-marches/atlas-genesis-auto-qa.mjs
GENESIS_ENGINE=webkit node apps/crown-and-marches/atlas-genesis-auto-qa.mjs
```
The auto QA uses original frozen fixture and real controls, records motion and idle separately, verifies manual settings restoration, actual shader uniform and persistence. It does not demand a tier change on sufficiently fast hardware.

In paused localhost Atlas review (atlas-review=1&camera-research=baseline), after a settled restricted or full-map scene:
```js
await window.__atlasReview.projectedRootPreflight({core:256,maxBuilds:0})
await window.__atlasReview.projectedRootPreflight({core:128,maxBuilds:2})
```
First call plans only; second attempts up to two unique source footprints, capped at 400,000 samples by default, without installing any surface or modifying receipts. Over-cap footprints are reported, not generated. Restricted requests must return chartedFine. The fixed [-1,32] public Z bound is a conservative research assumption that must be validated against all supported world generators before production. This preflight is not a pixel-privacy test, does not prove complete GPU root coverage, and does not implement cross-region texture reuse. Next gate: native original fixture quality, streaming and restricted source receipts; then masked pixel metamorphic tests, source-chunk assembly and overlay/picking alignment before any production renderer switch.

## Iteration 4: native Stage B receipts and integrated regional pan preview

Native CI run 49301731637 (research SHA fcb84b1 plus isolated Ubuntu 24.04 QA workflow) completed 6/6 Chromium/WebKit quality, auto, streaming jobs. Raw artifact IDs: Chromium streaming 16757453766, WebKit streaming 16759408657, Chromium quality 16758107908, WebKit quality 16759253825, Chromium auto 16759692623, WebKit auto 16759009060. Both manual quality tests restored the original hash, both auto tests moved tier 4 to 3 to 2 after motion. At 256 px Chromium reference 15.00/15.25 FPS, stream 59.51/60.01; WebKit reference 39.20/39.96, stream 59.55/59.76. Stream p95 Chromium 16.7 ms; WebKit 20/19 ms. Both stream runs in each engine ended with 26 textures, no pending tile, 7,436,000 nominal bytes, 20 completed refinements; 78/118 non-root-target frames fully refined per run. 512 px refused coverage. 128 px was faster in WebKit but left a pending tile. These isolated real-terrain results exclude live overlays and do not qualify production, native iPhone or physical scanout. Chromium identifies SwiftShader; reported WebKit adapter identity is not proof of hardware.

New projected pan preview is explicitly localhost-only and direct-composition only, manually activated in paused Atlas Lab. It reuses only the current authorized baked source (restricted requires chartedFine); no cross-region or cross-knowledge cache. The preview keeps original LOD and fixed scale, primes a finite padded region, uses original overlay and picking projection, and publishes no exact receipt. It drops on changed scale/style/intent/knowledge/region, hidden surface, simulation or incompatible diagnostics. Exact original drawing resumes. Priming is synchronous and outside timed runs, so the experiment is not a shipping camera system. No global roots, mixed LOD, asynchronous camera region installs or partial-knowledge pixel noninterference proof yet.

New native QA: `GENESIS_ENGINE=chromium node apps/crown-and-marches/atlas-projected-pan-qa.mjs` (also webkit), original server and DEM as above. It measures paired ABBA pan segments with actual overlays, compares terrain/overlay/composition pixel differences outside timings, checks capital anchor/picking, exact terrain restoration, zoom fallback and full-to-restricted invalidation. Neither preview fidelity nor timing is claimed before native receipts. The original release gate is unchanged.

## Iteration 5: Stage C receipts and regional progressive zoom

CI 49314480235, artifacts 16765098108 (Chromium), 16769030943 (WebKit), completed both jobs. 844x390, DPR 1.5 terrain / 2 canvas, paused fixed-scale capital, organic architecture, actual overlays, ABBA (60 inputs each repeat). Raw results:
| Browser / knowledge | Reference mean FPS | Preview mean FPS | Worst repeat p95 (ref / preview, ms) | >=100 ms gaps (ref / preview) |
| --- | ---: | ---: | ---: | ---: |
| Chromium full | 13.92 | 57.78 | 94.6 / 23.8 | 3 / 0 |
| Chromium restricted | 17.70 | 59.48 | 66.3 / 21.1 | 0 / 0 |
| WebKit full | 23.27 | 30.69 | 54 / 40 | 2 / 0 |
| WebKit restricted | 26.81 | 29.24 | 46 / 50 | 0 / 1 |

All runs advanced 60/60 frames; anchor and picking deltas zero; exact terrain, overlay and final restoration hashes/pixels identical. Initial preview overlay differs by 20/1,316,640 pixels on full WebKit (zero otherwise); maximum terrain channel differences 50/65 Chromium and 51/78 WebKit, mean absolute per RGBA channel <0.101 across all scenes. Raster differences are not declared visually approved. Nine 256-pixel tiles, 2,568,800 nominal bytes. Priming (first admission) Chromium 6.1/3.8 ms, WebKit 158/25 ms (full/restricted). WebKit cold initial architecture phase 134/163 ms, not a warm per-frame attribution. WebKit fails original p95 33.3 ms requirement on both previews; no release admission.

Next experimental option: `projectedPan('begin',{core:256,zoom:true})` reuses an authorized regional source with two texture scales and one in-flight fenced refinement. It admits only 1.0–1.85x of base scale within original projected domain and unchanged source/knowledge/style/revision. Geometry LOD is pinned to original start LOD across texture scales, using a local-baseline-only explicit framebuffer draw option. Native exact LOD may differ during zoom; report those visual and picking deltas rather than mislabel preview as exact. Refinement runs in same GPU queue, so its cost is measured, not assumed free. Base priming still synchronous and excluded from motion metrics. Original renderer resumes on exit. Prior fixed-pan behavior remains default.

Stage D runner: `GENESIS_ENGINE=webkit node apps/crown-and-marches/atlas-projected-zoom-qa.mjs` (also chromium), existing original fixture/server. Measures paired ABBA pan and bounded zoom with all live layers for both knowledge states; phase profiles and cache hits, GPU refinement coverage, budget and exact restoration, lower-scale fallback. No artistic changes. This is an experimental path, not global camera integration, running simulation or physical device certification. Overlay optimization should follow measured warm phase profiles.

## Iteration 6: Stage D receipts and refinement pacing experiment

Native CI 49317642491 completed 2/2; artifacts 16767273039 (Chromium), 16769486901 (WebKit). Actual Stage D pan/zoom, full and restricted, 144 frames per variant / route, 844x390, paused local organic capital:
| Engine / knowledge / route | Reference FPS | Preview FPS | Worst repeat p95 ms, ref / preview | >=100ms gaps, ref / preview |
| --- | ---: | ---: | ---: | ---: |
| Chromium full pan | 10.13 | 56.07 | 130.2 / 26.7 | 79 / 1 |
| Chromium full zoom | 13.31 | 46.98 | 127 / 39.7 | 72 / 0 |
| Chromium restricted pan | 12.99 | 59.94 | 87.2 / 23.1 | 1 / 0 |
| Chromium restricted zoom | 13.90 | 47.22 | 129 / 40.7 | 59 / 0 |
| WebKit full pan | 24.60 | 30.96 | 54 / 41 | 0 / 1 |
| WebKit full zoom | 24.52 | 27.59 | 72 / 66 | 1 / 1 |
| WebKit restricted pan | 27.82 | 30.91 | 46 / 50 | 0 / 1 |
| WebKit restricted zoom | 25.42 | 30.03 | 70 / 47 | 2 / 0 |

All 12/12 fine tiles admitted for all four scene/engine pairs, 21 textures, 5,948,800 nominal bytes. All 144/144 motion frames advanced per route/variant. No page errors. Zero sampled capital anchor/pick error and zero final restoration differences. At 1.5x, preview-vs-exact overlays differed at 1829 pixels Chromium and 1931/1921 WebKit of 1,316,640; max per-channel 191/204, so visual approval is not established. During zoom, worst preview architecture phase p95 Chromium 14.3/16.5 ms, WebKit 6/4 ms; GPU submit 4.4/4.2 and 6/7 ms. These phases measure CPU submission, not actual GPU completion; large RAF-versus-map-time gap is not itself causal proof of compositor delay. WebKit remains below required smoothness and zoom fails 33.3 ms p95 on both engines.

New Stage E options are local and opt-in, independent: `policy:'idle'` starts no new refinement submission until camera pose is stable for 100 ms; pending fences still poll. This trades moving-image sharpness for potentially lower queue contention, so measure post-gesture refinement latency as well. `prune:true` drops a parent draw only when all four immediate child tiles are available in visible layers. The cache/protected inventory is unchanged; admission and exact fallback remain unchanged. The first nonempty layer clears the framebuffer, including if root draws were all removed. Original behavior remains default. Five pure policy tests passed locally on Git-hash-matched source and test, including 16 child-coverage subsets; real pixel parity and FPS are not yet known.

Stage E native runner `atlas-projected-pacing-qa.mjs` compares immediate control, idle and pruning, twice each in mirrored order, including all game layers and both knowledge states. Reports warm phase times, motion p95, submissions during motion, mean fine coverage, settle-to-full-resolution latency, fully refined pan, parent draws saved and same-pose pruning pixel deltas. No change to the original release gate, production renderer or artistic content.

## Iteration 7: Stage E pacing receipts and composition/DPR factorial

CI 49319084635, artifacts 16767928174 (Chromium) and 16769197993 (WebKit), both completed; 48 zoom frames per repeat, two repeats per policy, actual organic capital overlays, full/restricted. Mean FPS and worst repeat p95 (ms):
| Engine / knowledge | Immediate | Idle 100ms | Pruned immediate |
| --- | --- | --- | --- |
| Chromium full | 37.07 / 58.9 | 56.58 / 27.7 | 38.92 / 53.6 |
| Chromium restricted | 43.08 / 39.2 | 56.74 / 26.9 | 43.89 / 40.4 |
| WebKit full | 26.27 / 53 | 28.12 / 44 | 28.01 / 48 |
| WebKit restricted | 27.53 / 43 | 28.56 / 47 | 28.31 / 41 |

All motion frames advanced (48/48 in every repeat). Immediate and pruned average fine coverage 78%; 20 submissions during moving route, post-motion fine coverage reached in 8.2–32 ms. Idle made zero submissions during motion, zero fine target coverage while zooming, then settled in 429.5–562.9 ms Chromium and 443–541 ms WebKit. Thus idle is a candidate for meeting Chromium 33.3ms p95 but has a sharpness tradeoff; not a general WebKit fix. The original 55FPS Chromium/30FPS WebKit and p95 gates are not changed. Pruning skipped one parent per fully refined pan frame, and exact independently built pruned/unpruned terrain, overlay and final pixel buffers matched in all four scene/browser pairs (1,316,640 pixels each). Restoration also exact. No general visual acceptance or global admission from this experiment.

Stage F permits the existing projected preview under the original single-canvas copy composition as an opt-in local review alternative to direct composition. Copy hides the terrain canvas without destroying the active preview, draws it into the original map canvas before original overlays, and records transfer submission time. Sampling reports actual final canvas pixels in copy mode; separate overlay pixels are unavailable there and explicitly null. No production default changes. Compare direct/copy and original DPR cap 1.5/balanced cap 1.0, full terrain material in every case, idle + pruning candidate, paired original reference and preview, same original fixture, both knowledge states, two mirrored repeats. Test `atlas-projected-composition-qa.mjs` records zoom/fine pan RAF and phase times, frames advanced, restore exactness, fine settle latency, resource bounds, final pixel hashes and picking deltas. Cross-composition pixel equality not assumed. The old exact receipt rules are unchanged. This tests whether final composition and pixel workload explain the residual WebKit stalls; hardware Safari and global active campaign still unqualified. Next choose only measured candidates, then expand authorized-region/root coverage and simulation without changing approved art.

## Iteration 8: Stage F receipts and bounded global root experiment

Native CI 49320329943, artifacts 16772381167 (Chromium) and 16773360610 (WebKit), both completed. 32 case rows (2 engines × 2 knowledge states × 4 variants × 2 repeats); 48 frames per route, every frame advanced, no page errors. Mean zoom FPS / worst repeat p95 ms, actual original versus preview with idle + pruning:
| Engine / knowledge | Composition / DPR | Original | Preview |
| --- | --- | --- | --- |
| Chromium full | direct 1.5 | 8.51 / 159.8 | 58.09 / 25.1 |
| Chromium full | copy 1.5 | 8.90 / 139.6 | 46.98 / 32.4 |
| Chromium full | direct 1 | 18.70 / 68.4 | 60.03 / 23.1 |
| Chromium full | copy 1 | 17.84 / 67.7 | 56.03 / 26.8 |
| Chromium restricted | direct 1.5 | 10.11 / 121.8 | 59.97 / 24.8 |
| Chromium restricted | copy 1.5 | 9.52 / 122.8 | 48.28 / 30 |
| Chromium restricted | direct 1 | 20.38 / 70.7 | 58.92 / 24 |
| Chromium restricted | copy 1 | 19.16 / 63.9 | 58.41 / 25.9 |
| WebKit full | direct 1.5 | 26.48 / 57 | 32.04 / 51 |
| WebKit full | copy 1.5 | 24.97 / 53 | 35.16 / 38 |
| WebKit full | direct 1 | 33.57 / 39 | 38.34 / 32 |
| WebKit full | copy 1 | 32.64 / 38 | 36.09 / 50 |
| WebKit restricted | direct 1.5 | 29.98 / 59 | 36.56 / 38 |
| WebKit restricted | copy 1.5 | 28.01 / 49 | 36.51 / 39 |
| WebKit restricted | direct 1 | 36.22 / 36 | 40.23 / 34 |
| WebKit restricted | copy 1 | 36.10 / 36 | 37.26 / 46 |

Direct 1x WebKit refined pan mean 49.41/49.13 FPS, worst p95 28/26 ms; settles after zoom 227–253 ms. Direct 1.5x Chromium refined pan ~59.9 FPS, worst p95 17 ms, settles 427.8–446.9 ms. All 32 rows have zero sampled capital anchor/pick error and zero restoration pixel differences. Preview versus original at same final pose is not pixel identical (mean absolute RGBA channel difference 0.0567–0.1105; max 32–46). No visual sign-off. The 1x setting changes terrain raster resolution; never force it on a powerful device. Direct composition and full material quality are selected research candidates; use manual 1x WebKit / 1.5x Chromium for the next comparison only, not UA-based production defaults. Restricted WebKit zoom remains 0.7 ms beyond the original 33.3 ms p95 limit.

Stage G adds a separate bounded global coarse GPU probe. Public projected extent and domain from original root planner; implicit paper outside projected world, no texture for empty footprint. Choose a root scale with <=180k estimated source grid samples per tile, <=64 sources, <=3m cumulative grid samples, nominal tile memory <=half of 24MiB budget. These estimates are not a driver memory bound; per-source prepared bytes checked <=64MiB after preparation. Sequentially prepare real scoped sources (full detail2, restricted detail4, contour4), upload one source renderer, bake a root with fixed mesh LOD0, finish outside motion, dispose source renderer, retain only root textures. No global high-density geometry held by this probe. Public height range [-1,32] provisional, actual stats checked; source cap refuses rather than silently lowering detail. No cross-knowledge sharing. Outside-world paper is implicit; structural coverage checked against the full root inventory on every draw. Local original map, camera, receipts and art unchanged. Not production; synchronous build, fixed coarse LOD, no global refinement or overlays yet. New runner `atlas-projected-global-qa.mjs` verifies actual 90-frame cross-world route, memory accounting, source identity, four PNG poses per scope and exact unchanged original raster/receipt. Includes three new pure planning tests (3000 synthetic poses). Native tests pending. Need inspect images for seams/appearance before using global base, then integrate authorized source refinement and original overlays. No modification of existing QA gates or main/release.

## Iteration 9: global root receipts and bounded demand refinement

Stage G run 49322378058 passed both engines; artifacts Chromium 16773511823, WebKit 16774751005. Global 192x128 world, separate terrain-only canvas, 90 cross-world frames per scope:
| Engine / knowledge | Root textures | Nominal bytes | Build ms | FPS | p95 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Chromium full | 20 | 1428768 | 2123.6 | 60.004 | 16.7 |
| Chromium restricted | 20 | 1428768 | 1608.6 | 60.004 | 16.8 |
| WebKit full | 12 | 871200 | 932 | 61.856 | 17 |
| WebKit restricted | 12 | 871200 | 767 | 60.484 | 18 |

Four PNG poses per scope saved, inspected the higher-scale image for each engine/scope: continental relief visible, only the surveyed patch visible on restricted maps. No visual sign-off or pixel noninterference proof; coarse surface lacks live overlays. Original camera/receipt/raster remained exactly unchanged. Source stats did not report actual min/max in most cases; Stage H now scans actual mesh and water vertices to verify public bound, not nullable stats. Nominal root textures are not total process/GPU memory. All previous qualification limits stand.

Stage H extends the isolated global probe with optional `projectedRootPreflight({render:true,refine:true})`: keep roots resident while visiting capital, distant region, capital, then same capital warm. Plan canonical fine 256px tiles at original camera raster scale, original mesh LOD, detail8/contour8, source bounds independent of visit and include public projection interval and two-cell halo. One sequential scoped source and renderer at a time, caps 180k estimated source samples and 32MiB prepared bytes per fine tile, 24MiB combined nominal root/fine budget. Fine capacity deliberately constrained to largest tested view + 2 to exercise off-view LRU eviction; roots never evicted. No fine tile admitted before raster completion; base remains underneath until fine tiles available. Cold builds include synchronous upload/finish, explicitly not a seamless production scheduler. Tests cover coverage and scope and record per-visit source latency, cumulative coverage, nominal memory, snapshots and require exact same-pose regeneration and warm reuse. Three new pure unit cases and native runner `atlas-projected-global-demand-qa.mjs` pending. No campaign integration, simulation, hidden-data metamorphic verification or native device certification yet. No artwork or release-branch changes.

## Iteration 10: Stage H receipts and canonical source batching

CI 49324101441 passed both engines. Artifacts 16773803304 Chromium and 16773977958 WebKit; original reports inspected. Full-map / restricted four visits, real Genesis terrain only:
| Engine / knowledge | Capital cold ms | Remote cold ms | Capital rebuild ms | Warm ms | Nominal peak MiB |
| --- | ---: | ---: | ---: | ---: | ---: |
| Chromium full | 4955 | 3738.5 | 2662.3 | 16.2 | 8.20 |
| Chromium restricted | 2949.2 | 1862.2 | 1993.9 | 18.6 | 8.20 |
| WebKit full | 1392 | 1747 | 816 | 13 | 4.05 |
| WebKit restricted | 578 | 517 | 419 | 16 | 4.05 |

24/18/24/24 tile view counts in Chromium (26 slots, 32 evictions, 58 builds), 8/10/8/8 WebKit (12 slots, 12 evictions, 24 builds); exact pixel regeneration on revisits and warm reuse in all cases. Actual mesh/water heights stayed within public range. Base-only motion p95 16.8ms Chromium full, 16.7 restricted, 17ms WebKit full, 18 restricted (one 84ms gap). No claim of simultaneous refinement FPS or full game FPS. Cold per-tile preparation dominates region latency, so optimize source repetition before integrating live global layers.

Stage I candidate groups aligned 2x2 fine tile coordinates into one canonical source bounds with halo, including off-view group members in the source extent but only baking requested missing tiles. Group source is independent of requested subset and visitation order; cap 180k grid samples or fall back to canonical single tile. One authorized renderer at a time, same mesh LOD/material/detail/contour and texture budget, each batch finishes before admission. Existing single-source path remains default. Four pure tests for coverage, subset/order determinism, capped fallback and edge coordinates; native results pending. Four matched CI jobs (two engines × single or grouped), fresh browser context per job; record preparation counts, samples, time, exact repeat, source memory, PNGs. Grouped and single-source images are not presumed identical; compare actual images before candidate adoption. This is still isolated terrain-only, not the production scheduler, and batch synchronous upload/finish may increase individual stall length. No release gate or approved art changes.

## Iteration 11: batching receipts and actual campaign transition integration

CI 49325299996 passed 4/4. Artifacts 16774433552 (Chromium single), 16772454706 (Chromium grouped), 16773559007 (WebKit single), 16773414254 (WebKit grouped). Fresh contexts; full/restricted per job:
| Engine / scope | Source builds 1 / 2 | Source grid samples 1 / 2 | Source time ms 1 / 2 | Capital cold ms 1 / 2 |
| --- | ---: | ---: | ---: | ---: |
| Chromium full | 58 / 20 | 1032274 / 743468 | 14594 / 6259.8 | 6608.9 / 2893.8 |
| Chromium restricted | 58 / 20 | 1032274 / 743468 | 9132.8 / 3054.8 | 4154.1 / 1431 |
| WebKit full | 24 / 14 | 647064 / 895158 | 3997 / 5506 | 1423 / 2648 |
| WebKit restricted | 24 / 14 | 647064 / 895158 | 1470 / 1538 | 592 / 712 |

Direct comparison of all 16 paired fine PNGs: Chromium max channel delta 2, WebKit 5, mean absolute RGBA delta at most 0.000385/255. Exact same-method revisit maintained. Nominal peak texture memory unchanged; source peak increases for grouped batches. Retain both candidates; measured sample work and timing, not browser identity, should determine eventual adaptive batching. No automatic selector implemented yet.

Stage J adds explicit localhost baseline paused Atlas Lab globalTransition begin/status/end on the actual campaign GL context. Prime bounded roots with sequential authorized sources and scanned public height bounds, retain original live exact region while priming. During an out-of-region transition only, draw the already resident global coarse roots while original region preparation proceeds. Never publish exact receipt or mix stale regional geometry, suppress live overlays and pointer selection while coarse transition is displayed; restore original overlay/projection/selection when local original terrain is ready. Existing renderer, region scheduler, quality defaults and release gates unchanged. Root bank invalidates on intent, chart, state, style, context, composition, resize, simulation or incompatible diagnostic; no retained full-map cache after switching to restricted. This is a deliberate intermediate integration milestone, not a shipping fully detailed global renderer. Native QA exercises cold distant jumps, warm return, original exact raster restoration, scope invalidation, and saves actual transient roots; no claim of FPS or visual acceptance until receipts. Missing: progressive fine tiles and live overlays together on global route, nonblocking cold prep, active simulation, production qualification.

## Iteration 12: Stage J receipts and unified hybrid camera

CI 49327649833 passed both native jobs, artifacts 16776175683 Chromium and 16774823883 WebKit, report JSON inspected. Full/restricted:
| Engine / scope | Root prime ms | Cold first root ms | Cold settle including sample extraction ms | Root frames | Maximum RAF gap ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Chromium full | 1425.3 | 18.8 | 1602.1 | 55 | 48.8 |
| Chromium restricted | 872.6 | 7.3 | 929.8 | 18 | 55.7 |
| WebKit full | 895 | 44 | 1179 | 28 | 44 |
| WebKit restricted | 510 | 17 | 652 | 5 | 39 |

All exact revisit hashes and scope invalidation assertions pass; warm returns had no coarse frames. Stage J settle measurement included expensive sample extraction, so is an upper bound, not pure presentation latency; Stage K measures exact receipt before sampling. No claim that global motion with overlays or active simulation is qualified.

Stage K optional local `globalTransition('begin',{hybrid:true})`: retain the validated global root layer and idle-arm the existing regional zoom preview, with fixed source/knowledge admission, idle refinement and parent pruning. Camera pose gate is driven from actual RAF loop. No new synchronous regional priming during motion; after 180ms quiet restore exact original receipt and rearm only if necessary. Reuse bank if it still admits current region; keep root bank on distant jump; destroy both on incompatible state. Nominal combined root+regional tile budget 24MiB, not total GPU or process memory. Global coarse frames still suppress overlays and picking; this is not a finished global detailed renderer. Tests use same fixture, full/restricted, 60 local pan and 60 continuously varying zoom inputs each for original and hybrid, distant cold jump and return, exact original image hashes, automatic rearm/handoff, scope invalidation. Three pure gate tests and native QA pending. No main/release/approved art changes.

## Iteration 13: Stage K receipts and coarse live overlay continuity

CI 49329146589 passed both engines; artifacts 16777456011 Chromium and 16777765075 WebKit, JSON inspected. One paired 60-input run per local route and scope (not ABBA):
| Engine / scope / route | Original FPS | Hybrid FPS | Original / hybrid p95 ms |
| --- | ---: | ---: | ---: |
| Chromium full pan | 9.16 | 59.39 | 126.3 / 22.4 |
| Chromium full zoom | 9.00 | 58.66 | 146.6 / 22 |
| Chromium restricted pan | 12.91 | 59.47 | 87.7 / 22.5 |
| Chromium restricted zoom | 10.07 | 58.67 | 119.7 / 21.6 |
| WebKit full pan | 35.80 | 45.87 | 37 / 28 |
| WebKit full zoom | 33.26 | 37.48 | 37 / 31 |
| WebKit restricted pan | 41.18 | 47.73 | 29 / 25 |
| WebKit restricted zoom | 38.22 | 42.46 | 30 / 26 |

All 480 hybrid local inputs produced regional preview frames; zero >=100ms gaps, no coarse frames in local routes, exact capital restoration and scope invalidation passed. All eight local cases meet original FPS and p95 thresholds on these hosted configurations only. Exact handoff 181–199ms including intentional 180ms quiet gate. Cold global first frame 7.3/16.2ms Chromium full/restricted; 21/20ms WebKit; exact receipt 1003.8/219.5ms Chromium, 682/200ms WebKit; warm return 45.4–100.8ms Chromium, 38–83ms WebKit. No native iPhone, simulation or actual grand campaign certification.

Stage L optional `globalTransition('begin',{hybrid:true,overlays:true})`: retains copied LOD0 mesh vertex grids only from actual authorized root sources, bounded to 4MiB nominal vertex bytes (separate from 24MiB texture budget); exact-coordinate height cache capped at 32768 entries. Coarse projection chooses the source whose projected coordinate belongs to its own raster tile, records seam/absent-source fallbacks; water height and folds are not qualified. Uses original political frontier, marker/label and ordinary route/road pipeline; suppresses detailed architecture and district blocks during coarse transitions, retains disabled pointer picking and no exact receipts. Existing terrain-only transition default remains unchanged. Existing overlay visibility rules are reused; hidden-data metamorphic test still required. Test real distant city for full map and authorized remote if available for restricted; validates actual city marker records, finite projected positions, authorization, nonempty ink when markers present, source memory limit, PNG of actual composed frame, unchanged exact revisit and scope invalidation. Projection tests synthetic; native test pending. This is a coarse overlay continuity candidate, not exact alignment approval, not final full campaign rendering. No approved artwork or release branch edits.

## Iteration 14: Stage L receipts and running-simulation qualification

CI 49338500588 passed both engines; artifacts 16784411109 Chromium, 16781124954 WebKit. Original JSON reports directly inspected:
| Engine / scope | Cold first root ms | Cold settle incl. sample ms | Root frames | Max RAF gap ms | Root projection vertex bytes |
| --- | ---: | ---: | ---: | ---: | ---: |
| Chromium full | 14 | 2189.4 | 82 | 163.9 | 399060 |
| Chromium restricted | 8.5 | 797.8 | 12 | 60.1 | 411792 |
| WebKit full | 45 | 1264 | 23 | 106 | 419904 |
| WebKit restricted | 12 | 649 | 3 | 79 | 419904 |

Full-map destination cell 2509 visible in first coarse composed frame, with 2/1 rendered labels and 21903/3597 nontransparent overlay pixels (Chromium/WebKit); restricted destination had zero observed cities/labels and zero overlay ink. All first-frame projection samples had zero seam fallbacks; all original settled revisit hashes and scope invalidation checks passed. This is a marker/authorization and restoration receipt, not a global hidden-data metamorphic proof, exact coarse alignment proof, or resolution of cold stalls. Maximum cold gap remains >100ms on full map; sampled settle timings include image extraction.

Stage M explicitly opts into running Atlas Lab simulation via `globalTransition('begin',{hybrid:true,overlays:true,live:true})`, armed while paused. Preserve existing `atlas.fast` behavior and actual simulation scheduler; admit pinned regional mesh LOD during motion only for this opted-in hybrid. Use existing camera-change-only map cadence exception rather than changing simulation clock or forcing updates on stationary frames. Existing source/knowledge revision and context guards still invalidate caches; record any such fallback, do not suppress chart changes. All paused/default modes remain unchanged. QA `atlas-projected-live-simulation-qa.mjs` starts a fresh context for each full/restricted × 1x/8x × reference/hybrid case, uses actual HUD speed controls and 3s timed camera motion, records distinct rendered frames, RAF and map gaps, actual elapsed days and rate, observed chart revision changes, fallback and exact receipt after pausing. No requirement that every live case already pass performance thresholds; full 1x must exercise regional preview. No production campaign integration or release gate change. Results pending.

## Iteration 15: Stage M receipts and live legacy texture ablation

CI 49341206793 passed both jobs; actual reports 16788345144 Chromium and 16787930609 WebKit, 8 scenarios per engine, complete and no page errors.
| Engine / knowledge / speed | Original map FPS | Hybrid map FPS | Original / hybrid map p95 ms | Original / hybrid days per second |
| --- | ---: | ---: | ---: | ---: |
| Chromium full 1x | 11.59 | 52.79 | 106.1 / 33.3 | 4.64 / 4.32 |
| Chromium full 8x | 10.28 | 44.77 | 167.3 / 38.6 | 36.14 / 37.81 |
| Chromium restricted 1x | 11.98 | 54.54 | 96.8 / 28.5 | 4.33 / 4.32 |
| Chromium restricted 8x | 10.93 | 47.20 | 179.3 / 38 | 36.09 / 36.56 |
| WebKit full 1x | 12.30 | 21.06 | 103 / 67 | 4.32 / 4.28 |
| WebKit full 8x | 11.32 | 16.57 | 140 / 94 | 36.30 / 36.79 |
| WebKit restricted 1x | 12.22 | 23.04 | 121 / 57 | 4.29 / 4.28 |
| WebKit restricted 8x | 11.64 | 19.51 | 146 / 92 | 36.58 / 36.38 |

843/843 hybrid inputs advanced actual regional frames (600 Chromium, 243 WebKit). No global transitions or chart revision changes in these local routes; cache retained, exact settled receipts all passed. All running cases below original FPS floors; 8x Chromium and all WebKit cases additionally miss map p95 gate. WebKit RAF rate declines from original 38.90/21.65 full and 43.28/34.92 restricted to map FPS listed above (every RAF advanced in hybrid), demonstrating increased presentation workload despite better actual map update rate. No systematic simulation throughput penalty in these short single repeats; no actual chart invalidation exercise. Do not treat repeated last-step samples as per-step timing.

Stage N explicit local live hybrid option lazyTexture:true: defer the old Canvas atlas texture until after GPU coverage decision; skip entirely only when original/preview GPU surface really painted, otherwise regenerate normal fallback in the same frame. No change to current overlays, material settings, simulation clock or cadence. Original eager path retained as control. Capture map phase profiles on distinct frames and actual per-loop CPU simulation, UI and map phase durations, and number of days advanced. Both variants use identical absolute time-based pan/zoom trajectory over 3s, 1x/8x, full/restricted, fresh contexts. Compare texture skips, frame rates, p95, phase distributions and simulation throughput. A new route avoids the prior per-frame input displacement discrepancy. No claim of improved FPS or pixel equivalence until native results; exact receipt after pause required. Cold transition stalls and real grand campaign/physical device validation still open. No release gate changes.

## Iteration 16: Stage N receipts and moving overlay resolution ablation

CI 49348405982 passed both engines, actual reports 16789099700 Chromium and 16789865865 WebKit inspected; eight scenarios per engine, complete, no page errors. Same absolute time-based route for eager and lazy texture:
| Engine / knowledge / speed | Eager map FPS | Lazy map FPS | Eager / lazy map p95 ms | Eager / lazy days per second |
| --- | ---: | ---: | ---: | ---: |
| Chromium full 1x | 58.64 | 59.19 | 24.1 / 21.7 | 4.33 / 4.32 |
| Chromium full 8x | 55.33 | 56.09 | 34.8 / 27.1 | 36.66 / 36.51 |
| Chromium restricted 1x | 59.14 | 59.09 | 23.1 / 22.6 | 4.32 / 4.32 |
| Chromium restricted 8x | 55.27 | 56.13 | 28.8 / 25.6 | 36.62 / 36.54 |
| WebKit full 1x | 37.72 | 40.42 | 38 / 33 | 4.30 / 4.31 |
| WebKit full 8x | 29.53 | 34.24 | 50 / 41 | 36.16 / 36.24 |
| WebKit restricted 1x | 40.48 | 40.95 | 34 / 32 | 4.31 / 4.33 |
| WebKit restricted 8x | 36.15 | 36.84 | 39 / 36 | 36.15 / 36.51 |

Lazy texture skipped on all 1153 measured map frames (694 Chromium, 459 WebKit); no chart changes or cache loss. WebKit full 8x map CPU p95 21 -> 11ms; texture p95 9 -> 0ms. Chromium full 8x map p95 13.3 -> 8.5ms, texture p95 4.2 -> 0ms. All eight lazy cases meet FPS floor, six meet map p95; WebKit 8x remains 36–41ms versus 33.3ms. These are single short matched Atlas Lab runs; frame phase samples are CPU timings, not GPU completion or compositor attribution. No direct comparison against Stage M numbers because trajectory changed. No simulation slowdown evident in paired throughput, not a deterministic simulation equivalence proof. Paused exact receipts passed.

Stage O optional `globalTransition('begin',{hybrid:true,overlays:true,live:true,lazyTexture:true,overlayCap:1.5})` (or 1, or null original). Limit only the separate 2D overlay canvas raster while the explicitly opted-in live hybrid camera is moving. Terrain raster dimensions, CSS layout, material quality, simulation and projection unchanged. Restore original DPR when the camera settles or simulation pauses; force redraw on quiet handoff. Separate experimental resolution setting, not a production default. QA `atlas-projected-live-overlay-dpr-qa.mjs`: six fresh 8x scenarios per browser (full/restricted × original, 1.5, 1) with same timed route, actual overlay sizes, unchanged terrain sizes, actual map/RAF timings and day throughput, motion PNG captured outside timing, then original DPR and exact settled image compared with hybrid disabled at same paused pose. Visual tradeoff and allocation/handoff costs must be reviewed before adoption. Native receipts pending. Main and release untouched.

## Iteration 17: Stage O receipts and bounded simulation batching

CI 49352119954 passed both engines; artifacts 16791526645 Chromium and 16789888656 WebKit. Both complete, zero page errors; 12 cases, actual motion raster dimensions, original terrain dimensions and exact settled pixel restoration verified.
| Engine / knowledge | Original overlay FPS / p95 ms | 1.5x FPS / p95 ms | 1x FPS / p95 ms |
| --- | ---: | ---: | ---: |
| Chromium full | 54.10 / 29.8 | 55.93 / 29.2 | 56.53 / 30.5 |
| Chromium restricted | 55.74 / 25 | 55.85 / 24.5 | 56.88 / 23.1 |
| WebKit full | 30.21 / 51 | 32.74 / 46 | 35.29 / 40 |
| WebKit restricted | 32.67 / 43 | 35.03 / 38 | 37.72 / 39 |

All cases restore original overlay dimensions and exact paused pixels after disabling hybrid. WebKit motion raster cap improves FPS but does not achieve p95 target, and no artistic approval of lower-resolution motion is inferred from exact settled restoration. Preserve native overlay resolution by default. All variants 36.07–36.62 game days/s; single short samples, no deterministic throughput equivalence proof. WebKit full 8x simulation active CPU p95 11–14 ms and map CPU p95 10–15 ms across variants; no attribution of remaining RAF gap to compositor alone.

Stage P explicit local hybrid stepCap 2 or 3, versus original 12 with existing 9ms loop budget unchanged. Applies only during motion in opted-in live hybrid; untouched original overlay and terrain resolution, same lazy legacy path. Carries unprocessed simulation debt in existing accumulator, does not alter step() or interval. Original accumulator clamp still applies; record clamped debt and outstanding debt to detect possible lost time or backlog instead of treating an FPS improvement as a success. Six-second absolute-time camera route, full/restricted × three caps, both engines; record per-frame batches, map p95, actual days/s, clamped debt and exact receipt after pause. This is a comparative experiment, not a production default. No approval of a cap that materially slows simulation. Cold global stalls, actual grand campaign, dynamic chart-change noninterference and physical device qualification still open. Main/release unchanged.

## Iteration 18: Stage P receipts and actual Grand Campaign qualification

CI 49354094543 passed both engines; reports 16789809453 Chromium and 16790174278 WebKit downloaded and directly inspected. All 12 cases complete, zero page errors. At 8x and original overlay resolution:
| Engine / knowledge | Original batch FPS / p95 ms | 3-step cap FPS / p95 ms | 2-step cap FPS / p95 ms |
| --- | ---: | ---: | ---: |
| Chromium full | 52.99 / 29 | 56.82 / 26 | 56.81 / 26.4 |
| Chromium restricted | 57.14 / 26.9 | 56.76 / 23.5 | 57.01 / 24.5 |
| WebKit full | 37.25 / 37 | 37.32 / 37 | 37.42 / 37 |
| WebKit restricted | 39.40 / 33 | 38.83 / 35 | 39.20 / 36 |

36.24–36.57 actual game days/s across cases; zero clamped accumulator debt in every run. Maximum outstanding accumulator 0.496 simulation seconds (WebKit full cap2), settled final 0.060. Single six-second samples; no throughput equivalence claim. Cap3 removed the three >=100ms Chromium full gaps in this run, but restricted Chromium still three for all variants; WebKit full cap2/cap3 zero versus one control, restricted one each. Keep existing simulation scheduler and original overlay resolution by default: no consistent WebKit p95 improvement. Retain optional experiments, not shipping settings.

Stage Q explicitly permits the hybrid candidate only in real Genesis Grand Campaign with localhost + atlas-review=1 + camera-research=baseline + grand-camera-review=1. Existing normal campaign behavior unchanged. Scope remains restricted to authorized chart, geography, faction and exact source revision. Enable campaign profiling only on explicit local review; permit regional preview and lazy legacy texture with same guarded scope. No changes to simulation scheduler, quality defaults, approved landscape or existing campaign QA. Native runner atlas-projected-grand-camera-qa.mjs creates the actual campaign through Genesis menu, checks non-sandbox mapVersion 3, genuine restricted chart and approved unified full-raster landscape, compares reference and hybrid at 1x/8x in fresh contexts, same absolute camera path for six seconds. Uses actual HUD speed controls and existing auto-pause preferences via UI when available (records actual configuration and any interruption). Captures actual day rate, frame advances, p95, scope invalidation and chart changes; records exact settled image comparison after original renderer restored and tests a real capital click if unobstructed, otherwise explicitly records occlusion. All performance outcomes pending. Actual campaign chart changes may invalidate cache; no unsafe reuse or automatic full-map override. Cold/global route, dynamic chart-change noninterference and physical device verification remain separate release blockers. No main or release modifications.

## Iteration 19: Stage Q native Grand Campaign receipts and physical query memo

CI 49359065149 attempt 1 Chromium passed, WebKit cancelled during Playwright install; re-ran only cancelled job, attempt 2 both successful. Downloaded exact report artifacts 16793197713 Chromium and 16796735946 WebKit; all eight cases completed, zero page errors, genuine restricted non-sandbox campaign, approved unified full-raster landscape, actual HUD speeds. No chart changes or cache loss/interruption during measured local routes.
| Engine / speed | Original map FPS | Hybrid map FPS | Original / hybrid map p95 ms | Original / hybrid days/s | Hybrid architecture CPU p95 ms | Hybrid terrain CPU p95 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Chromium 1x | 5.10 | 22.22 | 307.8 / 61.6 | 3.29 / 4.48 | 42.8 | 0.7 |
| Chromium 8x | 4.42 | 12.09 | 356.7 / 192.5 | 23.71 / 33.82 | 159.5 | 0.9 |
| WebKit 1x | 11.99 | 19.76 | 109 / 64 | 4.50 / 4.48 | 28 | 4 |
| WebKit 8x | 9.62 | 12.60 | 177 / 149 | 35.16 / 36.16 | 110 | 5 |

All eight exact settled image comparisons zero changed pixels out of 1,316,640 and native capital pointer selection passed. None of four hybrid campaign cases meet original map performance targets. Actual simulation throughput improved in Chromium but not yet target 8x. The terrain work is no longer dominant in these traces: architecture phase includes roads, field parcels, forests, settlement planning, foundations, building sprites and compositing; not a proof that individual building sprites are bottleneck. Distinguish map CPU phase timings from actual GPU completion. Preserve approved artwork and correct observed ownership.

Stage R explicitly enables physicalMemo only with the local grand camera hybrid option. Persistent exact-coordinate physical sample and nearest authorized river distance cache, max 48,000 entries plus a complete one-byte-per-cell authorization/freshness mask. WeakMap state/map identity; clear on geography, faction, chart revision, full-map or any eligibility mask change. Retain existing per-draw rounded memo order/behavior; cache only raw exact-coordinate computations on authorized data, not projected pixels, town plans, road or building state. No changes to existing geometry decisions, resolution, simulation or art. Clear on normal invalidation/uncached draw and separate phase cache identity. Two pure tests cover bounds, exact-coordinate keys, visibility/freshness/faction/geography invalidation. Matched Grand Campaign QA uses same hybrid options, actual restricted 1x/8x simulation, control versus memo, fresh contexts, same timed route, records hits, misses, scope cost, architecture phase, actual map FPS and game days; require zero changed settled pixels after original renderer restoration and real pointer test. No dynamic chart metamorphic integration proof yet; do not claim that memo addresses all costly settlement work. Native results pending. Main, release candidate and original performance thresholds untouched.

## Iteration 20: Stage R receipts and exact obstacle broad-phase

CI 49366144897 passed both engines. Downloaded and parsed actual reports 16798600988 Chromium and 16798122416 WebKit. Eight cases complete, zero page errors; all exact settled comparisons 0/1,316,640 changed pixels, native capital picks pass; no chart changes/cache loss.
| Engine / speed | Control / memo map FPS | Control / memo map p95 ms | Control / memo architecture CPU p95 ms | Control / memo days/s |
| --- | ---: | ---: | ---: | ---: |
| Chromium 1x | 31.80 / 39.83 | 44.2 / 36 | 30.8 / 26.2 | 4.50 / 4.48 |
| Chromium 8x | 21.76 / 21.84 | 102.6 / 135.6 | 91.8 / 123 | 36.05 / 31.30 |
| WebKit 1x | 19.88 / 22.86 | 63 / 56 | 26 / 22 | 4.47 / 4.47 |
| WebKit 8x | 12.88 / 10.70 | 139 / 146 | 101 / 110 | 36.00 / 28.48 |

At 1x both retain 6084 entries, 99.55%/99.22% cumulative hit rate. At 8x both reach 48000 entry cap, 148921/130896 misses; maximum RAF gaps 506.4/1142ms. Scope mask CPU p95 0.7/1ms, no resets beyond initial. High-speed performance/throughput regressions outweigh benefit. Cache saturation correlates with long gaps, but allocation/eviction/GC causality not isolated; leave persistent physical memo disabled. Do not compare independently sampled Stage Q control numbers as paired gains.

Stage S replaces repeated complete town obstacle scans with per-draw world-space uniform bins, only for explicitly enabled local Grand Campaign hybrid obstacleIndex:true; no physicalMemo. Index only already-selected town plans and current domestic yards. Circle/segment bounding boxes form conservative broad phase, exact existing Math.hypot/segmentDistance strict predicate remains narrow phase. Rebuild each draw; no stale dynamic geometry retained. Same order of yard admission, all original visibility checks, same field/tree/road/building visual decisions, same terrain/overlay resolution and simulation scheduler. Synthetic tests compare 24000 indexed queries against complete scans with deterministic random input and boundary/degenerate/dynamic cases. Native matched campaign test at 1x/8x records actual query/test counts, layout/ground/draw/cache phase samples, map performance and game days, rejects settlement fallback errors, exact settled pixel mismatch or failed native selection. No claim of success before receipts; possible bottleneck in town layout or environmental field/forest queries remains. Main/release unchanged.

## Iteration 21: Stage S receipts and semantic town-plan invalidation

CI 49367599556 both jobs passed; artifacts 16797402683 Chromium and 16796533430 WebKit downloaded and parsed. All eight cases complete, zero page errors, zero settled changed pixels out of 1,316,640 per case and all native capital picks passed. No chart changes or cache loss.
| Engine / speed | Control / indexed FPS | Control / indexed map p95 ms | Control / indexed architecture CPU p95 ms | Control / indexed ground p95 ms | Control / indexed town-layout p95 ms | Control / indexed days/s |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Chromium 1x | 22.22 / 26.13 | 65.6 / 52.6 | 44.2 / 36.3 | 24.8 / 19.6 | 0 / 0 | 4.477 / 4.493 |
| Chromium 8x | 16.01 / 16.00 | 138.3 / 136 | 124.9 / 120.2 | 78.8 / 68.1 | 85.4 / 92 | 36.804 / 35.959 |
| WebKit 1x | 22.38 / 22.56 | 59 / 57 | 24 / 23 | 17 / 14 | 0 / 0 | 4.476 / 4.479 |
| WebKit 8x | 13.27 / 14.43 | 133 / 130 | 96 / 97 | 75 / 64 | 71 / 65 | 35.655 / 36.563 |

Indexed queries/tests respectively Chromium 1x 448661/1166510, 8x 508478/720710; WebKit 1x 388683/1010480, 8x 478332/653840. Typical 98 items and 129 bin references. Index reduces some ground costs, but no material elimination of stalls. Leave opt-in, not a default. Planning spikes at 8x are real despite median layout 0 and no chart revision changes; independent ground costs also remain high. Timings overlap (drawMs includes groundMs, architecture includes layout); do not sum them. One town, 40 buildings typical, up to 263 trees and 19–20 fields. Independent runs have different end-day trajectories; not deterministic comparison of exact intermediate states.

Stage T isolates semanticTownCache:true (obstacleIndex and physicalMemo off) for actual restricted local Genesis Grand Campaign. Shared urbanPlanParameters computes the original planner's derived roles/class/radius/target/industry/capacity/church and style inputs; no changed population quantization or layout formulas. New exact semantic key includes actual planner inputs, city identity/location, fort/port, selected style, four actual road approaches. Reuse only within same state/map/geography, faction, full/restricted status, chart revision and full known/fresh authorization mask. Bounded LRU 96 entries, cleared on scope change or existing invalidation. Metadata and population changes that leave every geometric parameter unchanged no longer invalidate the plan; real parameter changes still synchronously rebuild. The legacy raster content key remains unchanged. Shared formula refactor affects the existing planner, so parity is a required gate, not assumed. Three unit tests cover equivalent inputs/identical deterministic plans, meaningful changes and scope/cache limits. Matched 1x/8x control versus semantic cache test records actual plan hits/misses, scope resets, phase times, FPS/p95, day throughput and settled pixel equality/native selection. Results pending; does not yet move genuinely changed plan generation off the animation frame, nor address remaining field/vegetation work. Main, release and existing gates untouched.

## Iteration 22: Stage T receipts and mutation-driven regional architecture raster

CI 49369117083 passed both engines. Inspected actual reports 16796379422 Chromium and 16796888650 WebKit: eight complete cases, zero page errors, all exact settled comparisons zero changed pixels out of 1,316,640, all native capital picks passed.
| Engine / speed | Legacy / semantic map FPS | Legacy / semantic p95 ms | Legacy / semantic plan misses during motion | Legacy / semantic layout p95 ms | Legacy / semantic architecture CPU p95 ms | Legacy / semantic days/s |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Chromium 1x | 27.13 / 27.19 | 50.1 / 49.6 | 0 / 0 | 0 / 0 | 32.8 / 34.5 | 4.49 / 4.64 |
| Chromium 8x | 16.81 / 20.19 | 129.2 / 101.8 | 9 / 0 | 81.6 / 0 | 109.5 / 85.8 | 35.92 / 35.79 |
| WebKit 1x | 19.82 / 19.76 | 65 / 59 | 0 / 0 | 0 / 0 | 26 / 27 | 4.50 / 4.48 |
| WebKit 8x | 12.42 / 14.66 | 144 / 120 | 9 / 0 | 70 / 0 | 112 / 84 | 35.42 / 36.32 |

One semantic plan initial generation per case, no subsequent misses or scope resets in these routes; scope CPU p95 0.6–1 ms. Real plan generation spikes eliminated, but ground/raster work remains. User explicitly requested a change in architecture: persist baked settlement visuals, camera only composites, update from actual visual mutations, and ultimately tile-local background rebakes instead of per-frame regeneration. Stage U tests that principle rather than another isolated per-object micro-optimization.

Optional local Grand Campaign `regionalHumanBake:true`, semantic town cache on for both control and baked. One retained padded transparent projected regional Canvas page (24 MiB nominal RGBA cap), baked with original human geography renderer and the same authorized terrain/LOD. Scene-space translation/scale of the raster during admitted regional preview frames; no geometry generation on cache hits. Original exact renderer still owns settled frames, exact receipts, and unsupported scopes. Raster movement is an approximation: zoom scales the raster including scale-dependent detail/fades; no claim of exact motion pixels. Bakes occur on prime, content/permission change or coverage miss, synchronously in this prototype; no worker or GPU-native atlas/tile hierarchy yet. No production setting changes.

Simulation-day batch completion and normal changed() command boundary signal a coalesced potential mutation epoch. On a signaled event, compare actual regional visual signature (semantic plan parameters, road/bridge/district/field development bands, authorized city set) and conservative complete known/fresh/infrastructure eligibility mask; rebuild only if changed, never reuse invalidated raster. Also guard day, chart/knowledge/intent, state, geography/terrain identity, projection/LOD and coverage. Camera pose is not a mutation event. Authorization loss immediately discards old raster; no stale-info display or full-map access. This is an event-driven validation boundary prototype, not a complete individual building-event bus. No cross-scope pixel noninterference proof until separate tests; mask conservatism can over-invalidate.

Tests: pure mutation epoch/content/visibility changes and projection placement/coverage. Eight matched real restricted campaign 1x/8x scenarios on both engines, semantic cache common to both. Baked variant also runs 32 paused motion frames, demands >=20 raster preview hits, identical epoch and no extra bakes, then measures live raster hits/builds/checks/changes/scope/coverage drops, bytes, actual frames and game days, and exact settled image/real pointer selection. Main/release unchanged; original performance gates not altered. Native results pending.

### Stage U first attempt (failed) and corrected integration

CI 49371785422: both jobs failed in native scenarios; pure regional mutation/placement and preceding unit tests passed. Artifacts 16799178324 Chromium and 16799422582 WebKit inspected. 1x control completed (27.90 FPS Chromium, 20.10 WebKit); no measured live baked route in either engine, so no performance gain established. Chromium baked 9,647,232 bytes, 301.1ms initial build, one actual cached draw before uncaught marker TypeError: render.mjs expects humanStats.plans.some but preview stats omitted plans. Subsequent RAF stopped; old test misleadingly counted stale preview report 32 times before timeout. WebKit initial ready wait had passed, but paused read returned null, then not-primed reports (0 hits/builds at last report); exact cause of cache loss not proven from first trace.

Fix: retained bake stats include minimal authorized city plan marker metadata. Keep session-bound entry across transient ineligible frames only; never draw without active matching scope, terrain, coverage and mutation validation. New session or explicit geometry invalidation discards previous cache. Record last scope/coverage drop reason and ineligibility flags. Native test jointly waits for ready exact terrain, armed preview, settled camera and nonzero retained bake bytes in one browser evaluation, then reads only advancing presentedCampaignFrame counters; reports per-step state and error diagnostics. Require all 32 distinct paused frames, >=20 real preview uses, unchanged epoch and build count; no weakened gate. Re-run same native comparison, original exact pixel and pick checks. No shipping change. Region bake remains synchronous; tile-local worker generation is not implemented yet.

### Stage U second attempt (partial performance success, exact handoff failure)

CI 49373116848 both native jobs failed on exact settled final image assertion. Downloaded reports 16800302080 Chromium and 16799059697 WebKit. No page errors, real restricted campaign. Both 32/32 distinct paused motion frames reused the retained bake, exactly one initial build, zero mutation epochs/checks/changes/scope/coverage drops during paused motion. Nominal 9,647,232 bytes, initial build CPU 253.4/157ms respectively. Both 1x matched routes completed:
| Engine | Control / baked map FPS | Control / baked p95 ms | Control / baked architecture CPU p95 ms | Control / baked days/s | Baked preview frames |
| --- | ---: | ---: | ---: | ---: | ---: |
| Chromium | 25.89 / 57.83 | 52.4 / 18.3 | 34.5 / 0.6 | 4.481 / 4.500 | 346/347 |
| WebKit | 12.89 / 33.46 | 104 / 43 | 45 / 2 | 4.464 / 4.495 | 200/201 |

Both retained bake paths rebuilt 3 times during the six-second live route (4 total builds, 28 validation checks, 3 content changes, no scope/coverage drops or chart changes). Live re-bake cumulative CPU 94.8/145ms after initial build; longest map gaps 115.3/126ms. No claim of continuous 60 FPS or physical-device qualification. Exact settled composed image differed at 10,615/1,316,640 pixels Chromium, max channel delta 55, mean absolute 0.06037/255; 10,233/1,316,640 WebKit, max54, mean 0.05469/255. Both control comparisons exact. Gate stopped before baked capital pick and 8x routes; do not imply these passed. Cause not yet isolated; plausible shared planner/cache interactions between padded and exact draws, or handoff timing.

Third attempt separates regional bake planning/memo/public geometry cache ownership from canonical drawing (actual state still authoritative for reads). Regional variant uses the original non-experimental exact/fallback planner and cache keys whenever not displaying the raster; retained bake continues using semantic planning. Control keeps semantic plan cache. This is deliberate canonical handoff, not a change to the accepted pixel threshold. The diagnostic compares terrain-only, overlay-only and composed pixels and mismatch bounds, records both receipts and waits for actual settled gate/no preview/no settlement error. Require original exact final pixel equality, 32 distinct paused frames and live reuse as before. No 8x claim before measured reports. Regional rebakes remain synchronous; do not proceed to tile-local/background implementation until exact handoff is verified. Main and release untouched.

### Stage U third attempt and Stage V: classify dirty cells, coalesce cosmetic field updates

CI 49374202439 Chromium succeeded, WebKit failed because page/context/browser closed during 1x baked live route. Inspected artifacts 16801406686 Chromium and 16801646260 WebKit. Chromium four complete cases, no page errors, all four original/terrain/overlay exact comparisons zero changed pixels out of 1,316,640, all native capital picks passed. Both Chromium baked cases and WebKit 1x baked case 32/32 paused preview frames, one initial bake, zero further builds or epoch changes. WebKit 1x control exact and pick passed; no new live baked or 8x WebKit result. Previous WebKit live 1x success from attempt 2 not sufficient to qualify current handoff.
| Chromium speed | Control / baked map FPS | Control / baked map p95 ms | Control / baked architecture CPU p95 ms | Control / baked days/s |
| --- | ---: | ---: | ---: | ---: |
| 1x | 28.66 / 57.95 | 47.8 / 18.3 | 33.5 / 0.5 | 4.64 / 4.50 |
| 8x | 21.83 / 35.80 | 97.7 / 95.7 | 81.5 / 76 | 36.89 / 35.96 |

1x 347/348 baked previews, 4 total builds, 3 content changes, 28 checks, 344.5ms cumulative bake CPU including 244.5ms prime. 8x 214/215 previews, 44 total builds, 43 content changes, 153 checks, 2399.7ms cumulative CPU including 254.6ms prime. Both no scope/coverage drops. 8x remaining stalls correlate with synchronous rebakes; cause breakdown not yet measured, do not assert all changes are fields. Canonical handoff now uses isolated bake cache owner, unchanged exact renderer. Motion image remains approximate and unapproved for shipping.

Stage V adds explicit coalesceFields option to retained regional raster experiment. Compare immediate versus coalesced, both bake/semantic enabled, same canonical exact fallback, same 1x/8x routes. Snapshot splits authorized structural signature from active field development bands, records changed field cells and 4x4 world-space dirty groups, retains conservative whole-world known/fresh/infrastructure mask. Changes to that mask, faction/chart, terrain/intent/coverage, roads/bridges/district/resource, city plans or active-field eligibility invalidate immediately; only changes to styling of already active authorized fields can wait, at most 750ms since first unresolved change on preview frames, and any quiet/exact frame flushes pending work. Reverted pending changes cancel. No stale unauthorized pixels deliberately admitted. Counters distinguish field signals/rebuilds, structural/permission rebuilds, deferred preview frames and max age. Actual texture still one regional Canvas, synchronous rebake, dirty groups are diagnostics/future tile dependency input, not implemented independent texture tiles or worker. Native QA checks both variants 32 paused frames with no rebake, only field pending previews, max age (5ms instrumentation tolerance), exact final equality and native pick. Fresh browser process per case to reduce retained memory accumulation as a possible cause of WebKit crash; not proof of crash cause. Main/release unchanged.
