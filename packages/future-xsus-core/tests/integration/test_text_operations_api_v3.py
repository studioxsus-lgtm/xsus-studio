import unittest
from aiohttp.test_utils import TestClient, TestServer
from services.api.app import create_app

class TextOperationAPI(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.client = TestClient(TestServer(create_app(store=object(), conversation=object(),
            owner_tokens={"test-owner":"a"*40}, albanian_analysis_enabled=True)))
        await self.client.start_server()
    async def asyncTearDown(self):
        await self.client.close()
    async def post(self, payload, token="a"*40):
        return await self.client.post("/v3/language/text", json=payload, headers={"Authorization":"Bearer "+token})
    async def test_authenticated_bilingual_operations(self):
        for language, text, operation in [("en","FYI, I can't attend.","professionalize"),("sq","Raporti është gati. Ekipi punoi.","summarize")]:
            response=await self.post({"text":text,"language":language,"operation":operation})
            self.assertEqual(response.status,200)
            result=await response.json()
            self.assertFalse(result["persisted"])
            self.assertEqual(result["contractVersion"],"3.0.0")
            self.assertEqual(result["operation"],operation)
            self.assertEqual(response.headers["Cache-Control"],"no-store")
    async def test_auth_required(self):
        response=await self.post({"text":"test","language":"en","operation":"summarize"},"wrong")
        self.assertEqual(response.status,401)
    async def test_invalid_operation(self):
        response=await self.post({"text":"test","language":"en","operation":"translate"})
        self.assertEqual(response.status,422)
    async def test_extra_fields_rejected(self):
        response=await self.post({"text":"test","language":"en","operation":"summarize","persist":True})
        self.assertEqual(response.status,400)
