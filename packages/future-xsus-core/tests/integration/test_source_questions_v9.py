import unittest
from languages.source_questions_v9 import locate_passage

class SourceQuestionsTests(unittest.TestCase):
    def test_exact_bilingual_passage(self):
        for language,source,question,expected in [('sq','Raporti është gati. Takimi bëhet të premten.','Kur bëhet takimi?','Takimi bëhet të premten.'),('en','The report is ready. The meeting is on Friday.','When is the meeting?','The meeting is on Friday.')]:
            result=locate_passage(source,question,language);self.assertEqual(result['evidence']['text'],expected);self.assertEqual(source[result['evidence']['start']:result['evidence']['end']],expected);self.assertFalse(result['external_truth_verified'])
    def test_ambiguity_and_missing_information(self):
        self.assertEqual(locate_passage('The meeting is Friday. The meeting is Monday.','When is the meeting?','en')['reason'],'ambiguous_passage')
        self.assertEqual(locate_passage('The meeting is Friday.','Where is the office?','en')['reason'],'missing_evidence')
    def test_bounds_and_empty_question(self):
        self.assertEqual(locate_passage('The meeting is Friday.','When?','en')['status'],'abstained')
        with self.assertRaises(ValueError): locate_passage('x'*4097,'When?','en')
