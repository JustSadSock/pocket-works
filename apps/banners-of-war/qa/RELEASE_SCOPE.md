# Decision #075 — local-release QA scope

## Contract and evidence

This app uses the explicit app-owned suite manifest in `docs/UNIVERSAL-QA.md` (schema 1, allowlisted kinds, smoke/deep). The release target is the complete **local** game in PR #1482. The original manifest is preserved byte-for-byte in `qa/historical-plan-074.json`; all previously included test files, their assertions and original fixtures remain present. This is not a change to workflow policy or a skip-on-failure mechanism. The historical plan is a record, not a second executable QA manifest.

On #074 HEAD `966b5ebae451c94b9ee80e813e31216fcc868f2b`, Universal QA [47592068673](https://github.com/JustSadSock/pocket-works/actions/runs/47592068673) initial integrated result had 14/21 successful tasks, 7 failed. Native retry results show 16 passed + 2 failed in Commander (missing allied server modules); 28 passed + 1 failed in Chronicles (missing pinned server engine); Vertical Slice Core 0 passed + 3 failed (missing research implementation/build script). Journey retry has 6 passed local tests and 9 failed Overhaul prototype tests (prototype absent). These are **not** full-suite passes. The retry job wrapper can report success while its result.json says success:false. The old run was still active when the scope audit was performed. Validate and AI Mobile Gameplay QA on #074 passed.

## Active release qualification

All applicable original checks keep their smoke tier, original assertions, files and thresholds. Only the named tests of components deliberately not shipped in #074 are removed from the active manifest. There are 18 smoke tasks including all eight existing completion-lab seeds.

| Suite | Coverage |
|---|---|
| regression | engine, doctrine and breaking regressions, intent-command |
| commander | local AI and client authority contract |
| chronicles | historical simulation and Battle Laboratory |
| completion-lab (0–7) | original eight full-simulation qualification shards |
| visual | original mobile/desktop primary battle route |
| journey | actual app muster, orders, undo/redo, WEGO, replay, resume |
| living | actual app terrain, limited visibility, camera scales, offline restore |
| performance | actual app 26/40/60/100-regiment and large historical performance |
| minds | actual app staff orders and observed enemy decisions |
| chronicles-browser | historical atlas, battle, replay/save and Laboratory |
| authored-scenarios | original Custom Battle (including 3/5-operation campaign and Ford Assault) and Ridge native regression tests |

The Ridge reference is the original `ec28b68a22c5312242359314a18801164bf3236c:apps/banners-of-war/custom-battle.js`, Git blob `8f3dcb8bb5b803fb9abcb1fdb9d6e5dc66ac228d`, copied as an immutable text fixture. The original test now reads that reference from the app-owned fixture instead of requiring a non-ancestor commit object in a shallow hosted checkout. It still verifies the exact blob SHA, verifies the current factory byte identity and compares all original native states and assertions without skips. The fixture is not a second runtime implementation. Local run on the verified #070/#071 original source plus the locator change: 24/24 pass.

## Historical tests: not applicable to this release; not passed

| Original suite / file | Missing target and reason |
|---|---|
| commander: allied-command.test.mjs, allied-room.test.mjs | pocketnet/banners-match.mjs, banners-allied.mjs, banners-allied-room.mjs and pinned banners-engine-v1; backend not registered in main; network entry disabled |
| chronicles: control-lab.test.mjs; controlled-battles (deep) | control-lab.mjs imports pocketnet/banners-engine-v1/engine.js and laboratory.js; server simulation absent |
| journey: qa/overhaul.spec.ts | research/overhaul/prototype.html, prototypeQA; three experimental interface concepts not shipped |
| vertical-slice-core; vertical-slice-browser; renderer-diagnostic (deep) | research/vertical-slice implementation, standalone build and sliceQA preview absent |
| art-reference | research/art-direction-reset/standalone.html and research/orthographic-art/ absent |
| orthographic-performance | research/orthographic-art/ and orthoQA absent; actual release performance suite remains unchanged |

The tests are retained under their original paths; the historical manifest records the original suite membership, seed counts and tiers. Do not run these absent-target suites as a deep run against the local release or claim a pass. When the corresponding original component is admitted in a future release, restore its suite membership and qualify it with the real dependency. No fake server, placeholder research page, altered assertions or missing-module skip has been introduced.

## Original browser evidence inspected

Run 47592068673: retry journey artifact 15964333620 includes actual desktop Chromium and mobile WebKit planning frames and 6 passing gameplay journeys (wide/field × three browsers). Living artifact 15964491467 includes the mobile close-warrior frame and successful offline/replay/visibility tests; performance artifact 15964046981 reports successful real-app performance tests. AI Mobile Gameplay QA artifact 15963685327 includes the portrait setup frame. Reviewed original PNGs, not reconstructed images. The command list is partly clipped in the captured scrolled planning view, especially on portrait; map and order confirmation remain visible. Close-range procedural terrain is visibly soft/pixelated. These are existing presentation observations, not a new redesign or proof of all layouts. No cosmetic change made under #075.

## Release gate

The original #074 results are not a substitute for a green final-head Universal QA. All changed files are within the app; no gameplay, render, balance, worker, platform or workflow changes. No merge until separate acceptance and mandatory final-head checks.
