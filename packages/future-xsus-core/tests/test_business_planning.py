import unittest
from services.api.android_planning import plan_payload

class BusinessPlanning(unittest.TestCase):
    def plan(self, goal):
        return plan_payload(dict(project_id="business", prompts=["Krijo aplikacion Android për "+goal],
            application_id="com.xsus.business",display_name="XSUS",min_sdk=26,accept_storage_profile=True))

    def test_exact_profiles(self):
        for request, profile in [("hotel me dhoma dhe rezervime","hotel_bookings"),
                                 ("dyqan me produkte, stok dhe shitje","shop_inventory"),
                                 ("palestër me anëtarë dhe abonime","gym_memberships")]:
            result = self.plan(request)
            self.assertEqual(result["status"], "draft_ready")
            self.assertFalse(result["execution_authorized"])
            ui = result["plan"]["functional"]["ui"]
            self.assertEqual(ui["navigation"], "bottom_bar")
            self.assertEqual(list(ui["android"]["features"]), [profile])
            self.assertEqual(result["reviewRequest"]["specification"]["application"]["features"], [profile])
            self.assertNotEqual(self.plan(request+" dhe pagesa online")["status"], "draft_ready")
