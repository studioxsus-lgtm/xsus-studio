import unittest
from aiohttp.test_utils import TestClient,TestServer
from services.api.app import create_app

class SourceQuestionAPI(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.client=TestClient(TestServer(create_app(store=object(),conversation=object(),owner_tokens={"owner":"a"*40})))
        await self.client.start_server()
    async def asyncTearDown(self):
        await self.client.close()
    async def test_source_question(self):
        response=await self.client.post("/v9/language/question",json={"text":"The meeting is Friday.","question":"When is the meeting?","language":"en"},headers={"Authorization":"Bearer "+"a"*40})
        self.assertEqual(response.status,200)
        result=await response.json()
        self.assertEqual(result["evidence"]["text"],"The meeting is Friday.")
        self.assertFalse(result["persisted"])
    async def test_auth(self):
        response=await self.client.post("/v9/language/question",json={"text":"The meeting is Friday.","question":"When is the meeting?","language":"en"})
        self.assertEqual(response.status,401)
