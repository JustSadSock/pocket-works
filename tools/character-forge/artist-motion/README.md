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
