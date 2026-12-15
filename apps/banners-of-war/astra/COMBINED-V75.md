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
