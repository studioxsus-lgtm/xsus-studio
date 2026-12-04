import unittest
from aiohttp.test_utils import TestClient, TestServer
from services.api.app import create_app

class ExplanationV8API(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.client=TestClient(TestServer(create_app(store=object(),conversation=object(),owner_tokens={"owner":"a"*40})))
        await self.client.start_server()
    async def asyncTearDown(self):
        await self.client.close()
    async def post(self,text,token="a"*40):
        return await self.client.post("/v8/language/explain",json={"text":text,"language":"en"},headers={"Authorization":"Bearer "+token})
    async def test_explanation_evidence(self):
        response=await self.post("They writes.")
        self.assertEqual(response.status,200)
        result=await response.json()
        self.assertEqual(result["text"],"They write.")
        self.assertEqual(result["edits"][0]["code"],"subject_verb_agreement")
        self.assertEqual(result["edits"][0]["original"],"writes")
        self.assertFalse(result["persisted"])
    async def test_auth(self):
        self.assertEqual((await self.post("They writes.","wrong")).status,401)
