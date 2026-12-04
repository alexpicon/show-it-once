"""A second page connecting tells the older page it was replaced (so it can say so instead of 'lost')."""
import asyncio
import json

from websockets.asyncio.client import connect


async def test_second_page_tells_the_older_page(rig):
    async with connect(rig.url) as old:
        await asyncio.sleep(0.05)
        async with connect(rig.url) as new:
            m = json.loads(await asyncio.wait_for(old.recv(), 2))
            assert m == {"type": "replaced"}
            await new.send(json.dumps({"type": "picture"}))
            assert json.loads(await asyncio.wait_for(new.recv(), 2))["type"] == "picture"   # the new page got no "replaced"


async def test_one_page_alone_hears_nothing(rig):
    async with connect(rig.url) as only:
        await only.send(json.dumps({"type": "picture"}))
        assert json.loads(await asyncio.wait_for(only.recv(), 2))["type"] == "picture"
