# Director Journal 059 — The Ford Assault — Coordinated Attack

**Decision #062**\
**Base** `283c77ed06c1343e8c05ba0ce345a091779710d5`\
**Research branch** `research/ford-assault-coordinated-20261205`\
**Disposition** One full native agent playtest completed. Meaningful tactical variation observed, victory difficulty unqualified.

The sole attempt used Desktop Chromium 140, 1440×900, DPR 1. The deployment save matched #061's complete initial state, including both 528-fighter armies, positions, Adaptive AI at Commander difficulty, the 480-second deadline and the victory conditions. The battle identity was new. Native controls were used throughout. The player observed the same open battlefield, own regiment condition and order feedback. The complete 16-round native history and result were preserved without a restart.

## Decisions and observed consequences

| Time | Decision and consequence |
| --- | --- |
| 0–60 s | Move shooters to separate shoulders and screen the western approach with spears. Stage one sword regiment and leave the second at its original position. |
| 60–150 s | Concentrate both missile regiments on the pikes. Keep spears on the cavalry threat. Pikes decreased from 120 to about 50, and the opposing cavalry routed before the assault order. |
| 150–240 s | Send only swords №2 along the central shallow route. At 180 s retarget crossbows away from the friendly melee toward red spears. The first swords routed at 239.25 s near the eastern edge. |
| 240–360 s | Commit the second crossing echelon, spears №1, through the north side of the ford. Shift their aim further north when they contact the retreating swords. Keep swords №3 at western staging positions. The two lead regiments still interfere and the second loses formation. |
| 360–480 s | Use fresh swords №3 against red spears on the western bank. By 420 s the opposing spears had routed and the blue reserve remained organised. Halt the disordered crossing spears to recover at 390 s. Blue controls the zone at the deadline and the scenario ends in a draw. |

## Matched results

| Metric | #061 | #062 |
| --- | --- | --- |
| First organised regiment in the east-bank core | 251.00 s, spears №1 | None |
| Maximum continuous mission hold | 0 / 90 s | 0 / 90 s |
| Blue physical losses, rounded by the native report | 80 | 69 |
| Blue regiments that routed at least once | 4 | 1 |
| Blue congestion, summed regiment-seconds | 702 | 392 |
| Reserve swords №3 | Moved at 30 s. 277.25 regiment-seconds of congestion. | First staged at 240 s. Counterattacked at 360 s. Zero congestion, no rout, 100% cohesion at finish. |
| Final zone control and outcome | Red, blue defeat at 480 s | Blue, draw at 480 s |
| Final readiness, blue / red | 246 / 160 | 355 / 91 |

An organised exit uses the same position, terrain, live core regiment, rout and cohesion predicates as the native mission. Zone control adds the separate requirement for uninterrupted objective time. Congestion is time in the native `crowding` delay state summed across blue regiments, including overlap in time. The post-battle analysis stepped only through the saved native commands at 0.25-second resolution. It compared every reconstructed round with the corresponding original native save. Discrete fields matched exactly and maximum floating-point discrepancy was below 1e-12 across the two runs.

## Assessment

The modified plan materially improved preservation of the army and turned a loss into a draw. Holding the reserve outside the passage prevented its congestion and left it available for a useful counterattack. Congestion concentrated in the two lead regiments when the first retreated through the next echelon. Consequently this attempt never met the far-bank requirement, even when blue influence put the zone under its control. The scenario already permits consequential tactical variation. Retain its current parameters for research. These two runs leave the availability and difficulty of a sustained east-bank victory open and do not identify a parameter that needs local tuning.

## Evidence

`decision-062-coordinated-attack-evidence.zip` includes original PNGs, native deployment and round saves, the final report, the decision log and the save-derived comparison. No gameplay code, broad CI, production or merge changes were made.

Archive SHA-256 \`8189b87830e1cab64b5fcad39b11aece9d04fdd390a526434545fe4c4793dbf0\`.

## Director acceptance

Decision #062 is ACCEPTED as a completed native tactical comparison. Victory difficulty remains unqualified. Decision #063 is the sole remaining recovery trial from the original 240-second checkpoint; the original first eight rounds are frozen and must not be replayed. See [Director Journal 060](./DIRECTOR_JOURNAL_060.md).
