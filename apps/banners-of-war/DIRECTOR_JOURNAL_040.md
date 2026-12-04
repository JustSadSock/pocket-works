# Director Journal 040 — Opaque Static-Surface Blit

**Director Decision #043**  
**Research branch** `research/opaque-static-surface-blit-20261204`  
**Parent** `2aadeb2aa25a98473e442b898f73e8906119c42e`

Decision #042 ended NO-GO on its full-viewport pixel gate. The visible Plan hint differed between the fresh battle and the resumed candidate. A second discrepancy was confined to the regiment label glyphs. [Decision #042 Chromium run](https://github.com/JustSadSock/pocket-works/actions/runs/47227604262) · [Original evidence #15783809175](https://github.com/JustSadSock/pocket-works/actions/runs/47227604262/artifacts/15783809175).

The Decision #043 candidate retains the static 1560×960 terrain and vegetation backing, prepared once via the existing native readback. The backing Canvas stays detached. The main Canvas uses an opaque 2D context and copies the 1440×900 viewport once per paint before drawing the original dynamic regiment pass. The sampled source starts at the overscan margin minus the current camera delta. DPR is 1. The original painter and input paths continue to own unit rendering and hit-testing.

The existing Chromium-only renderer-diagnostic uses the pinned source run 46097554811 and artifact 15244108584 with ZIP SHA-256 `0ddcfdbf284976394f8100ba9485602356e087f1ea3e5b5271db00ddb4a84d04`. The probe starts the same native Plan confirmation hint on both paths and waits for the app to restore its ordinary persistent hint. Each of the five full-viewport comparisons includes that hint and verifies its text, bounds and visibility.

The gates require 33.01 presented FPS or more, at least 15% improvement over the matched baseline and the Decision #041 reference, zero changed pixels at the existing channel-delta threshold in all five positions, and at most 12,000,000 additional explicit surface bytes. The Pan must keep one static build, one viewport blit per paint, zero terrain draws, less than 0.1 px camera drift, passing native hit-testing, zero browser errors, and an input duration difference of at most 5%.

The existing Universal QA push trigger and owner-only ref allowlist include this exact research branch. The [exact-commit QA run](https://github.com/JustSadSock/pocket-works/actions/workflows/universal-qa.yml?query=branch%3Aresearch%2Fopaque-static-surface-blit-20261204) retains the baseline and candidate PNGs and report. Decision #043 stops after one qualifying run of this implementation.
