"""Camera setup: the picture command, the marks file, MARK_* winning, and the "set up the camera first" refusal."""
import base64
import json
import sys
import types

import pytest
from websockets.asyncio.client import connect

import server as srv
from arm import FakeArm
from camera import CameraNotSetUp, FakeCamera
from marks import MarksStore
from test_server_fake import ask


@pytest.fixture
async def rig(tmp_path):
    path = tmp_path / "arm-marks.json"
    s = srv.Service(FakeArm(), FakeCamera(), tick=0.001, marks=MarksStore(path))
    server = await srv.serve(s, 0)
    s.url = f"ws://127.0.0.1:{server.sockets[0].getsockname()[1]}"
    s.path = path
    yield s
    server.close()
    await server.wait_closed()


START = {"x": 0.1, "y": 0.5, "w": 0.2, "h": 0.2}
DROP = {"x": 0.6, "y": 0.5, "w": 0.2, "h": 0.2}


async def test_picture_is_one_small_image_with_a_cup(rig):
    async with connect(rig.url) as ws:
        m = await ask(ws, {"type": "picture"}, {"picture", "picture_error"})
    data = base64.b64decode(m["data"])
    assert m["type"] == "picture" and data[:8] == b"\x89PNG\r\n\x1a\n" and m["mime"] == "image/png"
    assert len(data) < 20000 and m["w"] > 0 and m["h"] > 0
    assert rig.arm.commands == [] if hasattr(rig.arm, "commands") else True


async def test_picture_without_camera_says_so(rig):
    rig.camera.available = False
    async with connect(rig.url) as ws:
        m = await ask(ws, {"type": "picture"}, {"picture", "picture_error"})
    assert m == {"type": "picture_error", "reason": "I can't see the camera."}


async def test_save_both_spots_writes_the_file_and_reloads(rig):
    async with connect(rig.url) as ws:
        m = await ask(ws, {"type": "marks", "set": {"start": START, "drop": DROP}}, {"marks", "error"})
    assert m["start"] == START and m["drop"] == DROP
    saved = json.loads(rig.path.read_text())
    assert saved["start"] == START and saved["drop"] == DROP and saved["startRef"]["w"] == 8
    assert MarksStore(rig.path).box("drop") == DROP


async def test_get_marks_without_set_and_bad_boxes_refused(rig):
    async with connect(rig.url) as ws:
        assert (await ask(ws, {"type": "marks"}, {"marks"}))["start"] is None
        for bad in ({"start": {"x": 0.9, "y": 0, "w": 0.5, "h": 0.1}}, {"start": "x"}, {}, {"drop": {"x": 0, "y": 0, "w": 0, "h": 0}}):
            m = await ask(ws, {"type": "marks", "set": bad}, {"marks", "error"})
            assert m["type"] == "error", bad
    assert not rig.path.exists()


async def test_run_check_refuses_without_a_start_spot_with_a_hint(rig):
    rig.camera.set_up = False
    step = {"id": "s1", "action": "move", "params": {"path": [[0, 0, 0, 0, 0]]}, "expect": {"mark": FakeCamera().snapshot().to_json()}}
    async with connect(rig.url) as ws:
        m = await ask(ws, {"type": "check", "step": step}, {"check_result"})
    assert m == {"type": "check_result", "ok": False, "reason": "I can't see the camera. Set up the camera first."}


@pytest.fixture
def cv(monkeypatch):
    seen = {}

    class Img:
        shape = (100, 200, 3)
        def __getitem__(self, sl):
            seen["slice"] = sl
            return self

    class Cap:
        def __init__(self, i): pass
        def read(self): return True, Img()
        def release(self): pass

    class Gray:
        def flatten(self): return types.SimpleNamespace(tolist=lambda: [7] * 64)

    m = types.ModuleType("cv2")
    m.VideoCapture, m.cvtColor, m.resize = Cap, lambda i, c: Gray(), lambda g, s, interpolation=None: g
    m.COLOR_BGR2GRAY = m.INTER_AREA = 0
    monkeypatch.setitem(sys.modules, "cv2", m)
    for k in ("MARK_X", "MARK_Y", "MARK_W", "MARK_H"):
        monkeypatch.delenv(k, raising=False)
    return seen


def test_real_camera_uses_saved_box_then_env_wins_and_nothing_means_not_set_up(cv, monkeypatch):
    import hiwonder_camera
    cam = hiwonder_camera.HiwonderCamera()
    with pytest.raises(CameraNotSetUp):
        cam.snapshot("start", None)
    with pytest.raises(CameraNotSetUp):
        cam.snapshot("drop", None)
    cam.snapshot("start", {"x": 0.5, "y": 0.5, "w": 0.25, "h": 0.2})
    ys, xs = cv["slice"]
    assert (xs.start, xs.stop, ys.start, ys.stop) == (100, 150, 50, 70)
    for k, v in {"MARK_X": "1", "MARK_Y": "2", "MARK_W": "16", "MARK_H": "16"}.items():
        monkeypatch.setenv(k, v)
    cam.snapshot("start", {"x": 0.5, "y": 0.5, "w": 0.25, "h": 0.2})
    ys, xs = cv["slice"]
    assert (xs.start, ys.start) == (1, 2)           # MARK_* wins for the start spot
    with pytest.raises(CameraNotSetUp):
        cam.snapshot("drop", None)                  # but never stands in for the drop-off spot
