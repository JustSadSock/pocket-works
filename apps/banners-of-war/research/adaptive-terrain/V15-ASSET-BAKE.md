# V15 — resumable approved-art asset bake
The offline pack grows from 119 to 139 tiles; 8x grows from 13 to 33 (135168 / 1080000 square world metres, 12.52%). Existing 119 asset files and per-tile entries are byte-identical. No V8B/native painter change. 32 new neighbouring decoded WebP overlaps: mean absolute channel delta 1.0047/255, maximum 10; not a guarantee of invisible on-screen seams.
Use the previously recovered source archive directories documented in APPROVED-ART.md and an extracted asset pack. Run:
```sh
python extend-approved.py /path/to/source apps/banners-of-war/assets/alder-adaptive-v1 --level 8 --plan-only
python extend-approved.py /path/to/source apps/banners-of-war/assets/alder-adaptive-v1 --level 8 --max-jobs 2
```
Re-running skips existing tiles, validates actual decoded dimensions and SHA-256, atomically replaces the manifest after each completed metatile, and guards concurrent coordinators with a lock. Four workers exceeded local memory; two workers at <=8x succeeded. At 16/32x single tile/single process is a conservative unqualified setting. If killed, check no coordinator remains before removing an abandoned lock; orphan tiles with differing bytes require inspection, not overwrite.
Pack remains outside repository due to binary transfer boundary. Need import into exact expected asset directory, complete coverage and qualify actual game in Chromium/WebKit. Local WebKit missing. No main or release changes.
