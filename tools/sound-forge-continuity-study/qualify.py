"""One isolated continuity prototype; existing recorded renderer only."""
import hashlib
import json
import math
import pathlib
import shutil
import sys
import tempfile
import wave
import xml.etree.ElementTree as ET

import numpy as np

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[1]
TOOLS = ROOT / "tools"

for folder in (
    "sound-forge-transfer",
    "sound-forge-causal",
    "sound-forge-composable",
    "sound-forge-reusable",
):
    sys.path.insert(0, str(TOOLS / folder))

from global_author import SafePiano, frames, load, put, require, score_plan, sha, SR
from source_pack import safe_unpack
from transfer import GuitarBank, ensemble


BASE_LOCK = TOOLS / "sound-forge-composable" / "source-lock.json"
GUITAR_LOCK = TOOLS / "sound-forge-transfer" / "source-lock.json"
STAGE_I = ROOT / "docs" / "sound-forge" / "direction" / "continuity-study-v1.md"


def read_pcm(path):
    with wave.open(str(path), "rb") as stream:
        require(
            (stream.getnchannels(), stream.getsampwidth(), stream.getframerate()) == (2, 2, SR),
            "Expected 48 kHz stereo PCM16: " + str(path),
        )
        count = stream.getnframes()
        raw = stream.readframes(count)
    return np.frombuffer(raw, dtype="<i2").astype(np.int32).reshape(-1, 2)


def midi_pitch(midi):
    names = {
        0: ("C", 0), 1: ("C", 1), 2: ("D", 0), 3: ("D", 1),
        4: ("E", 0), 5: ("F", 0), 6: ("F", 1), 7: ("G", 0),
        8: ("G", 1), 9: ("A", 0), 10: ("A", 1), 11: ("B", 0),
    }
    step, alter = names[midi % 12]
    return step, alter, midi // 12 - 1


def write_musicxml(score, destination):
    root = ET.Element("score-partwise", version="4.0")
    work = ET.SubElement(root, "work")
    ET.SubElement(work, "work-title").text = score["title"]
    identification = ET.SubElement(root, "identification")
    encoding = ET.SubElement(identification, "encoding")
    ET.SubElement(encoding, "software").text = "Pocket Works Universal Sound Forge"
    ET.SubElement(encoding, "encoding-description").text = "Original G Mixolydian piano and nylon-guitar dialogue"

    parts = [
        ("P1", "Piano — melody", "G", lambda n: n["voice"] == "piano" and n["midi"] >= 60),
        ("P2", "Piano — harmonic floor", "F", lambda n: n["voice"] == "piano" and n["midi"] < 60),
        ("P3", "Nylon guitar", "G", lambda n: n["voice"] == "guitar"),
    ]
    part_list = ET.SubElement(root, "part-list")
    for pid, name, _, _ in parts:
        part = ET.SubElement(part_list, "score-part", id=pid)
        ET.SubElement(part, "part-name").text = name
        instrument = ET.SubElement(part, "score-instrument", id=pid + "-I1")
        ET.SubElement(instrument, "instrument-name").text = name

    chord_names = ["G(add2)", "F(add2)/G", "C/G", "Dm7", "G7sus4"]
    for pid, name, clef_sign, select in parts:
        part = ET.SubElement(root, "part", id=pid)
        selected = [n for n in score["notes"] if select(n)]
        fragments = {bar: [] for bar in range(5)}
        for note in selected:
            position = float(note["beat"])
            remaining = float(note["duration"])
            first = True
            while remaining > 1e-8:
                bar = int(position // 4)
                within = position - bar * 4
                segment = min(remaining, 4 - within)
                require(0 <= bar < 5 and segment > 0, "MusicXML note outside form")
                fragments[bar].append({
                    "midi": note["midi"],
                    "onset": within,
                    "duration": segment,
                    "tieStop": not first,
                    "tieStart": remaining - segment > 1e-8,
                    "id": note["id"],
                })
                position += segment
                remaining -= segment
                first = False

        for bar in range(5):
            measure = ET.SubElement(part, "measure", number=str(bar + 1))
            if bar == 0:
                attributes = ET.SubElement(measure, "attributes")
                ET.SubElement(attributes, "divisions").text = "1000"
                key = ET.SubElement(attributes, "key")
                ET.SubElement(key, "fifths").text = "0"
                time = ET.SubElement(attributes, "time")
                ET.SubElement(time, "beats").text = "4"
                ET.SubElement(time, "beat-type").text = "4"
                clef = ET.SubElement(attributes, "clef")
                ET.SubElement(clef, "sign").text = clef_sign
                ET.SubElement(clef, "line").text = "2" if clef_sign == "G" else "4"
            if pid == "P1" and bar == 0:
                direction = ET.SubElement(measure, "direction", placement="above")
                kind = ET.SubElement(direction, "direction-type")
                words = ET.SubElement(kind, "words")
                words.text = "G Mixolydian"
                direction = ET.SubElement(measure, "direction", placement="above")
                kind = ET.SubElement(direction, "direction-type")
                metro = ET.SubElement(kind, "metronome")
                ET.SubElement(metro, "beat-unit").text = "quarter"
                ET.SubElement(metro, "per-minute").text = str(score["tempo"])
                ET.SubElement(direction, "sound", tempo=str(score["tempo"]))
            if pid == "P1":
                direction = ET.SubElement(measure, "direction", placement="above")
                kind = ET.SubElement(direction, "direction-type")
                ET.SubElement(kind, "words").text = chord_names[bar]
                if bar == 4:
                    direction = ET.SubElement(measure, "direction", placement="above")
                    kind = ET.SubElement(direction, "direction-type")
                    ET.SubElement(kind, "words").text = "G6"
                    ET.SubElement(direction, "offset").text = "2000"

            cursor = 0
            for event in sorted(fragments[bar], key=lambda e: (e["onset"], e["id"])):
                onset = round(event["onset"] * 1000)
                duration = round(event["duration"] * 1000)
                require(onset >= cursor, "Overlapping notation events in " + name)
                if onset > cursor:
                    forward = ET.SubElement(measure, "forward")
                    ET.SubElement(forward, "duration").text = str(onset - cursor)
                element = ET.SubElement(measure, "note")
                pitch = ET.SubElement(element, "pitch")
                step, alter, octave = midi_pitch(event["midi"])
                ET.SubElement(pitch, "step").text = step
                if alter:
                    ET.SubElement(pitch, "alter").text = str(alter)
                ET.SubElement(pitch, "octave").text = str(octave)
                ET.SubElement(element, "duration").text = str(duration)
                if event["tieStop"]:
                    ET.SubElement(element, "tie", type="stop")
                if event["tieStart"]:
                    ET.SubElement(element, "tie", type="start")
                ET.SubElement(element, "voice").text = "1"
                note_type = "whole" if event["duration"] >= 3.2 else "half" if event["duration"] >= 1.5 else "quarter" if event["duration"] >= .75 else "eighth"
                ET.SubElement(element, "type").text = note_type
                ET.SubElement(element, "staff").text = "1"
                if event["tieStart"] or event["tieStop"]:
                    notations = ET.SubElement(element, "notations")
                    if event["tieStop"]:
                        ET.SubElement(notations, "tied", type="stop")
                    if event["tieStart"]:
                        ET.SubElement(notations, "tied", type="start")
                cursor = onset + duration
            if cursor < 4000:
                forward = ET.SubElement(measure, "forward")
                ET.SubElement(forward, "duration").text = str(4000 - cursor)

    ET.indent(root, space="  ")
    destination.write_bytes(ET.tostring(root, encoding="utf-8", xml_declaration=True))


def validate_design(score, performance, assignment):
    require(score["tempo"] == 88 and score["duration"] == 14.8, "Frozen tempo/duration changed")
    require(score["design"]["meter"] == "4/4" and score["design"]["mode"] == "G Mixolydian", "Frozen mode/meter changed")
    expected_harmony = [
        {"startBeat": 0, "endBeat": 4, "symbol": "G(add2)"},
        {"startBeat": 4, "endBeat": 8, "symbol": "F(add2)/G"},
        {"startBeat": 8, "endBeat": 12, "symbol": "C/G"},
        {"startBeat": 12, "endBeat": 16, "symbol": "Dm7"},
        {"startBeat": 16, "endBeat": 18, "symbol": "G7sus4"},
        {"startBeat": 18, "endBeat": 20, "symbol": "G6"},
    ]
    require(score["design"]["harmony"] == expected_harmony, "Frozen harmony changed")
    require(score["pedal"] == [
        [0.08, 3.92], [4.08, 7.92], [8.08, 11.92],
        [12.08, 15.92], [16.08, 17.92], [18.08, 19.92],
    ], "Pedal boundaries must follow all six harmonic spans")
    require(len(score["notes"]) == len(performance["notes"]) == 24, "Unexpected score/performance inventory")
    by_id = {n["id"]: n for n in score["notes"]}
    perf = {n["id"]: n for n in performance["notes"]}
    require(set(by_id) == set(perf), "Score/performance identities differ")
    piano_theme = [by_id[f"p1-m{i}"]["midi"] for i in range(1, 5)] + [by_id[f"p2-m{i}"]["midi"] for i in range(1, 5)]
    guitar_answer = [by_id[f"g-answer-{i:02d}"]["midi"] for i in range(1, 9)]
    require(piano_theme == [67, 71, 69, 74, 72, 69, 67, 65], "Piano Stage I theme changed")
    require(guitar_answer == [64, 67, 69, 71, 69, 67, 65, 64], "Guitar Stage I answer changed")
    require(piano_theme != [74, 71, 67, 69, 71, 74, 71, 67], "A Light in the Window hook was reused")
    require(piano_theme != [69, 65, 64, 65, 62, 67, 65, 64], "The Road Home opening melody was reused")
    require(guitar_answer != [64, 60, 67, 72, 71, 69, 67, 69], "Where the Light Falls opening guitar line was reused")
    require(set(assignment) == {n["id"] for n in score["notes"] if n["voice"] == "guitar"}, "Guitar assignments incomplete")
    require(all(n["timing"] == 0 for n in performance["notes"]), "Microtiming is not part of this experiment")
    require(all(n["release"] == .13 for n in performance["notes"] if by_id[n["id"]]["voice"] == "guitar"), "Guitar release must remain 0.13 s")
    require(all(n["release"] == .55 for n in performance["notes"] if n["id"].startswith("p") and "-bass-" not in n["id"]), "Piano melodic release changed")
    require(all(n["release"] == .72 for n in performance["notes"] if "-bass-" in n["id"]), "Piano floor release changed")


def main(archives, raw, destination):
    archives = pathlib.Path(archives).resolve()
    raw = pathlib.Path(raw).resolve()
    destination = pathlib.Path(destination).resolve()
    require(not destination.exists(), "Output directory must be new")
    require(archives.is_dir() and raw.is_dir(), "Missing prepared source directories")
    destination.mkdir(parents=True)

    base_lock = load(BASE_LOCK)
    practical = next(a for a in base_lock["archives"] if a["id"] == "practical")
    require(practical["artifact"] == 15312240168, "Unexpected practical archive artifact")
    practical_zip = archives / "practical.zip"
    require(sha(practical_zip) == practical["sha256"], "Practical piano archive SHA-256 mismatch")
    piano_root = destination / "piano-bank"
    safe_unpack(practical_zip, piano_root, practical["sha256"])
    piano = SafePiano(piano_root)

    guitar_lock = load(GUITAR_LOCK)
    require(len(guitar_lock["guitar"]["zones"]) == 51, "Unexpected pinned guitar zone inventory")
    guitar = GuitarBank(guitar_lock, raw, destination / "guitar-admission.json")

    score = load(HERE / "score.json")
    performance = load(HERE / "performance.json")
    requested_assignment = load(HERE / "assignment.json")
    validate_design(score, performance, requested_assignment)
    planned = json.loads(json.dumps(score_plan(score, performance)))
    # score_plan is instrument-neutral and initially applies global pedal to
    # every voice. The ensemble adapter deliberately restricts pedal to piano.
    # Mirror that established instrument contract in the expected plan before
    # comparing it with the adapter's persisted global-score.json.
    for note in planned["notes"]:
        if note["voice"] == "guitar":
            note["pedalOffFrame"] = note["keyOffFrame"]
            note["endFrame"] = note["keyOffFrame"] + frames(note["release"])

    music = destination / "music"
    ensemble(piano, guitar, score, performance, requested_assignment, music, 4)
    actual_plan = load(music / "global-score.json")
    realized = load(music / "realized-notes.json")
    actual_assignment = load(music / "assignment.json")
    receipt = load(music / "mix-receipt.json")

    require(actual_plan == planned, "Global score/pedal plan differs from direct score_plan result")
    require(actual_plan["pedalFrames"] == planned["pedalFrames"], "Piano global pedal intervals differ from score_plan")
    require(set(receipt["stems"]) == {"piano", "guitar"}, "Expected exactly two independent stems")
    require(len(realized) == len(score["notes"]), "Rendered note inventory mismatch")
    require(len(actual_plan["pedalFrames"]) == 6, "Expected six harmonic pedal intervals")

    piano_notes = [n for n in actual_plan["notes"] if n["voice"] == "piano"]
    guitar_notes = [n for n in actual_plan["notes"] if n["voice"] == "guitar"]
    expected_piano_notes = [n for n in planned["notes"] if n["voice"] == "piano"]
    require(piano_notes == expected_piano_notes, "Piano notes or pedal-up extensions differ from the full global plan")
    require(all(n["pedalOffFrame"] == n["keyOffFrame"] for n in guitar_notes), "Guitar received piano pedal")
    extended = [n for n in piano_notes if n["pedalOffFrame"] > n["keyOffFrame"]]
    require(len(extended) >= 10, "Piano notes were not materially extended to pedal-up")
    require(all(n["pedalOffFrame"] == n["keyOffFrame"] for n in guitar_notes), "Piano pedal leaked into guitar")
    require(all(n["endFrame"] - n["keyOffFrame"] == frames(.13) for n in guitar_notes), "Guitar release duration mismatch")

    realized_by_id = {n["id"]: n for n in realized}
    for note in actual_plan["notes"]:
        item = realized_by_id[note["id"]]
        require(item["scheduledEndFrame"] == note["endFrame"], "Scheduled note end changed: " + note["id"])
        require(item["effectiveFrames"] >= note["endFrame"] - note["atFrame"] - 2, "Recorded source ended before its authored release: " + note["id"])

    same_string_conflicts = []
    cross_string_overlaps = []
    used_guitar = {}
    audit_by_id = {entry["id"]: entry for entry in guitar.audit}
    require(len(audit_by_id) == len(guitar.audit), "Duplicate guitar audit source IDs")
    for note in guitar_notes:
        a = actual_assignment[note["id"]]
        require((note["midi"], a["string"], a["layer"]) in guitar.zones, "Unadmitted exact guitar zone: " + note["id"])
        zone = guitar.zones[(note["midi"], a["string"], a["layer"])]
        require(zone["license"] == "CC0-1.0" and zone["sha256"], "Guitar source provenance missing")
        audit = audit_by_id.get(zone["id"])
        require(audit is not None, "Missing GuitarBank audit receipt: " + zone["id"])
        require(
            audit["provenancePassed"] and audit["decodePassed"] and audit["pitchPassed"]
            and audit["decayMeasured"] and audit["performerEligible"],
            "Guitar source did not pass original recording admission: " + zone["id"],
        )
        available_seconds = float(audit["availableSeconds"])
        required_seconds = (note["endFrame"] - note["atFrame"]) / SR
        require(
            available_seconds >= required_seconds,
            "Original guitar recording is shorter than the scheduled note and release: " + zone["id"],
        )
        used_guitar[zone["id"]] = {
            "id": zone["id"], "midi": note["midi"], "string": a["string"],
            "techniqueLayer": a["layer"], "sha256": zone["sha256"],
            "gitBlob": zone["gitBlob"], "size": zone["size"],
            "license": zone["license"], "sourceUrl": zone["sourceUrl"],
            "measuredMidi": zone["measuredMidi"], "decayDb": zone["decayDb"],
            "availableSeconds": available_seconds,
        }
    for i, left in enumerate(guitar_notes):
        la = actual_assignment[left["id"]]
        for right in guitar_notes[i + 1:]:
            ra = actual_assignment[right["id"]]
            overlap = left["atFrame"] < right["endFrame"] and right["atFrame"] < left["endFrame"]
            if overlap and la["string"] == ra["string"]:
                same_string_conflicts.append([left["id"], right["id"], la["string"]])
            elif overlap:
                cross_string_overlaps.append([left["id"], right["id"], la["string"], ra["string"]])
    require(not same_string_conflicts, "Same-string overlap detected")
    require(len(cross_string_overlaps) >= 4, "Expected musical cross-string overlap was not realized")

    piano_source_ids = sorted({n["source"] for n in realized if n["instrument"] == "piano"})
    piano_sources = []
    for source_id in piano_source_ids:
        source = piano.sources[source_id]
        require(sha(piano.root / source["path"]) == source["sha256"], "Piano source hash mismatch: " + source_id)
        piano_sources.append({
            "id": source_id, "sha256": source["sha256"], "gitBlob": source.get("gitBlob"),
            "revision": source.get("revision"), "license": source["license"],
            "creator": source["creator"], "sourceUrl": source["sourceUrl"], "path": source["path"],
        })

    master = read_pcm(music / "master.wav")
    piano_stem = read_pcm(music / "stem-piano.wav")
    guitar_stem = read_pcm(music / "stem-guitar.wav")
    require(len(master) == frames(score["duration"]), "Master duration mismatch")
    require(np.array_equal(master, piano_stem + guitar_stem), "Master is not the exact integer sum of its two stems")
    peaks = {name: int(np.max(np.abs(data))) for name, data in {
        "master": master, "piano": piano_stem, "guitar": guitar_stem,
    }.items()}
    require(all(0 < value < 32768 for value in peaks.values()), "Silent or clipped PCM16 output")
    require(receipt["masterPeak"] < 32768 and receipt["integerStemSum"] is True, "Mixer receipt integrity failed")

    hashes = {
        "master.wav": sha(music / "master.wav"),
        "stem-piano.wav": sha(music / "stem-piano.wav"),
        "stem-guitar.wav": sha(music / "stem-guitar.wav"),
    }
    with tempfile.TemporaryDirectory(prefix="continuity-repeat-") as temporary:
        repeat = pathlib.Path(temporary) / "repeat"
        ensemble(SafePiano(piano_root), guitar, score, performance, requested_assignment, repeat, 4)
        for name, digest in hashes.items():
            require(sha(repeat / name) == digest, "Non-deterministic repeat: " + name)

    write_musicxml(score, destination / "score.musicxml")
    base_lock_sha = sha(BASE_LOCK)
    guitar_lock_sha = sha(GUITAR_LOCK)
    require(len(guitar.audit) == 51, "Incomplete guitar admission audit")
    used_decays = [v["decayDb"] for v in used_guitar.values()]
    report = {
        "title": score["title"],
        "status": "Technical qualification passed; artistic acceptance pending human review",
        "musicalForm": {"bars": 5, "meter": "4/4", "tempoBpm": 88, "mode": "G Mixolydian", "musicalSeconds": 5 * 4 * 60 / 88, "masterSeconds": score["duration"]},
        "harmony": score["design"]["harmony"],
        "sources": {
            "piano": {
                "sourceLock": "tools/sound-forge-composable/source-lock.json",
                "sourceLockSha256": base_lock_sha,
                "archiveArtifactId": practical["artifact"],
                "archiveSha256": practical["sha256"],
                "license": "CC0-1.0",
                "usedOriginalSources": piano_sources,
            },
            "guitar": {
                "sourceLock": "tools/sound-forge-transfer/source-lock.json",
                "sourceLockSha256": guitar_lock_sha,
                "repository": guitar_lock["guitar"]["repository"],
                "revision": guitar_lock["guitar"]["revision"],
                "license": guitar_lock["guitar"]["license"],
                "pinnedZones": len(guitar_lock["guitar"]["zones"]),
                "admittedZones": len(guitar.zones),
                "usedOriginalSources": sorted(used_guitar.values(), key=lambda x: x["id"]),
            },
        },
        "pianoContinuity": {
            "globalPedalIntervalsBeats": score["pedal"],
            "globalPedalIntervalsFrames": actual_plan["pedalFrames"],
            "pianoNoteCount": len(piano_notes),
            "notesExtendedToPedalUp": len(extended),
            "totalPedalExtensionSeconds": sum(n["pedalOffFrame"] - n["keyOffFrame"] for n in extended) / SR,
            "melodicReleaseSeconds": 0.55,
            "harmonicFloorReleaseSeconds": 0.72,
            "pedalCrossesHarmonyChange": False,
        },
        "guitarContinuity": {
            "guitarNoteCount": len(guitar_notes),
            "usedTechniqueLayers": sorted({a["layer"] for a in actual_assignment.values()}),
            "releaseSeconds": 0.13,
            "sameStringConflicts": same_string_conflicts,
            "crossStringOverlapCount": len(cross_string_overlaps),
            "measuredSourceDecayDbRange": [min(used_decays), max(used_decays)],
            "pianoPedalApplied": False,
        },
        "audio": {
            "format": "48 kHz stereo PCM16",
            "frames": len(master),
            "peakPcm16": peaks,
            "clippedSamples": 0,
            "masterSha256": hashes["master.wav"],
            "stemSha256": {"piano": hashes["stem-piano.wav"], "guitar": hashes["stem-guitar.wav"]},
            "exactIntegerStemSum": True,
            "deterministicByteIdenticalRepeat": True,
            "finalWavDeliverables": 3,
        },
        "humanReview": "Required for artistic acceptance; no further composition is authorized by this qualification.",
    }
    put(destination / "qualification.json", report)

    review = destination / "review"
    review.mkdir()
    for name in ("master.wav", "stem-piano.wav", "stem-guitar.wav", "mix-receipt.json", "global-score.json", "realized-notes.json", "assignment.json", "requested-assignment.json", "assignment-changes.json", "guitar-zones.json"):
        source = music / name
        if source.is_file():
            shutil.copyfile(source, review / name)
    for name, source in (
        ("score.json", HERE / "score.json"),
        ("performance.json", HERE / "performance.json"),
        ("assignment-authored.json", HERE / "assignment.json"),
        ("score.musicxml", destination / "score.musicxml"),
        ("continuity-study-v1.md", STAGE_I),
        ("qualification.json", destination / "qualification.json"),
        ("guitar-admission.json", destination / "guitar-admission.json"),
        ("piano-source-receipts.json", destination / "piano-source-receipts.json"),
        ("guitar-source-receipts.json", destination / "guitar-source-receipts.json"),
        ("piano-source-lock.json", BASE_LOCK),
        ("guitar-source-lock.json", GUITAR_LOCK),
    ):
        if name in ("piano-source-receipts.json", "guitar-source-receipts.json"):
            continue
        shutil.copyfile(source, review / name)
    put(review / "piano-source-receipts.json", piano_sources)
    put(review / "guitar-source-receipts.json", sorted(used_guitar.values(), key=lambda x: x["id"]))
    report["reviewFileSha256"] = {
        p.name: sha(p) for p in sorted(review.iterdir()) if p.is_file() and p.name != "qualification.json"
    }
    put(destination / "qualification.json", report)
    shutil.copyfile(destination / "qualification.json", review / "qualification.json")
    require(len(list(review.glob("*.wav"))) == 3, "Review package must contain exactly one master and two stems")
    print(json.dumps(report, indent=2, allow_nan=False))


if __name__ == "__main__":
    if len(sys.argv) != 4:
        raise SystemExit("Usage: qualify.py ARCHIVES RAW_GUITAR NEW_OUTPUT")
    main(*sys.argv[1:])
