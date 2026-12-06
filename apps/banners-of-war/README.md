# Banners of War 0.8.0 — local release candidate

Full local WEGO historical tactics, not a demo. Open from Pocket Works; no external server or private Candidate assets are needed for local play.

- Custom Battle: individual regiments, terrain, limited visibility, orders and 30-second WEGO rounds.
- Commander Campaign: three- and five-operation campaigns, manpower and finite reserves.
- Chronicles of War: historical battles and study/replay.
- Battle Laboratory: authoring, variants and local simulations.
- Alder Reach / The Ford Assault and The Ridge / Ridge Assault: fixed authored battles.
- Native saves, resumption and replay; procedural atlas renderer.

War Against Men networking is unavailable in this release: main does not register the Banners backend. The original client code remains intact; its menu entry and invitation auto-open are disabled. No new service is provisioned.

## Provenance and scope

Decision #074; base main `dfec0c58d3903c43f86d6f1a311f35f07d115db7`; original game `ec28b68a22c5312242359314a18801164bf3236c`. Exact original runtime blobs plus accepted #068 and #071 source patches; only release metadata, cache namespace, and the unavailable network entry/invitation guard differ from the accepted integration. #073 excluded. No platform changes, private art, evidence archives, Git objects or research demo pages. The original QA plan is preserved in qa/historical-plan-074.json; the historical test files remain present. #075 changes only QA selection, the authenticated Ridge reference locator and QA documentation. The four directly referenced legacy numerical regression input files are included solely as test fixtures.

## Qualification — draft, do not merge

The original local Custom Battle and Ridge tests pass 24/24. The 12 shared service-worker resources in main match the original Git blobs. Decision #075 uses the documented app-owned QA contract to qualify the shipped local game, while preserving the historical manifest and test files for excluded server and research components. See [QA release scope](qa/RELEASE_SCOPE.md) for the exact applicability and original CI evidence. All applicable checks remain active; final-head hosted checks must pass before merge. Do not infer publication from this PR.

Run repository checks from a real checkout using the existing package scripts and the active app QA plan. To check the local scenario contracts: `node --test apps/banners-of-war/custom-battle.test.mjs apps/banners-of-war/ridge-assault.test.mjs` (the original source blob is pinned and authenticated in the app-owned test fixture).
