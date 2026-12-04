# Director Journal 042 — Battlefield Contact Readability

**Decision #045**  
**Base** `319c65eeac69c13fe6febd379a40e9d7c2373b1c`  
**Research branch** `research/battlefield-contact-readability-20261204`  
**Disposition** Ready for director artwork review.

## One visual correction

In the matched tactical frame, the red swordsmen's command shield and its long tether cut through the blue light cavalry. The sides already had distinct cloth colors, but the displaced red label obscured the cavalry's ranks and distracted from the contact line. The close view kept the hierarchy established in [Journal 033](./DIRECTOR_JOURNAL_033.md) and the strategic view still used command shields for navigation.

Unselected, non-routing regiments in contact now place their existing shield behind their physical rear edge at tactical scale (1.8–7 pixels per metre, upper bound exclusive) during playback and replay. The short tether ends at that rear edge. Collision resolution continues behind the regiment and keeps the shield within the viewport. The shield artwork, native hit regions and selected-regiment treatment are preserved.

## Matched local playtest

The normal loopback launcher verified and imported [Candidate #15244108584](https://github.com/JustSadSock/pocket-works/actions/runs/46097554811/artifacts/15244108584), SHA-256 `0ddcfdbf284976394f8100ba9485602356e087f1ea3e5b5271db00ddb4a84d04`. Chromium 140.0.7339.16 ran at 1440×900, DPR 1. Both captures used the same game-authored pre-round save, native confirmation and the round scrubber. The contact is at 120 seconds, round 4, frame 30, with four intersecting sectors for light cavalry #3 and swordsmen #101.

The authority SHA-256 in both runs is `1a9ec7c96af75299a7ec96a887df238f93ac3e59548ebe878cf09e8a38a13044`. Both start at 816 fighters and represent 799 at strategic scale in the contact frame. Camera receipts and per-regiment representation match in all three pairs. Native pointer selection, deselection, camera switching, pan and zoom passed. Both browser runs recorded zero page or art-loading errors. The existing composition and tactical-camera suites passed 3/3 locally.

| Original PNG pair | Scale | RGB pixels changed |
| --- | ---: | ---: |
| Strategic contact | 1.00 | 0 |
| Tactical contact | 3.20 | 2,963 |
| Close contact | 13.13 | 0 |

`decision-045-battlefield-contact-evidence.zip` contains the six unmodified browser PNGs, matching receipts and per-file hashes. Archive SHA-256 `698999d55cf9512ef04a806b60edb770a85718595eb492f423a8c9b05a198839`.

At the tactical scale, weapon direction still depends on tiny silhouettes and formation alignment. At close scale, steel against mottled grass has low contrast in parts of the formation. This iteration leaves those observations for director review.

## Director acceptance

**ACCEPTED.** The director verified the original archive SHA-256 and inspected all three image pairs. The independent comparison found 2,963 changed pixels in the tactical pair and exact pixel identity in the strategic and close pairs. The relocation clears the line of contact as intended.

The director rated the local correction **8/10**. The overall battlefield art score remains **5.5/10**.
