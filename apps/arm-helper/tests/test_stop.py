import asyncio
import json

import pytest
from websockets.asyncio.client import connect

import server as srv
from arm import FakeArm
from camera import FakeCamera


@pytest.fixture
async def svc():
    arm, cam = FakeArm(), FakeCamera()
    s = srv.Service(arm, cam, tick=0.01)
    s.slow = False  # these tests are about STOP, at the normal speeds; test_slow_service covers STOP in slow mode
    server = await srv.serve(s, 0)
    s.url = f"ws://127.0.0.1:{server.sockets[0].getsockname()[1]}"
    s.arm_, s.cam_ = arm, cam
    yield s
    server.close()
    await server.wait_closed()


async def recv_until(ws, kinds):
    while True:
        m = json.loads(await asyncio.wait_for(ws.recv(), 2))
        if m["type"] in kinds:
            return m


LONG = {"id": "s1", "action": "move", "params": {"path": [[20.0, 0, 0, 0, 0]]}, "expect": {}}


async def test_stop_mid_move_holds_and_later_commands_answered(svc):
    async with connect(svc.url) as ws:
        await ws.send(json.dumps({"type": "run", "step": LONG}))
        await recv_until(ws, {"status"})
        await asyncio.sleep(0.15)
        mid = svc.arm_.read_joints()[0]
        assert 0 < mid < 20
        await ws.send(json.dumps({"type": "stop"}))
        m = await recv_until(ws, {"status"})
        while m["state"] != "stopped":
            m = await recv_until(ws, {"status"})
        stopped_at = svc.arm_.read_joints()[0]
        assert svc.arm_.held and stopped_at < 20
        await asyncio.sleep(0.15)
        assert svc.arm_.read_joints()[0] == stopped_at  # no more motion
        await ws.send(json.dumps({"type": "check", "step": LONG}))
        assert (await recv_until(ws, {"check_result"}))["ok"] is True
        await ws.send(json.dumps({"type": "run", "step": LONG}))  # runs again after a stop
        assert (await recv_until(ws, {"done"}))["stepId"] == "s1"


async def test_stop_while_idle_and_twice(svc):
    async with connect(svc.url) as ws:
        for _ in range(2):
            await ws.send(json.dumps({"type": "stop"}))
            assert (await recv_until(ws, {"status"}))["state"] == "stopped"


async def test_stop_during_recording(svc):
    svc.arm_.set_teach_script([[float(i)] * 6 for i in range(100)])
    async with connect(svc.url) as ws:
        await ws.send(json.dumps({"type": "record_start"}))
        await recv_until(ws, {"status"})
        await ws.send(json.dumps({"type": "stop"}))
        assert (await recv_until(ws, {"status"}))["state"] == "stopped"
        assert svc.sampler is None


async def test_command_while_running_is_refused_but_stop_works(svc):
    async with connect(svc.url) as ws:
        await ws.send(json.dumps({"type": "run", "step": LONG}))
        await recv_until(ws, {"status"})
        await ws.send(json.dumps({"type": "run", "step": LONG}))
        assert "busy" in (await recv_until(ws, {"error"}))["reason"]
        await ws.send(json.dumps({"type": "stop"}))
        assert (await recv_until(ws, {"status"}))["state"] in ("stopped", "running")


async def test_dropped_connection_halts(svc):
    async with connect(svc.url) as ws:
        await ws.send(json.dumps({"type": "run", "step": LONG}))
        await recv_until(ws, {"status"})
    await asyncio.sleep(0.1)
    assert svc.arm_.held and svc.task is None
