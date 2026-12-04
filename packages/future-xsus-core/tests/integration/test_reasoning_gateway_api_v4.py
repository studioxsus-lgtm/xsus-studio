import unittest
from aiohttp.test_utils import TestClient, TestServer
from services.api.app import create_app

class ReasoningV4API(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.client=TestClient(TestServer(create_app(store=object(),conversation=object(),owner_tokens={"owner":"a"*40})))
        await self.client.start_server()
    async def asyncTearDown(self):
        await self.client.close()
    async def post(self,text,operation,token="a"*40):
        return await self.client.post("/v4/intelligence/reason",json={"text":text,"operation":operation,"language":"sq"},headers={"Authorization":"Bearer "+token})
    async def test_calculation(self):
        response=await self.post("2*(3+4)","calculate")
        self.assertEqual(response.status,200)
        result=await response.json()
        self.assertEqual(result["result"],"14")
        self.assertFalse(result["persisted"])
        self.assertFalse(result["execution_authorized"])
    async def test_formal_proof(self):
        response=await self.post("Faktet: a; Rregullat: a -> b; Qëllimi: b","infer")
        self.assertEqual(response.status,200)
        self.assertTrue((await response.json())["verified_derivation"])
    async def test_invalid_input(self):
        self.assertEqual((await self.post("1/0","calculate")).status,422)
    async def test_auth(self):
        self.assertEqual((await self.post("2+2","calculate","wrong")).status,401)
