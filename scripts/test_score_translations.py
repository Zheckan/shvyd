"""Check the translation accuracy and run-to-run consistency scorer."""
import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

SCRIPT = Path(__file__).with_name("score-translations.py")
spec = importlib.util.spec_from_file_location("score_translations", SCRIPT)
score = importlib.util.module_from_spec(spec)
spec.loader.exec_module(score)

BLUE = {"id": "idiom-blue", "size": "short", "text": "I am feeling blue.", "reference": "Мені сумно.",
        "expect": [["сум", "пригніч"]], "avoid": ["синім", "синій", "блакит"]}
PANEL = {"id": "panel", "size": "sentence", "text": "Click the button to open a panel with the translation.",
         "reference": "Натисніть кнопку, щоб відкрити панель із перекладом.",
         "expect": [["кнопк"], ["панел"]], "avoid": []}


def sample(variant, item, translation, round_number, ok=True, phase="warm"):
    return {"variant": variant, "input_id": item["id"], "phase": phase, "round": round_number,
            "ok": ok, "translation": translation if ok else "", "status": 200 if ok else 503}


class ChrfTests(unittest.TestCase):
    def test_identical_text_scores_100_and_unrelated_text_scores_0(self):
        self.assertEqual(score.chrf("Мені сумно.", "Мені сумно."), 100.0)
        self.assertEqual(score.chrf("xyz", "абв"), 0.0)

    def test_whitespace_is_ignored_and_partial_overlap_is_between(self):
        self.assertEqual(score.chrf("Мені  сумно.", "Мені сумно."), 100.0)
        partial = score.chrf("Мені дуже сумно.", "Мені сумно.")
        self.assertGreater(partial, 50)
        self.assertLess(partial, 100)


class CheckTests(unittest.TestCase):
    def test_meaning_preserving_translation_passes(self):
        result = score.check_output(BLUE, "Мені сумно.")
        self.assertTrue(result["pass"])
        self.assertEqual(result["problems"], [])

    def test_literal_idiom_fails_on_avoided_and_missing_terms(self):
        result = score.check_output(BLUE, "Я почуваюся синім.")
        self.assertFalse(result["pass"])
        self.assertIn("avoided: синім", result["problems"])
        self.assertIn("missing: сум / пригніч", result["problems"])

    def test_untranslated_omitted_and_padded_outputs_fail(self):
        self.assertIn("untranslated", score.check_output(PANEL, PANEL["text"])["problems"])
        self.assertIn("too short", score.check_output(PANEL, "Натисніть кнопку. Панель.")["problems"])
        padded = "Ось переклад українською мовою: Натисніть кнопку, щоб відкрити панель із перекладом. Сподіваюся, це допоможе!"
        self.assertIn("too long", score.check_output(PANEL, padded)["problems"])

    def test_a_fuller_paraphrase_of_a_short_idiom_is_not_padding(self):
        # 28 characters against an 11-character reference is still one plain sentence.
        self.assertTrue(score.check_output(BLUE, "Я відчуваю себе пригніченим.")["pass"])

    def test_apostrophe_variants_and_case_do_not_matter(self):
        item = {**PANEL, "expect": [["з'являється"]]}
        self.assertTrue(score.check_output(item, "Поруч З’ЯВЛЯЄТЬСЯ кнопка, і панель відкривається.")["pass"])


class ConsistencyTests(unittest.TestCase):
    def test_route_summary_counts_identical_runs_variation_and_checks(self):
        samples = [
            sample("steady", BLUE, "Мені сумно.", 0),
            sample("steady", BLUE, "Мені сумно. ", 1),
            sample("steady", BLUE, "Мені сумно.", 2),
            sample("steady", BLUE, "Мені дуже сумно.", -1, phase="cold-first"),
            sample("wobbly", BLUE, "Мені сумно.", 0),
            sample("wobbly", BLUE, "Я почуваюся синім.", 1),
            sample("wobbly", BLUE, "Мені сумно.", 2),
            sample("wobbly", PANEL, "", 0, ok=False),
            sample("wobbly", PANEL, "Натисніть кнопку, щоб відкрити панель із перекладом.", 1),
        ]
        summary = score.summarize(samples, {item["id"]: item for item in (BLUE, PANEL)})

        steady = summary["routes"]["steady"]
        self.assertEqual(steady["successful"], 3)
        self.assertEqual(steady["identical_items"], 1)
        self.assertEqual(steady["compared_items"], 1)
        self.assertEqual(steady["items"]["idiom-blue"]["distinct_outputs"], 1)
        self.assertEqual(steady["check_pass_rate"], 1.0)
        self.assertEqual(steady["reference_chrf_mean"], 100.0)

        wobbly = summary["routes"]["wobbly"]
        self.assertEqual(wobbly["attempted"], 5)
        self.assertEqual(wobbly["failed"], 1)
        blue = wobbly["items"]["idiom-blue"]
        self.assertEqual(blue["distinct_outputs"], 2)
        self.assertAlmostEqual(blue["modal_share"], 2 / 3)
        self.assertLess(blue["run_chrf_mean"], 100)
        self.assertEqual(blue["check_passes"], 2)
        # One successful run cannot show whether a route is consistent.
        self.assertIsNone(wobbly["items"]["panel"]["distinct_outputs"])
        self.assertEqual(wobbly["compared_items"], 1)
        self.assertEqual(wobbly["identical_items"], 0)
        self.assertAlmostEqual(wobbly["check_pass_rate"], 3 / 4)

    def test_results_for_a_different_source_text_are_reported(self):
        edited = {**BLUE, "text": "I feel blue."}
        source = score.source_info([sample("steady", BLUE, "Мені сумно.", 0) | {"text": BLUE["text"]}],
                                   {BLUE["id"]: edited})
        self.assertFalse(source["texts_match"])

    def test_command_line_writes_summary_and_markdown(self):
        with tempfile.TemporaryDirectory() as directory:
            inputs = Path(directory) / "inputs.json"
            inputs.write_text(json.dumps([BLUE]))
            results = Path(directory) / "results.json"
            results.write_text(json.dumps({"samples": [sample("steady", BLUE, "Мені сумно.", n) | {"text": BLUE["text"]}
                                                       for n in range(3)]}))
            output = Path(directory) / "summary.json"
            markdown = Path(directory) / "tables.md"
            completed = subprocess.run([sys.executable, str(SCRIPT), str(results), "--inputs", str(inputs),
                                        "--output", str(output), "--markdown", str(markdown)],
                                       capture_output=True, text=True)
            self.assertEqual(completed.returncode, 0, completed.stderr)
            data = json.loads(output.read_text())
            self.assertEqual(data["routes"]["steady"]["identical_items"], 1)
            self.assertTrue(data["sources"][0]["texts_match"])
            self.assertIn("| steady |", markdown.read_text())


if __name__ == "__main__":
    unittest.main()
