# TSURU · Цуру

Hold anywhere in the sky (or hold Space / ↓) to fold the crane's wings. Fly along the sea and release to climb. Touch a chime with the body. Reach the call quota before the last gate to summon the whale. You still fly during the breach. The three gold notes are an encore.

- A red bell gives 100 points and a gold bell 200. Consecutive hits add 25 per step, capped at 200 extra. Surface lift adds 50 while it lasts.
- Starting in the second flight, two bells at the same distance offer a choice. Only one rings. In the third flight intermittent gusts deflect the bird.
- Three authored crossings unlock a UTC daily route. Local best scores, selected chapter and audio, graphics and vibration preferences survive reload. A new day clears just the daily best.
- Escape pauses or resumes. Use the link to return to Pocket Works. A hidden game pauses, and a backgrounded score suspends.

## Production

Quick PWA. No external runtime, tracking or network service beyond the Pocket Works shell. The app owns its versioned cache and storage. All character, stage, effect and sound sources are editable JavaScript. No baked or externally generated character assets. Universal Sound Forge remains isolated.

The flight integrator uses fixed 1/120 second steps. Distance is expressed in cruise seconds. The projection changes with aspect ratio while hit windows remain invariant. Feather endpoints follow flexion of the wrist and shoulder. The coast is cached by depth and scale. A downsampled reflection is distorted in horizontal strips before drawing direct water highlights. Auto mode limits resolution and steps down after sustained slow frames. Reduced motion holds the coast still and removes the launch zoom.

Run the root preview server and open /apps/tsuru/. Run node --test apps/tsuru/flight.test.mjs for the flight contract. qa.plan.json adds three browser profiles and visual evidence. The game requires a recent browser with Canvas 2D and Path2D. Web Audio starts on interaction. The scoreboard works without sound and without vibration.

## Review notes

In the first render, opaque paper dashes obscured details in the sky. Their count and opacity were reduced. In a recorded run the second chime came too late after the first cue. The first interval was shortened and checked at six reaction delays. The wind mix was lowered after comparison of two gameplay recordings. The double rim keeps the bell readable on the solar disc.
