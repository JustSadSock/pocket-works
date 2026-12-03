# Director Journal 034 — Chromium Relief Restoration P0

## Scope and source evidence

- Isolated branch: `research/alder-relief-browser-strip-budget-20261203`
- Baseline: `8e68be51cdc93238dd64255f6d4b47f44b3cfb57`
- Original targeted run: [#47018008874](https://github.com/JustSadSock/pocket-works/actions/runs/47018008874)
- Original Chromium artifact: #15676638661, SHA-256 `fc0e90560170ddca8f226dd8e22d352f4ccf8cd7fbd5812646f7e41924d3d1e9`
- Verified implementation snapshot: `522f19f532232ba707c883ba41027c5a93f45688`
- Focused Chromium run: [#47024467360](https://github.com/JustSadSock/pocket-works/actions/runs/47024467360)
- Focused original artifact: #15680217973, SHA-256 `d56d345edcc49c24eae785510074a3224f4cfee5a79999c2545fcecdc25c57d7`

The original run passed WebKit Landscape. Chromium recorded 1055.9 ms native-detail restoration against the 1000 ms limit. Its job's first reported failure was the separate strategic pan/zoom FPS gate (23.53/24.69 FPS); the restoration miss was independently present in the original receipt. The strategic FPS issue was not modified or requalified in this stage.

## Original fence diagnosis

Chromium runtime was 1440×900 at DPR/effective DPR 1, with 1,296,000 native pixels and the 294,912-pixel strip budget. The previous implementation produced five strips:

| Strip | Rows | Pixels | Fence polls | Submission-to-next-stage |
|---:|---:|---:|---:|---:|
| 1 | 204 | 293,760 | 11 | 198.9 ms |
| 2 | 204 | 293,760 | 11 | 197.0 ms |
| 3 | 204 | 293,760 | 11 | 200.5 ms |
| 4 | 204 | 293,760 | 11 | 201.2 ms |
| 5 | 84 | 120,960 | 5 | 97.4 ms |
| **Total** | **900** | **1,296,000** | **49** | **895.0 ms** |

The prior 98,304-pixel candidate had 14 fences and 40 polls. Increasing the strip budget threefold cut fence count from 14 to five but increased average polls/fence from 2.86 to 9.8. The amount of native raster work did not change. Larger strips kept each fence outstanding for roughly 200 ms, cancelling the benefit of fewer round trips.

The old CPU-side metrics were small: 9.7 ms GL calls, 8.1 ms resize, 13.7 ms combined readback/publication, maximum JS stage 6.8 ms and maximum RAF interval 16.8 ms. The GPU timer extension was unsupported. Therefore the evidence establishes serial fence-completion latency paced by one zero-timeout poll per RAF; it does not isolate pure GPU execution from driver scheduling. The original receipt also combined `getBufferSubData` and Canvas publication.

## Minimal architecture change

The tested transition is an integer-aligned 35×17 CSS-pixel pan at unchanged axis, scale, DPR and native backing dimensions. Instead of rebuilding the full 1440×900 native detail image, Chromium now:
1. Copies the exact overlapping pixels from the previous native detail image into a new staging image.
2. Computes the exposed edge rectangles.
3. Rasterizes and reads back only those rectangles through the existing PBO/fence path.
4. Falls back to the previous full native-density strips for fractional shifts, zoom, axis/DPR/size changes, non-overlap and oversized exposed regions.

The measured pan reuses 1,240,615 of 1,296,000 pixels (95.73%) and redraws 55,385 pixels (4.27%). The two regions are a 1440×17 bottom edge and a 35×883 right edge. This is a spatial-work reduction, not a density reduction.

## Focused Chromium result

Run #47024467360 completed successfully on verified code snapshot `522f19f532232ba707c883ba41027c5a93f45688`.

| Metric | Result | Gate |
|---|---:|---:|
| Native-detail restoration | 212.6 ms | ≤1000 ms |
| Maximum preparation stage | 3.7 ms | ≤50 ms |
| Maximum RAF interval | 16.7 ms | ≤50 ms |
| Fence polls | 5 total (3 + 2) | Diagnostic |
| Camera drift | 0 px | <0.1 px |
| Changed pixels vs direct renderer | 0% | ≤5% at threshold 12 |
| Mean absolute channel error | 0.0022 | Diagnostic |
| Browser errors | 0 | 0 |
| Node syntax | Passed | Passed |
| Production-helper tests | 19/19 Passed | All pass |

Per-region timing:

| Region | Pixels | Fence elapsed | getBufferSubData | Publication | CPU GL submission |
|---|---:|---:|---:|---:|---:|
| Bottom edge, 1440×17 | 24,480 | 46.3 ms / 3 polls | 0.3 ms | 0.1 ms | 1.2 ms |
| Right edge, 35×883 | 30,905 | 30.8 ms / 2 polls | 0.3 ms | 0.2 ms | 2.2 ms |

PBO readPixels CPU submission measured 0.1/0.0 ms. Total poll-call CPU time was 0.3 ms. GPU timer queries remain unsupported; fence elapsed is end-to-end signal latency, not pure GPU execution time.

Direct-render comparison reported zero changed pixels at threshold 12. The authoritative frame and saved battle state remained unchanged. Camera drift was zero and no browser errors were reported.

The restoration time fell from 1055.9 ms to 212.6 ms (79.9% lower); fence polls fell from 49 to five. The 180 ms debounce, native density, DPR, strip budgets, shader, geometry, PBO, zero-timeout polling and 6 ms cooperative yield were preserved.

## Boundaries and remaining work

- WebKit's 98,304-pixel path was not changed and no WebKit workflow was rerun.
- No strategic pan/zoom FPS optimization was attempted.
- No 12-round battlefield qualification was run in this focused restoration stage.
- Candidate Artifact #15244108584 and its SHA-256 `0ddcfdbf284976394f8100ba9485602356e087f1ea3e5b5271db00ddb4a84d04` were revalidated and unchanged.
- PR #1355 remains open/Draft at `462b98c8d0e800518b14c3b4f4710c9db578e5ad`; main was not changed.
- No merge or production activation.

Two preliminary focused-workflow attempts (#47024111347 and #47024246181) stopped at checkout because GitHub expressions had been emitted with literal escape characters. No product or browser tests ran in those attempts. The workflow expression was corrected; final run #47024467360 passed all steps. This was a QA-workflow bootstrap issue, not a renderer regression.

**Director status:** Chromium native-detail restoration P0 is technically verified in the focused pan scenario. Full strategic FPS and broader battlefield qualification remain separate work.
