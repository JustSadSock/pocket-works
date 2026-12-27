# Shio Go

Russian Pocket Works Go client. Play locally, against GNU Go, or in a two-seat PocketNet room. Drag to preview an intersection. Confirm it or disable confirmation in settings. Two passes open area scoring with 6.5 komi, simple ko and no suicide. Mark dead groups by hand, resume disputes or agree on the score. Local scoring suggests dead groups. Online marking starts empty and every edit clears both votes.

The browser keeps one local match and sixteen results under pocket-works:shio-go. Online seats use sessionStorage in the same tab. Return from Online after reload. Closing a socket preserves the seat under PocketNet retention limits. Opening another room releases the previous seat. Archive offers replay and SGF download.

Rules, dead group estimator, SGF transforms and worker adapted from Pocket Works SENTE 2.2. Engine packaged locally from the pinned project build. See assets/gnugo/SOURCE.txt and COPYING.txt for GNU Go source and GPL terms. The first two settings use one or two readings. Master considers up to four and compares two leading candidates against a fresh opponent search when they differ, accounting for captures and threatened strings. It has no calibrated rank. Failure offers retry without substituting random moves.

server/module.ts embeds the matching rule subset for immutable snapshots, retaining only the latest two hashes and the move list in rooms. After changing the server, snapshot through the repository build script and run pocketnet:check. Run node --test apps/shio-go/rules.test.mjs and qa/shio.spec.ts against a prepared site.

Version 1.4 frames the OpenAI ImageGen fortress in assets/vale.webp with an arch and two CSS stones. New players start with ash and plain stones. Existing settings take precedence. The campaign map from 1.1 is an OpenAI ImageGen WebP. The ash and oak surfaces, matte rims, tower impressions and grid are drawn on Canvas. OpenAI Sound provided the cut and normalized mono foley bank in assets/stones.wav. The end bell is a trimmed OpenAI Sound recording. Settings preview the board, three token styles and audio. Reduced motion disables placement, capture and menu entrance. No remote generation at runtime.

The engine compiles Wasm once per turn in a worker, and instantiates fresh memory per reading. The first failure retries with a new worker, seed and orientation. After a second failure the user can retry or authorize a single local tactical move. The following turn uses GNU Go again.
