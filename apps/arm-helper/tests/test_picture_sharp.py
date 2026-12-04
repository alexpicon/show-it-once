"""The snapshot sent to the page is sharp: 1280 px wide, JPEG quality 85. The mark patch is unchanged."""
import sys
import types

import pytest

MARKS = {"MARK_X": "1", "MARK_Y": "2", "MARK_W": "16", "MARK_H": "16"}


class Img:
    def __init__(self, w=1920, h=1080): self.shape = (h, w, 3)
    def __getitem__(self, _): return self


@pytest.fixture
def cv(monkeypatch):
    s = types.SimpleNamespace(resized=[], quality=None)

    class Cap:
        def __init__(self, i): pass
        def read(self): return True, Img()
        def release(self): pass

    class Gray:
        def flatten(self): return types.SimpleNamespace(tolist=lambda: [7] * 64)

    def resize(img, size, interpolation=None):
        s.resized.append(size)
        return Img(*size) if isinstance(img, Img) else img

    def imencode(ext, img, params):
        s.quality = params[1]
        return True, types.SimpleNamespace(tobytes=lambda: b"jpg")

    m = types.ModuleType("cv2")
    m.VideoCapture = Cap
    m.cvtColor = lambda img, code: Gray()
    m.resize = resize
    m.imencode = imencode
    m.COLOR_BGR2GRAY = 0
    m.INTER_AREA = 0
    m.IMWRITE_JPEG_QUALITY = 1
    monkeypatch.setitem(sys.modules, "cv2", m)
    for k, v in MARKS.items():
        monkeypatch.setenv(k, v)
    return s


def test_picture_is_1280_wide_quality_85_keeping_the_aspect(cv):
    import hiwonder_camera
    mime, w, h, data = hiwonder_camera.HiwonderCamera().picture()
    assert (w, h) == (1280, 720) and cv.resized == [(1280, 720)] and cv.quality == 85 and mime == "image/jpeg"


def test_mark_check_patch_is_unchanged(cv):
    import hiwonder_camera
    f = hiwonder_camera.HiwonderCamera().snapshot()
    assert (f.w, f.h, len(f.data)) == (8, 8, 64) and cv.resized == [(8, 8)]
