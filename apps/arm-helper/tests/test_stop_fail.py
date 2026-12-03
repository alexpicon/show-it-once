"""STOP never fails silently: if hold raises, the page is told."""
import json

import pytest
from websockets.asyncio.client import connect

import server as srv
from arm import FakeArm
from camera import FakeCamera
from marks import MarksStore

SAY = "I couldn't confirm the arm stopped. Switch off the power."


class BrokenHold(FakeArm):
    def hold(self):
        raise OSError("serial gone")


@pytest.fixture
async def broken():
    s = srv.Service(BrokenHold(), FakeCamera(), tick=0.001, marks=MarksStore(None))
    server = await srv.serve(s, 0)
    s.url = f"ws://127.0.0.1:{server.sockets[0].getsockname()[1]}"
    yield s
    server.close()
    await server.wait_closed()


async def test_stop_says_it_could_not_confirm(broken):
    async with connect(broken.url) as ws:
        await ws.send(json.dumps({"type": "stop"}))
        got = [json.loads(await ws.recv()), json.loads(await ws.recv())]
    assert {"type": "stop_failed", "reason": SAY} in got
    assert any(m.get("state") == "stopped" for m in got)


async def test_a_working_hold_sends_no_warning(rig):
    async with connect(rig.url) as ws:
        await ws.send(json.dumps({"type": "stop"}))
        m = json.loads(await ws.recv())
    assert m == {"type": "status", "state": "stopped"}


async def test_halt_reports_failure_and_still_ends_the_tasks(broken):
    assert await broken.halt() is False
    assert broken.task is None and broken.sampler is None
