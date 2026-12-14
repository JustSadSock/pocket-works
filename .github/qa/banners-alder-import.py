#!/usr/bin/env python3
"""One-time exact transfer of the previously approved Alder V16 binary pack."""
import collections
import hashlib
import io
import json
import re
import stat
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PARTS = ROOT / ".github/qa/banners-alder-transfer"
DEST = ROOT / "apps/banners-of-war/assets/alder-adaptive-v1"
PREFIX = "apps/banners-of-war/assets/alder-adaptive-v1/"
ARCHIVE_HASH = "a9d28291034d9b8fe2328439d9f35fc2fa7b8ee95443f83c0678dd283654fc19"
MANIFEST_HASH = "81bee7c30d9b1d0e0cc9ce6314e8eacea63f2020ca50e077112b6d654f16aaed"
EXPECTED = {"2": 20, "4": 80, "8": 285, "16": 4, "32": 2}

def require(ok, why):
    if not ok:
        raise ValueError(why)

def digest(b):
    return hashlib.sha256(b).hexdigest()

def main():
    require(not DEST.exists(), "Refusing to overwrite existing assets")
    names = [f"part-{i:02}.bin" for i in range(17)]
    require(sorted(p.name for p in PARTS.iterdir()) == names, "Unexpected transfer contents")
    parts = [(PARTS / n).read_bytes() for n in names]
    require([len(p) for p in parts] == [1048576] * 16 + [700911], "Incorrect part lengths")
    data = b"".join(parts)
    require(len(data) == 17478127 and digest(data) == ARCHIVE_HASH, "Archive SHA-256 mismatch")
    with tempfile.TemporaryDirectory(dir=ROOT) as tmp, zipfile.ZipFile(io.BytesIO(data)) as z:
        pack = Path(tmp) / "pack"
        pack.mkdir()
        infos = z.infolist()
        require(len(infos) == 392 and len({x.filename for x in infos}) == 392, "Unexpected ZIP inventory")
        require(sum(x.file_size for x in infos) < 18000000, "Unexpected decompressed size")
        for x in infos:
            require(x.filename.startswith(PREFIX), "Wrong asset root")
            name = x.filename[len(PREFIX):]
            require(name == "manifest.json" or re.fullmatch(r"(2|4|8|16|32)-[0-9]+-[0-9]+\.webp", name), "Invalid asset name")
            require(not x.is_dir() and not stat.S_ISLNK(x.external_attr >> 16), "Non-regular asset")
            (pack / name).write_bytes(z.read(x))
        raw = (pack / "manifest.json").read_bytes()
        require(digest(raw) == MANIFEST_HASH, f"Manifest SHA-256 mismatch: {digest(raw)}")
        m = json.loads(raw)
        require(collections.Counter(k.split("/")[0] for k in m["tiles"]) == EXPECTED, "Wrong LOD counts")
        require(len({t["file"] for t in m["tiles"].values()}) == 391, "Duplicate tile")
        for t in m["tiles"].values():
            require(re.fullmatch(r"(2|4|8|16|32)-[0-9]+-[0-9]+\.webp", t["file"]), "Invalid manifest path")
            b = (pack / t["file"]).read_bytes()
            require(len(b) == t["bytes"] and digest(b) == t["sha256"], "Tile content mismatch")
        verifier = ROOT / "apps/banners-of-war/research/adaptive-terrain/verify-pack.py"
        subprocess.run([sys.executable, str(verifier), str(pack), "--require", "2", "4", "8"], check=True)
        DEST.parent.mkdir(parents=True, exist_ok=True)
        pack.rename(DEST)
    print("Imported exact approved V16 archive: 391 WebP files, 2x/4x/8x complete")

if __name__ == "__main__":
    main()
