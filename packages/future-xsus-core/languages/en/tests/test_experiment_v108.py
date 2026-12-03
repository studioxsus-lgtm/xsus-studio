import importlib.util
import unittest

HAS_NUMPY=importlib.util.find_spec('numpy') is not None
if HAS_NUMPY:
    from languages.en.training.experiment_v108 import instruction_checks


@unittest.skipUnless(HAS_NUMPY,'optional NumPy training backend')
class InstructionV108Tests(unittest.TestCase):
    def test_strict_json_structure_and_types(self):
        row={'json':True,'response':'{"status":"ready","count":3}','required':[]}
        self.assertTrue(instruction_checks('{"count":3,"status":"ready"}',row)['exact_structure'])
        for invalid in ('not JSON','{"status":"ready","count":3,"count":3}','{"status":"ready","count":NaN}'):
            self.assertFalse(instruction_checks(invalid,row)['valid_json'])
        self.assertFalse(instruction_checks('{"status":"ready","count":true}',row)['exact_structure'])
        self.assertFalse(instruction_checks('{"status":"ready","count":3,"extra":0}',row)['exact_structure'])

    def test_literal_requirements(self):
        row={'json':False,'response':'Please send the schedule by Tuesday.','required':['schedule','Tuesday']}
        self.assertTrue(instruction_checks('Schedule by Tuesday.',row)['required_terms_present'])
        self.assertFalse(instruction_checks('Schedule by Friday.',row)['required_terms_present'])
