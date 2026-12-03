# Director Journal 039 — Persistent Overscan Preparation

**Director Decision #042**  
**Research branch** `research/strategic-compositor-separation-20261203`  
**Parent** `7f5aea36e233aeb1c4cbb0615978c1e8d06eaab7`

Decision #041 reproduced a key conflict between the static layer and the normal viewport. The compositor tried to draw 1560×960 through the viewport cache. The 1440×900 fallback then replaced that request in the same paint.

The research candidate starts overscan after the viewport reaches native detail, fixes the anchor camera, and advances a separate detail job through the existing RAF/needsPaint path. The job owns its request, key, pending flag, PBO, and fence. It uses the existing WebGL2 context, geometry, shader, and strip budget. Its published detail is consumed by the static terrain and vegetation paint and then released. Pan within the prepared margins moves the completed layer with the native camera. The original renderer takes over when Pan exceeds those margins.

## Chromium qualification

The existing renderer-diagnostic task consumes run 46097554811, artifact 15244108584, ZIP SHA-256 `0ddcfdbf284976394f8100ba9485602356e087f1ea3e5b5271db00ddb4a84d04`. The probe retains the original five viewport captures for each path and writes the measured baseline, candidate, and gate results to `strategic-compositor-report.json`.

The candidate requires at least 33.01 presented FPS, a 15% gain against both the Decision #041 reference of 28.7028 FPS and the matched baseline, the existing 30 FPS floor, no more than 12,000,000 additional explicit surface bytes, the existing pixel parity and hit-testing gates, drift below 0.1 px, one static build, compositor transforms during Pan, no terrain draws during Pan, zero browser errors, and matched input duration within 5%.

The exact-commit [Universal QA run and task evidence](https://github.com/JustSadSock/pocket-works/actions/workflows/universal-qa.yml?query=branch%3Aresearch%2Fstrategic-compositor-separation-20261203) determine qualification.
