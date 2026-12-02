import json
import pathlib
import sys
import unittest

HERE = pathlib.Path(__file__).resolve().parent
TOOLS = HERE.parent
sys.path.insert(0, str(TOOLS / "sound-forge-independent"))
from compose import compile_composition


class CompositionDesignTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.spec = json.loads((HERE / "composition.json").read_text(encoding="utf-8"))
        strings = {
            55: "StringD", 59: "StringB", 60: "StringB", 62: "StringB",
            64: "StringB", 67: "StringB", 69: "StringB",
        }
        cls.capabilities = {
            "piano": [49, 77],
            "guitar": {str(midi): {"1": [string]} for midi, string in strings.items()},
        }
        cls.score, cls.model, cls.lineage = compile_composition(cls.spec, cls.capabilities)

    def test_duration_form_and_meter(self):
        self.assertEqual(self.score["duration"], 20.5)
        self.assertEqual((self.score["bpm"], self.score["meter"], self.score["bars"]), (96, 4, 8))

    def test_exactly_two_instrument_roles(self):
        piano = [n for n in self.score["notes"] if n["part"] == "piano"]
        guitar = [n for n in self.score["notes"] if n["part"] == "guitar"]
        self.assertEqual((len(piano), len(guitar)), (30, 32))
        self.assertEqual({n["role"] for n in piano}, {"pianoLead"})
        self.assertEqual({n["role"] for n in guitar}, {"guitarAccompaniment"})

    def test_theme_is_repeated_without_transformation(self):
        piano = sorted([n for n in self.score["notes"] if n["part"] == "piano"], key=lambda n: n["beat"])
        first = [(n["beat"], n["midi"], n["duration"]) for n in piano if 0 <= n["beat"] < 8]
        returned = [(n["beat"] - 16, n["midi"], n["duration"]) for n in piano if 16 <= n["beat"] < 24]
        self.assertEqual(first, returned)
        self.assertEqual([n["midi"] for n in piano[:8]], [74, 71, 67, 69, 71, 74, 71, 67])

    def test_guitar_keeps_the_same_rhythmic_job(self):
        guitar = sorted([n for n in self.score["notes"] if n["part"] == "guitar"], key=lambda n: n["beat"])
        expected = [bar * 4 + beat for bar in range(8) for beat in (0, 1, 2, 3)]
        self.assertEqual([n["beat"] for n in guitar], expected)
        self.assertTrue(all(n["duration"] == 0.65 for n in guitar))
        expected_pitches = [
            55, 62, 59, 62, 59, 62, 55, 62,
            64, 59, 55, 59, 60, 55, 64, 55,
            55, 62, 59, 62, 64, 59, 55, 59,
            62, 69, 60, 69, 55, 62, 59, 55,
        ]
        self.assertEqual([n["midi"] for n in guitar], expected_pitches)

    def test_harmony_and_phrase_coverage(self):
        self.assertEqual([h["symbol"] for h in self.spec["harmony"]],
                         ["G", "G/B", "Em7", "C", "G", "Em7", "D7", "G"])
        self.assertEqual([(p["start"], p["end"]) for p in self.model["phrases"]],
                         [(0, 8), (8, 16), (16, 24), (24, 32)])

    def test_no_microtiming_iteration(self):
        self.assertEqual(self.model["roles"]["pianoLead"]["offsetMs"], 0)
        self.assertEqual(self.model["roles"]["guitarAccompaniment"]["offsetMs"], 0)
        self.assertTrue(all(p["timingMs"] == [0, 0] for p in self.model["phrases"]))


if __name__ == "__main__":
    unittest.main()
