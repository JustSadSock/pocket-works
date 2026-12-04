# Director Journal 049 — Combat State Readability

**Decision #052**  
**Base** `197a39885c8dbd29cad1c6c11b305904c94d070f`  
**Research branch** `research/combat-state-readability-20261204`  
**Disposition** ACCEPTED by the director.

The Alder Reach command field keeps the existing shield and tether. A friendly regiment below the engine's 35 cohesion threshold gets a broken-rank symbol and the caption “Сбит строй”. The native rout flag takes precedence and gets “Бегство”. A standard banner has neither warning. A voluntary withdrawal is not treated as a rout. A compact symbol stands in when the text cannot fit beside the banner, and a short connector ties a displaced caption to its original flag. The accepted close-view banner visibility rules still apply.

The renderer consumes only the existing visible units. The status classifier checks the side before any condition fields; enemy banners cannot disclose cohesion, morale or rout. The mechanics, accepted route overlay and interface panels are unchanged.

## Controlled native round

Alder Reach was opened from a native-format fixture with the blue swordsmen close to the opposing line. The swordsmen were selected by clicking or tapping the map and issued a native Attack against visible red swordsmen. The same round was run before and after for each viewport. Desktop used 1440×900 and touch emulation used 844×390, both Chromium at DPR 1. The top-down and 60° views captured matching paused states from that round.

| Battle time | Blue swordsmen #2 cohesion | Engine rout flag | New annotation |
| --- | ---: | --- | --- |
| 13 s | 36.74% | false | None |
| 15 s | 32.81% | false | Сбит строй |
| 26 s | 18.92% | true | Бегство |

The disorder threshold was first crossed at frame 14; the first routed frame was 25. Camera, playback readout, authoritative frames and the native saves match in both builds. All four normal-state PNG pairs are pixel-identical. The privacy check verified that even hostile objects whose internals were inaccessible never had a condition field read. Browser fog check, native map selection, Attack, pause/seek and return to planning passed. Scoped existing tests passed 54/54. The mobile result is from emulated touch.

The archive contains 24 original PNGs, an original WebM recording, a 9.24 s MP4 trim of the same desktop 60° playback, full native saves exported outside the browser profile, and verification receipts. Archive `decision-052-combat-state-evidence.zip` SHA-256 `e017b1870323de5f0d8aef0e0acbf2d4f3b55df395645b18854b9229c8d98f0e`.

## Director acceptance

Decision #052 was accepted. Friendly banner annotations remain part of the accepted Alder Reach field presentation.
