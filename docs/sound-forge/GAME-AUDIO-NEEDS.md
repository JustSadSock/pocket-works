# Practical game sound needs (read-only, 2026-11-28)
Source: Banners of War PR #1355 HEAD 140b8670d3f4a2d5f9a9b5b4fd0ea8c6897b20a2, DIRECTOR_STATE.md and README; Crown & Marches PR #1354 HEAD 2eea1630020077a5014c3e94947f7edc4426b50c, same files. No branch edits.
| Category | Banners of War | Crown & Marches | Availability / next method |
|---|---|---|---|
| Music | muster/planning/replay/brief, campaign | campaign/map and war | Prior accepted music scope only; Winter B candidate, full owner gate; no game admission |
| Atmosphere | field, woodland, ford | settlement, region, river, battlefield | Rain-at-the-gate approved ambience scope, technical spatial runtime; wind/river/crowd coverage missing; licensed loop or hybrid |
| UI | regiment select, commit/undo, invalid route, Journal | map select, trade proposal, research, shortage, folio | four new shared primitive recipes, research only; no per-game integration |
| Events | round result, losses, campaign operation | construction completion, mobilization, diplomatic change | confirmation research; distinct semantic cues missing; author from same primitives |
| Spatial | ranged/replay, ford, opposing formations | regional movement and tactical fields | existing context qualification only, not game admission; source emitters, budgets, distance/occlusion |
| Combat | arrows, impacts, melee, orders | actual field engagement, fort/terrain | Material Contact Lab rejected; prior 19.5s reel pending, no automatic admission; prefer reviewed licensed recordings/hybrid and precise event mapping |
Minimum viable candidate: reviewed quiet selection, commit, deny, drawer, approved ambience as appropriate, separate music and event gains; defer missing combat realism rather than claim synthesis completeness. No blanket legal or artistic acceptance. Source review is docs-based, not game execution.

Read-only source check: Banners `research/battlefield-identity/battle-audio.js` has a separate procedural research adapter (step, hoof, armor, contact, volley, signal, retreat, wind/water/forest; fog, distance, pan, eight event selection, 16 voice cap, mute and separate ambience/FX controls). Existing implementation is not proof of approved Forge resources or integration. Preserve adapter, prioritize mapping exact semantic events and replace only with independently admitted assets when authorized. Crown branch has no dedicated audio-named files under app tree; README notes audio controls, not proof of complete audio resources.
