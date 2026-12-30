# Го

Russian Pocket Works Go client. Play locally, against KataGo, or in a two-seat PocketNet room. Tap to select, drag to orbit or hold to aim with the lens. Confirm it or disable confirmation in settings. Two passes open area scoring with 6.5 komi, simple ko and no suicide. Mark dead groups by hand, resume disputes or agree on the score. Local scoring suggests dead groups. Online marking starts empty and every edit clears both votes.

The browser keeps one local match and sixteen results under pocket-works:shio-go. Online seats use sessionStorage in the same tab. Return from Online after reload. Closing a socket preserves the seat under PocketNet retention limits. Opening another room releases the previous seat. Archive offers replay and SGF download.

Rules and dead group estimator adapted from Pocket Works SENTE 2.2. Го 1.5 runs the KataGo g170 b6c96 policy and value network entirely on the device. The inference kernels, feature encoder and iterative PUCT tree search are specific to Го. This is not the upstream C++ search executable. The app uses simple ko, area scoring, bounded straight ladders and approximate territory planes. It does not use the model's auxiliary score or ownership heads. Levels use policy sampling, up to 12 visits in 650 ms or up to 64 in 1850 ms. The budget is checked between evaluations. Strength is not rank calibrated.

server/module.ts embeds the matching rule subset for immutable snapshots, retaining only the latest two hashes and the move list in rooms. After changing the server, snapshot through the repository build script and run pocketnet:check. Run node --test apps/shio-go/rules.test.mjs and qa/shio.spec.ts against a prepared site.

The table uses six original procedural WebP materials and a felt weave. Drag on the board or the start screen to orbit. Set the light direction in Settings. Reset the camera with the arrow. Shift and arrow keys rotate the focused board. The initial elevation is 29 degrees from vertical. Projection and hit testing share one camera. The software renderer caches the projected plane, contact shadow and one pair of depth-tested mesh renders per view, using a local approximation for piece perspective. It draws only on input, state changes and finite animations. Camera and lighting settings persist locally. The old ash default migrates to walnut. OpenAI Sound generated the three instrumental cues in gate.mp3, mist.mp3 and hall.mp3. The playlist starts on interaction, ducks during play and pauses when hidden. OpenAI Sound provided the cut and normalized mono foley bank in assets/stones.wav. OpenAI Sound also supplied the trimmed wooden tower and crystal strikes (tower.wav and crystal.wav). The end bell is a trimmed OpenAI Sound recording. Settings preview the board, three token styles and audio. Reduced motion disables placement, capture and menu entrance. No remote generation at runtime.

The app caches the weights and both SIMD and scalar WebAssembly kernels for offline use. A module worker owns one fixed allocation. The game stops the worker on cancellation or backgrounding and releases idle workers after 60 seconds. A model failure triggers a fresh fetch. After a second failure or timeout a two-ply local search supplies a move with a visible notice. The following turn tries the neural engine again. See engine/README.md for model provenance and rebuilding.

## 2.0
The study worker evaluates the actual move, pass and three policy candidates against up to two policy replies each, with the same capture and rescue priors as the live search. Win estimates give half credit for draws. Loss measures the difference between the best and played worst-reply evaluations in percentage points. Raw before/after values are a separate measure. The score weights clipped per-move quality (60%), losses at most 3 pp (25%) and losses below 10 pp (15%). No rating is assigned without samples. It is a limited local analysis, not a rank. School uses five-line positions and the live move validator.

Active saves omit redundant board snapshots and reconstruct them from ordered captures on load. A revision selects the newest localStorage or IndexedDB record. A storage failure never triggers eviction. The original 16-game archive limit remains.

## 2.10 — optional 3D table

Settings → 3D-стол opens a WebGL2 snapshot, isolated from ongoing games, history and settings. Drag to orbit, pinch or wheel to zoom. Select a physical key to cycle finishes and pieces. Previewing a different size loads a study arrangement. The preview allocates a renderer only on entry, batches stones by colour, updates the shadow map only for geometry and light changes, and releases its context on exit. Captured pieces are illustrative, capped at two visible layers. The production board still uses the original renderer.

Original procedural models and existing Go textures. three.min.js is a local ESM subset bundled from npm three@0.167.1 including examples/jsm/geometries/RoundedBoxGeometry.js with esbuild 0.25.12 (bundle, minify, format esm). MIT, see THREE-LICENSE.txt.

## 2.11 — live table

Home, play, counting and review use the same models as the material preview. The accessible controls and tap targets use the board projection. The WebGL2 layer draws the key caps, bowls, pile physics, capture flights and pieces. The original Canvas renderer remains selectable in Settings and takes over if WebGL2 or the context is unavailable. Pinch or wheel during play to examine a position, drag to pan, then tap to return to normal framing for confirmation.
