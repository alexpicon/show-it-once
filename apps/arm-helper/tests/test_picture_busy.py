"""'picture' is answered while teaching and while running. It only reads the camera, off the event loop."""
import asyncio
import json
import time

from websockets.asyncio.client import connect

from camera import FakeCamera
from test_server_fake import ask

RUN = {"id": "s1", "action": "move", "params": {"path": [[20.0, 0, 0, 0, 0]]}, "expect": {}}


class SlowPictureCamera(FakeCamera):
    def picture(self):
        time.sleep(0.6)
        return super().picture()


async def test_picture_answers_while_teaching(rig):
    rig.arm.set_teach_script([[float(i), 0, 0, 0, 0, 100.0] for i in range(50)])
    async with connect(rig.url) as ws:
        await ask(ws, {"type": "record_start"}, {"status"})
        m = await ask(ws, {"type": "picture"}, {"picture", "picture_error", "error"})
        assert m["type"] == "picture"
        await ask(ws, {"type": "stop"}, {"status"})


async def test_picture_answers_while_running(rig):
    async with connect(rig.url) as ws:
        await ws.send(json.dumps({"type": "run", "step": RUN}))
        await ws.send(json.dumps({"type": "picture"}))
        seen = set()
        while "picture" not in seen:
            seen.add(json.loads(await asyncio.wait_for(ws.recv(), 3))["type"])
        assert "error" not in seen
        await ask(ws, {"type": "stop"}, {"status"})


async def test_slow_picture_does_not_hold_up_a_run(rig):
    rig.camera = SlowPictureCamera()
    async with connect(rig.url) as ws:
        await ws.send(json.dumps({"type": "run", "step": RUN}))
        await ws.send(json.dumps({"type": "picture"}))
        t0, order = time.monotonic(), []
        while "picture" not in order:
            m = json.loads(await asyncio.wait_for(ws.recv(), 5))
            if m["type"] in ("done", "picture"):
                order.append(m["type"])
        assert order == ["done", "picture"]   # the run finished while the picture was still being read


async def test_slow_picture_does_not_hold_up_teaching(rig):
    rig.camera = SlowPictureCamera()
    rig.arm.set_teach_script([[float(i), 0, 0, 0, 0, 100.0] for i in range(50)])
    async with connect(rig.url) as ws:
        await ask(ws, {"type": "record_start"}, {"status"})
        await ws.send(json.dumps({"type": "picture"}))
        await asyncio.sleep(0.1)
        t0 = time.monotonic()
        m = await ask(ws, {"type": "record_stop"}, {"recorded", "error"})
        assert m["type"] == "recorded" and time.monotonic() - t0 < 0.5


async def test_other_commands_still_refused_while_busy(rig):
    rig.arm.set_teach_script([[float(i), 0, 0, 0, 0, 100.0] for i in range(50)])
    async with connect(rig.url) as ws:
        await ask(ws, {"type": "record_start"}, {"status"})
        m = await ask(ws, {"type": "marks"}, {"error", "marks"})
        assert m["type"] == "error"
        await ask(ws, {"type": "stop"}, {"status"})
