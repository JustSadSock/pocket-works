# Director Journal 033 · Alder Reach vertical slice

## Accepted starting point

[Director checkpoint 7356683905](https://github.com/JustSadSock/pocket-works/pull/1355#issuecomment-7356683905) records the accepted `d066f86` recovery results. Playable Experience #46953039347 passed 11/11 with Chromium #15644808460 and WebKit #15644538364. Recovery is closed. Current artistic score 5.5/10 is director-supplied.

The original strategic and tactical scenes show the ford and ridges clearly in outline, with similar tones on floodplain and shoulders. The forest has nearly uniform tree spacing, and the close battle images place large interface pennants over the smaller physical miniatures. Existing Candidate #15244108584 contains the original terrain materials, three tree assets and scrub, and the mixed cavalry and infantry atlas with proven pose and role frames. Those are the sources of this slice.

## Composition and controls

- The field uses the physical elevation, slope, moisture, canopy, river and crossing fields to place the flood meadow, ridge shoulders, woodland litter and shore silt. A low directional sun shares the mesh's occlusion direction. The existing road leads into submerged gravel at the ford. The new woodland dress reuses the physical forest mask and existing species assets. It varies age and density by grove and transitions to scrub near the edge.
- Spear ranks use an existing brace pose under real hold or brace orders. Stationary command sprites occupy the central rear rank where their original atlas frames are available. Low dust shapes use only existing physically engaged front-row samples and omit wet ground. Physical placement and counts are retained.
- The command sheet surfaces the formation and real unit status, with a facing edge on the selected physical footprint. Playback control and the result sheet use the same muted paper and brass palette. Close playback gives physical miniatures priority by reserving large unit flags for the selected regiment.
- The original restoration WebM was independently decoded to one frame. The replacement samples the live game canvas and checks the decoded frame count, distinct frame hashes and preview/native phase capture. A separate real-playback capture samples opposing physical contact.
- [Owner playtest instructions](./ALDER_REACH_PLAYTEST.md) use the existing loopback launcher and pinned art resources.

No new release or art scores. The legacy 60-unit adaptive zoom and Focused Art Workshop remain separate from this slice.

## Local engineering evidence

The pinned Candidate archive matched SHA-256 `0ddcfdbf284976394f8100ba9485602356e087f1ea3e5b5271db00ddb4a84d04`. The required 22 atlas and terrain files plus provenance were read from the approved archive. The unpacked owner bundle launched from a new folder. Native browser actions created both armies, entered deployment and planning, played a round and saved the start of round two with 816 initial fighters.

The actual Alder mesh has the same 43,621 vertices, 86,400 triangles, indices, coordinates, normals and physical masks. Exactly 2,874 visual occlusion samples changed. The original ford sample at (598,460) still has move factor 0.76. Physical, composition, living motion and existing audio preference tests passed.

The first local browser journeys both delivered 12 rounds with real contact, exact camera restoration and the same 360-second result. Chromium contact playback was 60.00 FPS and detail restored in 706.7 ms. The first local WebKit Landscape run measured 59.19–61.93 FPS across the six sustained profiles, 61.69 FPS at contact and 324 ms for detail restoration. The two strategic Chromium profiles were about 23–24 FPS on this local software-rendering build, comparable to the same local configuration at the accepted base. Existing GitHub runner thresholds remain 30 FPS.

The first evidence collector attempted to open the report after the game had already opened it. It now recognizes the visible report in both paths. The transition video decoded 32 distinct frames and the continuous contact video decoded 71 frames in the first Chromium run. A separate result comparison resumed the exact same authentic final state from original #15644808460 on both source revisions. Its state hash was `2705965468999057a976f447f2386e4a711e87a12938e29a12aca243cc965369`. Original screenshots were reviewed before and after.

## Alder Reach — Native Detail Restoration P0

The original Chromium Desktop candidate-cycle receipt and one unchanged-source rerun reproduced the native-density restoration overrun: **1051.9 ms** and **1052.8 ms** against the 1000 ms gate. The 180 ms debounce is included. Both receipts report 55 preparation stages (40 zero-timeout fence waits, 13 advances, one initial draw and one completion), maximum individual stages of 4.0/3.8 ms, and maximum painted-frame intervals of 16.8 ms. The failure is cumulative serial GPU-fence/readback cadence, not an overlong JavaScript frame.

The bounded readback strip budget is increased from 98,304 to 294,912 pixels (3×). The native pixel lattice, shader, viewport dimensions, density, PBO readback, zero-timeout fence polling, 180 ms debounce, motion-preview visibility, atomic publication and cooperative 6 ms CPU yield remain unchanged. No synchronous `gl.finish()` or synchronous `readPixels()` is introduced. Targeted post-change verification is pending; this is not yet Validated or Accepted. PR remains Draft; merge and production activation remain prohibited.
