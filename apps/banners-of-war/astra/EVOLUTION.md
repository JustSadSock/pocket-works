# Astra V — Living Formations / research journal

## V1 — Local contact anchors (2026-12-15)
Base: `7bd5707c36edf83f8fdcd85bddddad4cf638ab5f` (0.8.25, Astra IV active in ordinary battles).
Branch: `research/astra-v-living-formations-20261215`. No release or main merge.

### Finding
`state.js:layout` keeps fixed lateral files and recomputes rows after losses.
`resolve.js:steer` attracts soldiers toward nominal slots relative to the live
regiment centroid; even contact chasing and bracing retain slot feedback.
`reduce` penalizes deviation from these same slots. `contact.js:sense` already
has spatial neighbourhood data, including an isolated-regiment fast path.
Astra IV's horse traffic and replay format 3 must stay intact.

### Hypothesis
In unbraced infantry contact, a blend of bounded local neighbour-relative
errors and a weak global reference reduces rigid slot restoration while
retaining local structure. Use only same-regiment nearby soldiers with
nearby nominal offsets. No new grid traversal; no checkpoint changes.
For a clean counterfactual, enable only through `profile.livingFormations=true`;
normal gameplay still uses Astra IV until comparative evidence supports promotion.
The global disorder metric is intentionally unchanged; it may penalize deformation.
This does not yet implement reassignable files, obstacle splitting, or group topology.

### Experiment
`node --test apps/banners-of-war/astra/living-formations.test.mjs`
Paired swords and spears fixtures, variants 0–3; no-contact redirect control.
Compare connected fraction, links, overlaps, severe overlaps, displacement,
casualties, morale-related outcomes and P50/P95/P99 tick times. Existing
physical safety limits retained. Deterministic replay checked for variant 0.
The tests are included in the existing chronicles QA suite. Timings are
diagnostic, not a browser FPS or controlled memory benchmark.
Status: V1 complete, not promoted. Universal QA 49424540590, CPU job
152133795896, Validate 49424540637, mobile 49424540532 all successful.
Eight paired combat cases: mean connected fraction 0.99875 -> 0.99850;
mean neighbour count 7.829875 -> 7.854; zero overlaps >25% and zero
severe overlaps in either model. Exact uncontested replay/state parity.
140182 active soldier-ticks, 140166 supported. Weighted physics time/tick
1.016 -> 1.130 ms (+11.3%); perception 0.626 -> 0.784 ms (+25.2%).
Median of per-case P50/P95/P99: 1.010/1.652/3.794 -> 1.120/1.859/2.495 ms.
Timing is noisy, not a controlled benchmark; no visual qualification.
Outcome changed in two sword fixtures, not evidence of better realism.
V1 remains a counterfactual, not the gameplay default.
Next: analyze paired distributions and trace evidence before changing production
defaults; then test persistent local group connectivity, vacancy reassignment,
and pressure without changing horse physics or terrain rendering.

## V2 — Actual-neighbour rows and controlled vacancy (2026-12-15)
Parent: `bb2fc65cc9933f774b598efdb85ae2e75dfd4c3a`.
V1 retains nominal neighbour file relationships, which cannot fill a lost
entire file. V2 uses actual local forward/lateral positions and nearest
left/right neighbours in the current formation orientation. A two-sided
spacing imbalance produces a bounded midpoint correction. Forward
correction is suppressed if the near lane is occupied. No per-neighbour
square root, added traversal, persistent allocation, or save changes.
No-support soldiers use normal slot correction. Test-only selector
`profile.livingFormations='dynamic'`; true remains V1, false/default IV.
Existing brace, march, horse and escape paths stay in place.

Experiment: 4 controlled missing-file starts from a packed native checkpoint,
8 intact paired encounters with IV/V1/V2, exact march parity, deterministic
repeat, and native mass headless scale probe. New diagnostic measures largest
central forward-band gap and centre lane occupancy during seconds 2–12.
Existing severe-overlap, peak stacking and maximum-step constraints retained.
Do not promote solely from better gap occupancy: examine losses, cohesion,
front spacing, performance and independent visual evidence. V2 only changes
the local contact anchor, not full dynamic group topology or obstacle
reformation. Status: V2 qualified as a test-only candidate. Targeted QA 49428285534,
job 152146653546: 23/23 pass. Four gap cases: central lane occupancy
70.075% IV, 69.575% V1, 73.525% V2; largest mean gap 1.2305/1.2385/1.19975 m.
Intact contact: weighted physics ms/tick 0.6322/0.7303/0.6774; connected
fraction 0.99875/0.99850/0.99925. No severe overlap. Mass 4296 probe
had zero candidate active soldier-ticks; not evidence of melee scalability.
V2 remains experimental; no visual qualification.

## V3 — Calm reformation and active mass qualification (2026-12-15)
Parent: `08a22ae2cc0f14f15d86bfa50b0fef9271e01157`.
V2 slightly improved gap filling, but a fixed file can remain empty when
combat ends. V3 reconstructs desired ranks from actual projected positions:
front-to-rear rank ordering, then lateral ordering within each rank, stable
tie-break, centred partial ranks. Actor index, positions and packed save
format unchanged. Reassignment is event-driven (layout/count changes or
depleted checkpoint restore), gated by non-engaging/non-withdrawing order,
no reported contact, no explicit brace, no route. No cavalry or wedge.
Selector `profile.livingFormations='reform'` combines V2 contact with V3
quiet reformation. Slot labels themselves are still derived, not persistent;
cross-round assignment can change. This is not yet full group topology.
Tests: offset uniqueness/centering/physical immutability, four missing-file
marches, exact fresh uncontested parity, deterministic repeat, active
mass-contact probe with explicit opposing orders and engagement assertions.
Full PR regression is deferred. Draft PR #1532 closed without merge;
targeted QA via [qa] pocket-works issue pinned to exact commit. Branch
retained, main untouched. Targeted QA 49431330354: 29/30 pass.
All four quiet gap cases: IV/V2 mean gap 2.30 m, V3 mean 1.17375 m
(-49.0%); centre occupancy 0% -> 100%; no overlaps, exact fresh march
parity. Mass probe failed because stats.hits counts projectile hits only,
not infantry melee. Correct measurement, not weakened requirement.

## V4 — Spatial fragments and reunion (2026-12-15)
Parent: `eee52105e82c7135d398cb22bb6f8cc7c2009fd2`. Test-only `profile.livingFormations='topology'`.
Sample actual same-regiment connectivity at 1 Hz in the existing grid;
bounded adjacency based on spacing, exclude routed/panicking/mounted
actors and walls. Ignore small stragglers; for substantial fragments
remove a bounded share of common slot error while retaining global
reunion force. Recompute rather than store membership in the checkpoint.
Cost: 19 bytes/actor typed scratch plus one bounded neighbour pass/sec.
Only affects calm non-braced/non-engaging movement; no combat topology yet.
Test four split native checkpoints, deterministic reunion, exact fresh
march parity and existing dry-field house passage. Mass probe now records
actual successful melee hits and combat seconds in baseline and variants,
with optional diagnostic counter (no RNG/physics change). Require both
actual hits and contact. Targeted QA only; no release. No visual claim.

V4 measured in run 49432643297, job 152161676949: 36/36 passed.
Four split fixtures: mean reunion 3.525 s IV/V3 versus 6.425 s V4.
Obstacle advance 30.069 -> 33.217 m, cohesion 73.211 -> 68.387,
end largest component 0.53 in both. V4 not promoted.
Active mass probe 4200 actors: IV/V2/V3 successful melee hits
1434/1390/1390, contact seconds summed over regiments 593.8/592.1/592.1.
Physics total 6912.51/7292.572/7364.283 ms per 30 s round; V3 +6.5%.
P50/P95/P99 IV 26.594/29.094/33.720, V3 29.065/30.393/30.896 ms.
Zero >50ms ticks. V3 local active 532474 soldier-ticks. CPU headless only.

## V5 — Obstruction-conditioned fragments (2026-12-15)
Parent: `d4ebcfca4ff43d4235538bf3c91d52fab99331f0`. Test-only selector `adaptive`.
V4 weakened reunion even without any obstacle; preserve it for comparison,
do not promote. V5 skips component scans for groups outside native house
proximity cells. For substantial fragments near houses, relax the common
slot error only when >=8% (at least one) of the component's actors have
actual native wall intersections along their bounded slot restoration
direction. Clear components keep normal reunion force. 21 bytes/actor
topology scratch, including optional uint16 blocked count; no save changes.
New four exact no-wall parity checks, two-round obstacle recovery,
fresh healthy march parity and adaptive variant in active mass probe.
Separate diagnostic records minimum connected fraction, first split and
stable reunion after split (rather than counting initial connection as
successful recovery). No collision thresholds relaxed. Main untouched.
CI pending; no visual or performance qualification.

V5 run 49433626230, job 152165199258: 42/42 pass. No-wall fragments
exact state/replay parity with V3, mean reunion 3.525 s. Obstacle first
round advance IV/V4/V5 30.069/33.217/29.892 m, second-round stable
reunion IV 23.5 s, V4 not observed, V5 24.2 s; final largest component
0.96/0.95/0.96. Thus V5 removes open-ground penalty but loses V4
advance benefit; not promoted. 4200-actor mass physics 10240.787 ms IV
versus 11931.317 ms adaptive (+16.5%); P95 42.353/48.797 ms,
11 ticks >50ms adaptive versus 0 IV. Topology itself 3.846 ms total,
zero active, identical outcomes to reform. Runner/JIT effect plausible
but unproven; do not dismiss regression.

## V6 — Pedestrian compression feedback (2026-12-15)
Parent: `b5dbc50b9aff24b994fb26a71f4fc0c204a864cd`. Test-only selector `pressure` builds on V3/reform,
not on unqualified V4/V5 topology. Measure actual first-sweep
pedestrian body compression within existing Grid.project pair traversal.
Previous solved load, exponentially decaying, bounds forward chase
effort by up to 55%; no change to negative radial velocity, lateral
slot pull, collision constraints, attacks, braced actors or mounted
motion. 8 bytes/actor typed scratch, no persisted checkpoint state,
so continuous pressure across round boundaries is not yet addressed.
Optional measurePressure collects identical diagnostics without feedback.
Six dense paired encounters, deterministic replay, uncontested parity,
cavalry impact smoke, repeated ABBA mass contact benchmark (~2100).
Check compression, successful hits, casualties, physical limits, timing.
No claim of improved physics until results. Targeted QA only.

V6 run 49434608437, job 152168413266: 51/51 passed. Six paired
encounters: peak compression declined in all; replay overlap count
22 -> 1, no severe overlap. 2100 actors ABBA repeat: accumulated
compression 102851.214 -> 82403.929 (-19.9%), peak 1.1742 -> .9121,
successful melee hits 683 -> 573, losses 209 -> 172, 254948
pressure reactions. Deterministic repeated outcomes. Mean P95
17.3025 -> 17.1725 ms, zero >50 ms. Cavalry probe identical 51
impacts and all reported combat stats. V6 selected for further research;
no evidence of historical fidelity or browser FPS yet.

## V7 — Directional compression and balance (2026-12-15)
Parent: `c8dc9e2f1d7765fbf362e6009d61c3c0e2c7ee4a`. Experimental selector `balance` extends V6.
Accumulate opposing compression normals in the existing collision
pair pass. Symmetrical loads cancel directionally; coherent one-sided
load accumulates temporary balance debt. At threshold unbraced,
non-routing infantry briefly reduce motion and acceleration, then
recover when load clears. No extra impulses, injury rules, collision
constraints, poses or save schema changes. Functional movement
recovery, not a rendered fall or true biomechanics. Scratch 16 bytes
per actor beyond V6. Diagnostic-only measurement for V6 comparisons.
Unit checks for cancellation, sustained load and recovery, six paired
native encounters, deterministic replay, quiet march, cavalry smoke
and independent mass ABBA. CI pending, no release.

V7 run 49435529454, job 152171593788: 58/62 pass. Controlled
directional and recovery tests passed, ordinary march passed.
Three native infantry fixtures had 1,3,1 episodes; three other
fixtures and mass probe failed the active response requirement.
Cavalry had 10 episodes and 50 vs 51 impacts. V7 not promoted.
V7 double-attenuated coherent load (vector cancellation then ratio)
and had a very short debt decay. Missing results logged before
assertions in next experiment.

## V8 — Accumulated directional load and checkpoint continuity
Parent: `4eb95bb9cc49c28567af2d5e965c366aaea6386e`. Revise experimental balance selector, V7 commit
retained as comparison point. Use vector magnitude (already cancelled
opposing contacts), bounded by total compression, with .025 noise floor;
decay .90 rather than .72, unchanged .62 instability threshold.
Recovery duration scales with accumulated debt .55-.83s. No new poses.
Serialize three Float32 channels (pressure, debt, remaining) in optional
balanceV1 sidecar, 12 raw bytes/actor, length/count/range validation.
Base checkpoint v3 actor buffer unchanged. Default IV and V6 unchanged;
experimental balance state is consumed only by balance mode.
Retain all six active-response assertions and mass assertion; add
small sustained load, strict checkpoint round trip, native second
round deterministic restore. Longer decay test uses a 6s recovery
window appropriate to longer memory; still requires debt <.01.
No topology promotion, no main changes, no release. CI pending.

V8 run 49436446488, job 152174749521: 64/65 pass. All six
native encounters and mass active-response probes pass, state
sidecar round trip and native restore pass. Quiet march fails:
6 episodes despite no combat. Mass 2100 actors: 6159 episodes
(2.93 per initial actor), 36877 active soldier-ticks, accumulated
compression 88714.35 -> 85927.07, hits 570 -> 594, losses 177 ->191.
ABBA P95 mean 26.8645 ->26.776 ms. No >50ms. V8 not promoted:
overresponsive and repeated trigger while continuously loaded.

## V9 — Episode hysteresis and combat qualification
Parent: `1cab980915b73ee5e4e159c24400b2c3294990c6`. Keep V8 dose, entry threshold .62 and recovery
duration, but require native target or regiment contact for initiating
the combat instability response. Quiet compression remains measured;
quiet congestion falls are outside current qualification. One episode
latches until timer expired and actual accumulated load falls below
.18. Do not reset debt upon triggering. Persist latch in version-2
experimental sidecar, 13 raw bytes per actor, read v1 records
conservatively. Existing v3 core checkpoint unchanged. Preserve all
previous active-response and quiet exact-parity assertions.
Add continuous exposure, unload/rearm, quiet load and latch restore
checks. Diagnostic split qualified/quiet exposure and rearm count.
No renderer or publication changes. Targeted CI pending.

V9 run 49441486314, job 152191996042: 66/68 passed. Quiet
march exact parity restored, all native and mass, continuity,
latching and rearm tests passed. Old sustained-load tests sampled
remaining only after a single episode had already ended; fix to
observe any active recovery across original fixed window and
require exactly one episode plus latch. Mass 2100: V8 6159
episodes -> V9 1956 (-68.2%); active 11702 soldier-ticks;
V6 vs V9 compression 88714.35/89284.09, hits 570/544,
losses 177/166. Matched diagnostics P95 21.7055/21.6695 ms.
No >50ms ticks. V9 promising but not qualified.

## V10 — Direct impulse and observable instability
Parent: `86e2b8d9c6c317f6d35576a861709f931e179db6`. Fix two stale point-in-time assertions, retain
the original time windows and require observed active interval,
one episode and retained latch. New experimental selector
`impactBalance` extends V9 with explicit magnitude of a native
cavalry kick, recorded on the actual victim, no duplicate momentum
or new damage. Strong impulse >=2.5 qualifies instability even
before a target is acquired; bracing reduces debt. Reuse existing
stagger pose 3 during recovery when no committed action is playing.
Prevent new melee/ranged action starts while recovering; committed
actions continue. This is not a prone/fall animation or biomechanical
fall model. Scratch +4 bytes/actor over V9; sidecar unchanged.
Tests: controlled strong/weak direct impulse, three cavalry matchups,
four independent infantry seeds, exact quiet parity. Record actual
impulse responses, existing stagger samples and delayed starts.
V9 remains independently selectable. No changes to renderer or main.
CI pending.

V10 run 49445555825, job 152205902442: 77/77 passed.
V9 lifecycle checks fixed; direct impulse controlled check passed.
Cavalry archers/infantry/pikes: candidate impacts 58/58/29,
direct instability episodes 17/3/0, held starts 2/22/15.
All four independent infantry seeds had zero replay overlaps/deep,
observable recovery, no direct cavalry signal. Quiet march exact.
V10 selected as experimental basis; no browser visual qualification.

## V11 — Friendly stream interaction
Parent: `0ba53a0e0e68bec371ba100296305accab2c3246`. Selector `friendlyFlow` extends V10.
Existing perception traversal predicts cross-regiment pedestrian
traffic using current velocity projected into commanded direction.
Bound forward motion behind blocking friendly streams, prefer open
shoulder (rightward tie-break), retain lateral separation and collision
authority. No changes to mounted, routing, braced or targeted combat.
Same diagnostics on V10 baseline; count friendly foreign proximity,
first-sweep cross-regiment compression, and progress per regiment.
9 bytes/actor scratch. Eight native paired crossings and head-on
encounters, deterministic repeats, isolated march/melee exact parity,
no friendly casualties or deep overlaps; measure progress and cohesion.
This is a candidate, not a proven improvement or full post-contact
reorganization. No renderer/main changes. Targeted CI pending.

V11 run 49449708194, job 152220013528: 87/87 pass. Eight
crossing/head-on fixtures: total replay overlaps 204 -> 1; no deep
overlaps, no friendly casualties. Cross-regiment compression fell
in every case. Progress fell for every tested regiment; mutual
braking remains unresolved. Isolated march and melee exact parity.
V11 is not yet a qualified traffic improvement.

## V12 — Coordinated friendly traffic
Parent: `76faf46d3b251e568c412622aece339ff89bec43`. Experimental selector `priorityFlow`.
Pairwise stable right-of-way for moving crossing formations (lower
native regiment id has priority; not a historical command doctrine).
Priority exempts only anticipatory braking at distance; close-body
avoidance and native solver remain. Head-on streams use consistent
local rightward bias and a bounded approach speed floor only with
clearance. V11 remains selectable. No new per-actor scratch arrays.
Eight 90-second paired traffic cases including four independent
fixtures, three selectors (V10/V11/V12), measure cumulative
compression, overlaps, progress, cohesion, and native order
completion. Require both regiments >70% progress, no casualties or
severe overlaps; report actual completion separately. Pair policy
unit check, isolated march/melee exact parity. Targeted CI pending.

V12 run 49453767658, job 152233773361: 96/98 passed. Both
failed dense perpendicular fixtures (seeds 0,4), final progress
.614/.541 and .598/.656. V10 passed 8/8 at >70% goal progress;
V11 0/8, V12 6/8. Head-on cross compression summed V10 6183.33,
V11 8258.03, V12 2934.88 (-52.5% vs V10). V12 not promoted.
Need earlier coordination before dense perpendicular mixing.

## V13 — Formation crossing reservations
Parent: `dae094f4ef83e353d41083a8aa76baf2aa3dc92a`. Selector reservationFlow extends V12.
For nearby friendly marching regiments with intersecting finite
path segments, determine intersection and actual live-body extents.
Lower native regiment id has priority (prototype convention).
Limit only the yielding stream's commanded forward velocity before
the shared crossing, leaving native per-actor slot correction,
contact/terrain projection and collision avoidance intact.
Release based on rear and crossing-width clearance, no reverse
movement, no command edits, no persistent new state. Do not reserve
if winner cannot clear its goal. V12 remains an unqualified
measured comparator. Apply unchanged >70% per-regiment 90s gate
to V13; same eight fixtures and four selectors, no severe overlaps
or friendly casualties. Explicit reservation activation, geometry
unit tests, isolated parity. Targeted QA only, no publication.

V13 run 49457811904, job 152247374295: 97/101 passed. Four
perpendicular failures were the obsolete requirement for active
local collision avoidance; reservation prevented all actual foreign
contact. All eight cases passed the original >70% final progress
gate, all four crossings reached .958-.965 progress by second
round, zero cross compression and overlaps. V12 perpendicular
compression 6125.84 and 204 overlaps. V13 head-on exact V12.
Fix activation assertion to require reservation actuation for
crossing, local head-on actuation for head-on; retain progress and
all safety criteria. No deployment.

## V14 — Reorganization after mixing
Parent: `eb6efd4be7ebf919e6a4ef1df497d29f5a289c26`. Selector reorganization extends V13.
Count actors in actual close foreign-friendly pedestrian proximity,
arm after sustained mixing; wait for separation and absence of
enemy targets/contact before a spatial slot reassignment. Reject
reassignment unless squared restoration distance improves >=15%;
no positions or momentum edited. Pending events and accepted
Float32 offsets stored in optional versioned sidecar; core v3 and
balance sidecar unchanged. New controlled spatial reassignment,
state round-trip, event lifecycle, four independent initially
interleaved native fixtures across three rounds, isolated parity.
Native fixtures report actual cohesion and progress, not merely
slot cost. Prior V13 gate corrected for the prevention mechanism,
not relaxed progress/physical gates. No publication. CI pending.

V14 run 49461967282, job 152261165356: 104/108 passed.
V13 crossing qualifications all pass. Controlled reassignment,
sidecar and lifecycle pass. Native mixed scenarios detected 2
pending groups each, but none cleared proximity enough to trigger
reassignment within 90s. All four exactly matched V13 movements.
No severe overlaps or losses. V14 not promoted.

## V15 — Active disentanglement
Parent: `ef7d0711434872b56a83e2010a84bc6e3fc4fc9d`. New selector disentangle.
Once sustained mixing is detected and no enemy/contact/brace/
withdraw/reservation condition applies, attempt spatial remap once
before separation, keeping the original 15% squared-error gate.
Final reassignment still occurs only after clearance. Persist the
early-attempt latch in compatible optional sidecar. Relax predictive
braking only in already-entangled diverging streams, outside 1.25m
forward clearance; never bypass collision solve. V14 preserved as
measured comparator. Original four native cases, require actual
accepted reassignment and no final route regression vs V13 (1m
combined tolerance). Same safety/casualty gates. New once-per-event,
restore, threat and isolated parity checks. No publication.

V15 run 49465869376, job 152274213520: 110/112 passed.
Eight early remaps accepted, exact offset restore confirmed. Four
mixed fixtures: 52->0 replay overlaps, ~8355->4736 cumulative
cross compression. Initial 30s average friendly cohesion roughly
34.2->69.1. Dense seeds 0,4 failed unchanged progress gate,
no mixing event completed within 90s. V15 not promoted.

## V16 — Goal-directed disentanglement
Parent: `26ca3a1a06ebc6cf85e2c41397d2128384158c48`. Selector extraction extends V15. For groups
with a pending actual mixing event and current near foreign
friendly peers, derive a bounded separation direction from the
difference of original goal directions. Require both groups
eligible, diverging goals, no enemy contact, withdrawal, brace
or traffic reservation. Reduce slot correction to 18% only
during extraction; retain actual velocity/acceleration, terrain,
collision and short-range avoidance. No position edits or
new orders. Per-group transient peer set only; no per-actor
arrays. Restore ordinary slot correction after separation.
V15 measured comparator; retain original progress and safety
gates and add explicit full clearance of both mixing events.
New symmetric direction and exact isolated parity checks.
No publication. Targeted CI pending.

V16 run 49469866571, job 152287401771: 115/115 passed.
All four initially intermixed fixtures cleared both events (8/8),
no pending groups by end of second round. Average final friendly
cohesion V13 57.18, V15 66.70, V16 99.16. Total remaining goal
distance 157.46/170.51/16.15m (8 regiments). Compression
8354.64/4736.12/1394.84, overlaps 52/0/0. Exact isolated
parity, checkpoint latches and sidecar passed. V16 selected
as unified Astra V candidate, pending combined qualification.

## V17 — Whole-stack qualification
Parent: `74b62c6ef7fa56e974cd8d5d69eb0a0497ce00e7`. No engine behavior change. Exercise the existing
extraction selector which includes dynamic rows, depleted reform,
compression response, impulse/recovery, traffic priority/reservation,
spatial remapping and disentanglement. Do not combine rejected
V4/V5 topology changes merely for feature count. Compare actual IV
without extra diagnostic buffers, not the matched-diagnostic proxy.
ABBA/BAAB active 2100/4200 actor native contact, deterministic
repeat states, p50/p95/p99 and long ticks, memory deltas (GC
dependent), serialized checkpoint sizes. Native 3-round 2100
replay with safety, checkpoint restoration. Independent crossing
and head-on seeds, cavalry and combined arms, obstacle passage
and reunion with unchanged constraints. Tick budget 100ms,
not rendering FPS. All previous tests retained. No main or
worker default change, no full-project regression/publish.
Targeted QA pending.

V17 run 49473953681 job 152301087020: 127/127 passed.
2100 mass ABBA mean physics IV 6086.415 -> V 6824.674ms (+12.1%),
p95 26.0775 -> 28.281; 4200 BAAB physics 13196.4085 ->
15039.7985ms (+14.0%), p95 50.8065 -> 57.812. No >100ms
ticks, deterministic repeat states. 90s 2100 replay overlaps
712 -> 37, deep zero, balance restored rounds 2/3. Independent
traffic, cavalry, combined arms, obstacle passed. V16 extraction
selector is qualified for research continuation. Browser and
integration performance qualification still outstanding.
Rejected adaptive topology is not included.

## VI.1 — Individual fear and local propagation
Parent: `bb5849e8028555ad17f7332ef1f843e1cf51171a`. Opt-in humanFactor localPanic alongside V
extraction. Previous-tick panic snapshot for local fear sensing,
deterministic heterogeneous susceptibility and sustained exposure,
no instantaneous group-morale-to-panic conversion. Aggregate
rout still follows actual panic majority or catastrophic loss;
remaining actors withdraw without being forced into panic pose.
Existing group command and victory semantics remain. Personal
nerve and panic use core v3, exposure optional humanV1 sidecar
4B/actor, snapshot 1B/actor. No extra RNG draws. Preserve V
selection and production default. Controlled chain (reverse
iteration), calm/routed individual, sidecar tests, six native
vulnerable-regiment seeds with per-tick timelines, deterministic
round continuation, exact quiet march. This is first psychological
experiment, not qualified or complete human factor. No publication.

VI.1 run 49478192346 job 152315037006: 137/138 passed.
Seed0 body-stacking gate before diagnostic log, exact failing
mode not known. Five remaining paired fixtures: max single-tick
flee fraction IV/V .767/.079/.422/.609/.728 versus VI1
.064/.055/.078/.054/.089; no deep overlaps. All five VI1
vulnerable regiments eventually fully panicked; many renewals
after disengagement indicate self-sustaining fear. More losses
in retreat, not a demonstrated balance improvement.

## VI.2 — Decaying threat credibility
Parent: `7be349c4ec75f71583e86f46a4ab42a1a244a917`. Independent selector boundedPanic.
Direct local foes replenish threat credibility, social propagation
uses previous-tick panic and credibility with strictly lossy relay.
With no external stimulus maximum credibility decays every tick,
even in a closed loop. Social fear is weighted by credibility;
panic expiry and normal recovery remain personal. New v2 optional
checkpoint saves exposure and credibility, v1 still readable.
13B/actor scratch. Pressure feedback for forward retreat effort
when compressed; no collision/terrain change. Six paired native
seeds (V, VI1, VI2), log every comparator before safety; unchanged
physical gate applies to candidate, tightened single-tick panic
gate <20%. Old failures are reported not erased. Closed loop,
causal chain, checkpoint, quiet and native continuation tests.
No default change, no publication.

VI.2 run 49482360168 job 152328917635: 142/142 passed.
All six vulnerable native regiments ended with no personal panic
while remaining routed. Max new fleeing fraction per 100ms
V .767, VI1 .089, VI2 .078. Replay overlaps 71/42/3; deep 0.
V seed0 peak 4 failed the preexisting gate (380 actors); VI2 peak0.
Survivors vulnerable groups V715, VI1 658, VI2 619. Not yet a
qualified retreat balance improvement. In VI2 seed0 panic rose
0->118 then subsided by 25.1s; no panic in next 30s round.
No serious overlaps. Threat memory and controlled loop tests pass.

## VI.3 — Conscious local defensive withdrawal
Parent: `9cdc10a5e3244b432eb92c76663867c2250e785a`. Selector defensivePanic extends VI2.
Between obeying attack and panicking, vulnerable pedestrian actors
with direct nearby opponents, low personal nerve, low group morale,
and locally failing allied support can perform a bounded backward
step while facing the opponent. No collective order edit, no
forced rout, no teleport, no cancellation of committed actions,
no changes to horses or braced troops. Fallback derived from
previous-tick panic and current threat each tick, no new persistent
state, 4B/actor scratch (17B total human factor). Six paired native
seeds vs VI2, retain prior tests and safety gate, explicit actuation
and <20% simultaneous panic. Record losses and retreat positions;
do not claim reduced losses before comparison. Additional healthy
combat/march controls and deterministic continuation. No publication.

VI.3 run 49486869418 job 152343833172: 153/153 passed.
All six vulnerable fixtures improved survivors, 619->657 total
(116->78 losses, -32.8%). Replay overlaps 3->1, deep zero,
max new panic per tick .078->.064. Panic ended in 6/6.
Defensive actuation in all six. Healthy march exact, sword
control practically identical, spear control exact physical
outcome. VI3 selected for further psychology development.

## VI.4 — Individual exertion
Parent: `68a56181d099b3d2f8908f87d257130f1a4c04d7`. Independent physiology individual option
with VI3 defensivePanic + V extraction. Separate personal
fatigue initialized from native group fatigue for old checkpoints.
Accrue actual velocity, direct contact, committed attack starts,
bracing under contact, compression, flight; rest in safe inactivity.
Rider locomotion exertion reduced, not an equine fatigue model.
Personal values replace shared fatigue in attack probability,
reload/cooldown and shot spread. Pedestrian movement correction
relative to aggregate (guide already uses group pace).
Group fatigue now survivor-weighted mean. Optional exact versioned
physiologyV1 sidecar, 4B/actor persistent, 5B scratch including
work flags. No panic coefficient change, no rotation yet.
Six native paired mixed-arm/vulnerable cases, actual contact and
heterogeneity gates, strict bounds/restore tests, isolated rest,
three-round 2100 actor stability and repeat. All previous tests
retained. Timing diagnostic, not browser FPS. No production
default change/publication.

VI.4 run 49491307993 job 152358569921: 163/163 passed.
All six paired native cases and 90s 2100 replay passed;
heterogeneity, rest and exact survivor-mean/checkpoint verified.
Mass peak personal fatigue 15.14/27.80/32.90; p95
27.005/25.928/17.307ms; overlaps 15/30/85, deep zero.
VI4 individual selector retained for comparison.

## VI.5 — Local fatigue relief
Parent: `ead219c06b2e5be779cb488d683312f065770ae6`. New physiology rotation option, VI4 retained.
A tired infantry actor in contact can request a nearby fresher
same-regiment soldier from an adjacent rear lane. Minimum fatigue
12 and difference 9, actual threat/contact and formation health,
no mounts/ranged/brace/rout/withdraw/hold. Disjoint pairs committed
after sensing, stable preference for larger fatigue difference.
Temporary bounded physical movement only; no actor identity,
coordinate, momentum, slot or attack commitment swap. Relieved
actor stops new attack starts, existing actions complete.
Success measured from actual forward passage and fresh actor
reaching enemy contact band; timeout and cooldown. Persistent
optional sparse checkpoint for active pairs/cooldowns. 21B/actor
scratch. Four tired-front native pairs, independent no-contact
parity, checkpoint validation, 90s mass comparison including
spontaneous relief activation. No claim of effective rotation
before tests. No default change or publication.

VI.5 run 49495735844 job 152373424173: 169/171 passed.
Tired-front fixtures 182 starts, 7 completions; seed0 61/0.
Natural mass 137 starts, 2 completions over 90s; no deep overlaps.
Rested ticks 0, incomplete record could pass due to stale arrays.
VI5 not qualified; individual physiology retained.

## VI.6 — Covered lane handoff
Parent: `e193f7bb8b3a538cfd1721d2aaf58c651748c65c`. Independent handoff selector. Stage 1
reserve approaches in its own fixed local lane while old front
continues native fighting. Stage 2 begins only with actual nearby
reserve contact and depth; old front withdraws, reserve fights
normally. No coordinate changes, no artificial attack cancellation,
unchanged collision projection. Stable axis tied to initial visible
enemy, formation alignment gate, at most ceil(4.5% of survivors)
active pairs per regiment, six-second timeout. Same depth and
contact completion gate. Sparse v2 record stores phases/lanes;
transactional validation checks incoming reciprocal rows, no
stale-array acceptance. Legacy active pairs cancelled with cooldown
on cross-version import. VI5 comparator preserved; new candidate
must complete in all four native tired-front fixtures and improve
natural mass completion count. Previous safety gates retained.
No publication.

VI.6 run 49500719150 job 152390451787: 171/173 passed.
Tired-front 112 starts, 35 handoffs, 2 completions; seeds0/4
failed actual passage. Mass 98 starts, 7 handoffs, 3 completions;
replay overlaps 163->56 vs VI5, zero deep. Save validation passed.
VI6 not qualified. Lack of passage is measured; blocking by
nearby allies is a hypothesis, not yet isolated.

## VI.7 — Local withdrawal corridor
Parent: `33dc2d5ec9d9d32f4c0990b9cd3b59f2d3ebc5b6`. Independent corridor selector extends
covered handoff. When an actual covered withdrawal begins,
nearby same-regiment uncommitted rear actors in a bounded
3.6m by 2.36m corridor give a lateral/rear yielding impulse
to their desired velocity (not body position). Excludes actors
in melee range, committed actions, brace, panic, active pairs.
Stable strongest local request, no new persistent buffers;
phase2 receives own six-second budget, existing v2 sidecar.
12B/actor additional scratch. Cancellation causes and phase
timeouts logged separately. Retain exact completion definition,
strict safety, prior controlled tests, compare against VI6 on same
four tired fronts and 90s spontaneous mass. No publication.

VI.7 run 49506003813 job 152408588205: 174/175 passed.
Small fronts 14 completed vs VI6 2 (all four seeds passed).
Mass 104 starts, 5 handoffs, 2 completions; 29 overlaps vs
56 VI6 / 163 VI5, deep zero. Mass cancellations 62 panic,
34 approach timeout, 2 withdrawal timeout, 2 order, 1 death
(including carried pairs). No spontaneous improvement; not qualified.
Corridors help withdrawal, but reserve approach remains bottleneck.

## VI.8 — Ready local relief
Parent: `1c7006026d5896b10848916e5db437643d6a81b2`. New readyRelief selector includes VI7.
Prefer short lateral near-front replacements over deep reserves;
same-rank candidate permitted only if actually in contact band.
Keep minimum fatigue12/difference9, disjoint pair limit, actual
enemy alignment, native collision and panic/command cancellation.
Immediate covered handoff requires contact and original phase2
depth condition. No relaxed completion gate or artificial position
exchange. Track immediate handoffs separately; compare VI7 and
VI4 on four original tired fronts and same 90s mass battle,
require more mass completions than both VI6 (3) and VI7.
Retain all controlled safety and checkpoint tests. No publication.

VI.8 run 49511353397 job 152426937610: 177/177 passed.
Four tired fronts 115 starts, 46 handoffs, 22 completions.
Mass 97 starts, 40 handoffs, 34 immediate handoffs, 6
completions; overlaps 95 vs VI7 29 and VI4 130, deep zero.
All original gates passed. Candidate readyRelief accepted for
research, but rest following completed relief not demonstrated.

## VI.9 — Reserve recovery after relief
Parent: `6e9c24dd62b567e1a85cab6263151eae27d6f572`. Independent reserveRelief selector extends
VI8. Only a physically completed relief grants the old front
an 8s local reserve opportunity, goal 2.4m behind actual exit
position. Uses ordinary motion and collision, bounded pace,
no forced recovery or fatigue bonus. Cancels on panic, rout,
death, hold, brace, explicit withdrawal; committed attacks
and native melee remain available. Individual fatigue reduction
is measured from the native physiology, not assigned from
role. Separate optional transactional reserveV1 sparse record,
12B/actor scratch. Preserve VI8 qualification tests; four
paired small scenarios, mass 90s recovery and replay, strict
safety and completion >3. No publication.

VI.9 run 49516756004 job 152445649465: 184/184 passed.
Small fronts 20 completed, 226 measured recovery ticks;
mass 8 completed, 233 measured recovery ticks, 2.3899
fatigue points recovered in total. Mass overlaps 206 vs VI8 95,
deep zero. Reserve recovery works, effect modest; still research.
Native demo run 49525573724 captured rout and rotation.
User observed lateral spiral in routed infantry. Inspection:
guide turns u.a while steer computes slot error in that rotated
frame, even in rout; individual panic also adds dx/dy slot pull.
Reform and reorganization are intentionally excluded in rout.

## VI.10 — About-face and released flight
Parent: `bbd939d67bd9e511e1cfe539056e1a9d639aba06`. Opt-in adaptiveTurn, tested over VI9.
Calm foot move/run/advance reversal >=150 degrees flips formation
reference by pi, reverses both desired slot axes, then turns
residual angle normally. Actor identity/position/velocity intact.
Existing reorg sidecar preserves offsets. Actual actor facing
brakes early backward motion; moderate wheel unchanged.
Individually panicked and collectively routed foot actors release
all slot correction, retain threat avoidance/native projection.
Non-panicked routed survivors follow exit velocity; eventual calm
rally can rebuild from actual positions. Existing disorder/morale
model deliberately unchanged in this experiment. Horses unchanged.
Add deterministic four paired reversal cases, 30-degree parity,
initial rout, four natural panics, physical checkpoint invariance.
No publication.

VI.10 run 49529051717 job 152488460057: 194/195.
Four exact reversals: baseline lateral travel 7.48–8.77m
per soldier, candidate zero at 5cm replay precision. Natural
panic four seeds: lateral travel reduced 77–92%, zero overlap.
Initial rout case ended at 5.3s (no intact friendly reserve);
failed absolute 20m requirement despite improved 6.61->9.31m.
Fix fixture with distant friendly reserve and explicit 30s
observation; preserve all movement and physical thresholds.

## VI.11 — Exhaustion and personal resilience
Parent: `15676ad690113c0ab97f1c14071acfb67ba64ddd`. Opt-in exhaustion on VI10/VI9/VI3.
Fatigue above 35 increases bounded threat susceptibility,
reduces delay by up to 22%, and increases actual threat nerve
cost by up to 28%. No spontaneous panic, no modification below
threat gate, no random draws or new persistent state. Severe
fatigue increases vulnerability to existing melee by up to
22%, weakens effective shield interception proportionally;
armor, weapons, attack commitment unchanged. Not a new duel
system. Deterministic onset comparison, exact calm parity,
four paired tired combat cases, strict physics and fear gates.
Keep prior qualification tests. No publication.

VI.11 run 49532132701: test module failed to parse because
updateHumanNerve was imported twice. No simulation executed.
Remove duplicate binding only; all assertions remain unchanged.

VI.11 corrected run 49533113147 job 152502652129: 202/202.
Controlled exhausted onset 24->12 ticks, calm exact.
Four native exhaustion cases group rout 127/108/130/107
->105/83/102/85 ticks. No overlap; survivors increase because
earlier flight ends melee. Shield modifier not separately exercised.
VI10 initial routed 30s: forward 33.53->53.14m, lateral 9.01->0.

## VI.12 — Regrouping
Opt-in regrouping over VI11. Routed foot unit must accumulate
8s of uninterrupted safety, morale >=25, <=3% panic before
starting assembly. Threat uses live envelope plus 65m; abort
on enemy proximity or >10% panic. Freeze actual centroid,
assign slots from real locations, retain bodies, momentum,
collision, native fatigue/morale; no new attacks while routed.
Rally requires >=85% settled, >=90% nerve >=25 without panic,
RMS slot error <1.2m, max <4m, zero panic, legacy 60s,
morale >39/cohesion >38 for 2s. Sidecar per regiment, existing
reorganization slots persisted. No change to horse regrouping.
Test four dispersed cases up to 120s, exact calm parity,
checkpoint determinism, threat interruption. No publication.

VI.12 run 49535212568 job 152509996456: 204/208.
Interruption on renewed threat across checkpoint passed,
one interruption, zero completion and zero overlap.
All four dispersed fixtures failed deep overlap checks:
10/8/10/8. Independent reproduction of the first quantized
sample with the original block layout and sinusoidal
displacement gives exactly 10/8, minimum spacing .10/.15m.
Invalid initial geometry, not proof of a new solver defect.
Replace with expanded, sheared, perturbed nonpenetrating
layout and explicitly assert minimum spacing >=.94m before
simulation. Keep original physical and rally gates unchanged.
Log per-round diagnostics before each gate so subsequent
failures are attributable to the correct phase. No solver
changes in this correction; actual rally still unqualified.

VI.12 corrected run 49538318720 job 152520713013: 208/208.
All four dispersed fixtures started assembly at tick 107;
rallied tick 620 with zero deep overlaps or ordinary overlap
in all rounds. VI11 baseline remained routed at 120s despite
69.6 morale and ~24 cohesion. Candidate cohesion ~94–95
at 30s, ~99 at 60s; rally follows existing 60s restriction
plus 2s readiness, not immediate cohesion alone. Threat
interruption and checkpoint replay confirmed.

## VI qualification
Separate targeted suite astra-vi-qualification (12 tests),
no rerun of the full 208-test historical suite on each
iteration. Full VI profile against qualified V: ABBA/BAAB
2100 and 4200 actor benchmarks, long physical replay 90s/60s,
six mixed/native cases with independent seeds, two independent
rally fixtures, deterministic checkpoint replays. Record
physics p50/p95/p99, memory deltas, checkpoint bytes, actual
contacts, safety and panic gates. No release authorization.

VI qualification run 49540764812 job 152529421830: 12/12.
ABBA 2100 p95 V 19.368/17.030 vs VI 22.960/20.193ms;
BAAB 4200 V 33.465/32.861 vs VI 39.248/37.572ms.
Long mass 90s/60s zero deep; ordinary overlaps 53->35
and 72->66. Deterministic snapshots; VI 26 completed
rotations across long mass. VI is research-qualified.
No publication; visual demonstration still not rerun.

## VII.1 — Physical registry bridge
Use unmodified map contracts battlefield-components.mjs
and battlefield-physical.mjs pinned to 155f49268947ce5e6edcca013a1b7a8bc214bd7c.
No renderer edits. The current map physical contract
qualifies only existing-croft rectangles, not tree crowns.
Compatible extraction from authoritative terrain crofts
produces the same IDs/geometry as native registry adaptation.
Explicit snapshot accepted only when seed, world bounds and
all physical contours match. Grid audit mode compares every
old decision; registry mode uses the shared segment query
with old .20m padding/local gate. Preserve default path
and AI navigation. Dedicated 8-test suite: schema parity,
4096 rotated queries, rejection, obstacle-free exact parity,
four paired native motion cases. New authorities, body
radius, routing and independent forest avoidance deferred
until VII.2 and map team contract qualification.

VII.1 run 49543112178 job 152537511969: 8/8. 4096
random segment queries plus 102582 native decisions exact
parity, four native traces and states identical. Qualified
registry bridge; no new physical authorities.

## VII.2.1 — anticipatory local body navigation
Opt-in individual mode. Use authoritative shared contour
index, radius-expanded swept barrier and short speed/braking
lookahead; evaluate four visible clearance corners and
select deterministic shortest local detour. Existing
formation guide, tactical steering, actor collision and
horse yaw/inertia remain intact. Starting inside clearance
only outward movement allowed. Conservative bounding box
clearance, not exact circular sweep; no new tree authority
or global multi-obstacle route planner. Broadphase marked
from actual contour extents, not fixed house cell radius.
Nine targeted tests: different body widths, outward escape,
exact empty-map parity, four infantry and two horse native
cases, collision and progress gates, determinism. Unqualified
until QA; no public changes.

VII.2.1 run 49544828282 job 152543487811: 6/9.
All foot cases clear wall, min .449-.474m vs .172-.177.
Seed0 progress 514.268->505.205m; seed5 peak1 fails
unchanged <.75 gate. Mounted seed0 903 inside samples
in both old and candidate; deployment of 60 horses in
4 files at x478 spans ~19m forward, intersects rotated
house at x500. Widen mounted fixtures to 6 files and
explicitly audit starting body clearance for both arms.
Do not waive any geometry or progress gate.

## VII.2.2 — Corner chain
Retain VII2.1 individual mode for paired comparisons.
New individualFlow mode: longer foot anticipation,
complete four-corner visibility graph with outbound
reference goal beyond blocking contour, select shortest
clear route rather than nearest corner only. Precompute
edge lengths per query, moderate forward preference,
avoid overly slow waypoint approach. No extra actor state
or collision threshold changes. 10 tests including direct
continuous corner traversal, corrected mounted fixtures,
three-way paired native runs. No public release.

VII.2.2 run 49546902309 job 152550728761: 8/10.
All six native cases 100% actors passed versus original
86/89.3/59/42.7/65/68.9%. Zero inside and deep.
Foot seed0/1 peak 1 fails strict <1/<.75 gate; other
four pass. Single actor corner traversal reaches x520.75,
no physical blocks. Horse deployment corrected and both
tests pass. No evidence for relaxing thresholds.

## VII.2.3 — Joint wall/body constraint reconciliation
New individualCoupled mode retains VII2.2 route selection.
Hypothesis: post-projection wall clamp can undo previously
resolved body separation. Add up to three local pair
sweeps after native wall slide, only pedestrians in
contour neighbourhood, reuse spatial grid and scratch.
All added motion must preserve swept contour clearance,
world boundaries, cumulative extra travel <=.30m and
old-position travel <=1.4m. Reassign blocked separation
share to unpinned body if feasible; do not teleport,
change body radius or alter mounted dynamics. No changes
to historical modes or empty map. Compare against VII2.2,
strict unchanged peak/deep/inside gates, additional
throughput and displacement gate, isolated wall-pinned
pair fixture. 11 targeted tests, not publication.

VII.2.3 run 49551699972 job 152567695625: 11/11.
All six scenarios passed 100%, zero deep/inside/peak.
Two failing peak=1 cases resolved to zero; no mounted
movement changed. Foot minimum replay distance .4445-.4550m
and mounted 1.0124-1.0240m, quantized 5cm replay.
Qualified individualCoupled as single-contour baseline.

## VII.2.4 — multi-contour local visibility graph
New individualCluster mode. Retain qualified coupled
constraint projection and use the old corner route when
only one contour is nearby. Bounded 8-contour / 32-corner
local graph with cached static edges (64-entry cap) by
clearance and object set; every edge is checked against
the entire authoritative index. Reverse Dijkstra to
candidate exits beyond the cluster, choose visible first
waypoint; fallback to previous safe route if no graph
path. No new obstacle authorities, no persistent actor
state, no renderer changes. Seven targeted tests:
staggered standalone passage and cache reuse, narrow
passage foot/horse, blocked goal safety, three native
60s checkpoint scenarios, single-contour exact parity.
No release authorization.

VII.2.4 run 49552597015 job 152570845053: 4/7.
Individual actor route successful 24.8s, zero blocks,
134 cache hits / 135 calls. Three native 60s tests
failed throughput: coupled 81/13/8 vs cluster 72/36/8
(out of 100/75/60); all candidate inside/deep/peak zero.
Cluster physics costs 1.5-2.7x on these obstacle fixtures.
Static edge caching alone does not resolve repeated
per-actor goal changes and rank attraction.

## VII.2.5 — temporary final-slot passage intent
Experimental individualPassage mode, preserve coupled
and cluster comparators. For an uncontested marching
regiment with a live actor in multi-contour neighbourhood,
derive individually offset goal from the actual command
waypoint and leg bearing. During this passage temporarily
replace near-centroid slot pull with final slot velocity;
respect panic, contact, reserve, brace, rider yaw and
native physical constraints. The normal guide and order
clock remain unchanged. Fixed goal is used for cluster
routing and cached reverse shortest-path distances (128
entries per graph); no persistent actor state. Test three
paired native 60s cases with unchanged safety and >=75%
throughput gates, single-contour parity, cache reuse.
Hypothesis unqualified; no renderer or public changes.


## VII.2.10 — Stable mounted passage completion
VII.2.9 resolved all cluster misses in seven scenarios, including the distant contour regression. 12/13 tests passed; mounted baseline scenario regressed from 58/60 across the passage after 30 s to 41/60 after the same waypoint was reissued for the next round. Hypothesis: the command frame turns toward temporary detour points and a near-centroid waypoint is consumed before individual slots settle. Preserve the mounted leg bearing during ordinary individual passage, retain the heading when a near-identical waypoint is reissued, defer centroid completion while more than 15% remain over 3 m from final slots. No changes to pedestrian or explicit tactical corridor guidance, physical collision, rider yaw or inertia. Add heading and waypoint diagnostics and a mounted passage retention assertion. Candidate only; qualify before acceptance.


## VII.2.11 — Mounted arrival control
VII.2.10 still 12/13: baseline horse 58 then 42 across threshold, heading zero but passage intent active only one command in second round. Keep final-slot control through nearby mounted arrivals even when all actors leave the wall broadphase; preserve original radius and explicit corridor order exclusions. For uncontested direct fixed-slot approach only, use distance/heading braking and small arrival deadband under existing yaw and acceleration limits. Require 90% settled within 2m at <=1m/s before centroid waypoint completion while active. Existing test gates remain. Candidate not qualified.


## VII.2.12 — Fixed post-arrival anchor
VII.2.11 passed all original throughput and safety gates, but the new mounted retention gate failed: 58 then 54 across the threshold. After waypoint consumption, native hold chases the current centroid instead of the intended destination. Preserve the final individual passage anchor on the completed mounted move order; use the same fixed-slot braking during hold until a replacement order, tactical contact, rout or reshape. No persistent global actor state or changes to legacy modes. Keep all 13 tests and report the anchor in diagnostics. Candidate not qualified.


VII.2.12 run 49597214360: 13/13. Final throughput 100/100, 75/75, 60/60, 100/100, 75/75, 52/60, 45/45. No graph misses, inside samples, or severe contacts in candidate. Mounted original retained 58 then 60 across threshold. Accept for single-regiment research qualification only.

## VII.3.1 — Shared passage qualification
Add three paired 90s native scenarios: two parallel friendly infantry regiments, mixed mounted and infantry, and opposing friendly infantry regiments. Audit initial placement, unchanged individual wall/body/displacement and >=75% throughput gates, separate cross-group overlap telemetry and gates. Keep previous 13 tests. No solver changes or publication. Diagnose before changing cross-regiment navigation.


VII.3.1 run 49602082179: 16/16. All 600 friendly actors passed across the three paired 90s scenarios by 60s and remained beyond threshold at 90s. Zero candidate severe same/cross-group overlaps, wall penetrations or cluster misses. Total physics costs 1.52x/1.37x/1.60x against coupled comparator in these runs (not a general frame-rate claim).

## VII.3.2 — Congested street qualification
Three additional native 120s fixtures: head-on infantry along the same 8m street, mounted overtaking infantry on the same street, and four opposing/converging friendly regiments. Separate initial formation bounds and nonintersecting start geometry, all prior safety and throughput gates unchanged, plus quantized radius clearance. Record near-contact pair peaks and frames with multiple groups occupying the same street. Shared physics time is counted once per round. This is qualification, not a new traffic algorithm; no public changes.


VII.3.2 run 49605586906: 17/19. Overtaking passed 160/160. Head-on 0/220; four converging 54/360, severe same/cross-group compression. No wall penetrations. Reject unregulated shared throat.

## VII.3.3 — Directional street lanes
Infer shared narrow passages from parallel physical rectangle edges (bounded 3.2–12m gap, >=9m length). Only opposing friendly marching streams activate directional lanes; fixed lane entry/exit targets and longitudinal headway brake from native spatial grid, no teleport, no collision changes. Preserve all 19 tests. Candidate hypothesis, no publication.


VII.3.3 run 49608596875: 18/19. Head-on two groups 205/220 and zero severe overlap; overtaking 160/160; four groups 79/360 with residual severe compression. Directional lanes demonstrated, dense flow not qualified.

## VII.3.4 — Dense lane metering
When three or more friendly streams share a directional street, map original files monotonically to physically sized sublanes; rolling forward guidance removes the common entrance stopping target. Extend upstream headway braking and reapply it after detour/avoidance so it cannot be overridden. Disable opportunistic mounted overtaking in this dense controlled flow, preserving yaw and physical contact. Two-stream behavior retained; all 19 gates unchanged. Candidate only.


VII.3.4 run 49623755549: 18/19. Four-regiment case 99/360, no severe same/cross contacts, but throughput gate fails. Do not accept.

## VII.3.5 — Exit assembly and stable dense passage bearing
Dense-flow hypothesis: completed front actors reform across the outlet while the tail and followers still need access. Keep dense formation heading tied to the physical corridor, preserve the waypoint until tail/follower clearance, and temporarily stage cleared actors outside their own traffic lane with adequate longitudinal clearance. All movement uses native swept body and actor constraints. No new physical authorities, no relaxed gates, no publication. Scope now freezes feature growth after VII: complete and qualify V–VII, then integrate with the latest map/physical registry in a separate candidate before visual and browser qualification. VIII–X deferred by user direction.


VII.3.5 run 49624637422: 18/19. Four-regiment case 273/360 (100,63,80,30), zero deep/peak overlaps and misses. Remaining throughput bottleneck, not accepted.

## VII.3.6 — Dense mounted shoulder lanes and integration handoff
Use existing anisotropic native horse shoulder spacing for straight dense traffic (1.72m between sublanes, full swept wall radius unchanged); reduce excess headway cushion and improve response to available space only in dense mode. All prior safety and throughput gates retained. Add explicit opt-in V–VII integration profile, supplied map snapshot parity and decorative canopy noncollision test. Map candidate V74 at 200cc2ca36774473910c4485e1b345363c278646 has byte-identical shared contract blobs. See INTEGRATION.md; do not change map-owned files or production defaults. Scope frozen at V–VII per user.
