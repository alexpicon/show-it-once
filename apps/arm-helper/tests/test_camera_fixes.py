"""Camera on a Mac: the permission hint, calls off the event loop, and a camera error never loses the job."""
import asyncio
import json
import sys
import threading
import types

import pytest
from websockets.asyncio.client import connect

import server as srv
from arm import FakeArm
from camera import CameraCantOpen, CameraUnavailable, FakeCamera
from marks import MarksStore
from test_server_fake import ask

HINT = "On a Mac, allow Camera for the Terminal app in System Settings, Privacy & Security, Camera."
DROP = {"x": 0.6, "y": 0.5, "w": 0.2, "h": 0.2}


def test_hiwonder_camera_that_cannot_open_raises_cant_open(monkeypatch):
    m = types.ModuleType("cv2")

    class Cap:
        def __init__(self, i): pass
        def isOpened(self): return False
        def read(self): return False, None
        def release(self): pass

    m.VideoCapture = Cap
    monkeypatch.setitem(sys.modules, "cv2", m)
    from hiwonder_camera import HiwonderCamera
    with pytest.raises(CameraCantOpen):
        HiwonderCamera()._grab()


async def test_the_hint_is_added_when_the_camera_cannot_open(rig):
    class Closed(FakeCamera):
        def picture(self): raise CameraCantOpen()
        def snapshot(self, spot="start", region=None): raise CameraCantOpen()
    rig.camera = Closed()
    async with connect(rig.url) as ws:
        m = await ask(ws, {"type": "picture"}, {"picture_error", "picture"})
    assert m["reason"] == f"I can't see the camera. {HINT}"


async def test_a_plain_camera_error_has_no_mac_hint(rig):
    rig.camera.available = False
    async with connect(rig.url) as ws:
        m = await ask(ws, {"type": "picture"}, {"picture_error", "picture"})
    assert m["reason"] == "I can't see the camera."


class SlowCamera(FakeCamera):
    """snapshot blocks until released, like a camera that hangs. Records which thread it ran on."""
    def __init__(self):
        super().__init__()
        self.release = threading.Event()
        self.threads = []

    def picture(self):
        self.threads.append(threading.current_thread())
        self.release.wait(5)
        return super().picture()


async def test_camera_calls_run_off_the_event_loop_so_stop_never_waits(rig):
    cam = rig.camera = SlowCamera()
    async with connect(rig.url) as ws:
        await ws.send(json.dumps({"type": "picture"}))
        await asyncio.sleep(0.05)
        m = await asyncio.wait_for(ask(ws, {"type": "stop"}, {"status"}), 1)  # answered while the camera hangs
        assert m["state"] == "stopped"
        cam.release.set()
    assert cam.threads and cam.threads[0] is not threading.main_thread()


async def test_a_hanging_camera_in_record_stop_is_cancelled_by_stop(rig):
    cam = rig.camera = SlowCamera()
    cam.snapshot = lambda spot="start", region=None: cam.release.wait(5) and None
    rig.arm.set_teach_script([[i * 2.0, 0, 0, 0, 0, 100.0] for i in range(20)])
    async with connect(rig.url) as ws:
        await ask(ws, {"type": "record_start"}, {"status"})
        await asyncio.sleep(0.05)
        await ws.send(json.dumps({"type": "record_stop"}))
        await asyncio.sleep(0.05)
        async def stop_and_wait():
            await ws.send(json.dumps({"type": "stop"}))
            while json.loads(await ws.recv()).get("state") != "stopped":
                pass
        await asyncio.wait_for(stop_and_wait(), 1)
        cam.release.set()
        await asyncio.sleep(0.1)
        await ws.send(json.dumps({"type": "ready"}))
        got = json.loads(await ws.recv())
        assert got["type"] == "ready_result"  # no late 'recorded' after STOP


class BrokenAfter(FakeCamera):
    def snapshot(self, spot="start", region=None):
        if spot == "drop":
            raise RuntimeError("cv2 exploded")
        return super().snapshot(spot, region)


async def test_after_picture_error_keeps_the_job_and_the_connection(rig):
    rig.camera = BrokenAfter()
    rig.marks.set({"drop": DROP}, None)
    rig.arm.set_teach_script([[i * 2.0, 0, 0, 0, 0, 100.0] for i in range(20)])
    async with connect(rig.url) as ws:
        await ask(ws, {"type": "record_start"}, {"status"})
        await asyncio.sleep(0.05)
        m = await ask(ws, {"type": "record_stop"}, {"recorded", "error"})
        assert m["type"] == "recorded" and m["steps"] and "after" not in m
        assert m["note"] == "I saved the job, but I couldn't take the after picture."
        assert (await ask(ws, {"type": "ready"}, {"ready_result", "error"}))["type"] == "ready_result"  # still connected


async def test_a_weird_camera_error_at_the_start_picture_does_not_drop_the_connection(rig):
    class Weird(FakeCamera):
        def snapshot(self, spot="start", region=None): raise RuntimeError("boom")
    rig.camera = Weird()
    rig.arm.set_teach_script([[i * 2.0, 0, 0, 0, 0, 100.0] for i in range(20)])
    async with connect(rig.url) as ws:
        await ask(ws, {"type": "record_start"}, {"status"})
        await asyncio.sleep(0.05)
        m = await ask(ws, {"type": "record_stop"}, {"recorded", "error"})
        assert m == {"type": "error", "reason": "I can't see the camera."}
        assert (await ask(ws, {"type": "stop"}, {"status"}))["state"] == "stopped"
