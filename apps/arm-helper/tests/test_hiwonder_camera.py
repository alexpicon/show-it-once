"""HiwonderCamera with a stub cv2: no camera is opened."""
import sys
import types

import pytest

from camera import CameraUnavailable

MARKS = {"MARK_X": "1", "MARK_Y": "2", "MARK_W": "16", "MARK_H": "16"}


class Img:
    def __getitem__(self, _): return self


@pytest.fixture
def cv(monkeypatch):
    state = types.SimpleNamespace(reads=0, opened=0, released=0)

    class Cap:
        def __init__(self, i): state.opened += 1
        def read(self):
            state.reads += 1
            return True, Img()
        def release(self): state.released += 1

    class Gray:
        def flatten(self): return types.SimpleNamespace(tolist=lambda: [7] * 64)

    m = types.ModuleType("cv2")
    m.VideoCapture = Cap
    m.cvtColor = lambda img, code: Gray()
    m.resize = lambda g, size, interpolation=None: g
    m.COLOR_BGR2GRAY = 0
    m.INTER_AREA = 0
    monkeypatch.setitem(sys.modules, "cv2", m)
    for k in MARKS:
        monkeypatch.delenv(k, raising=False)
    return state


@pytest.mark.parametrize("missing", list(MARKS))
def test_any_missing_mark_var_refuses_before_opening_camera(cv, monkeypatch, missing):
    import hiwonder_camera
    for k, v in MARKS.items():
        monkeypatch.setenv(k, v)
    monkeypatch.delenv(missing)
    with pytest.raises(CameraUnavailable):
        hiwonder_camera.HiwonderCamera().snapshot()
    assert cv.opened == 0


def test_camera_opens_once_across_pictures_and_closes_with_the_service(cv, monkeypatch):
    import hiwonder_camera
    for k, v in MARKS.items():
        monkeypatch.setenv(k, v)
    cam = hiwonder_camera.HiwonderCamera()
    assert cv.opened == 0                                  # lazy
    f = cam.snapshot()
    cam.snapshot()
    cam.snapshot()
    assert cv.opened == 1 and cv.released == 0 and len(f.data) == 64
    assert cv.reads >= hiwonder_camera.WARMUP_FRAMES + 1 and hiwonder_camera.WARMUP_FRAMES >= 10
    cam.close()
    assert cv.released == 1
