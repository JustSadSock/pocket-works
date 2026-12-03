# Director Journal 036 — Strategic vegetation overlap experiment

## Decision

Keep the candidate as an opt-in research prototype on `research/alder-vegetation-motion-overlap-20261203`. The 30 FPS Chromium Strategic Pan gate remains open. The measured increase was 1.37 FPS (+5.0%), with no observed Zoom slowdown in this pair. The absolute result was 28.66 FPS, 1.34 FPS below the target. The WebKit qualification was conditional on Chromium meeting that target, so it was not launched.

The narrower hypothesis failed: repainting only exposed vegetation edges did not reduce total browser raster/compositing work enough to clear 30 FPS. A reused frame rasterizes bands only inside 73,104 exposed pixels, but still copies 1,222,896 overlapping pixels within the cache and draws the full viewport-sized layer to the main canvas. The main-canvas vegetation destination area rose about 57%, from 822,675 to 1,293,824 px/frame. The temporary self-copy backing cost is browser-dependent and was not measured. This result applies to the single-surface Canvas 2D self-copy candidate.

## Matched Chromium evidence

- Base: `514f1a8e25548d872092dd84e9e863c89a4a7493`.
- Exact tested renderer and comparison harness: `e70f4457d9ecceffa8078a464489d89aae0643ff`, verified by the checkout guard in [CI #47086482452](https://github.com/JustSadSock/pocket-works/actions/runs/47086482452). The run's workflow commit was `1fecd1986768d1a062f1fb223257363d755962ef`. The branch-tip workflow is restored.
- [Original CI archive #15709875428](https://github.com/JustSadSock/pocket-works/actions/runs/47086482452/artifacts/15709875428), verified SHA-256 `5ac4f1e0df05a603ad498100ae93fa7942ee757a0a575307ffc789fc98139669`.
- [Prior matched A/B/C #47076064940](https://github.com/JustSadSock/pocket-works/actions/runs/47076064940) supplied the 27.06 FPS reference. Its archived initial battle state and authoritative frame hash match this CI run. The save envelope hashes differ between separate CI sessions. Within the new pair the scenario kept the same saved state and authoritative frame through every pass.
- Chromium Desktop 1440×900, DPR 1, 10 regiments, 816 represented miniatures, 3,198 trees. Both modes use the four-second RAF-synchronized input path from Journal 035. Pan uses trusted pointerdown/up and alternating ±22×12 CSS px offsets from the actual pointer anchor. The original input cadence checks passed for all four cases.
- The comparison harness's green status covers input, state, errors and pixel parity. The 30 FPS product gate is evaluated against canvas capture below.

| Mode | Input | Canvas capture FPS | JS paint FPS | RAF P50 / P95 (ms) | Mean CPU frame (ms) |
| --- | --- | ---: | ---: | ---: | ---: |
| Baseline | Pan | 27.29 | 49.43 | 16.7 / 33.4 | 2.28 |
| Candidate | Pan | 28.66 | 52.17 | 16.7 / 33.4 | 6.01 |
| Baseline | Zoom | 29.53 | 60.00 | 16.7 / 16.8 | 2.08 |
| Candidate | Zoom | 30.03 | 60.00 | 16.7 / 16.7 | 2.00 |

The candidate reused 1,222,896 of 1,296,000 pixels (94.36%) on 211 of 214 observed Pan paints. It redrew 73,104 pixels (5.64%) on those paints. Steady Pan requires 5,184,000 extra bytes of explicit RGBA surface storage, compared with 12,661,384 bytes of original vegetation surfaces in the sampled axis. Candidate explicit surface total is 17,845,384 bytes with the motion layer active. The candidate reused no vegetation pixels during Zoom.

Native-detail restoration recheck passed with 247.3 ms restoration, 3.2 ms max preparation stage, 16.8 ms max RAF interval, zero camera drift and zero pixels over the channel threshold of 12. Production-helper tests passed 19/19. Strategic Pan and Zoom both closed at 0 px drift and 0 scale delta. Browser errors: zero. Tactical and Close stay on their existing renderer paths and did not receive a separate browser qualification in this focused experiment.

## Original paired Pan screenshots

Both PNGs capture the live canvas at the same camera during the last step in a three-step Pan probe. The candidate screenshot records an overlap copy of 1,222,896 px. The pair differs at 0% of pixels above the existing channel threshold of 12 (limit 5%), with a maximum channel delta of 2 and mean absolute channel error of 0.0364.

- [Baseline PNG](research/battlefield-identity/evidence/alder-vegetation-overlap/baseline-pan.png) · SHA-256 `a02393c4c44bc62893d2a629a459d47b22ba76b51f7738a2e35bc0b77d0aafc5`
- [Candidate PNG](research/battlefield-identity/evidence/alder-vegetation-overlap/candidate-pan.png) · SHA-256 `206dbdf24abd0247e399f4b802628fe1f9197a5862e6d1ace7cc8d0384280527`
- [Comparison metrics](research/battlefield-identity/evidence/alder-vegetation-overlap/comparison.json)

The local Chromium 156 probe used the same 22 hashed runtime assets. It recorded 15.18 → 19.08 capture FPS for Pan and failed the original cadence requirements, so only the GitHub Actions pair supports the performance decision. The candidate's scope remains Strategic motion behind the review switch. Native detail is handled by the established path, with the original band rendering active for zoom, fractional or large movement and unsupported conditions.
