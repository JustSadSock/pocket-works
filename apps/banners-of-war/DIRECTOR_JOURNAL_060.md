# Director Journal 060 — The Ford Assault — Passage Recovery

**Decision #063**  
**Base** `b12ecfca65df9cd7d32e08882f7e0783533cbeb9`  
**Research branch** `research/ford-assault-passage-recovery-20261205`  
**Disposition** BLOCKED BEFORE RESUME — no alternative attempt consumed.

## Verified checkpoint

The exact original #062 archive `decision-062-coordinated-attack-evidence.zip` (Library ID `libfile_1d91b238268c8191b26b5a91ae969182`) matches its recorded SHA-256 `8189b87830e1cab64b5fcad39b11aece9d04fdd390a526434545fe4c4793dbf0`. All 37 files listed in SHA256SUMS passed. The original `native-240-round.json` (325379 bytes) has SHA-256 `a6121b28230b56ee6f3f20d6ae677d904631d6f1f4a5088411510082728e24b3`. It is a planning-phase save at 240 seconds, round 9, battle ID `970c2af4-201c-49d6-a718-c5a41461d998`. The original state confirms the 480-second limit, far-bank requirement, zero held time, and own spear #1 and reserve sword #3 at 100 cohesion; sword #2 is routed with 26.323 cohesion. No save bytes were edited.

## Existing comparison baseline, not a new playtest

The original #062 continuation has spear #1 cohesion 100, 99.28, 73.77, 47.60, 22.09, 0, 8.47, 31.57 and 54.67 at 240, 270, 300, 330, 360, 390, 420, 450 and 480 seconds respectively. Its native delay at each sampled boundary from 300 through 480 is crowding. These boundary observations do not establish an exact continuous crowding duration after 240 seconds. The existing save-derived comparison gives 392 summed regiment-seconds of crowding over the entire #062 battle, no organised east-bank entry, zero qualifying hold time and a draw at 480 seconds. Do not substitute the full-battle crowding total for the requested post-checkpoint interval.

## Runtime blocker and continuation contract

The exact source HEAD and its branch were confirmed through the GitHub connector, but no local Pocket Works checkout exists. Direct Git reports `Could not resolve host: github.com`. The original Candidate Artifact #15244108584 exists locally and matches SHA-256 `0ddcfdbf284976394f8100ba9485602356e087f1ea3e5b5271db00ddb4a84d04`, but contains visual assets, not a runnable source checkout. No matching runtime ZIP was located in the inspected recent Library archives. Chromium is available; the missing dependency is the exact runnable source tree.

Resume on an exact checkout of the base SHA or its documentation-only descendant, with the original Candidate Artifact and verified native checkpoint. Use the normal interface, observe only player-visible information, and make one alternative continuation without replaying the first eight rounds. Preserve each completed native round outside the browser profile, original PNGs, decision chronology and final report. Use the same mission predicates and native crowding-tick measurement as #062 for both post-240-second continuations. Do not use the known original outcome as player-visible information during play.

The intended alternative is to keep the fresh echelon outside the retreat path until the passage is clear, provide covering fire, and then decide whether and when to advance based on the visible situation. No tactical order was issued. No alternative round, battle result or new PNG is claimed. The outstanding decision between local scenario adjustment and freeze remains open; the runtime blocker is not evidence about gameplay balance.

No simulation, UI, scenario settings, balance, AI, physics or victory-condition changes, merge, CI dispatch or production activation.
