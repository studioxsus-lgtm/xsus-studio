import unittest
from aiohttp.test_utils import TestClient, TestServer
from services.api.app import create_app

class ProblemV5API(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.client=TestClient(TestServer(create_app(store=object(),conversation=object(),owner_tokens={"owner":"a"*40})))
        await self.client.start_server()
    async def asyncTearDown(self):
        await self.client.close()
    async def post(self,text,language="sq",token="a"*40):
        return await self.client.post("/v5/intelligence/problem",json={"text":text,"language":language},headers={"Authorization":"Bearer "+token})
    async def test_authenticated_problem(self):
        response=await self.post("Kam 12 libra dhe blej 5 libra. Sa libra kam gjithsej?")
        self.assertEqual(response.status,200)
        result=await response.json()
        self.assertEqual(result["result"],"17")
        self.assertTrue(result["verified"])
        self.assertFalse(result["persisted"])
        self.assertFalse(result["execution_authorized"])
    async def test_abstention(self):
        response=await self.post("unsupported","en")
        self.assertEqual((await response.json())["status"],"abstained")
    async def test_auth(self):
        self.assertEqual((await self.post("2x+4=10",token="wrong")).status,401)
