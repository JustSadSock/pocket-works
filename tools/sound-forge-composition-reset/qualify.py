"""Render one Stage-II score using the existing recorded piano/guitar toolchain.

No new synthesis backend, source bank, game integration, or production admission.
"""
import hashlib
import importlib.util
import json
import math
import pathlib
import shutil
import subprocess
import sys
import tempfile
import wave
import xml.etree.ElementTree as ET

import numpy as np

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[1]
TOOLS = ROOT / "tools"

for folder in (
    "sound-forge-causal",
    "sound-forge-composable",
    "sound-forge-showcase",
    "sound-forge-transfer",
    "sound-forge-language",
):
    sys.path.insert(0, str(TOOLS / folder))


def load_module(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


language = load_module("composition_reset_language", TOOLS / "sound-forge-language" / "qualify.py")
composer = load_module("composition_reset_compiler", TOOLS / "sound-forge-independent" / "compose.py")
from global_author import frames, load, put, require, sha, SR


def read_stereo_pcm(path):
    with wave.open(str(path), "rb") as stream:
        require(
            (stream.getnchannels(), stream.getsampwidth(), stream.getframerate()) == (2, 2, SR),
            "Expected 48 kHz stereo PCM16: " + str(path),
        )
        raw = stream.readframes(stream.getnframes())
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
    ET.SubElement(encoding, "encoding-description").text = "Concert-pitch score; piano lead and nylon-guitar accompaniment"

    part_list = ET.SubElement(root, "part-list")
    for pid, name, program in (
        ("P1", "Piano — melodic lead", 1),
        ("P2", "Nylon guitar — accompaniment", 25),
    ):
        part = ET.SubElement(part_list, "score-part", id=pid)
        ET.SubElement(part, "part-name").text = name
        instrument = ET.SubElement(part, "score-instrument", id=pid + "-I1")
        ET.SubElement(instrument, "instrument-name").text = name
        midi_instrument = ET.SubElement(part, "midi-instrument", id=pid + "-I1")
        ET.SubElement(midi_instrument, "midi-channel").text = "1" if pid == "P1" else "2"
        ET.SubElement(midi_instrument, "midi-program").text = str(program)

    for pid, instrument_name in (("P1", "piano"), ("P2", "guitar")):
        part = ET.SubElement(root, "part", id=pid)
        events = [n for n in score["notes"] if n["part"] == instrument_name]
        for bar in range(score["bars"]):
            measure = ET.SubElement(part, "measure", number=str(bar + 1))
            if bar == 0:
                attributes = ET.SubElement(measure, "attributes")
                ET.SubElement(attributes, "divisions").text = "100"
                key = ET.SubElement(attributes, "key")
                ET.SubElement(key, "fifths").text = "1"
                time = ET.SubElement(attributes, "time")
                ET.SubElement(time, "beats").text = "4"
                ET.SubElement(time, "beat-type").text = "4"
                clef = ET.SubElement(attributes, "clef")
                ET.SubElement(clef, "sign").text = "G"
                ET.SubElement(clef, "line").text = "2"
                if pid == "P1":
                    direction = ET.SubElement(measure, "direction", placement="above")
                    direction_type = ET.SubElement(direction, "direction-type")
                    metronome = ET.SubElement(direction_type, "metronome")
                    ET.SubElement(metronome, "beat-unit").text = "quarter"
                    ET.SubElement(metronome, "per-minute").text = str(score["bpm"])
                    ET.SubElement(direction, "sound", tempo=str(score["bpm"]))

            rows = sorted(
                [n for n in events if bar * 4 <= n["beat"] < (bar + 1) * 4],
                key=lambda n: n["beat"],
            )
            cursor = 0
            for note in rows:
                onset = round((note["beat"] - bar * 4) * 100)
                duration = round(note["duration"] * 100)
                require(onset >= cursor, "Overlapping notation events in " + instrument_name)
                if onset > cursor:
                    forward = ET.SubElement(measure, "forward")
                    ET.SubElement(forward, "duration").text = str(onset - cursor)
                element = ET.SubElement(measure, "note")
                pitch = ET.SubElement(element, "pitch")
                step, alter, octave = midi_pitch(note["midi"])
                ET.SubElement(pitch, "step").text = step
                if alter:
                    ET.SubElement(pitch, "alter").text = str(alter)
                ET.SubElement(pitch, "octave").text = str(octave)
                ET.SubElement(element, "duration").text = str(duration)
                ET.SubElement(element, "voice").text = "1"
                note_type = "half" if duration >= 150 else ("quarter" if duration >= 75 else "eighth")
                ET.SubElement(element, "type").text = note_type
                ET.SubElement(element, "stem").text = "up"
                ET.SubElement(element, "staff").text = "1"
                ET.SubElement(element, "instrument", id=pid + "-I1")
                cursor = onset + duration
            if cursor < 400:
                forward = ET.SubElement(measure, "forward")
                ET.SubElement(forward, "duration").text = str(400 - cursor)
            if bar == score["bars"] - 1:
                barline = ET.SubElement(measure, "barline", location="right")
                ET.SubElement(barline, "bar-style").text = "light-heavy"

    ET.indent(root, space="  ")
    destination.write_bytes(ET.tostring(root, encoding="utf-8", xml_declaration=True))


def validate_design(spec, score, model, lineage):
    require(16 <= score["duration"] <= 25, "Prototype duration outside owner brief")
    require(score["bars"] == 8 and score["meter"] == 4 and score["bpm"] == 96, "Stage-I form changed")
    require(len(score["notes"]) == 62, "Unexpected score inventory")
    piano = [n for n in score["notes"] if n["part"] == "piano"]
    guitar = [n for n in score["notes"] if n["part"] == "guitar"]
    require(len(piano) == 30 and len(guitar) == 32, "Instrument note inventory changed")
    require({n["role"] for n in piano} == {"pianoLead"}, "Piano must remain the sole lead")
    require({n["role"] for n in guitar} == {"guitarAccompaniment"}, "Guitar role changed")
    require({n["part"] for n in score["notes"]} == {"piano", "guitar"}, "Unexpected instrument")
    require([p["start"] for p in model["phrases"]] == [0, 8, 16, 24], "Phrase starts changed")
    require([p["end"] for p in model["phrases"]] == [8, 16, 24, 32], "Phrase ends changed")
    pnotes = sorted(piano, key=lambda n: n["beat"])
    first = [(round(n["beat"], 6), n["midi"], n["duration"]) for n in pnotes if 0 <= n["beat"] < 8]
    returned = [(round(n["beat"] - 16, 6), n["midi"], n["duration"]) for n in pnotes if 16 <= n["beat"] < 24]
    require(first == returned, "The main theme must return unchanged")
    expected_melody = [
        74, 71, 67, 69, 71, 74, 71, 67,
        76, 74, 72, 69, 71, 69, 67,
        74, 71, 67, 69, 71, 74, 71, 67,
        72, 71, 69, 66, 67, 69, 67,
    ]
    require([n["midi"] for n in pnotes] == expected_melody, "Stage-I melody changed")
    gnotes = sorted(guitar, key=lambda n: n["beat"])
    expected_beats = [bar * 4 + x for bar in range(8) for x in (0, 1, 2, 3)]
    require([n["beat"] for n in gnotes] == expected_beats, "Guitar pulse must stay continuous")
    require(all(n["duration"] == 0.65 for n in gnotes), "Guitar accompaniment duration changed")
    expected_guitar = [
        55, 62, 59, 62, 59, 62, 55, 62,
        64, 59, 55, 59, 60, 55, 64, 55,
        55, 62, 59, 62, 64, 59, 55, 59,
        62, 69, 60, 69, 55, 62, 59, 55,
    ]
    require([n["midi"] for n in gnotes] == expected_guitar, "Guitar harmony voicings changed")
    require(spec["harmony"] == [
        {"symbol": "G", "degrees": [0, 2, 4]},
        {"symbol": "G/B", "degrees": [2, 4, 0]},
        {"symbol": "Em7", "degrees": [5, 2, 0, 4]},
        {"symbol": "C", "degrees": [3, 0, 5]},
        {"symbol": "G", "degrees": [0, 2, 4]},
        {"symbol": "Em7", "degrees": [5, 2, 0, 4]},
        {"symbol": "D7", "degrees": [4, 8, 3, 6]},
        {"symbol": "G", "degrees": [0, 2, 4]},
    ], "Stage-I harmony changed")
    require(model["roles"]["pianoLead"]["offsetMs"] == 0, "No microtiming experiment is authorized")
    require(model["roles"]["guitarAccompaniment"]["offsetMs"] == 0, "No microtiming experiment is authorized")
    require(all(p["timingMs"] == [0, 0] for p in model["phrases"]), "No phrase microtiming experiment is authorized")


def qualify_render(score, model, render_dir, repeat_dir, alternate_dir, guitar_spec):
    rows = load(render_dir / "onsets.json")
    require(rows == load(repeat_dir / "onsets.json") == load(alternate_dir / "onsets.json"), "Performance plan changed across renders")
    stems = {
        "piano": read_stereo_pcm(render_dir / "stem-piano.wav"),
        "guitar": read_stereo_pcm(render_dir / "stem-guitar.wav"),
    }
    master = read_stereo_pcm(render_dir / "master.wav")
    require(len(master) == frames(score["duration"]), "Master duration mismatch")
    require(all(len(x) == len(master) for x in stems.values()), "Stem duration mismatch")
    total = stems["piano"].astype(np.int32) + stems["guitar"].astype(np.int32)
    require(np.array_equal(total, master), "Master is not the exact integer sum of its stems")
    require(all(np.max(np.abs(x)) > 0 and np.max(np.abs(x)) < 32768 for x in [master, *stems.values()]), "Silent or clipped PCM")
    partition_error = 0
    for filename in ("master.wav", "stem-piano.wav", "stem-guitar.wav"):
        current = read_stereo_pcm(render_dir / filename)
        repeated = read_stereo_pcm(repeat_dir / filename)
        alternate = read_stereo_pcm(alternate_dir / filename)
        require(np.array_equal(current, repeated), "Non-deterministic repeat: " + filename)
        partition_error = max(partition_error, int(np.max(np.abs(current.astype(np.int32) - alternate.astype(np.int32)))))
        require(partition_error <= 1, "Alternate operation partition changes PCM by more than one unit")

    by_id = {n["id"]: n for n in rows}
    require(len(by_id) == len(rows) == len(score["notes"]), "Rendered note inventory mismatch")
    require(all(n["source"] not in language.REJECT for n in rows), "Rejected source used")
    require(all(n["estimatedAttackFrame"] == n["targetFrame"] for n in rows), "Attack compensation alignment failed")
    for string in {n["actualString"] for n in rows if n["part"] == "guitar"}:
        assigned = sorted(
            [n for n in rows if n["part"] == "guitar" and n["actualString"] == string],
            key=lambda n: n["playbackFrame"],
        )
        require(
            all(a["endFrame"] <= b["playbackFrame"] for a, b in zip(assigned, assigned[1:])),
            "Guitar string overlap: " + string,
        )

    subprocess.run(["node", str(TOOLS / "sound-forge-language" / "probe.mjs"), str(render_dir)], check=True)
    probes = load(render_dir / "rendered-onsets.json")
    require(len(probes) == len(rows), "Actual renderer probe inventory mismatch")
    max_probe_error = max(abs(p["attackFrame"] - by_id[p["id"]]["attack"]["attackFrame"]) for p in probes)
    require(max_probe_error <= 48, "Actual renderer attack probe differs by more than 1 ms")

    phrase_balance = []
    unit = 60 / score["bpm"]
    for phrase in model["phrases"]:
        lo = frames(model["leadIn"] + phrase["start"] * unit)
        hi = frames(model["leadIn"] + phrase["end"] * unit)
        levels = {}
        for name, samples in stems.items():
            rms = float(np.sqrt(np.mean((samples[lo:hi].astype(np.float64) / 32768.0) ** 2)))
            levels[name] = {
                "rms": rms,
                "rmsDbfs": float(20 * math.log10(max(rms, 1e-12))),
            }
        phrase_balance.append({
            "phrase": phrase["id"],
            "pianoLeadMinusGuitarDb": levels["piano"]["rmsDbfs"] - levels["guitar"]["rmsDbfs"],
            "levels": levels,
        })

    def gaps(part):
        notes = sorted([n for n in score["notes"] if n["part"] == part], key=lambda n: n["beat"])
        return max((b["beat"] - (a["beat"] + a["duration"]) for a, b in zip(notes, notes[1:])), default=0)

    receipt = load(render_dir / "mix-receipt.json")
    return {
        "title": score["title"],
        "durationSeconds": score["duration"],
        "sampleRate": SR,
        "channels": 2,
        "encoding": "PCM16",
        "tempoBpm": score["bpm"],
        "meter": "4/4",
        "bars": score["bars"],
        "notes": len(rows),
        "pianoLeadNotes": sum(n["part"] == "piano" for n in rows),
        "guitarAccompanimentNotes": sum(n["part"] == "guitar" for n in rows),
        "pianoMelodyMaximumUncoveredGapBeats": gaps("piano"),
        "guitarMaximumUncoveredGapBeats": gaps("guitar"),
        "renderedAttackProbeCount": len(probes),
        "renderedAttackMaxErrorMs": max_probe_error / 48,
        "peakPcm": int(np.max(np.abs(master))),
        "masterSha256": sha(render_dir / "master.wav"),
        "stemSha256": {
            "piano": sha(render_dir / "stem-piano.wav"),
            "guitar": sha(render_dir / "stem-guitar.wav"),
        },
        "phraseBalance": phrase_balance,
        "mixScale": receipt["scale"],
        "exactIntegerStemSum": True,
        "deterministicRepeat": True,
        "alternatePartitionMaxPcmError": partition_error,
        "sourceRights": {
            "piano": "CC0-1.0; source archive pinned and verified by the existing language qualification",
            "nylonGuitar": {
                "license": guitar_spec["license"],
                "repository": guitar_spec["repository"],
                "revision": guitar_spec["revision"],
            },
        },
        "artisticAcceptance": "Human Review Required / Artistic acceptance pending",
        "productionAdmission": False,
        "gameIntegration": False,
    }


def main(archives, out):
    require(not out.exists(), "Output directory must be fresh")
    out.mkdir(parents=True)
    banks = language.prepare(archives, out / "inputs")
    spec = load(HERE / "composition.json")
    score, model, lineage = composer.compile_composition(spec, language.capabilities(banks[1]))
    validate_design(spec, score, model, lineage)
    language.compile_language(score, model)

    render_dir = out / "music"
    with tempfile.TemporaryDirectory() as temporary:
        temporary = pathlib.Path(temporary)
        language.render(score, model, banks, render_dir, window=5)
        language.render(score, model, banks, temporary / "repeat", window=5)
        language.render(score, model, banks, temporary / "alternate", window=3.5)
        require(banks[1].spec["license"] == "CC0-1.0", "Guitar source license changed")
        report = qualify_render(score, model, render_dir, temporary / "repeat", temporary / "alternate", banks[1].spec)

    put(render_dir / "composition.json", spec)
    put(render_dir / "motif-lineage.json", lineage)
    put(out / "qualification.json", report)
    put(out / "score.json", score)
    put(out / "language.json", model)
    write_musicxml(score, out / "score.musicxml")

    review = out / "review"
    review.mkdir()
    shutil.copyfile(render_dir / "master.wav", review / "a-light-in-the-window.wav")
    shutil.copyfile(render_dir / "stem-piano.wav", review / "stem-piano.wav")
    shutil.copyfile(render_dir / "stem-guitar.wav", review / "stem-guitar.wav")
    shutil.copyfile(out / "score.json", review / "score.json")
    shutil.copyfile(out / "score.musicxml", review / "score.musicxml")
    shutil.copyfile(HERE / "composition.json", review / "composition.json")
    shutil.copyfile(HERE / "score-readable.md", review / "score-readable.md")
    shutil.copyfile(ROOT / "docs" / "sound-forge" / "direction" / "a-light-in-the-window-v1.md",
                    review / "composition-design.md")
    shutil.copyfile(out / "qualification.json", review / "qualification.json")

    inventory = {}
    for path in sorted(out.rglob("*")):
        if not path.is_file() or path.is_relative_to(out / "inputs") or path == out / "inventory.json":
            continue
        inventory[str(path.relative_to(out))] = sha(path)
    put(out / "inventory.json", inventory)
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit("usage: qualify.py ARCHIVE_DIR OUTPUT_DIR")
    main(pathlib.Path(sys.argv[1]).resolve(), pathlib.Path(sys.argv[2]).resolve())
