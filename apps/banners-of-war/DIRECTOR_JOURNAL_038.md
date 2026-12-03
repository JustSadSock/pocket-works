# Director Journal 038 — Strategic Compositor Artifact Recovery and Qualification

**Director Decision #041**  
**Result: NO-GO for the current compositor candidate.**  
**Research branch:** research/strategic-compositor-separation-20261203  
**Implementation commit:** 1f6d3bb73140a4a2601b5ea9a3c0da59a37bcd6b  
**Parent:** b29c97720d363e6b620b78e0c23c92be4c8a8fe9

## 1. Branch and scope

The branch was checked before work. Its starting HEAD matched the decision's expected SHA and had no open PR or parallel implementation. All Decision #041 changes are contained in one substantive commit on the isolated research branch.

Changed files:
- .github/workflows/universal-qa.yml
- scripts/universal-qa/plan.mjs
- apps/banners-of-war/research/custom-warfare/renderer-diagnostic-compositor-runner.mjs
- apps/banners-of-war/research/custom-warfare/strategic-compositor-browser.mjs

The existing renderer, simulation, geography, battle mechanics, native-detail overlap reuse, tactical/close rendering and production activation were not changed.

A path-filtered push trigger was added to the existing Universal QA workflow for this exact research branch so the branch-local workflow definition could run without modifying main or creating a PR. The planner accepts only an owner-authored push on this exact branch and selects the existing Banners renderer-diagnostic browser-node suite. This is not a new workflow and does not change repository permissions or the general authorization model.

## 2. Artifact identity and secure preparation

Original Candidate Artifact:
- Source run: 46097554811
- Artifact ID: 15244108584
- Name: banners-diorama-candidate
- ZIP size: 344,790,640 bytes
- Expired: false
- Expiry: 2026-12-12T02:32:35Z
- API digest: sha256:0ddcfdbf284976394f8100ba9485602356e087f1ea3e5b5271db00ddb4a84d04

The workflow's preliminary step verified the source run, repository, artifact ID, name, expiry and API digest. It downloaded the ZIP through the Actions API and its signed storage redirect, verified the complete ZIP SHA-256 before extraction, then extracted only the runtime resources required by the existing loader.

Verified preparation result:
- 22 runtime files
- 8,130,551 extracted bytes
- Per-file SHA-256 manifest written to the ephemeral runner temp directory
- The browser test independently verified manifest identity and every extracted file hash
- No network artifact download remains in the browser test

Credential isolation:
- GH_TOKEN is mapped only into the artifact-preparation step.
- The signed storage URL is requested without GH_TOKEN.
- The browser QA step unsets GH_TOKEN, GITHUB_TOKEN and ACTIONS_RUNTIME_TOKEN before starting the runner.
- The renderer diagnostic wrapper asserts that these variables are absent.
- The run log states: “Credential isolation: PASS — GH_TOKEN/GITHUB_TOKEN/ACTIONS_RUNTIME_TOKEN absent from runner and inherited Chromium environment.”
- The run log also confirms the exact Banners renderer-diagnostic browser-node task scope.

## 3. Chromium CI

Run: https://github.com/JustSadSock/pocket-works/actions/runs/47204339599

Target SHA: 1f6d3bb73140a4a2601b5ea9a3c0da59a37bcd6b

Results:
- Planning and exact task selection: passed.
- Existing mobile Chromium renderer diagnostic: 3/3 passed.
- Pinned artifact preparation: passed.
- ZIP and per-file resource integrity: passed.
- Browser credential isolation: passed.
- Desktop compositor qualification: failed at candidate static-layer readiness.
- Summary and final CI gate: failed because the selected compositor qualification did not pass.

No WebKit job or WebKit browser was launched. The separate repository Godot Web Runtime workflow was automatically triggered by the research-branch push and completed successfully; it is unrelated to this compositor qualification.

## 4. Matched baseline evidence

Scenario:
- Chromium Desktop
- Viewport 1440×900
- DPR 1
- Zoom k=1, fixed
- Alder Reach
- 816 soldiers
- 3,198 trees
- Authoritative state and camera restored to the same starting state
- Full viewport measured through CDP Page.screencastFrame timestamps

Baseline Pan:
- 240 pointermove inputs
- Trusted native pointerdown and pointerup
- Duration: 4,006.4 ms
- Presented frames: 118
- Presented FPS: 28.7028

| Metric | Baseline |
|---|---:|
| Presented FPS | 28.70 |
| Frame interval P50 | 34.26 ms |
| Frame interval P95 | 45.27 ms |
| CPU full-frame P50 | 3.10 ms |
| CPU full-frame P95 | 5.50 ms |
| CPU draw P50 | 2.40 ms |
| CPU draw P95 | 4.60 ms |
| Ground P50 | 0.30 ms |
| Ground P95 | 0.40 ms |

The baseline itself is below the 30 FPS GO threshold.

Five baseline camera positions were captured. The authoritative save SHA-256 remained a62d9c96031c93da860b2361634c33cec854b633eef2bc7c08e451ce5e31c1fd at all positions. The authoritative frame SHA-256 remained 19f21cab7a97c2de82e90330f3178b0fc0f27dd199ff28f48f73aa8fc1d7b7b9. The Pan returned to the initial camera after the separate matched motion measurement.

## 5. Candidate admission result

The candidate was launched with the original saved scenario, the same 1440×900 viewport, DPR 1 and fixed zoom.

The main renderer's existing relief-cache reports native detail ready at 1440×900. The candidate's static DOM Canvas is prepared at 1560×960 to provide the specified 60×30 pixel overscan.

After five static-layer build attempts, the compositor sample was:

| Candidate field | Observed value |
|---|---:|
| ready | false |
| staticBuilds | 0 |
| staticBuildAttempts | 5 |
| staticCanvasBytes | 5,990,400 |
| transformUpdates | 0 |
| detailReady | false |
| uncovered | 0 |
| miss | 0 |
| orderSafe | true |
| trees | 3,198 |
| buildings | 0 |
| dynamicTrees | 0 |
| visible | 0 |
| represented | 0 |

The 1560×960 overscan surface did not obtain the existing native-detail terrain cache. The original 1440×900 surface was ready; the expanded surface was not. The candidate therefore remained hidden, was not admitted, and never issued a compositor transform.

The painter-order admission check itself returned orderSafe=true. This is not a painter-order rejection. However, painterOrderVerified remains false because the complete static layer was never admitted.

## 6. Qualification criteria disposition

| Requirement | Result |
|---|---|
| Candidate presented FPS ≥30 | Not measurable; candidate never became ready |
| Whole-viewport improvement ≥15% | Not measurable |
| Presented P50/P95 candidate intervals | Not measurable |
| Candidate CPU frame time | Not measurable |
| Additional memory ≤12 MB | Not qualified |
| Five-position pixel parity | Not run |
| Post-Pan hit-testing | Not run |
| Candidate camera synchronization | Not reached; zero transforms |
| Authoritative state unchanged | Baseline hashes remained stable; candidate Pan not reached |
| Browser errors | No renderer page error preceded the explicit readiness rejection; runner stopped at the guard |

The baseline memory snapshot had no usable memory dump events, performance.measureUserAgentSpecificMemory was unsupported, and no explicit surface delta was available. The 5,990,400-byte value is the static Canvas backing allocation only; it is not a complete memory-delta measurement.

## 7. Decision and stop condition

**NO-GO for this implementation under Decision #041.**

The input-artifact blocker is resolved. The actual blocker is that the existing terrain detail-cache preparation is viewport-sized and did not become ready for the 1560×960 overscan static surface. Candidate admission correctly refused to proceed.

Fixing this would require changing renderer or terrain-cache preparation. Decision #041 explicitly forbids such changes. No renderer workaround, alternative FPS metric, reduced overscan, pixel-parity relaxation or test-criteria adjustment was attempted.

The baseline is 28.70 presented FPS, already below the 30 FPS threshold. The candidate has no valid presented-frame result, so there is no basis for a GO decision.

No WebKit, renderer modification, gameplay change, PR, merge, main update, publication or production activation was performed. PR #1355 remains untouched.

Decision #040's artifact-access BLOCKED status is superseded by this journal: artifact retrieval and integrity checks now pass. The current candidate remains NO-GO due to the overscan detail-cache readiness boundary.
