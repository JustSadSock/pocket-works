# The Art of Glassmaking — Vetreria

Independent Pocket Works app. Start from the normal launcher after approved release. In a local checkout serve the repository root over HTTP and visit /apps/the-art-of-glassmaking/.

### First playable slice
Gather → blow or shape → optionally open the rim and color → anneal → polish → assess → sell or retain in gallery. Inventory and gallery use app-owned local storage. The second furnace visibly appears and changes local heat transfer. Six contracts and free creation share the same simulation.

The 36×24 sector model stores material volume, cavity radius, axial length, temperature, roughness and pigment. Outer radius follows the local material-volume identity. The approximation uses temperature-dependent mobility, pressure, gravity and angular motion. It is not industrial glass fluid dynamics. The temperature display is illustrative.

The workshop is an original procedurally illustrated 2.5D backdrop; the vessel and pipe are deformable WebGL geometry. Screen-image refraction, Fresnel, approximate absorption and temperature emission are custom shaders. No physical caustics or path tracing. Tool contact indications are stylized, no character IK. Audio is original procedural Web Audio: filtered air, friction and multi-mode glass and iron resonances; a four-chord evolving musical phrase. No external assets or CDN.

### Validation
`node --test apps/the-art-of-glassmaking/physics.test.mjs`. Browser and visual suites are in qa.plan.json; do not merge until real screenshot inspection and release checks are complete. Art Bible and visual direction record the reviewed runtime revision and hosted evidence. Release readiness is for the first playable slice, not a photorealistic or industrial glass simulator.


### Reviewed release evidence
- Runtime commit `4663adff3eb5910dd3e37417aceb35a514f7b553`.
- [Universal QA](https://github.com/JustSadSock/pocket-works/actions/runs/49176411459), browser artifact `16702472621`: 7 physics assertions, 3 complete journeys, 4 visual profiles. Real frames inspected after material, layout and WebKit backdrop corrections.
- [Mobile exploration](https://github.com/JustSadSock/pocket-works/actions/runs/49176411445): all 4 mobile browser/orientation jobs passed; entry frames inspected. No claim of device FPS, real-device audio listening or industrial accuracy.
