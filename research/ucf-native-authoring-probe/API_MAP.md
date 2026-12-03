# Native Authoring API Map

Observed at base HEAD \`b629e63c01b808528eac3f950c730b66edb8ece5\`.

## What worked

| Module | Existing operations used | Demonstrated capability |
|---|---|---|
| \`hybrid-human.mjs\` | \`part()\`, \`push()\`, \`normals()\` | Arbitrary indexed geometry, per-vertex 4/8 influence arrays, normal generation |
| \`authored-surface.mjs\` | \`authoredPatch()\`, \`validateGeometry()\` | Caller-sampled grid surface, outward orientation, thickness sewing, paired outer/inner vertices |
| \`glb.mjs\` | \`glb()\`, \`inspectGLB()\` | Standard GLB 2.0 mesh, custom translation-only joint hierarchy, skin, generic action channels |
| \`preview.mjs\` | \`preview()\` | CPU projection of the actual skinned model, front/three-quarter and skeleton-overlay SVG |

## Exact limits

1. **No generic Core recipe registration.** \`core.validate()\` rejects any \`recipe\` outside its fixed recipe table (humanoid, horse, rider, elephant, dog, bird). The probe therefore constructs the model object directly; it does not call \`core.build()\`.
2. **No generic model or skeleton builder.** Joint records must be created manually in parent-before-child order with \`id\`, \`name\`, \`parent\`, world \`position\`, translation-only \`local\`, \`role\`, \`axis\`, and \`limitDegrees\`.
3. **No automatic skin-weight solver.** \`push()\` accepts caller-supplied joint/weight pairs, merges duplicates, sorts and normalizes/truncates to 4/8 slots. The author must compute the influence field and anatomical ownership.
4. **Surface authoring is sampled-grid based.** \`authoredPatch()\` expects \`sample(row,column)\` to provide \`position\`, \`outward\`, and \`weights\`; it can sew thickness, but it is not a general remesher or arbitrary topology editor.
5. **Animation authoring remains constrained.** The fallback animation path recognizes a small set of semantic roles and produces generic idle/walk motion. Custom clips require the existing sampled animation data shape; there is no public general per-joint keyframe authoring API in these modules.
6. **GLB bind pose is translation-only.** The exporter writes inverse-bind matrices from each joint's absolute rest position. The demonstrated hierarchy is valid for translation-only bind transforms; arbitrary rest rotations/scales are not represented by this joint record contract.
7. **Preview is not a full renderer.** \`preview()\` returns a CPU triangle-projection SVG using Core deformation and a fixed style table. It is suitable for visual inspection, not PBR/material or runtime performance qualification.

## Conclusion

The low-level native surface is sufficient to author and export one new, skinned non-humanoid specimen without Blender or external generators. It is not yet a reusable general-purpose species-authoring workflow. The clearest missing operation is a **public generic custom-model/skeleton constructor**, followed by a general authored animation-track interface and a topology-aware weight solver.
