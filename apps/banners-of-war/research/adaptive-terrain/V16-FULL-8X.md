# V16 — complete approved Alder coverage through 8x
Full 1200 x 900m grid at 2x, 4x and 8x. 252 new tiles, 391 total, 17,376,456 WebP bytes. Existing 139 V15 tiles and metadata unchanged. 536 adjacent 8x overlaps, weighted mean absolute channel delta 0.9894/255, maximum 14. This is decoded overlap analysis, not a claim that every on-screen seam is imperceptible. Entire pack verified through Pillow and actual approved worker code (adapted module imports, Node loopback HTTP, WebP dimension adapter), all six negative cases rejected. Re-run extension plan reports zero jobs at 8x.
Verification:
```sh
python apps/banners-of-war/research/adaptive-terrain/verify-pack.py apps/banners-of-war/assets/alder-adaptive-v1 --require 2 4 8
```
Local ZIP and full Git binary patch verified by extraction, git apply and repeat audit. Pack binaries remain outside GitHub due to local-file transfer limitation. SHA-256s in evidence-v16-coverage.json. Video on Chromium Canvas compares V15/V16 assets with same 8x max, warm-up and camera path; mean 8x resident visible area 20.49% vs 100%. No FPS or battle claims. V8B painter, geography and manager unchanged. No main/release changes. Next decision: bound 16x/32x distribution and residency, then import assets and run real battle browser qualification.
