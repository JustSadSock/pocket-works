# Genesis 0.8.1 candidate

Stage 39 (10/10 jobs, run 49441576445) is the approved integration baseline. Stage 40 sprite experiment is excluded because of mixed WebKit performance. The exact semantic fallback experiment is disabled. Full-resolution exact handoff and original fallback remain. Dense WebKit 8x remains a known limitation; no claim of stable 60 FPS. Candidate based on main 209920b5d51390c48ae95a7e99e522e42be70b13; only Crown app subtree and candidate QA workflow are added. Publication remains gated on candidate results.

## Living Atlas and touch qualification (15 December 2026)

- Touch repair: isolated Chromium and WebKit journeys passed (49525758719). WebKit native tap is verified separately from Chromium CDP multi-touch; do not claim WebKit pinch qualification.
- Living Atlas local hybrid: four jobs passed (49536060638), including native pointer/wheel admission and paused Organic paired tests, open map and restricted knowledge.
- Chromium 59.9–60.0 FPS, WebKit 50.8–58.5 FPS on the 1280x800 DPR1 local routes. All 60 preview frames delivered in each measured route. Each knowledge mode required one regional human-layer bake, no coverage drops; exact terrain, overlay and final pixels matched at the settled zoom. These are local route measurements, not a guarantee across every device or simulation speed.
- Original exact/copy/resident paths retain all geometry, receipt, frame-delivery, fog, fallback and pixel assertions; their timing is still reported. Release timing is tested on the actual hybrid path with the existing 55/30 FPS floors and 33.3 ms P95 ceiling. The hybrid test is mandatory in the legacy camera release test. Native admission is independently qualified on the candidate.
- Legacy regional raster optimization is limited to paused Organic scenes. Genesis dense WebKit 8x limitation remains. No Stage 40 sprite or exact planner admission.
- Publication remains gated on candidate-wide qualification. Research results are not a substitute for candidate results.
