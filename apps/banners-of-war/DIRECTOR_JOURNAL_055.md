# Director Journal 055 — Friendly Contact Attribution

**Decision #058**\
**Base** `a680111272fc347e1c6cccefcab1906c90e51f39`\
**Research branch** `research/friendly-contact-attribution-20261205`\
**Disposition** ACCEPTED / FROZEN — friendly contact attribution.

`engine.js` now records an unordered ID pair for each player-friendly contact in the existing same-side sector contact branch. `friendlyContactPairs` is rebuilt each completed tick. The supported native worker, snapshots and format-5 saves already transport state fields, so saved round states retain the last tick's pairs with no format migration. Other army pairs are omitted. The physics and its consumers read the same inputs as before.

When a single friendly regiment displays the #057 congestion label in planning, the same contact symbol can appear beside the banners of its visible friendly partners. The map keeps the original label with older saves or missing metadata. Contacts give symmetric membership. The indicator assigns no responsibility and uses no proximity, routes or inferred contacts.

## Native evidence

The release test uses the original #055 save at 60 seconds and the same native move order for light cavalry №4 from #057. The saved 90-second contact and release rounds matched their original reference states. The raw #057 contact trace also matched the newly stored pairs on the last tick.

| Case | Last-step pairs involving selected swords №2 | Presentation |
| --- | --- | --- |
| Free march, 30 s | None | No congestion label or partner symbol |
| Contact, 90 s | Swords №2 and light cavalry №4 | Only the light cavalry receives a partner symbol |
| Released, 90 s after diverting the cavalry | None, even though cavalry still contacts spears and archers | No congestion label or partner symbol for selected swords |
| Original format-5 save at 90 s | Metadata absent | #057 label and no partner symbol |

Native Chromium reload and Resume preserved the pair in the contact case at 1440×900 and 844×390 touch emulation, DPR 1. The native state and complete save payload were compared between builds for the contact and released rounds. A local engine comparison also matched 31 playback snapshots in each of the three scenarios, excluding only `friendlyContactPairs`. The original source saves were retained byte-for-byte. Browser page errors were zero. No broad CI was run.

## Evidence

`decision-058-friendly-contact-evidence.zip` contains original before/after PNGs for three states at both sizes, two original legacy-load PNGs, native saves and verification receipts.

The free, released and legacy comparisons are pixel-identical to #057 at the same states.

Archive SHA-256 \`6a5c388bb3ab3320cd20a300a219dff137be33d90a8609e9c691b9552388eb4f\`.

## Director acceptance

Decision #058 is accepted and frozen. Decision #059 addresses the mobile annotation overlap present in the original #058 screenshots. Contact metadata, qualification rules and partner marks remain as accepted.
