# Director Journal 050 — Quiet Round Continuation

**Decision #053**  
**Base** `f0e477250fe57916c5ca921744d04ed7d7c84cd0`  
**Research branch** `research/quiet-round-continuation-20261204`  
**Disposition** ACCEPTED by the director in the verified Desktop scope.

“Продолжить до 2 раундов” shares the ordinary continue-plan commit and playback. The mode starts only on explicit input with the existing orders. At the end of the first playback, the app writes the ordinary native save, then commits the second round only on a definite quiet result. The second round returns to planning. The stop button stops further automation, and pause, seeking, skipping or hiding the page cancel the pending continuation. Each committed round still resolves normally.

During the first round only, a read-only observer checks all 120 quarter-second native ticks and the final visibility refresh. Friendly contact, fire, losses, cohesion below 35, rout, an order reaching its destination, a newly visible unit or a battle result prevent the second round. For ongoing moves, two accumulated seconds of native delay flags also stop continuation. It also stops on three consecutive seconds below 60% of the fatigue-adjusted nominal route pace, after three seconds for initial movement. This is a conservative continuation rule; it is not an arrival forecast. The watcher reads friendly unit state, the player's visible IDs and fire visible to the player. It does not reason from concealed opponent orders or condition. Missing observation and unsupported orders stop continuation. The verified scope is a local Alder Reach battle with hold and direct one-leg move/run orders; grouped, goal-tracking, navigated and conditional orders require inspection.

## Controlled verification

The native-format fixtures resume in Chromium at 1440×900, DPR 1, with existing movement orders. Both sequential and automatic paths use the existing command buttons and round worker.

| Scenario | Native rounds completed automatically | Outcome |
| --- | ---: | --- |
| Uninterrupted movement | 2 | Second round starts; planning resumes after 60 seconds. |
| First-round contact | 1 | Planning resumes with a combat contact notice. |
| First-round terrain delay | 1 | Planning resumes with a movement delay notice. |
| Explicit Stop during first playback | 1 | Current round remains available through the ordinary playback controls. |

The four paired browser runs match native state, history and complete native saves, including the interim save of the two-round case. The baseline engine and the candidate produced identical native frames, final states and orders across all four simulated rounds in the three main scenarios. Existing scoped tests plus the quiet observer tests passed 56/56. The loopback launcher verified original Candidate Artifact #15244108584. Screenshots and complete native saves were captured outside the temporary profile.

Archive `decision-053-quiet-round-evidence.zip` SHA-256 `a64e644d46bb10026db657f0583d1e079069bd9fc72ea4885dbeebf3a25f7866`.

## Director acceptance

Decision #053 was accepted in the verified Desktop Chromium Alder Reach scope. See [Director Journal 051](./DIRECTOR_JOURNAL_051.md) for mobile qualification.
