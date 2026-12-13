# The Art of Glassmaking — Vetreria

Independent Pocket Works app. Start from the normal launcher after approved release. In a local checkout serve the repository root over HTTP and visit /apps/the-art-of-glassmaking/.

### First playable slice
Gather → blow or shape → optionally open the rim and color → anneal → polish → assess → sell or retain in gallery. Inventory and gallery use app-owned local storage. The second furnace visibly appears and changes local heat transfer. Six contracts and free creation share the same simulation.

The 36×24 sector model stores material volume, cavity radius, axial length, temperature, roughness and pigment. Outer radius follows the local material-volume identity. The approximation uses temperature-dependent mobility, pressure, gravity and angular motion. It is not industrial glass fluid dynamics. The temperature display is illustrative.

The workshop is an original procedurally illustrated 2.5D backdrop; the vessel and pipe are deformable WebGL geometry. Screen-image refraction, Fresnel, approximate absorption and temperature emission are custom shaders. No physical caustics or path tracing. Tool contact indications are stylized, no character IK. Audio is original procedural Web Audio: filtered air, friction and multi-mode glass and iron resonances; a four-chord evolving musical phrase. No external assets or CDN.

### Validation
`node --test apps/the-art-of-glassmaking/physics.test.mjs`. Browser and visual suites are in qa.plan.json; do not merge until real screenshot inspection and release checks are complete. Art Bible and direction remain draft pending that evidence.
