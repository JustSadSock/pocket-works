Original prompt: PLYUTY — AFTER THE SILENCE. Build a first-person survival horror chapter on a geographically grounded street in Pocket Works. Private location details omitted.

- Matched public map footprints, terrain and vegetation. Selected a walk between a receiver, van and emergency loudspeaker. Art direction and PBR textures prepared.

- Added both cassette recordings, two broadcast outcomes, persistent damage, independent daylight exploration and directional audio.
- Checked public street-level views in both directions. Revised garage silhouettes, arched windows, different fence runs, driveway aprons, granular and paved shoulders, gate position, wall collision and the walking route. Corrected a bend intersecting a generator, a gate unreachable for attackers and pickup through the van door.
- Reviewed desktop and touch captures before and after changes. Tested a complete input replay, mobile and desktop tape/map/pause interactions and reload offline. Daylight exploration starts separately and cannot overwrite the chapter.
- Reworked the street with a height profile derived from the local DTM transect, a new centreline fitted to aggregate public GPS data, swept verges, the planted pine entrance, worn fence panels, additional façades and a treeline beyond both walking limits. Compared the bend with an April 2016 photograph. Tested both edges of the road in addition to its centre.
- Further work needs newer licensed ground observations to resolve changes in landscaping and buildings. Keep private photos outside source control. Full village traversal, upper floors and advanced shelter systems remain out of scope for this chapter.

## 1.1 · Descent
- Reviewed both approaches to the bend against May 2015 Street View and checked the skyline, roofs, river and trees in the satellite viewer. Removed an implausible dip and lowered an obstructing outbuilding. Built a walkable crossing and six fictional yard interiors within the existing map.
- Added the aircraft, steerable descent, two radio voices and touchdown, scarce gear, persistent keyed or breakable gates, scavenging and crafting, repair, placement and continued survival after either ending.
- Exercised landing, keys, crafting, placement rejection, destruction, persistence and mobile controls in Chromium. Recorded the first-person chapter with sound. Regression tests cover the slope, the bridge, locked yards and weapon wear. The phone checks use touch emulation.

## 1.2 · Hands and contact
- Split common rig tools, infected and weapons. Added articulated fingers, two-handed pistol support, a magazine path in the gun's frame, a separate spent-case trajectory, aiming transitions, arm dressing, supplies and motion near obstructions. Six appearances share articulated gait and collapse code.
- Match key, lever and pickup movement to the timed interaction and sequence the placement of boards. Spinning tape reels, starter cord and fan follow machinery state. Chips use material-dependent geometry.
- Captured desktop and portrait poses before and after the change. Corrected the mount of the off hand and the axe arc. Isolated a reload/dressing conflict and covered both directions with tests. Visual evidence is outside the source tree in D:/PlyutyMotion. Test emulation does not represent physical phone performance.

## 1.3 · Village
- Expanded the playable footprint to the OSM place outline plus a walking margin. Integrated a new elevation and canopy field, roads, water polygons, exterior architecture, gates, paths, forest sectors and the paper atlas.
- Checked mapped road clearances every 0.5 m, reached all 169 new in-bound openings on a 20 cm collision raster in walk mode, and checked the museum, southern housing, roundabout, stops and side lanes in Chromium. Shortened the influence of a small pool on a service road and cleared a shared approach in the northern blocks. Added persistence checks for remote gates.

## 1.4.0 · 2026-12-31

- Added per-pellet cover and pose tests, two barrels, timed defence and shoves. Six AI roles share a finite population of 60 with 23 outlying caches. Added equipment repair, salvage, armour, distractions and illustrated field notes.
- Verified crafting a double, aiming, firing, partial reload and shove with Playwright on desktop and an emulated touch viewport. Checked the campaign, old saves, off-axis cover, parrying and remote construction damage with Node. Preserved exploration mode.

## 1.5.0 · 2026-12-31
- Changed attack interrupts, posture recovery, directional wounds, braking and the transition into falls. Shoves and hits now travel in collision-checked steps. Impulses survive a save. A leg injury also lowers the target used by the shooting simulation.
- Holster the previous weapon, follow the grip with the off hand, ease camera kick, and retain only one late combat input. Clear a pending shot on treatment, menus and pause.
- Tested contact and recovery at 30/60/120 Hz, playback of three interrupted gestures, direct desktop/touch controls and chapter completion. Captured item crafting and construction separately through the actual UI. Film presets supply parts or lumber and isolate the area from enemies.
- Follow-up: improve foot planting on steep driveways. Reactions are authored procedural poses, with approximate head volumes and no full ragdoll solver.

## 1.6.0 · 2026-12-31

- Integrated foot planting, a two-hand struggle, wall bracing, directional leg and arm wounds, crawling bites and a swept melee arc. Limited joint simulation resolves impacts against the real collision index. Fallen poses settle into a compact save and reawaken if a support breaks.
- Added moving canopies and their shadows, layered exterior glazing, folded verge leaves, contact shade, and ripples from footsteps and rain. These are artistic details. No new survey data.
- Verified a breakaway, an unattended bite and an interrupted grab, leg hits with and without a follow-up, a guard counter and first-person movement. All 130 Node tests passed. Captured a staged 26 s encounter in Chromium with five existing infected and a supplied kit.
- Remaining limitations include small penetrations in extreme poses, feet sliding during fast lateral transitions and no collision between settled bodies. Device testing used emulation.

## 1.7.0 · 2026-12-31

- Crouch and use to crack a door. Lean with Z/X or slide on the crouch control. Sight, shots and detection use the exposed eye. Shoving an unlocked leaf can knock an infected aside, with positional latch, hinge and slam sounds. The saved angle preserves a blocked leaf.
- Revised leg support, foot braking and forearm contacts. Falling bodies check nearby settled poses. Overlapping simultaneous falls and small foot slips on rapid reversals remain possible.
- Added a shoulder flashlight with adaptive close-range output, hanging paper boats, a drawing that responds to power, cloth and garden details. These are fictional embellishments, with no changes to survey coverage.
- 144 Node tests passed. Chromium on desktop and emulated touch checked crouch, partial opening, over-the-shoulder sight, release, passage and save/load. Retested off-axis shove labeling and blocked-door reload after fixes. Staged a filmed encounter with two infected at the wicket.
