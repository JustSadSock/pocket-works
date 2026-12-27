# Human Form II — Anatomy-to-Rig Compatibility Diagnostic

This is a bounded, source-first comparison. It does **not** modify Human Form I, Human Form II, the original MakeHuman source, source skin weights, the source rig, or the archived motion clips.

## Pinned inputs

- Original source artifact: workflow run `46086149619`, artifact `character-forge-morph-v9` (`15239386392`).
- Human Form II artifact: workflow run `46523222680`, artifact `artist-directed-human-form-ii` (`15429080959`).
- Original GLB SHA-256: `3c76a8fd4b825df50acbaae53c00d611e3507d0f1d395097ad531d45585260fd`.
- Original model JSON SHA-256: `11338d4659f010c5941ef5174e72ecc6bb41f79c67dc1016846bdc1e1193464b`.
- Human Form II is consumed from the previously qualified, immutable `authored-editable.npz` and `native-model.json` artifact.

## Actual rig and archived motion

The original MakeHuman GLB itself contains the source rig and the archived Forge-generated `idle` and `walk` clips. Both clips animate all 163 source joints with 163 rotation channels, 25 key times each; durations are 2.0 s and 1.12 s. No third-party rig or retargeted animation is used.

The original 8-influence skin is retained: `JOINTS_0/1`, `WEIGHTS_0/1`, node hierarchy, rest transforms and inverse bind matrices. The script verifies the parent hierarchy and inverse binds against the original model JSON. Form II is evaluated with the same exact skin matrices and the same original clip samples as the source.

For each clip, edge strain is sampled at all 25 source key times plus 24 interval midpoints (49 times per clip). Strict self-intersection checks use seven fixed representative phases per clip for each mesh (28 raw result rows). This is deliberately **not** the full 866-state production qualification.

## Geometry-derived joint landmarks

Landmarks are not obtained by evaluating the sculpt field at a joint coordinate. For each joint, the diagnostic computes the surface-area-weighted centroid of the actual mesh vertices carrying that joint's skin influence. It reports the source/Form II centroid shift and the change in distance from the unchanged joint origin to that surface-support centroid.

Largest measured shifts: upper-arm support centroid 5.38 mm, shoulder support centroid 5.22 mm, pelvis support centroid 3.17 mm. Largest change in joint-to-centroid offset: 3.73 mm at the shoulder support. These are mesh-derived support descriptors, not claims that a surface centroid is a clinical joint centre. No new anatomical joint-centre mismatch was established; no anchor correction was applied.

## Findings

- Bind hierarchy, local transforms, inverse binds and all 8 skin influences: exact source match.
- Source and Form II: zero new edges over 1.6 stretch in the sampled states; maximum and threshold-exceeding edge set are inherited from the source.
- Both source and Form II maximum stretch: `3.255205348`. The maximum is the same unchanged 2.03158 mm pelvis/groin edge (vertices 4374–10995), dominated by `spine05`, stretched to 6.61321 mm by the original walk clip.
- Global P95: source `1.009699`, Form II `1.009823`.
- Pelvis/hip joint-group P95: source `1.164979`, Form II `1.164968`; both exceed the existing `1.15` limit. Dominant-region transitions P95 also fails (source 1.214315, Form II 1.211784). These are inherited, not new Form II regressions.
- Zero collapsed edges in sampled states.
- Zero pairs from the existing strict self-intersection classifier in all 14 representative phases for each model. The classifier retains its existing shared-vertex/coplanar/touch-only exclusions; no continuous collision guarantee is claimed.
- Idle: heel contact at 0 mm and toe at 0.96 mm, no drift.
- Walk: the original clip has up to 16.71 mm heel and 28.98 mm toe penetration, with 430–523 mm heel/toe movement across near-ground intervals. This is in-place motion (rotation channels only); horizontal local-space marker travel is not a world-space planted-foot drift measurement. Vertical ground penetration itself is a failure of the 3 mm limit. These results are identical for Form II because the foot/sole geometry and weights are unchanged. The archived walk is therefore not a production contact-qualified gait.
- Both clips close at their endpoints to numerical precision in joint rotations, joint positions and skinned vertices.

**Decision:** no joint-anchor correction is justified. The unchanged rig introduces no new sampled deformation, collision, collapse or contact regression on Form II. However, the original source walk already violates the inherited max-stretch, pelvis/hip P95 and foot-contact requirements. Therefore this bounded diagnostic is a **no-new-regression result**, not a full rig or production qualification. The inherited source defects are not repaired here; that would require changing the original motion/skin behavior, not moving a Form II joint anchor. Stop this stage at the documented blocker.

## Outputs

- `source-original-animated.glb`: exact original GLB copy.
- `human-form-ii-animated.glb`: same GLB with only Form II POSITION/NORMAL accessors replaced and POSITION bounds updated. Skin, inverse binds, weights, hierarchy, UV, materials and `idle`/`walk` animation objects remain unchanged.
- `matched-pose-comparisons.png`, `joint-region-details.png`, rig-overlay PNGs.
- `idle-comparison-front.mp4`, `walk-comparison-front.mp4`, `walk-comparison-side.mp4`.
- `receipt.json`, `strain-rows.json`, `collision-rows.json`, `raw-collision-pairs.npz`, `raw-edge-strain.npz`, `surface-motion.json`, `contact-rows.json`, `animated-export-receipt.json`, Khronos reports and `khronos-receipt.json`.

## Reproduction

```bash
python3 -m pip install numpy scipy numba pillow
python3 tools/character-forge/rig-compatibility/diagnose.py --source-dir SOURCE_DIR --form-dir FORM_II_DIR --out-dir OUT_DIR
python3 tools/character-forge/rig-compatibility/export_pair.py --source-dir SOURCE_DIR --form-dir FORM_II_DIR --out-dir OUT_DIR
python3 tools/character-forge/rig-compatibility/render.py --source-dir SOURCE_DIR --form-dir FORM_II_DIR --out-dir OUT_DIR
npm install --no-save gltf-validator
node tools/character-forge/rig-compatibility/validate-glb.mjs OUT_DIR/source-original-animated.glb OUT_DIR/human-form-ii-animated.glb OUT_DIR
python3 tools/character-forge/rig-compatibility/test_contract.py OUT_DIR
```

Historical P0 remains Accepted 0/6. PR remains Draft. No merge, production activation, costume work, new animation engine, or game changes.

The owner explicitly approved Human Form II as the working anatomy on 2026-12-01. This stage is a bounded diagnostic; no further rig/weight or anatomy correction is authorized by its results. The geometry-derived surface support landmarks do not locate internal bone pivots and cannot establish anatomical joint compatibility independently.
