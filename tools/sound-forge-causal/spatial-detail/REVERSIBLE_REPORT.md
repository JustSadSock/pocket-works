# Reversible Spatial Detail Transition Probe

**PASS_LOGICAL_INVARIANTS / TIMING_DEVIATION / DIRECTOR REVIEW REQUIRED.** Base `0af1b1af4fb95a9f0e36b0203991cb637107bb88`. Baseline source, scenario, tests and prior report remain byte-identical. Only a separate offline candidate and its evidence are added.

At a tick with an active fade, evaluate the existing linear weight vector first. If the budget-assigned target is the directional source endpoint, swap endpoints and set the progress offset to `fadeTicks - progress`. The new direction starts with precisely the same vector; remaining ticks equal the old elapsed progress. A third-level target waits as before. The original allocator, thresholds, hysteresis, costs, 7/9 budgets, serialization and downgrade-before-upgrade remain unchanged. The ledger's `current` is the directional source endpoint during a fade, not a claim of full weight. `fadeStart` marks the latest direction segment; `fadeProgress` includes its offset.

## Original 20 s fixture

Baseline A starts Far->Mid at 14.1 s, requests Far at 14.3 s, reaches full Mid at 14.6 s and returns to Far at 15.1 s. Candidate B reverses at 11.2 s because its assigned target is Far despite a Mid distance request. This changes the serialized schedule. Candidate A starts at 14.2 s, reverses at 14.3 s with Far/Mid weights 4/5 and 1/5 and reaches Far at 14.4 s. This is 0.7 s sooner than baseline and 0.1 s earlier than the literal 14.5 s reference; A is fully Far at 14.5 s. No artificial delay or special-case group logic is introduced. No full obsolete Mid. Baseline/candidate starts 18/17, finishes 17/16, removals 1/1, reversals 0/2. Peak steady/hard 7/9 for both; ticks at hard cap 15/20. Same distance requests and assigned targets at every group-tick.

## Additional 2.2 s fixture

A starts Far->Mid at tick 1; Near (third target) at tick 2 leaves the original fade intact. Reversals at ticks 3, 4, 5 preserve vectors [3,2,0], [4,1,0], [3,2,0] (denominator 5); remaining times 200, 400, 200 ms. At tick 6 A disappears during the reverse fade, freeing both representations (total reservation drops by 2 because the Far slot remains reserved). No A state/events at ticks 7–8; at tick 9 A returns with Far weight 1 and fresh Near fade. Both policies converge to Far by tick 20. Peak steady/hard 6/7.

## Tests and reproduction

Python 3.13.5. Eight original tests PASS; seven candidate suite entries PASS including the wrapper that runs all eight baseline tests (six new test methods). Across 222 ticks/598 active group-ticks: exact normalized weights, no third representation, no duplicates, at most one fade, no budget violations, independent additive reservation verification, exact reversal vectors/speed, lifecycle/cleanup, and byte-identical independent process outputs and group-order invariance on both fixtures. No change in distance requests or assigned targets compared with baseline. Scope: two discrete logical fixtures, not arbitrary trajectories, real audio continuity or CPU/voice cost qualification.

From `tools/sound-forge-causal/spatial-detail/`:

```sh
python probe.py scenario.json transitions.json
python reversible_probe.py scenario.json reversible-transitions.json
python probe.py reversal-scenario.json baseline-stress-transitions.json
python reversible_probe.py reversal-scenario.json reversal-stress-transitions.json
python test_reversible.py
```

`reversible-comparison.json` contains event summaries, all five reverse receipts and SHA-256 of the four full tick/event ledgers; full ledgers and test log in the local review package. No audio render, sources, shared engine/API, music, bowed strings, accepted materials or game changes. Wet-track A/B unchanged and blocked. No CI, merge, publication or production integration. Stop for director review.
