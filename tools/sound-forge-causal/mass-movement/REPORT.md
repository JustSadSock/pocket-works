# Mass Movement Event Scheduling Probe

**PASS — event scheduling only / director review required.** Base `6021b25c362d5a4e2e4b2402cdd76f5a2dce0a5c` (current research PR #1392 head, not modified). One 8 s scene; 12 distinct actors with 510–702 ms step intervals, different initial phases and trajectories. Seed 641292. No new movement engine: `scenario.json` is a caller-authored fixture; `probe.py` expands explicit timed actions and positions, calls existing `action_graph`, `acoustic_layers` and `partitions`.

The native `action_graph` accepts at most eight actors per request. The probe calls it on disjoint actor batches, merges by `(atFrame,id)`, and performs source selection globally before operation partitioning. It checks the native 12-actor rejection rather than bypassing validation. Batches 6+6, 8+4, reversed 3+3+3+3, and reversed individual actors yield the identical plan and layer entries. Operation widths 4.0, 2.7 and 0.5 seconds produce respectively 6, 6 and 16 operations, with identical reconstructed absolute event ledgers including source identity, timing, gain, pan, filters, envelope and delay. Two separate Python processes produced byte-identical events.json and qa.json (cmp). No mix or renderer invoked.

150 contacts, 150 unique IDs, zero duplicate actor/time pairs, no immediate take repeat per actor (including across the pause). Source counts track-0/1/2/3: 43/29/39/39. All four are distinct 18,240-frame existing cuts from the documented wet stony track field recording; not independent recordings. The requested contact is 17,280 frames, with 3,120-frame reflection delay. The source archive and original sample hashes are verified by the existing source-pack copy path; unrelated coin cuts are not generated. `walker-06` freezes its movement clock and position [5.776, 4.288] from 3.200 to 4.800 s. Last pre-stop contact 2.710 s, its scheduled tail ends 3.135 s; first resumed contact 4.910 s. The other actors continue. Alternation, timing and sample identities are retained.

Peak planned concurrent dry contacts: 11 (first at frame 298032); including reflection occupancy: 12 (first at frame 274464). The half-open interval sweep is cross-checked with an independent boundary count. This is scheduled contact occupancy, not measured audible polyphony, CPU cost, aggregate loudness, or artistic quality. No army-audio or production acceptance claimed.

## Reproduce
From repository root with Python 3.13, NumPy and SciPy, and the original `practical.zip` (artifact 15312240168, SHA-256 `bdbcd3aa1f3c02c206b8e7734b5bdc4faaea2f58f125c6c141150b3103cbebec`) in an archives directory:

```sh
python tools/sound-forge-causal/mass-movement/probe.py /path/to/archives /tmp/mass-plan-a
python tools/sound-forge-causal/mass-movement/probe.py /path/to/archives /tmp/mass-plan-b
cmp /tmp/mass-plan-a/events.json /tmp/mass-plan-b/events.json
cmp /tmp/mass-plan-a/qa.json /tmp/mass-plan-b/qa.json
```

Local qualification used the verified original Traveller portable archive 15329764768, SHA-256 `ec6e702342d63655bc7d97b5cdd7fbf0201f221c2f09a58df1b103032bf0d664`, and exact base-HEAD versions of the three Python modules and source lock (Git blob pins checked by the probe). No checkout or network is required for this targeted test. Evidence: `events.json` SHA-256 `e461adb1aa8bd04adf945f1d1db2ad8395dd6dfe08a24ba21aaeb844e064f3ac`; `qa.json` SHA-256 `192a77a9921b78c83308c42cb6a35b0fc343827b8e390569fb8cc6bc55d9a9d0`. No changes to Forge APIs, accepted assets, The Gilded Turn, PR #1392, main, CI, game integration or production admission.
