# Director Journal 058 — The Ford Assault

**Decision #061**\
**Base** `f34ff26e3445e8c0cb3a4f6dcda560d23f10d887`\
**Research branch** `research/ford-assault-20261205`\
**Disposition** ACCEPTED — scenario and technical behavior. Balance unqualified.

## Scenario

«Штурм переправы · Alder Reach» opens from Custom Battle and uses the standard briefing, deployment, orders, round worker, save and report. Both armies have 528 fighters including the guard. Blues have spears, two sword regiments, archers and crossbows (600 muster points). Reds have spears, pikes, swords, archers and light cavalry (635 points). The blue units stage on staggered west-bank lanes. Pikes and spears guard the east approaches, with missile and mobile reserves behind. Existing Adaptive AI on Commander plays the defenders. The compositions and positions were fixed before the single browser run.

The Crossing zone is centred on the authored shallow ford at (598, 460), radius 110 m. The original objective logic measures 90 consecutive seconds of blue control after opposition appears. The preset also requires one live, non-routing blue regiment other than the guard with at least 40% cohesion within the zone's core on the dry east bank. The engine checks the authored river line and water mask. The deadline is 480 seconds. The native 15% readiness cutoff still ends the fight early. If red readiness collapses before blue secures the objective, the preset returns a draw. If red holds the ford at the deadline, blue loses.

## Technical verification

One Chromium 140 agent run at 1440×900 played 16 native rounds from briefing through result without a restart. At 60 seconds a real reload followed by Resume restored the native bytes, the battle identity and both completed rounds. Red won at 480 seconds. Blue still had 246 readiness against 160 and lost 80 physical fighters. Red controlled the ford, with zone influence about 68.58 red to 27.99 blue. The hold counter was 0/90 and the native report explicitly records an unmet objective.

The focused Custom Battle suite passed 19 tests. The new test checked a qualifying east-bank hold, rejection of west-bank or in-channel occupation, the objective deadline and the early readiness cutoff. Ordinary Alder Reach, ordinary Crossing and campaign Crossing matched their baseline initial states and computed rounds. An original #055 round also matched every playback state. No broad CI was run.

## Tactical assessment

1. Separating archer and crossbow approach lines opened useful fire lanes. Spear cover and archer fire broke the exposed red cavalry by 120 seconds. The remaining red infantry still controlled the crossing.
2. The first sword regiment committed before the exit was clear. Pikes stopped it in the channel, it routed, and its retreat disrupted fresh troops at the narrow approach. Releasing the reserve too close behind the first attack made the recovery harder.
3. Red's fresh swords contested the exit after red pikes and spears routed. The lead blue spears lost formation and routed. Blue crossbows reached the east edge late and came under melee before they could establish control. The strongest choice in this run was when to switch from fire support to a fresh crossing echelon. The available time turned a late advance into a loss despite superior remaining readiness.

This was one agent playtest. It demonstrates an objective-driven outcome and a timing/commitment trade-off. Difficulty calibration, repeatability across tactics, and balance remain unmeasured. The successful capture path was verified in a controlled rules fixture.

## Evidence

`decision-061-ford-assault-evidence.zip` contains original PNGs, the native deployment and per-round saves, the restored checkpoint, the exact final report and a chronological decision log.

Archive SHA-256 \`9e4a026000eb18a96e79d1c8b88ba0d906be873018b27e16a98d265ff3581f63\`.

## Director acceptance

Decision #061 is accepted. The single playtest leaves scenario balance unqualified. Decision #062 compares a coordinated attack on the same scenario under identical starting conditions.
