# Director Journal 043 — Combat Action Readability

**Decision #046**  
**Base** `d8bf6f64f1453aefd9811d0cccdf50dc19bba1aa`  
**Research branch** `research/combat-action-readability-20261204`  
**Result** Original evidence delivered. The available assets and reach constraints did not yield a credible visual change.

## Matched source

The stock loopback launcher verified [Candidate #15244108584](https://github.com/JustSadSock/pocket-works/actions/runs/46097554811/artifacts/15244108584), SHA-256 `0ddcfdbf284976394f8100ba9485602356e087f1ea3e5b5271db00ddb4a84d04`. Chromium ran the original Decision #045 native pre-round save and orders through the normal confirm and playback controls. The sample uses the same 60-degree close view, at about 13.13 px/m, 1440×900 DPR 1. Native pan reproduction put the origin within 0.001 px of the #045 capture.

The 7-second MP4 contains 140 captures of the full viewport while the standard 1× playback advanced on a controlled browser clock. The sampled game times span 113.000–119.872 seconds of round 4. For diagnosis, the paused snapshots from seconds 113 through 120 include read-only pose receipts and hashes. The terminal snapshot reproduces the Decision #045 authority SHA-256 `1a9ec7c96af75299a7ec96a887df238f93ac3e59548ebe878cf09e8a38a13044`.

## Why the action reads as two formations

- Light cavalry #3 has an attack order against swordsmen #101, who are braced. Both units have physical contact and their strengths decline during the sampled interval. Their formations and liveries read clearly, but the viewer sees little more than the cavalry creeping toward fixed infantry. The direction of a weapon strike is difficult to infer.
- The tactical render uses separate gates for sector contact and individual sprite contact. In the eight paused samples, the nearest cavalry front-rank anchor is 2.164–2.698 m from the opposing sector. The cavalry's individual reach is 1.5 m with 0.2 m renderer tolerance. The visible cavalry heading uses pinned attack sprites with at most about 1.24 m of forward weapon reach. It logged zero eligible contact miniatures even while physical sector contact was true.
- Each snapshot has 21 eligible swordsmen front-rank miniatures. All use pose 21 under the real brace order. At the actual heading, pinned sword entries 57 and 61 are pixel-identical to idle pose 1. Entries 33 and 37 are also pixel-identical to each other. Comparing the alternate sword crops on the same ground anchor shows the blade staying raised through the sequence while the legs and stance change. Cycling those frames while the swordsmen are planted would change their gait without depicting a readable strike.

Forcing the cavalry into an attack cycle at those distances would suggest weapon contact across a gap. Substituting the available sword cycle would undermine the planted defense. The iteration kept the stock renderer and the accepted Decision #045 flag placement. There is no comparison clip for a changed candidate.

## Evidence and verification

`decision-046-combat-evidence.zip` includes the original video, per-frame receipts, the physical-distance calculation and the isolated atlas crops for the two actual headings. Archive SHA-256 `8209083f52b3132065b211b1dfa477edce6d59f0e80b1f94f919efeef9df44d1`. The motion invariants suite passed locally and the browser capture recorded zero page errors.

## Director closure

**CLOSED / NO-GO.** Decision #046 closes on the documented reach and pose limits. Its stock playback evidence is retained. Decision #047 covers the execution interface.
