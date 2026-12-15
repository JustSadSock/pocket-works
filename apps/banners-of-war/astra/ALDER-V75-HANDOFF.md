# Astra → map: V75 authored physical integration (research)

Base Astra VII.3.6: `e15fbf4e7ae3cb5cc9ca58d8c5186d1a5df7fcfd`.
Map source: `f386dd1f4226246765d0c16d677fff1b78341c7e`.
Exact V75 physical producer, query implementation, authored registry and its
seven JSON assets are imported from that source unchanged. No renderer or
production dispatch change in this branch. No merge or deployment authorized
by these experiments alone.

## Contract
- `createAlderAdmission()` returns an async function for state and field.
  It selects exact approved terrain, verifies the terrain witness and loads
  and verifies the authored geometry via the map provider. Returns canonical
  immutable schema 2 or null for noneligible terrain; never an empty world.
- `integratedAstraProfile(await admit(state,F))` is the explicit research
  profile; only a canonical admitted object associated with the live terrain
  may enter the solver. A lookalike or mutated terrain is rejected.
- Worker supports an optional `physicalSnapshot` on the actual round message.
  A copied snapshot is reverified against the independently decoded canonical
  geometry inside the Worker; mismatched contents fail rather than silently
  simulate another world. Omitting the field leaves old behavior unchanged.
- Circle depth, outward-only escape, circumscribed eight-point routing,
  local spatial bins and swept clearance operate on trunks only. Rectangular
  wall handling and schema-1 parity remain. Street pairing uses only rectangles.
  For authored geometry, local navigation avoids building a forest-wide graph
  per soldier; each used edge still queries all relevant physical objects.
- Exact geometry: 5,226 circles + 14 wall rectangles, 14 fully external trunks
  omitted. Canopy/roof/shadow are not collision shapes.

## Testing
`node --test apps/banners-of-war/astra/alder-integration.test.mjs`
(also deep QA suite `astra-alder-v75`). Includes real approved authored
map geometry, 1,600 independent-query comparisons, individual forest/village
traversals, a real moving regiment with native checkpoints, full infantry and
mounted village profiles, wrong-map/forged snapshot rejection and Worker
dispatch. The full-regiment gate requires a collision-free ideal destination
beyond the crossing line, then >=75% actual throughput and no penetration.

## Remaining combined release work
Use the map branch's latest qualified rendering and asset SHA, retain the
map-owned visual pipeline, reconcile QA plans, and activate explicit Worker
dispatch in a combined research candidate only. Preserve native replay
provenance and verify old saves, initial deployments, orders and checkpoints.
Require actual visual combat under crowns and browser performance at realistic
army sizes; local Node compute timing is not browser/device FPS. The native
four-regiment narrow street throughput gate from VII.3.6 is still open.
