# Artist-directed Motion Authoring

This stage authors one Idle and one Walk on the frozen 163-joint MakeHuman rig and Human Form II. It does not modify anatomy, skeleton, weights, inverse-bind matrices, archived clips, clothing, or game branches.

## Authoring operations

- Existing Forge poseFrom, quaternion composition, deform, and native GLB export.
- The bounded two-bone solveLegIK operation is extracted unchanged from the earlier v12 motion study and exposed as a shared core primitive.
- sampledIdle support is added to the existing animation sampler; sampledWalk retains its existing cyclic sampler and root-offset track.
- Heel / flat / toe support uses actual foot-weighted geometry markers. A single geometry-derived vertical projection is applied at each authored key.
- The Walk contains 97 keys, exact local-pose closure, and a 0.72 m root trajectory over 1.0 s. The archive's in-place Walk is never treated as world-space contact evidence.

## Run

```bash
node tools/character-forge/artist-motion/author.mjs \
  path/to/makehuman-base.json \
  path/to/native-model.json \
  artifacts/artist-motion
```

The authoring script writes two native GLBs, an editable parameter recipe, the complete per-joint key arrays, and raw authoring diagnostics. audit.py compares archived and new clips on both meshes, evaluates world-space contact, measures edge strain, and runs the strict self-intersection classifier.

A research workflow may complete successfully while the motion candidate is rejected. A green workflow means the evidence is reproducible and the rejection is accurately represented; it does not imply production admission.

## Motion qualification invariants

- GLB linear-blend skinning is evaluated as `R_j * vertex + translation_j`, where `translation_j = jointWorldPosition - R_j * jointRestPosition`. The bind-pose regression must reproduce the original vertices within 1e-6 m.
- Ground-contact vertical error uses the 95th percentile of absolute heel/toe marker heights, not the lowest point alone. Full-sole penetration and world-space marker slip remain separate gates.
- The geometry-derived sole correction is capped at 10 mm per authored key. Required and applied values, plus cap exceedances, are preserved in the receipt.
- The initial 193-state stage reports actual pass/fail results. The test contract must not hard-code a desired failure; the 866-state audit, owner art review, and production admission remain separate gates.
- Browser runtime qualification has not been performed by the software-rendered comparison videos.

- The bind-pose gate evaluates the actual exported GLB joint hierarchy and inverse-bind matrices. It must reproduce both frozen joint world positions and source vertices within 1e-6 m; an identity-only skinning check is insufficient.
- Foot world orientation is reapplied after each two-bone IK solve because the solver changes the parent-chain orientation. Contact correction is evaluated only after that reapplication.

- Motion evidence uses a centered orthographic projection. Every frame of all full-body videos checks the projected bounds of both actual skinned meshes; walking side and three-quarter views are centered on the midpoint of the 0.72 m root path. Cropped diagnostic detail panels remain intentionally local.
