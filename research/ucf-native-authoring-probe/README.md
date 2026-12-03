# UCF — Native Authoring Surface Feasibility Probe

This is one isolated, original, non-humanoid feasibility specimen: **Siltglass Lantern Crab**.

The probe builds a small crustacean-like creature from scratch using the existing Pocket Works Character Forge modules. It does not modify Core, existing recipes, Human Form II, historical GLBs, rigs, or animation sources.

## Run

The focused GitHub Actions workflow runs only for changes under this directory or its own workflow file:

\`\`\`sh
npm install --no-save --legacy-peer-deps --no-package-lock --no-audit --no-fund playwright@1.64.0 gltf-validator@2.0.0-dev.3.10
node research/ucf-native-authoring-probe/probe.mjs quality-artifacts/ucf-native-authoring-probe
\`\`\`

The workflow artifact contains the actual GLB, three SVG previews, two PNG renders, and a machine-readable report.

## Scope

- Hand-authored 33-joint hierarchy.
- Six articulated walking legs, two chelae, two antennae.
- Custom skinned mesh parts and one thickness-sewn sampled surface.
- Deterministic model, GLB, and preview output.
- Weight normalization, joint index, topology, triangle, joint, byte-budget and Khronos GLB checks.
- Existing generic role-based idle/walk channels only; no custom animation authoring.

The result is a technical feasibility resource, not an approved production creature.
