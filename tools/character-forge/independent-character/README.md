# Independent character source benchmark (P0.12)

Research-only byte-preserving reception of ordinary self-contained GLB 2.0. No dependency on MakeHuman, joint names, or Historical Miniature profile for structural intake. The structural subset is deliberately narrower than full glTF; it does not establish all semantic validity or safe runtime execution. Unsupported dense/sparse/extension cases must be evaluated before expanding. Historical profile is a separate inventory check, not production admission. Existing authored mesh import and Core unchanged.

Run: python independent_glb.py INPUT.glb OUTPUT.glb RECEIPT.json '{"idle":"Idle","walk":"Walk"}'. Output must not exist. Run python -m unittest discover -s tools/character-forge/independent-character -p 'test_*.py'. Synthetic fixture not a character.

One external candidate reference: Danimal Adventurer/Militia/Peasant (CC BY-SA 3.0, author and base mesh attribution), original source download and original Blender pose benchmark only. No automatic adaptation; visual/source gate precedes further authoring. Documented idle/walk exported separately; original scene and archive preserved. Source fidelity compares actual evaluated world point sets, not identity or production fit. No unqualified source may enter Studio/Art Forge staging. No third-party code or asset committed, no purchases.
