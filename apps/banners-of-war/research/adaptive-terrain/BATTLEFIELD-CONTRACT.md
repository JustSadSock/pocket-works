# Battlefield object contract (research V33.3 / V34)
- Native registry v1 describes exact paint identities. Registry v2 supplies independent optional components. Stable IDs are scoped to the map instance/seed. Visual bounds are not physical geometry.
- The painter index preserves legacy grid-cell selection and fresh canopy culling, including ordering. No change to shaders, geometry, or approved Alder textures.
- The physical snapshot includes only existing authoritative croft rectangles. Generic houses, authored Alder, and tree trunks remain unqualified; do not infer solidity from canopy radii.
- Snapshot v1 is structured-clone/JSON compatible, in world metres. Query returns sorted {id,t} segment entry hits. Padding expands the oriented rectangle and is conservative; it is not an exact swept-circle narrow phase.
- No changes to Astra yet. Its worker may consume this contract only after joint simulation tests and qualification of additional obstacle classes.
- Approved Alder source data recovered separately; no physical positions from visual geometry alone. An authored provider needs reference hash validation and separate-layer image parity before enabling collisions.
