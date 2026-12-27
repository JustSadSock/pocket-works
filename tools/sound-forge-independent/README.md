# Independent artistic production

This bounded stage delivers exactly one original musical composition and one causal acoustic scene. It reuses the existing piano/guitar compiler, recorded sample banks, Manifest v2, sample catalog, and timeline compositor. It does not create a new audio backend or alter game branches.

## The Farther Shore

- 69.2 seconds; 32 bars; compound duple 6/8; 56 dotted-quarter BPM; G major / E minor.
- Piano and nylon guitar, using previously admitted CC0 source banks only.
- 18 authored motif instances, 5 motif materials, 128 scored notes (79 piano / 49 guitar), 25 production operations, two independent stems.
- Motif transformations include inversion, retrograde, diatonic transposition, rhythmic augmentation, displacement, phrase dynamics and role hand-offs. A final joint cadence closes the form.
- The score compiler is declarative: an agent specifies motifs, harmonic fields, instances, instrument roles, timing, accents and phrase envelopes. It is not an automatic harmony solver; the artistic decisions remain in the authored score.
- No new instrument bank or instrument research.

## At the Anvil

- 38 seconds; seven causally ordered action nodes; four non-overlapping recorded forging excerpts; eight composable operations; two stems.
- Source: WWS Smithysteelforging2.ogg, Work With Sounds / Museum of Municipal Engineering, recorded by Monika Widzicka. The recording documents manual hot-steel horseshoe forging. Pinned Commons revision: https://commons.wikimedia.org/w/index.php?oldid=1234708420.
- License: CC BY 4.0. Full creator, source, license, original file SHA-256/SHA-1 and changes are included in the production archive and ATTRIBUTION.md.
- The continuous ambience stem is constructed from two low-activity intervals of the same source recording, crossfaded into one bed and supplemented with seeded low-band procedural room air. It is **not** a separate room-tone recording or an independent second source.
- Turning, inspection and repositioning are silent narrative transitions. The source does not provide isolated tongs, bellows or fire actions; none are fabricated or claimed.
- The action graph expresses predecessor completion, delay, hold, event excerpt, pan and independent attack/body/release. It is a composable authoring demonstration, not a physical forge simulation.

## Rights and qualification

CC0/PD resources remain the default catalog. A CC BY 4.0 entry is rejected by default and may enter only through the explicit offline research flag when exact attribution, canonical license URL and `research-only` approval are present. It is not admitted for production.

The existing compositor applies one common attenuation to the mix, preserves separate stems and emits exact integer stem sums. Qualification rerenders deterministically, changes musical operation partitioning, checks all 128 measured note attacks, validates source pins and tests a causal-delay negative control.

Run `qualify.py ARCHIVE_DIR NEW_OUTPUT` with the six pinned input archives named in the workflow. Outputs include masters, stems, recipes, Manifest v2 operations, score, performance language, motif lineage, source attribution, original smithy OGG and SHA inventory.

Human artistic approval and production admission remain separate gates. No game integration, merge, deployment or production activation is performed.
