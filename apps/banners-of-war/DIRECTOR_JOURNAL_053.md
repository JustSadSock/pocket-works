# Director Journal 053 — Round Combat Feedback

**Decision #056**\
**Base** `f828a1895eb2dd13515ceade7fb09a863052aa6b`\
**Research branch** `research/round-combat-feedback-20261205`\
**Disposition** ACCEPTED — verified round combat feedback reviewed by the director.

The existing round report now opens at its heading and lists firing and attributable physical losses for friendly regiments. It measures ammunition spent and the change in the cumulative `missiles` and `melee` counters from the last native history snapshot. It displays attributed damage to one decimal where the counters reconcile with physical headcount and the headcount was not clamped at zero. The original round total continues to measure physical headcount. The report does not assign a cause to changes in cohesion or readiness. The final round can be reviewed from the existing battle journal after the result.

## Original Decision #055 checkpoints

| Interval | Native values | Round report |
| --- | --- | --- |
| 60–90 s | Own archers spent 6 ammunition; 0 friendly physical losses | Archers listed as firing; total remains 0 |
| 210–240 s | Blue swords lost 11.055 to arrows; blue spears lost 0.120 in melee | Swords ≈11.1 from arrows and spears ≈0.1 in melee |
| 270–300 s | Blue swords lost 8.290 to arrows and 2.271 in melee, then routed; own light cavalry lost 0.597 to arrows | Swords ≈8.3 from arrows, ≈2.3 in melee, and the existing new-rout badge; cavalry ≈0.6 from arrows |

All six original save checkpoints were used for independent counter deltas. Desktop Chromium 1440×900 and Chromium touch emulation at 844×390 each produced three before/after pairs. Native Resume loaded the same result checkpoint for each pair. Reports left those save bytes intact. The comparison baseline was scrolled to the top for framing; the candidate opens at the top through the native control. A separate fog probe held the friendly state fixed while varying a hidden enemy’s damage counters, ammunition and event. Friendly feedback stayed identical and the hidden event and values stayed out of the journal. The same native journal control exposed round 12 after the final result.

Only the journal view and its scoped list styles changed. Local Chromium verification covered the report and native close interaction. No broad CI was run.

## Evidence

`decision-056-round-combat-evidence.zip` contains 12 original PNGs, the source save checkpoints, raw deltas and UI verification receipts, with SHA-256 for each entry.

Archive SHA-256 \`1d31b5aa7e4c511dabeca9844626cf67cb867f6e563f058a363b39796ddce0c2\`.

## Director acceptance

Decision #056 is accepted in its verified scope. Decision #057 addresses the separate problem of friendly congestion on the Alder Reach field.
