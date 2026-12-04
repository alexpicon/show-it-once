"""A failed 'picture' answers 'picture_error', never 'error', so it can't be taken for a run's or a teach's failure."""
import asyncio
import json

from websockets.asyncio.client import connect

from camera import FakeCamera
from test_server_fake import ask

RUN = {"id": "s1", "action": "move", "params": {"path": [[20.0, 0, 0, 0, 0]]}, "expect": {}}


class NoPicture(FakeCamera):
    def picture(self):
        raise RuntimeError("cv2 exploded")


class NoSnapshot(FakeCamera):
    def snapshot(self, *a, **k):
        raise RuntimeError("cv2 exploded")


async def test_picture_failure_is_picture_error(rig):
    rig.camera = NoPicture()
    async with connect(rig.url) as ws:
        m = await ask(ws, {"type": "picture"}, {"picture_error", "error", "picture"})
    assert m["type"] == "picture_error" and m["reason"]


async def test_picture_failure_while_teaching_sends_no_error(rig):
    rig.camera = NoPicture()
    rig.arm.set_teach_script([[i * 2.0, 0, 0, 0, 0, 100.0] for i in range(20)])
    async with connect(rig.url) as ws:
        await ask(ws, {"type": "record_start"}, {"status"})
        await asyncio.sleep(0.05)
        m = await ask(ws, {"type": "picture"}, {"picture_error", "error", "picture"})
        assert m["type"] == "picture_error"
        m = await ask(ws, {"type": "record_stop"}, {"recorded", "error"})
        assert m["type"] == "recorded"


async def test_picture_failure_while_running_sends_no_error(rig):
    rig.camera = NoPicture()
    async with connect(rig.url) as ws:
        await ws.send(json.dumps({"type": "run", "step": RUN}))
        await ws.send(json.dumps({"type": "picture"}))
        seen = []
        while "done" not in seen:
            seen.append(json.loads(await asyncio.wait_for(ws.recv(), 3))["type"])
        assert "error" not in seen


async def test_saving_the_spots_with_a_broken_camera_answers_error(rig):
    """The adapter's marks() listens for "error" only, so a camera failure there must be an "error"."""
    rig.camera = NoSnapshot()
    async with connect(rig.url) as ws:
        m = await ask(ws, {"type": "marks", "set": {"start": {"x": 0.1, "y": 0.1, "w": 0.2, "h": 0.2}}}, {"error", "picture_error", "marks"})
    assert m["type"] == "error" and m["reason"]
