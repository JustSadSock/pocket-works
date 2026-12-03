# The Gilded Turn — Stage I Source & Historical Review

**Status:** Source preflight completed; Director Review Required.  
**Frozen design:** [the-gilded-turn-v1.md](the-gilded-turn-v1.md) — unchanged.  
**Scope:** Source feasibility, performance-layer facts, pitch/loop measurements and historical framing only. No composition, score or audio production.

## 1. Evidence and method

Reviewed the frozen Stage I design, Source Archive #15241568254, Violin Naturalness archive #15287585936 and canonical Director Journal #7254400004.

The previous 27-file SHA-256 and upstream Git-blob verification is carried forward; it was not repeated. CC0-1.0, byte-level provenance and technical source admission are treated as three separate facts. The merged source index remains `research-only`; its CC0 declaration does not grant production admission or establish a complete contributor chain of title.

For this preflight, the archived originals were decoded with the existing lab's SoX conversion path (48 kHz mono float, gain 0.8, 12-second maximum). Sustained sources were measured with the existing `prepareRecordedNote` pitch estimator and searched with `findSustainLoop`. Pizzicato sources were measured with the technique-specific `prepareTransientNote` estimator. No WAV, MIDI, MusicXML, score or composition render was produced.

Loop values below are **correlation / RMS ratio** from the existing loop finder. Its acceptance thresholds are correlation ≥0.78 and RMS ratio ≥0.65. A finder pass is a viable loop candidate, not automatically a completed multi-wrap admission receipt.

## 2. Complete 27-source technical table

Measured roots are MIDI values. The cent offset is relative to the nominal MIDI root in the source recipe. Velocity values are the recorded source-layer labels; they are alternatives, not simultaneous layers. `variant 1` is a single take unless explicitly marked RR.

| Source ID | Measured root (MIDI; Δ cents) | Technique | Velocity / take | Sustain loop | Previous technical status | Intended role / constraint |
|---|---:|---|---|---|---|---|
| `vsco-cello-section-50-v1` | 50.037 (+3.7c) | Cello-section arco-vibrato | 0.35 / v1, take 1 | Candidate pass; 0.886 / 0.919 | Source-bank entry; research-only; no per-source loop receipt in supplied archive | Moving bass floor; section recording, not solo cello |
| `vsco-cello-section-50-v3` | 50.027 (+2.7c) | Cello-section arco-vibrato | 0.85 / v3, take 1 | Candidate pass; 0.838 / 0.928 | Source-bank entry; research-only; no per-source loop receipt in supplied archive | Moving bass floor; section recording, not solo cello |
| `vsco-cello-section-53-v1` | 53.061 (+6.1c) | Cello-section arco-vibrato | 0.35 / v1, take 1 | Candidate pass; 0.845 / 0.752 | Source-bank entry; research-only; no per-source loop receipt in supplied archive | Bass approach / inner bass movement; section only |
| `vsco-cello-section-53-v3` | 53.009 (+0.9c) | Cello-section arco-vibrato | 0.85 / v3, take 1 | Candidate pass; 0.889 / 0.736 | Source-bank entry; research-only; no per-source loop receipt in supplied archive | Bass approach / inner bass movement; section only |
| `vsco-cello-section-57-v1` | 56.991 (−0.9c) | Cello-section arco-vibrato | 0.35 / v1, take 1 | Candidate pass; 0.914 / 0.935 | Source-bank entry; research-only; no per-source loop receipt in supplied archive | Upper bass root/fifth support; section only |
| `vsco-cello-section-57-v3` | 56.997 (−0.3c) | Cello-section arco-vibrato | 0.85 / v3, take 1 | Candidate pass; 0.841 / 0.715 | Source-bank entry; research-only; no per-source loop receipt in supplied archive | Upper bass root/fifth support; section only |
| `vsco-clarinet-62-v1` | 62.046 (+4.6c) | Clarinet sustain | 0.35 / v1, take 1 | Candidate pass; 0.999 / 0.990 | Source-bank entry; research-only; no per-source loop receipt in supplied archive | Middle-register answer; sustain technique only |
| `vsco-clarinet-62-v3` | 62.030 (+3.0c) | Clarinet sustain | 0.85 / v3, take 1 | Candidate pass; 0.997 / 0.880 | Source-bank entry; research-only; no per-source loop receipt in supplied archive | Middle-register answer; sustain technique only |
| `vsco-clarinet-65-v1` | 65.015 (+1.5c) | Clarinet sustain | 0.35 / v1, take 1 | Candidate pass; 0.999 / 0.995 | Source-bank entry; research-only; no per-source loop receipt in supplied archive | Inner voice and contrary motion; no staccato claim |
| `vsco-clarinet-65-v3` | 65.025 (+2.5c) | Clarinet sustain | 0.85 / v3, take 1 | Candidate pass; 0.997 / 0.990 | Source-bank entry; research-only; no per-source loop receipt in supplied archive | Inner voice and contrary motion; no staccato claim |
| `vsco-clarinet-70-v1` | 70.057 (+5.7c) | Clarinet sustain | 0.35 / v1, take 1 | Candidate pass; 0.999 / 0.994 | Source-bank entry; research-only; no per-source loop receipt in supplied archive | Upper answer; sustain only, avoid clipped short notes |
| `vsco-clarinet-70-v3` | 70.031 (+3.1c) | Clarinet sustain | 0.85 / v3, take 1 | Candidate pass; 0.998 / 0.955 | Source-bank entry; research-only; no per-source loop receipt in supplied archive | Upper answer; sustain only, avoid clipped short notes |
| `vsco-flute-60` | 60.021 (+2.1c) | Flute non-vibrato | 0.60, take 1 | Candidate pass; 0.988 / 0.992 | Source-bank entry; research-only; no per-source loop receipt in supplied archive | Independent counterline; non-vibrato only |
| `vsco-flute-69` | 69.003 (+0.3c) | Flute non-vibrato | 0.60, take 1 | Candidate pass; 0.998 / 0.993 | Source-bank entry; research-only; no per-source loop receipt in supplied archive | Sustained answer and imitation; non-vibrato only |
| `vsco-flute-72` | 72.014 (+1.4c) | Flute non-vibrato | 0.60, take 1 | Candidate pass; 0.998 / 0.996 | Source-bank entry; research-only; no per-source loop receipt in supplied archive | Sustained answer and imitation; non-vibrato only |
| `vsco-flute-81` | 81.020 (+2.0c) | Flute non-vibrato | 0.60, take 1 | Candidate pass; 0.996 / 0.995 | Source-bank entry; research-only; no per-source loop receipt in supplied archive | Upper counterline; non-vibrato only |
| `vsco-flute-84` | 84.031 (+3.1c) | Flute non-vibrato | 0.60, take 1 | Candidate pass; 0.993 / 0.978 | Source-bank entry; research-only; no per-source loop receipt in supplied archive | Upper register source; non-vibrato only |
| `vsco-violin-67` | 66.934 (−6.6c) | Violin arco-vibrato | 0.85 / forte, take 1 | **Admitted**; 0.951 / 0.998 | Sustain admitted in Violin Naturalness #15287585936 | Principal theme at G4; valid as the sole G4 arco layer |
| `vsco-violin-67-p-1` | 66.938 (−6.2c) | Violin arco-vibrato | 0.35 / piano, take 1 | **Fail — no qualified loop** | Rejected in Violin Naturalness #15287585936 | Exclude from sustained G4; do not fabricate a loop or substitute processing |
| `vsco-violin-69` | 69.160 (+16.0c) | Violin arco-vibrato | 0.85 / forte, take 1 | **Admitted**; 0.951 / 0.821 | Sustain admitted in Violin Naturalness #15287585936 | Principal theme / counterpoint; one source per note |
| `vsco-violin-69-p-1` | 69.059 (+5.9c) | Violin arco-vibrato | 0.35 / piano, take 1 | **Admitted**; 0.880 / 0.744 | Sustain admitted in Violin Naturalness #15287585936 | Principal theme / counterpoint; discrete layer choice |
| `vsco-violin-72` | 72.027 (+2.7c) | Violin arco-vibrato | 0.85 / forte, take 1 | **Admitted**; 0.989 / 0.990 | Sustain admitted in Violin Naturalness #15287585936 | Upper theme / counterpoint; one source per note |
| `vsco-violin-72-p-1` | 72.019 (+1.9c) | Violin arco-vibrato | 0.35 / piano, take 1 | **Admitted**; 0.998 / 0.785 | Sustain admitted in Violin Naturalness #15287585936 | Upper theme / counterpoint; discrete layer choice |
| `vsco-violin-pizzicato-69-strong-1` | 68.973 (−2.7c) | Violin pizzicato transient | 0.85 / RR1 | N/A — finite attack | Transient-prepared in the 35-zone performance bank; research-only | A4 offbeat accent; natural decay only |
| `vsco-violin-pizzicato-69-strong-2` | 68.960 (−4.0c) | Violin pizzicato transient | 0.85 / RR2 | N/A — finite attack | Transient-prepared in the 35-zone performance bank; research-only | A4 offbeat accent; natural decay only |
| `vsco-violin-pizzicato-72-strong-1` | 71.986 (−1.4c) | Violin pizzicato transient | 0.85 / RR1 | N/A — finite attack | Transient-prepared in the 35-zone performance bank; research-only | C5 offbeat accent; natural decay only |
| `vsco-violin-pizzicato-72-strong-2` | 71.888 (−11.2c) | Violin pizzicato transient | 0.85 / RR2 | N/A — finite attack | Transient-prepared in the 35-zone performance bank; research-only | C5 offbeat accent; natural decay only |

**Counts:** 22 sustain-loop candidates pass the existing finder thresholds; five of those have explicit sustain admission receipts in the Violin Naturalness archive. One additional violin source (G4 piano) is explicitly rejected. Four pizzicato sources are transient-admitted, not sustain sources.

For the 17 cello, clarinet and flute sustain layers, the loop finder finds candidates with minimum correlation **0.838** and minimum RMS ratio **0.715**. These exceed the finder thresholds, but the supplied archives do not contain per-source multi-wrap admission receipts for them. Keep those 17 at **preflight candidate / research-only**, not formally admitted. The Violin Naturalness archive's five selected admitted sources have explicit technical receipts. None of these statuses is production admission or artistic acceptance.

## 3. P0 — G4 violin decision

The rejected source `vsco-violin-67-p-1` remains excluded from sustained use. Its measured pitch is 66.938 MIDI, but its loop search returns **No qualified sustain loop**. Do not extend it with synthetic sustain, a guessed loop, or an unverified effect.

The forte source `vsco-violin-67` is a valid standalone G4 source: measured root 66.934 MIDI; recorded loop admitted in #15287585936; loop correlation 0.951 and RMS ratio 0.998. It was also used as the discrete G4 source in the existing short violin naturalness comparison. This proves source selection and technical loop admission, not subjective naturalness or full-score artistic acceptance.

**Required Stage II layer correction:** G4 has one usable arco layer, forte (0.85). A4 and C5 have both piano (0.35) and forte (0.85) layers. Do not describe the arco bank as having two usable layers at every root. If the score requires a genuinely soft G4 timbre, the current bank cannot provide it; change the note's register/role or request a new source decision. Do not claim that reducing gain turns the forte recording into a recorded piano layer.

## 4. Five performance-part compatibility

1. **Violin arco-vibrato — feasible, conditional.** G4 forte is admitted; A4 and C5 have two admitted layers. Select exactly one layer per note. No true recorded interval transitions exist; connected notes remain the existing sample-to-sample crossfade approximation.
2. **Flute non-vibrato — feasible, conditional.** Five roots and one layer per root; candidate loops pass. Do not write vibrato-dependent gestures or imply a vibrato layer.
3. **Clarinet sustain — feasible, conditional.** Three roots and two discrete velocity alternatives per root; candidate loops pass. It is not a dedicated staccato bank; avoid very short clipped notes.
4. **Cello-section arco-vibrato — feasible, conditional.** Three roots and two discrete velocity alternatives per root; candidate loops pass. This is a section recording, not a solo cello.
5. **Violin pizzicato — feasible for its intended accent role.** A4 and C5 each have two round-robin takes at one strong velocity. They are finite attacks, not sustained or connected notes.

The five tracks can be supported without adding or replacing an instrument. The constraints above are part of the source contract, not optional production polish.

## 5. Note duration and measured-root coverage

The frozen design is 64 bars of 2/4 at 120 quarter-note BPM (64 seconds of music). Stage I intentionally contains no exact note durations, so exact score-note validation remains a Stage II task.

- Cello, clarinet, flute and violin arco files have recorded source durations of 8.26–14.81 seconds. Their loop candidates have 0.60–1.65-second loop spans and are suitable for the design's bar-scale sustained notes if later formal multi-wrap admission succeeds. The existing sustain path supports notes up to 30 seconds; no single note may exceed that limit.
- Pizzicato source files are 1.39–2.76 seconds long, but their natural envelope decays rapidly (the Stage I source audit measured approximately −55 dB RMS for A4 and −62 dB RMS for C5 by 0.5 seconds). Keep them as short accents of approximately 0.5 seconds or less. Do not loop, connect or artificially extend them.
- The planned score ranges remain within five semitones of the nearest **measured** source root: violin arco maximum 4.934 semitones; flute 4.020; clarinet 2.057; cello section 1.991; pizzicato 1.020.
- The current performance helper's five-semitone guard is based on the recipe's expected MIDI root. Stage II must additionally validate every note against the measured `measuredMidi` root so the frozen ±5-semitone rule is enforced literally, without changing the shared engine.
- Use discrete per-note source selection (`mode: 'discrete'`, no layer morph). Velocity layers are alternatives; never blend independent recordings simultaneously. Pizzicato round-robin rotates the two takes only between separate note events.

No true recorded interval transitions are available. No new processing is authorized to conceal this. If the later score needs genuine recorded legato or an unavailable G4 soft timbre, stop and request a source/technique decision.

## 6. Historical clarification

The Stage I description remains **period-informed composition**, not historical reconstruction. The following references support the existing framing; they do not require a new concept or a change to the frozen v1.

- The Library of Congress overview of [Late Eighteenth-Century Social Dance](https://www.loc.gov/collections/dance-instruction-manuals-from-1490-to-1920/articles-and-essays/western-social-dance-an-overview-of-the-collection/late-eighteenth-century-social-dance/) describes the move toward larger group figure dances called contredanses. Four couples facing in a square were common, but not universal; longways and other arrangements also existed.
- A **2/4** basis is historically defensible for a contredanse. David Neumeyer, [“The Contredanse, Classical Finales, and Caplin’s Formal Functions”](https://mtosmt.org/issues/mto.06.12.4/mto.06.12.4.neumeyer.html), distinguishes the duple contredanse from the triple-subdivision jig and describes the contredanse's quadratic syntax and 2-, 4-, 8- and 16-measure groupings.
- A **court context** is defensible. Neumeyer notes the contredanse's popularity in court circles, while the Library of Congress account records the contredanse allemande within late-eighteenth-century court culture.
- The Library of Congress [Baroque Dance](https://www.loc.gov/collections/dance-instruction-manuals-from-1490-to-1920/articles-and-essays/western-social-dance-an-overview-of-the-collection/baroque-dance/) overview distinguishes Baroque couple dances such as the minuet, in triple time, from the later group-figure contredanse. The work should not be described as a minuet or as a generic Baroque suite movement.

Accordingly: **contredanse = group figure dance; 2/4 = historically permissible; court setting = defensible; The Gilded Turn = period-informed original composition, not a reconstruction.** The frozen 2/4, 64-bar design and four-/sixteen-bar phrase architecture are compatible with this framing.

## 7. Decision and remaining limitations

**Technical preflight decision: conditionally feasible; no instrument redistribution required.**

Remaining limits:

- Formal multi-wrap sustain admission is still absent for the 17 cello, clarinet and flute source layers, despite passing loop-finder candidate thresholds.
- G4 violin has forte only; the piano source is rejected for sustain.
- The flute is non-vibrato only; clarinet is sustain only; cello is a section recording.
- Pizzicato is finite and must remain short.
- No recorded interval transitions exist.
- The full 27-source set remains research-only; CC0 and provenance checks are not production admission.
- Human artistic review of the eventual composition remains separate and has not occurred.

No changes were made to the frozen v1, source banks, accepted resources, shared audio engine, game projects, PR #1392 or main. No score, MIDI, MusicXML or audio was created or rendered. No CI workflow was dispatched.

**DIRECTOR REVIEW REQUIRED. Stage II remains blocked.**
