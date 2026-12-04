import unittest
from languages.text_operations_v3 import operate, summarize, professionalize

class TextOperationsTests(unittest.TestCase):
    def test_summary_source_offsets_and_order_bilingual(self):
        for language,text in [('en','The report is ready. The report lists 12 orders. The team reviewed it. Another note.'),('sq','Raporti është gati. Raporti ka 12 porosi. Ekipi e shqyrtoi. Një shënim tjetër.')]:
            result=summarize(text,language,2)
            self.assertEqual(len(result['evidence']),2)
            self.assertEqual(result['text'],'\n'.join(text[e['start']:e['end']] for e in result['evidence']))
            self.assertLess(result['evidence'][0]['start'],result['evidence'][1]['start'])
    def test_summary_preserves_short_text(self):
        self.assertEqual(summarize('Dr. Smith has 3.5 units.','en')['evidence'][0]['text'],'Dr. Smith has 3.5 units.')
    def test_rewrite_preserves_names_numbers_and_dates(self):
        result=professionalize("FYI, Alex can't deliver 12 boxes by 9:30.",'en')
        self.assertEqual(result['text'],'For your information, Alex cannot deliver 12 boxes by 9:30.')
        self.assertEqual(len(result['changes']),2)
    def test_albanian_rewrite(self):
        result=professionalize("S'kam 10 euro dhe s'dua të paguaj sot.",'sq')
        self.assertEqual(result['text'],'Nuk kam 10 euro dhe nuk dua të paguaj sot.')
    def test_protected_text(self):
        for value in ['She said "FYI".', 'Visit https://example.test ASAP.', 'Use `gonna`.']:
            self.assertEqual(professionalize(value,'en')['status'],'review_required')
    def test_unsupported_and_bounds(self):
        for args in [('text','fr','summarize'),('','en','summarize'),('x'*4097,'en','professionalize'),('text','en','translate')]:
            with self.assertRaises(ValueError): operate(*args)
    def test_no_changes_not_claimed(self):
        self.assertEqual(professionalize('The meeting starts at 12.','en')['status'],'unchanged')
