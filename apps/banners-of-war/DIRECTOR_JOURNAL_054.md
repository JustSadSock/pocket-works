# Director Journal 054 — Friendly Congestion Feedback

**Decision #057**\
**Base** `2a1a96980184b38881c5d109c49f4d714a7640f7`\
**Research branch** `research/friendly-congestion-feedback-20261205`\
**Disposition** ACCEPTED — friendly congestion feedback reviewed by the director.

## Mechanism and attribution limit

In `engine.js`, `step` gathers actual sector contacts between live formations after applying movement. A same-side sector contact applies collision push, cohesion loss and a 0.75 velocity multiplier to both participants. It increments each regiment's `causes.crowding` counter and marks both with `delay="crowding"`. The branch then continues before writing the enemy engagement pair. The contact list exists inside that tick. Snapshots and saves retain the delay and per-regiment totals without the friendly pair or a direction of responsibility. Unit proximity and intersecting planned paths cannot recover that attribution from final positions.

An observer attached to this branch in a temporary diagnostic copy reproduced the original 60–90 s round without a change to any regiment field. Light cavalry №4 was the only friendly contact partner of swords №2 during that interval, including the last tick. The same cavalry also contacted spears and archers during the round. The observer was checked against the unchanged engine and stays outside the game code.

## Presentation and native verification

The existing flag annotation pass displays «Дружественный затор» beside a single selected, active friendly regiment with a native crowding delay and an outstanding movement waypoint. It uses the same occupied label zones as the accepted formation and rout marks. The condition checks the committed order and the authoritative state in planning. The status clears as soon as the next state stops reporting crowding. Selection, banners and order ink keep their existing behavior. The game does not draw a link to another formation based on reconstructed proximity.

| State | Source and native observation | Map label for swords №2 |
| --- | --- | --- |
| Free movement | Original #055 at 30 s. Active route and no crowding delay. | Absent |
| Confirmed congestion | Original #055 at 90 s. Active route, `delay="crowding"`, speed 0.563 m/s. | Present |
| Released | Separate native round from original #055 at 60 s. Only the light cavalry's new move order to (510, 400) differs. The final swords–cavalry contact was at 63.25 s. At 90 s the swords are still marching, with no delay and speed 1.186 m/s. | Absent |

At the congested checkpoint a stationary cavalry unit also has the native crowding flag. Selecting it displayed no route warning. The two builds produced identical authoritative state and history from the same native manual diversion. The original #055 files were read unchanged.

The comparison covers three before/after pairs per screen size in Chromium 140 at 1440×900 and touch emulation at 844×390, DPR 1. There were no browser page errors. Only two existing map presentation modules and director documentation changed. No broad CI was run.

## Evidence

`decision-057-friendly-congestion-evidence.zip` contains 12 original PNGs, original #055 inputs, the native released checkpoint, the contact trace and browser verification receipts.

Pixels in the free and released pairs are identical. In the congested pairs, the only changed area is the 157×18 px label beside the selected flag.

Archive SHA-256 \`2533b7c94ec95d2fb97ed23cf4c7457951879cd35fb7a78db43b1c351b6688f7\`.

## Director acceptance

Decision #057 is accepted. Decision #058 uses the original collision pairs to mark participants in a confirmed contact. The original #057 limit and evidence above document the behavior of the accepted base.
