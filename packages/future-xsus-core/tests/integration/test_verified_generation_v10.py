import unittest
from unittest.mock import patch
from languages.verified_generation_v10 import generate_lesson

class VerifiedGenerationV10(unittest.TestCase):
    def test_real_checkpoint(self):
        result=generate_lesson("defining relative clauses")
        self.assertEqual(result["status"],"generated")
        self.assertEqual(result["profile"],"written-v5")
        self.assertIn("restrictive clause",result["text"].lower())
    def test_unknown_topic_abstains_without_model(self):
        with patch("languages.verified_generation_v10.model",side_effect=AssertionError("unexpected model load")):
            self.assertEqual(generate_lesson("unknown topic here")["status"],"abstained")
    def test_bad_output_is_never_returned(self):
        with patch("languages.verified_generation_v10.model",return_value=(None,None,"test")), patch("languages.verified_generation_v10.generate",return_value="incorrect"):
            self.assertEqual(generate_lesson("defining relative clauses"),{"status":"abstained","reason":"quality_gate_failed"})
