# Universal Character Forge — Human Form II

Research-only static anatomical authoring on the unchanged MakeHuman CC0 guide. Human Form I is frozen and regression-locked. One substantive artistic iteration and one balance correction were used; no further sculpting iterations are planned before owner review.

## Author intent, declared before geometry

Adult man in his early forties, lean working strength rather than bodybuilding hypertrophy. The editable authoring brief (`recipe-ii.py`) generates a JSON recipe in the CI evidence bundle, containing proportion targets, source-space anatomical landmarks, protected regions and 33 authored operations. Changes are selective: broaden the shoulder/back yoke, define the pectoral/ribcage plane, taper the waist, connect iliac/hip/thigh masses, retain Human Form I calf relief without further posterior bulk, and create mature cheek/temple/mandible planes. Height and bind stance remain unchanged. Eye lids, mouth, digits, soles and groin midline are protected.

## Reused and new authoring operation

Existing compact ellipsoid spatial fields remain the primary tool. A concrete limitation was found: separate compact fields could not express continuous shoulder-to-trapezius and pelvis-to-thigh transitions without overlapping lobes. One generic `landmark-chain` field was added: Catmull–Rom interpolated author landmarks, interpolated displacement vectors, tangent-oriented elliptical cross-section, smooth compact falloff, endpoint caps and optional mirrored control. It edits existing vertices only; no new mesh kernel, SDK, preset catalogue, Blender dependency or renderer. Mirrored displacement has an explicit symmetry regression control, and degenerate control chains are rejected.

## Exact source and Form I preservation

Original MakeHuman GLB SHA256 `3c76a8fd4b825df50acbaae53c00d611e3507d0f1d395097ad531d45585260fd`; source JSON SHA256 `11338d4659f010c5941ef5174e72ecc6bb41f79c67dc1016846bdc1e1193464b`. Human Form I recipe SHA256 `01c0d2f47c517a821f3d8e12cc3b4f32dec0ad504c4311ea6b06b4555b4144e6`; Form I static GLB SHA256 `977d8e24b1ae8697d7c865621b02d5296877b23b4f8101b38171f87b7de89bd6`, unchanged byte-for-byte.

## Local final receipt

Human Form II: 13,380 vertices / 26,756 triangles, exact source topology, 5,211 changed vertices, 5,750 protected vertices unchanged exactly, maximum rest-space displacement 21.90 mm. One additional cheek-plane edit affects 84 vertices, changes nothing outside its field, and can be removed with exact replay. The full static audit passed on source, Form I, Form II and the local-edit derivative: closed, consistent winding, one component, zero pairs from the existing strict classifier, zero degenerate faces/edges, unit-normal error 2.22e-16. Raw pair, edge and face-area arrays retained. The strict classifier's shared-vertex/coplanar/touch-only limitations remain explicit; no continuous-collision claim.

Measured silhouette bands (same coordinates and quantiles across models): shoulder breadth 501.9 → 504.7 → 521.4 mm; anterior thorax extent 149.1 → 153.4 → 157.8 mm; waist breadth 281.0 → 284.1 → 269.6 mm; pelvis breadth 343.4 → 343.4 → 349.1 mm; thigh anterior extent 123.3 → 130.6 → 131.7 mm; calf posterior extent 60.0 → 67.6 → 68.1 mm (Source → Form I → Form II). From Form I to II, shoulder breadth +3.30%, thorax anterior extent +2.85%, waist breadth -5.11%, pelvis breadth +1.66%, thigh anterior extent +0.86%, calf posterior extent +0.79%. These are comparative geometric descriptors, not clinical/ideal anthropometry. Form II volume 0.068966 m³ versus source 0.065278 m³; not a target metric.

Joint-space field diagnostic at unchanged source joints: bilateral upperarm01 approximately 12.65 mm, oris01 7.30 mm, temporalis02 6.87 mm, upperleg01 5.42 mm. This is evidence that the existing skeleton must not be assumed compatible. No joints or weights are changed; no animation qualification is attempted. Source JSON has no authored UV; no skin maps or textures are applied. The geometry-only GLB is static. Native reference-rig export is only an identity/serialization diagnostic and uses fallback UV, not an authored atlas.

## Evidence

`evidence/four-views.png`, `face.png`, `shoulders-neck-back.png`, `hands.png`, `pelvis-legs.png`, `silhouettes.png`, `game-scale.png`, `receipt.json`, raw audit NPZ files and deterministic GLBs are produced from the actual mesh. No illustrative replacement imagery.

Owner art acceptance remains pending. Historical P0 Accepted 0/6. PR Draft; no merge, production activation, costume, motion engine or game changes. Full eventual animation thresholds including 866-state audit remain unchanged.
