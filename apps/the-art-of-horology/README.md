# The Art of Horology · 0.1.0
An independent offline-first Pocket Works Quick app. Original SVG component geometry, analytical simulation and synthesized audio; no external assets.
## Mechanics
Four compound meshes (wheel to next pinion), alternating signed ratios, a finite-turn spring with torque curve, loss/threshold model, indexed escape wheel (two beats/tooth), independent balance/pendulum regulator, hands derived from center arbor, automatic rotor energy input. Three nominal trains: pocket 18,000 beats/hour, wrist 21,600, pendulum 3,600. A perfect train has one center revolution/hour. Friction, wear, debris, spring strength, incompatible fit and missing parts alter motion/reserve or break connectivity. Calibration is a phenomenological model, not a finite-element or literal contact model. Gear flanks are sampled near-involute-like profiles, not manufacturing drawings. Layer depth is an illustrative projection; the UI provides pan/pinch/rotate, exploded view and energy links.
## Play
Open back; wind; inspect. Let down the spring before removal. Loosen and lift both screws; lift bridge; access train. Remove/replace broken spring beneath barrel. Clean, restore or replace damaged parts; reassemble in reverse access order and wind, regulate and close the case. All orders use measured state, not random score. Six contracts unlock sequentially; funds buy parts and a timing instrument; accepted pieces are archived. Lab changes counts and regulator frequency without consuming funds; it retains the current order. Experimental build, not a real watch repair manual.
## Sources / provenance
- Fondation Haute Horlogerie, How does a mechanical watch work: https://www.hautehorlogerie.org/en/watches-and-culture/library/how-does-a-mechanical-watch-work
- Bartosz Ciechanowski, Mechanical Watch (visual/technical reference, no assets copied): https://ciechanow.ski/mechanical-watch/
- Horology Academy, gear trains: https://horologyatlas.com/academy/gear-trains
- Horology Atlas, fault diagnosis flowcharts: https://horologyatlas.com/academy/fault-diagnosis-flowcharts
- FHH complications: https://www.hautehorlogerie.org/en/watches-and-culture/library/watch-complications
## Tests
`node --test apps/the-art-of-horology/mechanics.test.mjs`. App QA uses Universal QA (node and browser). No independent chronograph, calendar, tourbillon, full arbitrary mechanism topology, true 3D/contact or physical audio recordings in this version.
