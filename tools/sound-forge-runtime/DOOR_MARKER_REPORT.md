# Animation Marker Binding — Door Action Probe

PASS_LOGICAL_ONLY / DIRECTOR REVIEW REQUIRED. Base `52bf5187289530199959e88481d58c423b4174ff`; research fixture only. Existing Practical Audio Runtime already delivers durable identities, cancellation and natural-tail receipts but does not discover animation markers. The added adapter intersects the forward animation interval (previous,current] with three authored markers; no duplicate ledger, public API or audio playback implementation.

## Source and identity

Doorway portable artifact 15336273953 SHA-256 `2e07d809b608b6d8c235b0ef10e4dee167e67551adeeec2c78654570e01e18b5`, ZIP CRC and 74/74 inventory entries verified. All three original gesture SHA-1/size pins match. `door.json` and transfer `source-lock.json` Git blob pins `1cffbfa4418e0bb96b89000fa02fd67ffd99376a` and `260d92ed5f3091ac552025479ed5b9dac88d545f` match base HEAD. Existing gesture catalog IDs from transfer.py: gesture-knocker, gesture-opening, gesture-closing. Handle marker uses knocker solely as a logical proxy: Doorway has no independently admitted isolated handle recording; opening contains a handle creak. This is not a semantic or acoustic admission of the proxy. No audio decoded or rendered. Mock player accepts only these IDs and uses qualified gesture durations 1.47/5.08/5.50 s, not animation-scaled sound durations.

Scenario: 3.2 s animation, markers handle 0.37 s, open 1.13 s, close 2.67 s. Clock in 1/3000 s units, frame cadences 30 FPS (100 units), 60 FPS (50), irregular (37,113,71,149,19,83,211,46 units = 6.33–70.33 ms). Speed profile switches 1x->2x at wall 0.817 s; pause 0.677–1.193 s; combined pause plus speed switch at 1.417 s. Integrate piecewise clock, not frame count. Authoritative action ordinal 1 or 2 maps to three stable sequence IDs (1–3 or 4–6), with actor doorway and existing ledger generation. Same action reuses exactly the same identity; caller must preserve action ordinal allocation outside rewindable state in production. No production issuer or reverse/looping animation semantics qualified.

## Evidence

12 independent cadence/profile runs, 36/36 markers queued and mock-started exactly once; identical marker IDs/families/animation positions across all runs. Expected marker wall times independently inverted: normal 370/1130/2670 ms; speed 370/973.5/1743.5; pause 370/1646/3186; combined 370/1531.5/2301.5. No markers detected during pause. All detections at first sampled crossing; delay nonnegative and below frame interval in wall units, below twice the maximum frame interval in animation units. These are simulated marker detection delays, not measured audio latency or actual browser frame scheduling.

| Cadence | Normal max anim/wall ms | Speed | Pause | Combined |
|---|---:|---:|---:|---:|
| 30 FPS | 30/30 | 53/30 | 30/30 | 63.667/31.833 |
| 60 FPS | 13.333/13.333 | 19.667/13.333 | 14/14 | 30.333/15.167 |
| Irregular | 69.667/69.667 | 21.667/10.833 | 39.667/39.667 | 17.667/8.833 |

At interruption (wall 1.45 s, irregular cadence), handle and opening already mock-started; close consumed with cancelled-before-delivery. Both active cancellations return natural-tail twice, unchanged end timestamps and voice counts, no abort or destroy. Opening end 6.279667 s, retained until one unit before end and released at end. Same action replay after both completion and interruption submits identical identities, all duplicate, zero additional starts (including previously cancelled close). Fresh ordinal starts all three with new keys. Mock player tail is a contract test, not actual acoustic evidence. Existing delivery regression and original 86400-event ledger test passed, both exact pinned files. Two independent Node 22.16.0 executions produced byte-identical events.json SHA-256 `8a00b4bd2c9dc2503ef2340707e21ef59cde39881ee771320f19f7daf5cafee9`.

## Reproduce

From `tools/sound-forge-runtime/` at the research commit, run `node test-ledger.mjs`, `node test-delivery.mjs`, `node door-marker-probe.mjs /tmp/door-events.json`, then repeat with a second output and compare with cmp. The script checks Git blob pins of ledger.mjs and delivery.mjs. The local package contains the exact pinned modules and original tests, fixture, new test, full JSON and test log; no WAV, original recordings or audio outputs. No real animation framework, actual audio latency, sustained gesture cancellation or game integration qualification. No changes to shared engine, existing delivery, Doorway, Wet-track, both Acoustic Transition versions, music, bowed strings or game projects. No CI, merge, publication or production integration. Stop for director review.
