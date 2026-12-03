"""While teaching, only record_stop and stop are accepted."""
import asyncio
import json

import pytest
from websockets.asyncio.client import connect

from test_server_fake import ask

SAY = "I'm learning a job right now. Stop teaching first."
STEP = {"id": "s1", "action": "move", "params": {"path": [[1, 1, 1, 1, 1]]}, "expect": {}}


@pytest.mark.parametrize("cmd", [
    {"type": "run", "step": STEP},
    {"type": "check", "step": STEP},
    {"type": "ready"},
    {"type": "picture"},
    {"type": "marks"},
    {"type": "marks", "set": {"start": {"x": 0.1, "y": 0.1, "w": 0.2, "h": 0.2}}},
    {"type": "proof", "after": {"w": 8, "h": 8, "data": "AA=="}},
    {"type": "record_start"},
])
async def test_refused_while_teaching(rig, cmd):
    rig.arm.set_teach_script([[float(i), 0, 0, 0, 0, 100.0] for i in range(50)])
    async with connect(rig.url) as ws:
        await ask(ws, {"type": "record_start"}, {"status"})
        before = len(rig.arm.commands)
        m = await ask(ws, cmd, {"error", "ready_result", "picture", "marks", "proof_result", "done", "check_result"})
        assert m == {"type": "error", "reason": SAY}
        assert rig.marks.box("start") is None
        await ask(ws, {"type": "stop"}, {"status"})


async def test_stop_and_record_stop_still_work(rig):
    rig.arm.set_teach_script([[float(i), 0, 0, 0, 0, 100.0] for i in range(50)])
    async with connect(rig.url) as ws:
        await ask(ws, {"type": "record_start"}, {"status"})
        await asyncio.sleep(0.05)
        m = await ask(ws, {"type": "record_stop"}, {"recorded", "error"})
        assert m["type"] == "recorded"
        await ask(ws, {"type": "record_start"}, {"status"})
        assert (await ask(ws, {"type": "stop"}, {"status"}))["state"] == "stopped"
