# Director Journal 031 — Camera Integrity

2026-12-02 · PR #1355 · base `35b791a9203eae673c377838dd5d10dc692fe553`

The three requested archives were downloaded, ZIP-tested and extracted. Playable Experience #46885697124 ended in failure on the native Pan return in both Relief jobs.

| Original archive | SHA-256 |
| --- | --- |
| Chromium Desktop #15608561149 | `0dd4a39a9c375dea2fc7290b4763a32e8963bedb6273a2e37b2d367942c6d7aa` |
| WebKit Landscape #15608130967 | `e2e3a7a83ea023f6a8224440a9a4c40a1b0e48ae5904b900ce47dadadb597e07` |
| WebKit Desktop Audio #15608276377 | `bbc92e8eef33e912351bb83004a4749198c024bbf449cf1e6e8b33b927c12f4d` |

Trusted pointer coordinates closed in both original browsers. Chromium began at (720,414) and ended with the origin 4.947145 CSS px away. WebKit began at (422,179) and ended 5.385165 CSS px away. The pre-threshold movement was omitted by the application. Camera motion now accumulates client coordinates from pointerdown, even if the canvas moves on the page. The handler consumes the release position after capture, while cancellation clears the gesture. Browser receipts compare event identities and sum the actual pan translations.

The audio archives show 23 delivered cues, one peak voice, four decoded resources and 12 rounds in each matched full battle. Missing and damaged WAV cases continued into play. Audio Pilot and Sound Forge are frozen.

# Director Journal 032 — Detail Restoration

The synchronous WebGL-to-Canvas transfer peaked at 657.9 ms on Chromium and 131 ms on WebKit. The full corresponding CPU frames took 697 and 152 ms. A first local implementation kept a single full-viewport GPU draw and split only the copy. WebKit passed all six motion profiles, but restoration still produced a 252 ms RAF interval and a 53 ms draw stage. The revised path splits both rasterization and readback into native-DPR horizontal strips while the motion projection stays live. It stages the visible viewport with the original pixel lattice and can reuse its overlapping region for the next motion preview. It keeps the 180 ms debounce, native shader, projected cache, exact vegetation pass and original density. GPU execution is reported only through actual timer queries when available.

The existing Playable Experience journeys exercise six sustained handler profiles per browser, alongside native input, context loss/recovery, full-battle playback and matched frames. WebKit Landscape uses Playwright mouse for Pan and zoom controls for the native zoom comparison. Its mouse evidence does not qualify physical touch. The browser receipt records step CPU time, full frame CPU time, detail restoration latency and RAF intervals separately. The local WebKit full-battle scenario also revealed the landscape action panel covering the Fit button in round 2. The panel now scrolls below the camera toolbar when its contents exceed the available height. The legacy 60-unit zoom investigation is recorded in DIRECTOR_STATE.md. Draft, no production.

Local engineering evidence before the GitHub rerun:

| Browser and scope | Camera origin drift | Restore time | Longest preparation step | Longest RAF interval |
| --- | ---: | ---: | ---: | ---: |
| Chromium Desktop 1440×900, focused check with idle-stage scheduling | 0 px | 851.9 ms | 3.8 ms | 16.8 ms |
| WebKit Landscape 844×390, focused check with idle-stage scheduling | 0 px | 366 ms | 37 ms | 37 ms |

The focused runs matched capture to handler delivery (65/65 Chromium, 505/505 WebKit), with exact Pan scale and matching save/authority bytes. Native wheel/control Zoom returned within 3×10⁻¹³ CSS px in both. While idle, the preparation stages now advance independently of rendering the unchanged map. The canvas presents the staged native surface in one redraw when complete. Gameplay paints can advance a stage when already repainting. The final browser script samples timing separately from recording and screenshot capture.

In the previous local full-journey iterations, Chromium completed 12 rounds and measured 33.36–59.03 FPS across its six Relief profiles. Its first restoration design still took 1.434 s. WebKit passed the full 12-round journey with the striped draw path and HUD correction, at 49.17–61.72 FPS across six profiles, 59.71 FPS overview playback, 55.61 FPS contact playback, 2.003 s cold preparation and a real WebGL context loss/recovery. WebKit measured 459 ms restoration, a 15 ms maximum preparation step and a 50 ms maximum RAF interval in that iteration. The focused numbers above are from the subsequent scheduling revision. Full final-commit CI and artistic acceptance are separate.
