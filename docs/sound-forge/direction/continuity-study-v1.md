# Between Two Voices — Continuity Study v1

**Status:** Frozen Stage I brief; one research-only prototype authorized  
**Target master duration:** 14.8 seconds including natural tails  
**Musical duration:** 5 bars × 4/4 at 88 BPM = 13.636 seconds  
**Mode:** G Mixolydian  
**Forces:** recorded piano and nylon guitar only

## Artistic purpose

A short chamber dialogue in which two instruments sound like two musicians listening to one another. The piano introduces a lyrical thought; the guitar answers with related material rather than copying the tune or filling time with a mechanical arpeggio. The ending is a shared, restrained resolution.

This is an original study. It does not reuse a melody from The Road Home, Where the Light Falls, A Light in the Window, or any other rejected composition.

## Harmonic plan

| Position | Harmony | Function |
|---|---|---|
| Bar 1, beats 1–4 | G(add2) | Open statement |
| Bar 2, beats 1–4 | F(add2)/G | Modal colour over a held G floor |
| Bar 3, beats 1–4 | C/G | Open subdominant answer |
| Bar 4, beats 1–4 | Dm7 | Gentle tension |
| Bar 5, beats 1–2 | G7sus4 | Suspended cadence |
| Bar 5, beats 3–4 | G6 | Shared resolution |

## Form and authored material

**Piano statement — bars 1–2**

The piano owns the first complete two-bar phrase:

- G4 – B4 – A4 – D5
- C5 – A4 – G4 – F4

The line is deliberately singable and modal. A quiet low-register piano foundation outlines the harmonic roots without competing with the melody.

**Guitar answer — two-bar phrase with an anticipatory entrance**

The guitar enters at beat 7.5, while the piano's final note is still sustained and its release is sounding. It then owns an independent response:

- E4 – G4 – A4 – B4
- A4 – G4 – F4 – E4

The rising fourth-note peak uses the firm-pick recording as a single phrase accent. Fingerstyle remains the foundation; light pick is reserved for selected answering notes. The line is not a repeated chord-tone pattern.

**Shared cadence**

At beat 18, piano G4 and guitar B3 meet over piano G3 on G6. This is the only final simultaneous melodic resolution.

## Performance design

### Piano

- Use the existing global score planner and finite-note recorded piano renderer.
- Pedal intervals follow the six harmonic spans; each interval lifts before the next chord and re-engages after the change.
- Piano melody release: 0.55 seconds.
- Piano harmonic-floor release: 0.72 seconds.
- No artificial legato flag. Continuity comes from actual pedal-down/pedal-up intervals and note-specific release.

### Nylon guitar

- Use the existing Meta Open Sound CC0-1.0 GuitarBank.
- Every note has an exact MIDI, string and recorded technique assignment.
- Fingerstyle is the base; light pick adds selective articulation; firm pick is used only for the B4 phrase peak.
- Key hold is 0.90 beat for the answer; recorded decay is retained through key-off, followed by the existing 0.13-second release.
- Adjacent notes may overlap across different strings. The assigned string must be free through the complete release interval; same-string overlap is forbidden.
- Piano pedal is never applied to guitar.

### Harmony and pedal boundaries

Global pedal intervals, in quarter-note beats:

- 0.08–3.92
- 4.08–7.92
- 8.08–11.92
- 12.08–15.92
- 16.08–17.92
- 18.08–19.92

No pedal interval crosses a harmonic change. The short clear/re-engage gap is intentional; it avoids carrying one chord's pedal resonance into the next.

## Scope and exclusions

- One original master and two independent stems only.
- Existing practical piano bank, existing Meta Nylon Guitar CC0 bank, global pedal planner, GuitarBank/string allocator and Manifest v2 mixer.
- No new engine, sample bank, composition variants or re-renders of previous works.
- No microtiming-led repair.
- No game integration, merge or production activation.

Technical qualification is separate from artistic acceptance. The owner remains the final artistic reviewer.
