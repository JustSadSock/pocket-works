# Combined Astra VII + Alder V75 research candidate

Parents: map V75 `f386dd1f4226246765d0c16d677fff1b78341c7e`;
Astra solver V75 `cba073b21e26dabeb17724ef07f75e4d0c380d4e`.
Map rendering, exact recovered assets, shared physical producer and native
map tests retain the map parent's authority. The Astra directory carries the
qualified solver. The QA plan retains both sets of suite identifiers.

The candidate is opt-in for a **new approved Alder battle** through
`?terrainPhysical=1&terrainDynamic=1`. The battle state records
`astraEngineProfile: "astra-vii-alder-v75"`, which governs all subsequent
rounds and replays, independent of query flags. Unmarked saves are never
silently upgraded. The Worker refuses an absent, changed, or unexpected
snapshot for the marked profile. When reopening a marked battle, the
layered renderer is enabled even without the query flag.

Initial deployment is resolved locally before the first trace; obstructed
actors only are repositioned deterministically while preserving all other
positions and checking actual body and obstacle clearance. A packed
checkpoint is never redeployed. The same algorithm drives the standing
preview. A 816-actor real Alder formation originally intersects 23 objects;
all 23 affected actors are moved at most 1.00001 metres, no remaining
intersection and no newly introduced actor overlap.

Local qualification: 25 tests pass (authored map, solver and native
geometry/profile); native VII.3.6 four-regiment throughput remains a known
unresolved release gate (79 of 120 in the affected group, required 90).
One actual 816-actor observer round completed in ~33.34 s locally, 16,976
navigation detours, zero cluster misses. This is too slow for ideal
compute latency; profile and optimize before production. No browser/device
FPS claim. The combined browser gate validates full physical Worker
receipt, actor trace positions under crowns, moving dynamic LOD coverage,
screenshots, and retained saved profile.

No main merge or public deployment. The rendered crown composition and
moving combat must pass the hosted browser gate and screenshots must be
reviewed; realistic larger roster performance and old native four-regiment
throughput are not yet qualified.

## V75 performance pass
Hosted combined run 49638948776: 2/3 browser profiles passed. Native
mobile WebKit reached the geometry assertions, then failed on unsupported
Playwright mobile mouse-wheel input. The QA path now uses the actual map
zoom controls on mobile WebKit, retaining zoom, pan, HD and replay gates.
Passing Chromium profiles: both solved 1576 actors, 458 moving actors
clear of trunks under 132 crowns, zero initial penetration and no missing
layer coverage; compute ~39.7–39.9 s; moving draw p95 33.4 ms. These are
hosted diagnostic timings, not a mobile device benchmark.

The authored solver now reuses exact static points and swept visibility
edges between overlapping graphs (bounded to 256 local graphs and 300,000
static edges), skips cost-dominated dynamic clearance checks, and uses an
8 m physical index cell on schema 2 instead of 32 m. Schema 1 remains at
32 m and its original graph cache policy. No circle, wall, cost, waypoint,
local graph size or collision threshold changed. A route comparator
exercises both cached and uncached local graphs on actual Alder in two
clearance classes.

Exact same 816-actor full round, local Node:
baseline 33.955 s, graph reuse 13.712 s, 8 m broad phase 7.744 s
(4.38x faster). Replay trace SHA-256
c89654f7d1d1e3195d0054ce403e5762f3469dd632716c287e23ea2356728351
and final state SHA-256
7f61b8775a25e99440eb94e1956b701d1d179a26e84860b99cbdc1213c377757
match exactly for all three runs. Graph builds 2001 → 468, 781379
static edge cache hits. Hosted combined browser performance must be
remeasured on the new candidate.
