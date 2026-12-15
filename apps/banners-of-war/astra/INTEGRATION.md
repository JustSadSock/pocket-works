# Astra V–VII — map integration handoff

Status: research candidate, NOT release-qualified. Feature growth beyond VII frozen by owner.
Astra branch: `research/astra-v-living-formations-20261215`. Map candidate inspected: `research/banners-layered-v54-candidate-20261215`, V74 at `200cc2ca36774473910c4485e1b345363c278646`. Reconfirm latest map SHA before combining.

## Ownership / shared interface
- Astra owns `astra/**`, simulation, individual routing, collision, checkpoints and profile.
- Map owns terrain generation, component registry, physical snapshot producer, visual/HD layers, rendering and masks.
- Identical shared blobs as inspected: battlefield-components.mjs 8c92bc9de5a155aca324e3c7c3d0246c5cfddc51; battlefield-physical.mjs 47ce3b1890f459bcae7d76ac91435c8fe69ead99. Keep one authoritative copy; merge QA plans by suite ID.
- `integratedAstraProfile(physicalSnapshot(registry))` is the explicit opt-in full V–VII profile, not a production switch. The actual solver validates seed, world bounds, identities and exact physical contours. Snapshot schema 1, metres, native-atlas, currently only existing-croft rectangles. Art-only trees, roofs, stakes and crowns are NOT barriers. If map adds trunk/other physical authority, qualify a versioned contract and matching solver first; never infer collision from visual masks.
- Renderer consumes normal Astra trace and state; canopy overlay above actual actor layer; shadow/ground below. Rendered masks must use same world transform, not alter simulation or collision. No second simulation or alternate terrain geometry. Worker should receive snapshot from authoritative registry, not invent a new one.

## Merge gates (in order)
1. Resolve VII.3 dense passage; all 19 original tests including per-regiment 75% and zero deep overlaps. VII.3.5 18/19, 273/360 in dense case.
2. Run full V/VI history, VI qualification, terrain interface, individual & cluster navigation, explicit supplied-snapshot preflight. Compare determinism, checkpoints, empty-map parity, body clearance and performance. Run combined profile with 2100/4200 actors on real obstacle fixtures; test changed orders/contact interruption.
3. Freeze exact qualified SHAs of map and Astra, create isolated combined branch, reconcile qa.plan and shared contracts. No main merge or publication until combined QA.
4. Real battle (not scripted animation): soldiers visible under tree crowns, avoid authorized structures, mixed arms, movement/zoom, actual combat and replay; trees must not be solid canopy. If trunk obstacles are requested, show separately qualified geometry and route tests.
5. Desktop/mobile browser visual and performance checks, existing saves and Classic compatibility, full release candidate gate. Record any limitations, request release decision only after qualification.

Current QA suite `astra-integration-preflight` exercises explicit profile, snapshot parity, decorative tree noncollision and existing terrain/navigation gates. It does not claim actual canopy compositing or new physical authorities.
