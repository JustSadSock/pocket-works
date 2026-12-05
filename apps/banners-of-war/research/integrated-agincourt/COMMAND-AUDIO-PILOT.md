# Banners of War — Command Audio Pilot

## Scope
Private loopback Integrated Agincourt only. Opt-in, disabled by default, one local custom non-campaign battle. No historical, network, observer, study, campaign or legacy save migration. No production registration, merge or activation.

## Event contract
- Field Select — priority 20, ordinary pool.
- Refusal — priority 40, ordinary pool.
- Field Order — priority 85, reserved important pool.
- Operation Result — priority 95, reserved important pool.

Three ordinary voices, one reserved important voice, bounded queue of 24. Only state-committed game events produce cues. The adapter is not loaded by production.

## Identity and delivery
EventLedger journal, sequence authority metadata and volume preference use separate localStorage keys outside the game save. The game save carries only the audioPilotVersion=1 eligibility marker. Battle and branch lineage derive a stable bounded actor ID; the authority stores the full lineage to detect collisions. Sequences are monotonic and persisted before delivery. Field Order and Operation Result semantic keys are retained to suppress duplicate completion/commit events across reloads. A restored save cannot rewind the audio journal.

Web Locks enforces a single writer per origin. Missing lock support, invalid/corrupt journal, changed lineage or missing resources fail closed. AudioContext suspension clears queued work and stops active one-shots; stale events are not replayed after resume. No automatic retries.

## Resources
Uses the exact frozen Sound Forge handoff already pinned by audio-cache.mjs (artifact 15286564491, SHA-256 6efff7223939cb7b9d215fbcae903702158a415b01b1bbd5521be641bedfaa60). Four verified WAVs and the existing sound-family player are served only by the private loopback audio-fetch path. Kenney's upstream publisher archive has not been independently re-downloaded and byte-compared; therefore this pilot is not a production licensing admission.

## Qualification
audio-native.mjs performs real browser playback from a complete battle, source-to-buffer hash checks, actual audio-node start and signal observations, matched sound-off/on runs, reload/replay checks, parallel-tab lock checks, missing/corrupt resource failure, and Chromium plus WebKit landscape browser runs. This is browser qualification, not physical handset or human comfort acceptance. A separate 15-minute owner review remains required.
