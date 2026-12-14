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
Status: candidate authored; measurements pending CI. No visual qualification.
Next: analyze paired distributions and trace evidence before changing production
defaults; then test persistent local group connectivity, vacancy reassignment,
and pressure without changing horse physics or terrain rendering.
