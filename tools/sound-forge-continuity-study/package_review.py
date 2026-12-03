"""Build the six-file owner-review artifact after an exact-identity render."""
import hashlib
import json
import os
import pathlib
import shutil
import sys

EXPECTED = {
    "master.wav": "951fd019727c9a2763bb197add29c170bccc161eb823285f513cbbd7c7f46e2f",
    "stem-piano.wav": "60e3cb4bf88a05bc525c7362890ecd69b50421c65ceacbecd5a2941ba4a5f23b",
    "stem-guitar.wav": "3b7996cf375b580a79167a8a8714c6b5bf975ec94cd320d697207bef03bd4f50",
}
FILES = ("master.wav", "stem-piano.wav", "stem-guitar.wav", "score.json", "qualification-report.json")


def sha256(path):
    digest = hashlib.sha256()
    with pathlib.Path(path).open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def require(condition, message):
    if not condition:
        raise SystemExit(message)


def main(output_dir):
    here = pathlib.Path(__file__).resolve().parent
    output = pathlib.Path(output_dir).resolve()
    music = output / "music"
    score_source = here / "score.json"
    require(output.is_dir(), "Render output directory does not exist")
    require(score_source.is_file(), "Frozen score.json is missing")

    # Publish only if all three WAVs are byte-identical to the approved candidate.
    audio_hashes = {}
    for name, expected in EXPECTED.items():
        source = music / name
        require(source.is_file() and source.stat().st_size > 44, "Render output missing or empty: " + name)
        actual = sha256(source)
        require(actual == expected, f"Identity mismatch for {name}: expected {expected}, got {actual}")
        audio_hashes[name] = actual

    score = json.loads(score_source.read_text(encoding="utf-8"))
    require(score.get("title") == "Between Two Voices", "Unexpected composition in review package")
    require(score.get("tempo") == 88 and score.get("duration") == 14.8, "Frozen composition metadata changed")

    outcome = os.environ.get("QUALIFICATION_OUTCOME", "unknown")
    run_id = os.environ.get("GITHUB_RUN_ID", "unknown")
    run_url = os.environ.get("GITHUB_RUN_URL", "")
    qualification_source = output / "qualification.json"
    if qualification_source.is_file():
        report = json.loads(qualification_source.read_text(encoding="utf-8"))
    else:
        report = {
            "title": "Between Two Voices",
            "status": "Render identity verified; technical qualification did not complete",
            "technicalQualification": {
                "outcome": outcome,
                "reason": "The qualification process stopped after the exact WAV render and before writing its final report.",
                "workflowRunId": run_id,
                "workflowRunUrl": run_url,
            },
        }
    report.pop("reviewFileSha256", None)
    if outcome != "success":
        report["status"] = "Render identity verified; technical qualification failed or did not complete; technical acceptance is not claimed"
        report["technicalQualification"] = {
            "outcome": outcome,
            "reason": "See the dedicated workflow logs; this report intentionally does not claim qualification success.",
            "workflowRunId": run_id,
            "workflowRunUrl": run_url,
        }
    report["artifactIdentity"] = {
        "composition": "Between Two Voices",
        "expectedAudioSha256": audio_hashes,
        "qualificationWorkflowRunId": run_id,
        "qualificationWorkflowRunUrl": run_url,
    }

    review = output / "review"
    if review.exists():
        shutil.rmtree(review)
    review.mkdir(parents=True)
    for name in EXPECTED:
        shutil.copyfile(music / name, review / name)
    shutil.copyfile(score_source, review / "score.json")
    (review / "qualification-report.json").write_text(
        json.dumps(report, indent=2, ensure_ascii=False, allow_nan=False) + "\n",
        encoding="utf-8",
    )
    manifest = {
        "algorithm": "SHA-256",
        "composition": "Between Two Voices",
        "files": {name: sha256(review / name) for name in FILES},
    }
    (review / "sha256-manifest.json").write_text(
        json.dumps(manifest, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    expected_names = set(FILES) | {"sha256-manifest.json"}
    actual_names = {path.name for path in review.iterdir() if path.is_file()}
    require(actual_names == expected_names, "Review artifact must contain exactly the six authorized files")
    for name, expected in EXPECTED.items():
        require(sha256(review / name) == expected, "Review copy changed audio bytes: " + name)
    print(json.dumps({"reviewFiles": sorted(actual_names), "audioSha256": audio_hashes, "qualificationOutcome": outcome}, indent=2))


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Usage: package_review.py OUTPUT_DIR")
    main(sys.argv[1])
