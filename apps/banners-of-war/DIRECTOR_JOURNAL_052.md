# Director Journal 052 — Short Battle Experience Validation

**Decision #055**  
**Base** `da3744c4824986311868531a78a8a42e876746f2`  
**Research branch** `research/short-battle-experience-20261205`  
**Disposition** COMPLETED / ACCEPTED — one agent playtest reviewed by the director.

## Completed session

The exact runtime tree from checkpoint `fdfccd16395a587cd71629e7782c0cd8dcba236a` ran through the native Alder Reach launcher with original Candidate Artifact #15244108584. The Custom Battle setup and first native save both confirmed a 360-second Battle objective, 408 physical fighters per side, Adaptive AI, Commander and open visibility. Desktop Chromium 140 at 1440×900 and DPR 1 completed one battle in 12 native 30-second rounds, using playback up to 8×. Tactical choices used the exposed interface and visible positions.

Red won at the time limit. The report records readiness 218 / 361, 4/5 blue regiments still in formation and 48 blue physical losses. The rounded red regiment rows sum to 27 physical losses. First melee was at 183 s. Blue swords routed at 292 s. The final loss breakdown attributes about 34 of their 36 physical losses to arrows.

| Feature | Observed effect |
| --- | --- |
| #051 — Terrain feedback | “Русло · сильное замедление” on the draft changed the cavalry order to the ford approach before execution. The revised order reached its staging point in the first round. Friendly congestion at the crossing still slowed the combined approach. |
| #052 — Combat state | Blue swords displayed disrupted formation at 180 s while still 100/100 at 23% cohesion. They later displayed rout, which the native event history places at 292 s. The label made the state directly readable on the map. |
| #053–054 — Continuation | One two-round request at 60 s ran one round and stopped at 90 s for combat contact. Blue archers expended six arrows. The round report showed zero friendly losses and no new listed combat events. One justified stop, zero observed unjustified stops, zero second-round confirmations saved. |

Blue bow fire and the subsequent spear attack forced the red cavalry away from the northern approach. The blue swords remained under arrow fire at the east exit, lost formation and routed after the withdrawal order came under melee contact. The blue reserve stayed near the west approach. The single observed run supports these relationships and leaves the outcome of alternative orders untested.

### Remaining experience issues, ranked

1. Shooting, congestion and loss of combat readiness are hard to connect during play. The continuation stop mentioned contact and the round event list was empty. The post-battle loss breakdown finally explained the severity of the shooting against the swords.
2. Coordinating several friendly regiments through a narrow crossing remains opaque. The terrain warning is actionable in advance, while the actual order interference becomes apparent as the regiments lose progress and formation.
3. Thirty-second intervals sometimes reuse the same plan and still require a manual start. Continuation stopped appropriately on the one attempt, so this battle provides no evidence of saved second-round confirmations.

The #050 comparison is qualitative. That session was interrupted, used a 1,800-second limit and had different orders. The #055 experience findings are from an agent, with director judgment pending. Decisions #051–054 remain accepted in scope and frozen.

### Evidence

`decision-055-short-battle-evidence.zip` contains 14 original PNGs, the native report, a chronological event log and 13 byte-preserved native saves from deployment through the result. The 90-second checkpoint contains the completed first round of the stopped continuation. All 12 completed rounds and the shared battle identity were verified. Archive SHA-256 `3a358c9f0eb1bb9225ff0a178263cab93f8c161a161160aac6a7f9d152474144`.

## Original checkpoint — blocked before play

The exact starting branch HEAD was verified through GitHub. No prior short-battle research branch was found. The original Candidate Artifact #15244108584 was recovered locally and its SHA-256 verified as `0ddcfdbf284976394f8100ba9485602356e087f1ea3e5b5271db00ddb4a84d04`. It is an asset artifact, not a complete source checkout.

The current environment has Chromium but no Pocket Works checkout. Direct `git ls-remote https://github.com/JustSadSock/pocket-works.git HEAD` fails with `Could not resolve host: github.com`. The read connector provides individual files and Git metadata, not a complete runnable checkout. The existing #053 and #054 evidence archives remain available; they are not evidence of a new battle.

No new battle was started. No round, native save, battle result, screenshot, tactical observation, confirmation count or stop count is claimed for #055. The three remaining gameplay defects cannot yet be ranked from a new playtest. #050 was interrupted; any future comparison is descriptive rather than controlled A/B evidence.

## Resume gate

Restore an exact source checkout at the base SHA (or this documentation-only descendant), with the verified original Candidate Artifact. Use the native Alder Reach launcher and a persistent evidence directory outside the temporary Chromium profile. Start one Custom Battle through the UI at 1440×900, 408 fighters per side, Adaptive AI, Commander, actual time limit 360 seconds; verify that the setting is retained before start. Use up to 8× playback and judge from player-visible information only.

Export the complete native save at every completed round, including the intermediate save of any automatic two-round sequence; retain original PNGs, a chronological decision/stop/confirmation log, and the native final report. If interrupted, retain the last resumable native save and verify its availability. Record route-warning usefulness, combat-state clarity, avoided manual confirmations, justified versus unjustified auto-stops, outcome-determining decisions and three observed experience defects.

No game code, interface, mechanics, balance, renderer, CI configuration, merge or production activation was changed. Decisions #051–054 remain accepted in their verified scopes.

## Director acceptance

Decision #055 is accepted. Decision #056 addresses the difficulty of connecting fire and melee to losses in the existing round report. The original runtime blocker and recovery above are retained as session history.
