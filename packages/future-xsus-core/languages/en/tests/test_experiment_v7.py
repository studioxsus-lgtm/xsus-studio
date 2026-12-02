import unittest

from languages.en.data.preparation.corpus import parse_example
from languages.en.training.experiment_v7 import audit, clean_training


def example(prompt, response):
    return parse_example({'prompt': prompt, 'response': response})


class ExperimentV7Tests(unittest.TestCase):
    def test_normalized_prompt_and_target_leakage(self):
        train = (example('Ａsk  me', 'One'), example('ask me', 'One'),
                 example('Different', ' TWO '), example('Safe', 'Three'))
        holdout = (example('Ask me', 'Other'), example('New', 'two'))
        self.assertEqual(audit(train, holdout)['duplicate_conversations'], 1)
        self.assertEqual(audit(train, holdout)['conversation_overlap'], 1)
        self.assertEqual(audit(train, holdout)['evaluation_rows_with_shared_target'], 1)
        self.assertEqual(clean_training(train, holdout), (train[-1],))

    def test_conflicting_targets_are_excluded(self):
        rows = (example('Question', 'First'), example('question', 'Second'))
        self.assertEqual(clean_training(rows, ()), ())

    def test_identical_repeats_are_deduplicated(self):
        rows = (example('Question', 'Answer'), example('question', 'answer'))
        self.assertEqual(clean_training(rows, ()), rows[:1])
