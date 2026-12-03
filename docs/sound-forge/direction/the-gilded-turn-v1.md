# The Gilded Turn — Stage I Composition Design

**Status:** Frozen Stage I design; research-only; DIRECTOR REVIEW REQUIRED.  
**Authorized scope:** One original ensemble composition, 60–90 seconds.  
**Base commit:** 2deab714cadb883dfcece0e4fb7764fdd1db243e  
**No note-level score, MIDI, MusicXML, audio, render, engine change, merge or production activation is part of this stage.**

## 1. Musical identity

**The Gilded Turn** is a lively, late-eighteenth-century court contredanse-inspired chamber dance. Its character is polished, social and kinetic: paired steps, quick changes of direction, a little competitive wit, and a final collective turn into the cadence.

This is a period-informed composition, not a reconstruction. The source instruments are modern orchestral recordings; no claim is made that the exact sampled ensemble or arrangement is historically authentic.

The distinguishing idea is a four-part dance conversation with stable role ownership. The violin owns the principal theme; the flute supplies a genuine counterline; the clarinet provides an answering middle voice; the cello section maintains a changing bass foundation. A separate violin pizzicato line gives selective offbeat accents. The parts interlock rather than taking arbitrary turns at the lead.

This is one continuous composition, not a paired suite or two separate dances.

## 2. Duration, tonal centre, meter and tempo

- **Target musical duration:** 64 seconds.
- **Expected master duration:** approximately 65–67 seconds after natural source tails.
- **Form:** 64 bars, four sections of 16 bars.
- **Meter:** 2/4.
- **Tempo:** 120 quarter notes per minute.
- **Duration calculation:** 64 bars × 2 quarter-note beats ÷ 120 BPM = 64 seconds.
- **Tonal centre:** D.
- **Mode:** D Dorian.
- **Cadential colour:** A7 may introduce C-sharp only at formal cadences; the final tonic remains D-centred and closes on a D-minor-sixth colour rather than changing key.

The brisk quarter-note pulse gives the dance a clear duple step. Eighth-note pickups, offbeat accents and short phrase-end hemiolas prevent it from becoming a march or a mechanical two-beat loop.

## 3. Musical form and timeline

| Bars | Time | Section | Dramatic and musical function |
|---|---:|---|---|
| 1–16 | 0:00–0:16 | A — Invitation | Establish the dance step, introduce the principal violin idea, then reveal the flute and clarinet as independent voices |
| 17–32 | 0:16–0:32 | B — Reply | A contrasting clarinet-led answer, with the flute responding and violin fragments maintaining continuity; harmony moves away from the tonic without losing the D centre |
| 33–48 | 0:32–0:48 | A′ — The Turn | The opening idea returns transformed: rhythmic diminution, delayed flute imitation and more active inner motion |
| 49–64 | 0:48–1:04 | Coda — Return to the Floor | The ensemble gathers through register and contrapuntal density, broadens the motif’s descending tail and resolves through a deliberate final cadence |

Each 16-bar section contains four short phrases. Section boundaries are audible through phrase shape, register and harmonic direction, not abrupt changes of instrument or a sudden loudness jump.

## 4. Thematic idea and development

The principal theme is a four-bar question-and-answer phrase.

- The question begins with two light upbeat notes, rises stepwise from the tonic area through the minor third and fourth, and reaches the fifth as its point of arrival.
- The answer turns away from that peak, descends through the flat seventh and fifth, and settles back toward the tonic.
- Its identifying feature is the small turning gesture around scale degrees four and five, paired with a short-short-long rhythmic cell.

This description defines contour, rhythm and function only. Exact pitches, note values, onsets and durations are deliberately not authored in Stage I.

**Transformations:**

1. **A — statement:** violin presents the complete phrase; flute begins with a slower counterline rather than doubling it.
2. **B — answer:** clarinet takes the answering contour in inversion, while flute sustains and then releases a separate response. The violin keeps a shortened fragment in the texture, so the musical identity does not disappear during the exchange.
3. **A′ — interweaving:** violin returns with the original contour in rhythmic diminution. Flute enters one bar later in imitation; clarinet supplies contrary motion in the middle register.
4. **Coda — resolution:** the final descending part of the motif is augmented and passed between violin and flute. The clarinet resolves the inner harmony while the cello moves into the dominant and final tonic.

No instrument changes role randomly. The principal theme remains identifiable throughout its transformations.

## 5. Harmonic development

The harmonic language stays centred on D Dorian, using a small, stable vocabulary without repeating one four-chord loop for the entire piece.

| Section | Eight-bar harmonic spine | Function |
|---|---|---|
| A | Dm (2 bars) → G/D (2) → C (2) → A7 (1) → Dm (1) | Establish Dorian colour and a clear first cadence |
| B | G (2) → C/G (2) → Am (2) → A7 (1) → Dm (1) | Open the tonal space and support the answering theme |
| A′ | Dm (2) → C/D (2) → G (2) → A7 (1) → Dm (1) | Return with bass inversions and altered inner-voice movement |
| Coda | Em (2) → G (2) → A7 (2) → Dm(add6) (2) | Build cadential expectation and settle without a key change |

Each 16-bar section may use two related eight-bar cycles, but the second cycle must alter bass motion, inversion or inner-voice direction. Harmonic rhythm is generally one change per two bars, with shorter dominant preparation at phrase endings.

The cello line is the harmonic floor. It changes with the harmony and uses stepwise approaches; it is not a static pedal or a competing ostinato tune.

## 6. Instruments, source ranges and musical roles

There are **four distinct instruments and five performance tracks**. The second violin track is a different articulation of the same instrument, not a fifth instrument.

| Instrument / articulation | Verified recorded roots | Planned musical range | Role |
|---|---|---|---|
| Solo violin, arco-vibrato | G4, A4, C5; two velocity layers per root | D4–E5 (MIDI 62–76) | Principal theme, transformed return and upper counterpoint |
| Solo violin, pizzicato | A4, C5; two round-robin takes per root | A4–C5 (MIDI 69–72) | Sparse offbeat dance accents; finite plucks, never a continuous melodic ostinato |
| Flute, non-vibrato sustain | C4, A4, C5, A5, C6; one layer per root | D4–A5 (MIDI 62–81) | Independent counterline, sustained answer and delayed imitation |
| Clarinet, sustain | D4, F4, A-sharp4; two velocity layers per root | D4–A4 (MIDI 62–69) | Middle-register answer, inner voice and contrary motion |
| Cello section, arco-vibrato | D3, F3, A3; two velocity layers per root | D3–A3 (MIDI 50–57) | Moving bass foundation, phrase pickups and cadential preparation |

The ranges above are planned score limits, not a claim that every pitch is natively sampled. The existing compiler permits a maximum five-semitone shift from the nearest reviewed root. Stage II must validate every written pitch against that limit; no wider transposition is allowed.

### Role ownership

- Violin arco carries the theme and its transformations. It does not double the flute continuously.
- Flute carries a separate melodic line, sometimes sustaining across the violin’s shorter gestures.
- Clarinet answers in the middle register and fills harmonic motion without becoming a second bass.
- Cello section provides a moving root/fifth foundation with stepwise approaches, not a constant drone.
- Violin pizzicato marks selected offbeats and phrase turns. Its two pitches and finite attack make it an accent layer, not a second tune.

The arrangement avoids constant octave doubling, permanent unison, block-chord padding and interchangeable lead parts.

## 7. Rhythmic structure and accents

- The quarter-note pulse is clear and danceable; beat one carries the step, while beat two is lighter and more mobile.
- Violin pizzicato places selective accents on beat two or on an upbeat into the next bar. Rests and changing accent density are essential; it must not strike every beat.
- Cello generally articulates the downbeat and uses anticipations or passing movement at phrase endings.
- Flute and clarinet use different phrase lengths and entry points, so their parts do not simply reinforce the same subdivision.
- A brief 3+3+2 grouping of eighth notes may appear across a two-bar phrase at the A′/Coda boundary. It is a local hemiola-like turn, not a continuous cross-rhythm.
- No military snare, drum ostinato, heavy downbeat or brass fanfare is planned.

The dance pulse comes from the relationship between bass, short violin plucks and the moving wind lines, not from percussion or loudness.

## 8. Transitions, climax and cadence

- **A → B:** the pizzicato line drops out briefly; clarinet catches the tail of the violin phrase and establishes the answering section. The harmonic floor remains audible.
- **B → A′:** cello anticipates the return; violin re-enters with a shortened form of the original motif while flute joins one bar later.
- **A′ → Coda:** a short 3+3+2 grouping creates the turn into the final section; the dominant is prepared by bass motion and inner-voice resolution.
- **Climax:** created by increased contrapuntal activity, a wider register and fuller participation of the four instruments. Do not manufacture it with an isolated gain rise or a sudden master-volume jump.
- **Cadence:** the final four bars broaden the descending motif, move through A7 and settle on Dm(add6). Allow the final source tails to decay naturally; no hard cut.

The ending must sound like the dance has completed its final figure, not like playback has simply stopped.

## 9. Spatial organisation

Use the existing ensemble track pan and gain controls only:

- Violin: slightly left of centre.
- Flute: slightly right of centre.
- Clarinet: just right of centre, but not stacked directly on the flute.
- Cello section: slightly left of centre, narrower and more centred than the violin.
- Violin pizzicato follows the violin’s general position but remains perceptually distinct through articulation and level.

Keep a compact chamber image with moderate separation. No extreme stereo widening, artificial movement, long cinematic hall or new spatial engine. If Stage II cannot use an already qualified room path with clear provenance, retain a dry stereo master.

## 10. Source inventory, licensing and technical quality

All selected recordings come from the existing unified recorded-library archive, not a newly acquired bank.

- **Source repository:** sgossner/VSCO-2-CE.
- **Pinned upstream revision:** 28092772094b2d9f1148d84cea97f4545b8c687d.
- **License:** CC0 1.0 Universal.
- **Upstream LICENSE Git blob:** 670154e3538863b2d9891fd5483160fbdfc89164.
- **Repository license copy:** docs/sound-forge/VSCO-CC0-2809277.txt.
- **Existing rights verifier:** tools/audio-forge/winter-source-rights.py. It verifies exact upstream source blobs and the CC0 license declaration. Its own receipt explicitly does not establish the complete contributor chain of title.
- **Archived library artifact:** GitHub Actions artifact 15241568254.
- **Archived library index SHA-256:** 3331ab877eae96d2dd39571b64aa370d19d14545ada93756be92157dba120677.
- The archived index contains 47 unique sources from 89 source entries, with 42 deduplications and zero declared rights conflicts. Its admission status is research-only.
- The 27 selected source files were independently rehashed: every file matched its SHA-256 in the archive index, and every Git blob matched the exact upstream Git tree at the pinned revision.
- All 27 source WAVs are 44.1 kHz stereo PCM. The selected violin and clarinet files are 16-bit; flute and cello-section files are 24-bit.
- No full-scale/clipped samples were found in the 27 selected source files.
- Recorded sample durations: cello section 8.26–12.44 s; clarinet 9.07–12.65 s; flute 9.41–13.08 s; violin arco 13.41–14.81 s; violin pizzicato 1.39–2.76 s.
- The pizzicato source envelopes decay rapidly: the A4 examples are around −55 dB RMS by 0.5 s and the C5 examples around −62 dB RMS by 0.5 s. This supports short finite accents, not sustained notes.
- The archive’s technical measurements are not a subjective listening verdict. The original source timbres have not received a new human artistic approval for this composition.

### Exact selected source SHA-256 and upstream Git blob pins

All rows below are CC0-1.0, redistribution-enabled entries from the pinned VSCO-2-CE revision. Source IDs map to the exact upstream files in the archived index.

| Source ID | SHA-256 | Upstream Git blob |
|---|---|---|
| vsco-cello-section-50-v1 | e8640dec9febc6e39fcf06b19d2c95a85d5ff8c38f13c9879e69f551eaf38ab8 | 8076f809d4f6a8057f3835e12d22751a25e39252 |
| vsco-cello-section-50-v3 | fc946615cd6550570c8f05d61c0d59b9079bf9daba8bf25be7943487fea5a7ae | fdb46242bb68876ad275b9b8ed10c4b8508b9292 |
| vsco-cello-section-53-v1 | 162054eab4ba118924f8f8986cf1b17ccfd65211d1945743ffbae30b4953f901 | 78f52c49ddc8a357657d92b05cd89f15beb6c717 |
| vsco-cello-section-53-v3 | d965197faf2e6ab8675f1d65505e5ba934a5ab769412d314bad94133e18f24d0 | a384e84a342ab9be12ca55b92c845a3c351b75bf |
| vsco-cello-section-57-v1 | c97a003184fdcb153d6b6c0bae8d82a90592a1b04b06bd7caaeda8b9776d5284 | 76df6b474aff133b2ac9d96bf2466cb6fd865c72 |
| vsco-cello-section-57-v3 | b7f226f19b9616abe5fa4a27ef50116667e19eb0127f30eacfa6d1a83e9149f0 | ad696c6ad3cbacb37b6d9cf4f26da4a54521e7ce |
| vsco-clarinet-62-v1 | 74ba0ec6cb0698f314b07cee2f63cd309d5fd30db262d10d1f69e6aec9cd5896 | 8f3f973a0d69c3c721f1eb8b27f208c80bd17ceb |
| vsco-clarinet-62-v3 | bec366e903704a8d267202b16c3f170c513aef18fc6727f5bc4ec424c27efeb3 | aa7a1f5f31cef8d36552072d9f275b7940c879c0 |
| vsco-clarinet-65-v1 | 0677787afa8d1fdc99e267a1518a49dacf3f1899dc27239c1fbe93568fda2222 | 31ac755ac1dff319c409505d26706d9851bb7e92 |
| vsco-clarinet-65-v3 | 6b434e88f724e46116dd71bdfe52dc82c9b1ec7cec5f512bf9719be51e646671 | fc79b6d0f5b3420f4e24b0392484b43a864a6d50 |
| vsco-clarinet-70-v1 | c314aa26ec148ffa30afe988d7f4f178941a38ca401f487ea2633ce635e78d3f | f8db827226f661779d8965737fa0850d8275be9a |
| vsco-clarinet-70-v3 | 29fc72eb3b93cc297095d6cdeb54b3d819de8e4070855c565302bb0a471b0a5c | 08f1508a646a60a8795861688932e38955cc8ba0 |
| vsco-flute-60 | 4f221909317e257e4d0bc49f10479643c80cb213a0486455c1bdc1d6ed13a450 | ac3b6e4b90480a5a64798c2c399f16ea95754015 |
| vsco-flute-69 | 6fc8d707afddfaaf3003551b95a83b52f514adbe488bfea1c8c5250080a07278 | b690a4d0006b73699176dd2fab82a9249966e33b |
| vsco-flute-72 | 105a6dbced98de7ae04a317bdd3ba1a5c6b90dc94034439b68cce6635e2781df | ea9cc7ff40975e8d3917c6e8fa13f67167e142f2 |
| vsco-flute-81 | c8fd15bb561dbdac6d35ffd9c5e49413131d96f8948d5bdf03d4a03fa344c5c0 | 3007213aa6264efe0619c7321bf2e8df7966b0a2 |
| vsco-flute-84 | 46a335b804c9b2f081efa8e6c695f155d05b3700c69bf73950cc9cb40ed53d41 | 093129d6a876ce5f004279b2979894d0ed637a8d |
| vsco-violin-67 | 14e3ea3d5172722d4d2686bae5da3d603800a7a474fa295d98275a9410913822 | f9c1a5547a7e062eb34ee6bef09e559d3839f46e |
| vsco-violin-67-p-1 | ad1ba8442a6b40919093c9c831a8171c7030f7e651fbe075ab87764665deef88 | 7324564c663bf239802020287c217b27c76b8142 |
| vsco-violin-69 | 19e5374658351508a9e2c929e871a43caff41e62d5e3363ead6f88428a9ab863 | 3155c72c1f9ea1518ddb6c1a20eb5c0a094bd537 |
| vsco-violin-69-p-1 | 0d05607b46b78690893006d5aa7923ac304c7fb497df1e96536dc88ac5ac487f | e8667671328e1cfcd769a7624c26fac133ad7b0f |
| vsco-violin-72 | af72f852ef2892233699851dacf5f8d97d446822d8eb4ce9e0ec27d5a721b118 | 93e9a2cf8106acc5e49ba18dab112c947473917f |
| vsco-violin-72-p-1 | 77a2133b5f97e1ec0edb759c0c552fc3efa7caf4ce1e0a4aa22625cf4c9da130 | 71f0671d77cf8b79ce1a18ba20d9661e24f086fc |
| vsco-violin-pizzicato-69-strong-1 | bf68ed22022538e70f6b04098a03a224dc0acb7b35334bce3af0b3196bc24455 | 0068a6bd084708b278b10b1e6880cf97ffd59245 |
| vsco-violin-pizzicato-69-strong-2 | 4d74eb16c8c55e983ff86c1a9cb20b58675278132d560ac582f4f337dd191e78 | 61c9f743fce95fdf5e820b8d3508dfb0a72dc726 |
| vsco-violin-pizzicato-72-strong-1 | df52150f00c233e6d270d7c557d90e741ef856577571f3a875b2868a5047b6a0 | 6b098e94523e710182b7ffdc9b61a6831b8bf956 |
| vsco-violin-pizzicato-72-strong-2 | 28046880d71a116098059dceb98c4973926a3c2134325368eddcdbbf0b66ee52 | 6d0e35664cac7fe32cef9ea7c35dee95f6089ab5 |

## 11. Existing compiler fit and explicit limitations

The current tools can realize the proposed ensemble without changing the shared engine:

- tools/audio-forge/recorded-performance.mjs handles independent recorded performance lanes, dynamic-layer morphing, pressure curves and connected-note crossfades.
- tools/audio-forge/recorded-ensemble.mjs mixes independent tracks, supports track pan/gain, separate track stems and up to 16 tracks for up to 90 seconds. The proposed design needs five tracks.
- tools/audio-forge/recorded-instruments.mjs measures source pitch rather than trusting filenames and rejects source/root disagreement greater than 0.75 semitone.
- The existing recorded-performance pitch-selection limit is five semitones from the nearest reviewed source root. No wider pitch shifting is allowed.
- The current recorded ensemble wrapper uses the standard short sample-to-sample crossfade for connected notes. This is not a genuine recorded interval transition or a physically modelled bow/breath transition. No such capability is claimed.
- The flute source is non-vibrato only. Do not write a vibrato-dependent phrase.
- The clarinet source is sustain, not a dedicated staccato articulation. Its part must use natural phrase lengths and avoid excessively short clipped notes.
- Violin pizzicato is a finite attack. It cannot be connected or sustained; use it only for short accents and preserve its natural decay.
- The cello source is a cello-section recording, not a solo cello.
- No dedicated release asset is assumed. Any extracted recorded ending would have to pass the existing source-specific release qualification and be included in the source receipt.
- The selected source set is research-only. CC0 licensing and byte-level provenance do not constitute production admission or a complete independent contributor chain-of-title review.
- No subjective source-timbre approval is claimed. The actual ensemble balance and continuity still require a human audition after Stage II.

If the limited roots, sample-to-sample transitions or section-cello timbre prevent a convincing performance, do not hide the limitation with broad pitch shifting, synthetic legato, artificial sustain or loudness processing. Stop and request a new source/technique decision.

## 12. Difference from previous works

| Reference | Existing identity | Deliberate difference in The Gilded Turn |
|---|---|---|
| Evening Standard | Short chamber ensemble reference with strings, woodwinds, brass, expressive layers and spatial depth | Four-instrument dance quartet, no brass, fixed duple dance pulse and a 64-second thematic form |
| The Dawn Beyond the Pass | 48 bars of 4/4 at 108 BPM, G-minor martial arc, horns, low strings, harp and drums | 64 bars of 2/4 at 120 BPM, D Dorian court dance, no brass or percussion |
| Lanterns of Home | 48 bars of 3/4 at 84 BPM, D-major lyrical homeward journey, harp, strings, flute, cello and horn | Shorter, faster duple dance; D Dorian; clarinet and violin pizzicato are central; no harp or horn |
| The Road Home | Accepted reference for A/A′ return and legible cadence | Uses the broad clarity of a return, but develops a four-part dance conversation and a transformed motif |
| Where the Light Falls | Accepted guitar-led theme with intentional piano support and call/response | No piano/guitar duet; four distinct instrumental functions and no copied melody or harmony |
| Between Two Voices | Accepted short piano/guitar dialogue, now frozen | Longer ensemble composition with four instruments, independent counterpoint and a dance form; no reuse of its material |
| Feast of the Crown | 56 bars of 6/8 at 84 BPM, about 123 seconds, with harp, bass, lead/answer, drum and tambourine roles | 64 bars of 2/4 at 120 BPM, about 64 seconds, with violin, flute, clarinet and cello-section roles; no harp, drum or tambourine |
| Pilgrims Crossing / Cloister Procession | Historical-consort research using recorder, harp, frame drum, tambourine, psaltery and/or organ | Avoids that source palette and its repeated 6/8 texture; no organ, psaltery, recorder or percussion |
| The Farther Shore | Rejected for disconnected piano/guitar note streams and lack of coherent role continuity | No piano/guitar; fixed role ownership, continuous harmonic floor and explicit motif transformation |
| A Light in the Window | Rejected for a piano-led tune over a repetitive guitar accompaniment and a continuity regression | No piano/guitar, no single accompaniment loop and no static lead-plus-accompaniment hierarchy |
| The Weight of a Crown variants | Rejected lament/procession direction with a different meter, mode and orchestration | A light duple social dance, not a political lament or solemn procession |

Accepted and rejected originals remain frozen. These comparisons transfer only broad compositional lessons; no melody, progression, arrangement or source performance is copied.

## 13. Stage II plan — blocked pending Director Review

Only after separate Director authorization:

1. Author one note-level score that implements this frozen form, motif contour, harmony and role hierarchy.
2. Validate every note against the exact 27-source inventory, native roots and five-semitone limit.
3. Keep five independent performance tracks and use only the existing recorded-performance and recorded-ensemble path.
4. Qualify phrase continuity, source tails, dynamic-layer behaviour, clipping, exact stem reconstruction and deterministic repeat in a narrow composition-specific CI.
5. Produce one master and the independent instrument stems for human review. No alternate composition or automatic artistic acceptance.
6. Stop after the review package. Production admission, game integration, merge and activation remain separate decisions.

## 14. Stage I freeze

This document is the sole Stage I design artifact for The Gilded Turn. It freezes the concept, form, tonal plan, role ownership, source set and known limitations. It does not authorize note authoring, MIDI/MusicXML, rendering, audio production, source acquisition, engine changes or game integration.

**DIRECTOR REVIEW REQUIRED. Stage II is not authorized by this commit.**
