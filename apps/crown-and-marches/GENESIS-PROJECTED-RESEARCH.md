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
