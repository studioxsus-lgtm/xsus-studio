import unittest
from services.api.android_planning import plan_payload

class BusinessPlanning(unittest.TestCase):
    def plan(self, goal):
        return plan_payload(dict(project_id="business", prompts=["Krijo aplikacion Android për "+goal],
            application_id="com.xsus.business",display_name="XSUS",min_sdk=26,accept_storage_profile=True))

    def test_exact_profiles(self):
        for request, profile in [("hotel me dhoma dhe rezervime","hotel_bookings"),
                                 ("dyqan me produkte, stok dhe shitje","shop_inventory"),
                                 ("palestër me anëtarë dhe abonime","gym_memberships"),
                                 ("sallon me takime dhe specialistë","salon_appointments"),
                                 ("sallon bukurie me rezervime, klientë dhe orare","salon_appointments"),
                                 ("servis makinash me urdhra pune dhe targa","garage_orders"),
                                 ("autoservis me riparime, preventiv dhe status","garage_orders")]:
            result = self.plan(request)
            self.assertEqual(result["status"], "draft_ready")
            self.assertFalse(result["execution_authorized"])
            ui = result["plan"]["functional"]["ui"]
            self.assertEqual(ui["navigation"], "bottom_bar")
            self.assertEqual(list(ui["android"]["features"]), [profile])
            self.assertEqual(result["reviewRequest"]["specification"]["application"]["features"], [profile])
            self.assertNotEqual(self.plan(request+" dhe pagesa online")["status"], "draft_ready")

    def test_combinations(self):
        for goal, modules in [
            ("hotel me rezervime, inventar dhe shitje",["hotel_bookings","shop_inventory"]),
            ("sallon me takime, abonime, inventar dhe shitje",["salon_appointments","gym_memberships","shop_inventory"]),
            ("servis makinash me urdhra pune dhe inventar",["garage_orders","shop_inventory"])]:
            plan = self.plan(goal)
            self.assertEqual(plan["status"],"draft_ready")
            self.assertEqual(plan["reviewRequest"]["specification"]["application"]["features"],modules)
            self.assertEqual(list(plan["plan"]["functional"]["ui"]["android"]["features"]),modules)
            self.assertNotEqual(self.plan(goal+" dhe pagesa online")["status"],"draft_ready")

class FormPlanning(unittest.TestCase):
    def test_explicit_fields(self):
        def plan(text):
            return plan_payload(dict(project_id="forms", prompts=[text], application_id="com.xsus.forms",
                display_name="Biblioteka", min_sdk=26, accept_storage_profile=True))
        result = plan("Krijo aplikacion Android me faqe Libra (Titulli, Autori, Kopje:numër) dhe Huazime (Lexuesi, Libri, Afati:datë)")
        self.assertEqual(result["plan"]["functional"]["ui"]["android"]["features"], ("forms_v1:Libra(Titulli:text,Autori:text,Kopje:number);Huazime(Lexuesi:text,Libri:text,Afati:date)",))
        for bad in ["A(X,x)", "A(X:script)", "A(X) dhe a(Y)", "A(X) dhe pagesa"]:
            self.assertNotEqual(plan("Krijo aplikacion Android me faqe "+bad)["status"], "draft_ready")

    def test_shop_ledger(self):
        for text in ["Krijo aplikacion Android për dyqan me inventar, shitje, fatura, pagesa dhe shpenzime", "Më krijo një aplikacion Android për një dyqan me fatura, shitje, stok, shpenzime dhe pagesa"]:
            result = plan_payload(dict(project_id="store", prompts=[text], application_id="com.xsus.shopplus",
                display_name="XSUS Dyqani", min_sdk=26, accept_storage_profile=True))
            self.assertEqual(result["plan"]["functional"]["ui"]["android"]["features"], ("forms_v1:Shitje(Numri:text,Biznesi:text,Klienti:text,Kodi:text,Sasia:number,Çmimi:number,Data:date);Pagesa(Numri:text,Shuma:number,Data:date);Shpenzime(Përshkrimi:text,Shuma:number,Data:date);Produkte(Kodi:text,Emri:text,Stok:number,Çmimi:number);Hyrje(Kodi:text,Sasia:number,Data:date)",))

    def test_service_billing_contracts(self):
        for text, expected in [["Krijo aplikacion Android për hotel me dhoma, rezervime, fatura, pagesa dhe shpenzime","forms_v1:Rezervime(Numri:text,Biznesi:text,Klienti:text,Kodi:text,Hyrja:date,Dalja:date,Data:date);Pagesa(Numri:text,Shuma:number,Data:date);Shpenzime(Përshkrimi:text,Shuma:number,Data:date);Dhoma(Kodi:text,Emri:text,Çmimi për natë:number)"],["Krijo aplikacion Android për restorant me menu, porosi, fatura, pagesa dhe shpenzime","forms_v1:Porosi(Numri:text,Biznesi:text,Klienti:text,Kodi:text,Sasia:number,Tavolina:text,Data:date);Pagesa(Numri:text,Shuma:number,Data:date);Shpenzime(Përshkrimi:text,Shuma:number,Data:date);Menu(Kodi:text,Emri:text,Çmimi:number)"],["Krijo aplikacion Android për klinikë me specialistë, termine, fatura, pagesa dhe shpenzime","forms_v1:Termine(Numri:text,Biznesi:text,Klienti:text,Kodi:text,Dita:date,Fillimi:text,Mbarimi:text,Data:date);Pagesa(Numri:text,Shuma:number,Data:date);Shpenzime(Përshkrimi:text,Shuma:number,Data:date);Specialistë(Kodi:text,Emri:text,Tarifa:number)"],["Krijo aplikacion Android për servis me shërbime, riparime, fatura, pagesa dhe shpenzime","forms_v1:Riparime(Numri:text,Biznesi:text,Klienti:text,Kodi:text,Orë:number,Targa:text,Data:date);Pagesa(Numri:text,Shuma:number,Data:date);Shpenzime(Përshkrimi:text,Shuma:number,Data:date);Shërbime(Kodi:text,Emri:text,Çmimi për orë:number)"]]:
            result = plan_payload(dict(project_id="billing", prompts=[text], application_id="com.xsus.billing",
                display_name="XSUS Billing", min_sdk=26, accept_storage_profile=True))
            self.assertEqual(result["plan"]["functional"]["ui"]["android"]["features"], (expected,))
