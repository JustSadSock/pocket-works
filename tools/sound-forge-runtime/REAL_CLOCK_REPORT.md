# Doorway — Real Animation Clock Qualification

PASS_LOGICAL_REAL_BROWSER_CLOCK / DIRECTOR REVIEW REQUIRED. Base 22c24fdb967d8832f889ddfb0b07615afcc4093e. Chromium 144.0.7559.96 headless, visible document, 800x600 viewport. One door scene, 3.2 s duration, no audio. The four baseline Git blob pins match, original ledger and delivery tests pass, and the simulated marker probe reproduces the original events JSON byte-for-byte. The runner extracts the accepted request function, JournalPlayer class and interval predicate from the pinned probe; only module import URLs are rewritten for in-memory loading. Local HTTP navigation returned ERR_BLOCKED_BY_ADMINISTRATOR; no network navigation is needed for the final test.

Real WAAPI Animation.currentTime is sampled on requestAnimationFrame; performance.now records detection, submit, return and mock start. Eight runs, 1015 frame samples, 23 detected markers, 17 mock starts and six duplicate submissions. Both complete and interrupted same-ID replays start nothing. New action ordinal 2 starts three new events. Interruption at animation 1466.585 ms consumes future close, preserves both active end timestamps and voice counts, and later drains both mock voices and active receipts to zero. Pause-ready at animation 683.321 ms, frozen on all paused samples; resume after 533 ms wall time. Speed switch ready at animation 833.337 ms. No page errors.

| Run | Frames | Max animation detection lag (ms) | Max observed frame interval (ms) | Mock starts |
|---|---:|---:|---:|---:|
| Normal | 193 | 13.331 | 16.8 | 3 |
| Completed replay | 97 | 30.050 | 16.8 | 0 |
| 2x | 97 | 29.846 | 16.8 | 3 |
| Pause/resume | 224 | 13.321 | 16.8 | 3 |
| 1x to 2x | 122 | 29.937 | 16.8 | 3 |
| Interruption | 88 | 13.285 | 16.8 | 2 |
| Interrupted replay | 97 | 29.934 | 16.8 | 0 |
| New action | 97 | 29.930 | 16.8 | 3 |

Median frame interval 16.7 ms for every run. Maximum detection-to-submit 0.1 ms; maximum submit-to-mock-start 1.4 ms. These are observed browser-clock and mock delivery timings, not acoustic latency. Real clock traces are not expected to be byte-identical between runs. Frame stalls, real hardware, reverse/looped animation, acoustic synchronization and production persistence are not qualified. Handle remains the previously disclosed logical knocker proxy. No engine, API, source, audio asset, game, music, bowed-string or Wet-track modifications. No CI, merge or publication.

Reproduce from tools/sound-forge-runtime: node test-ledger.mjs; node test-delivery.mjs; node door-marker-probe.mjs /tmp/sim-events.json; python run-door-clock.py /tmp/real-events.json --chromium /usr/bin/chromium (Python Playwright installed). Full observed journal SHA-256 819c69304ca847b7cc907528f1fc05b10e5ad7a2b5946a82304d74a0a41100d1. Stop for director review.
