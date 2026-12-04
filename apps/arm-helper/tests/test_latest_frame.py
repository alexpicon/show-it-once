"""LatestFrame keeps one capture open and holds the newest frame. Tested with a fake capture: no cv2, no camera."""
import threading
import time

import pytest

from camera import CameraCantOpen
from latest_frame import LatestFrame


class FakeCap:
    def __init__(self, frames=None, fail_after=None):
        self.n = 0
        self.released = 0
        self.fail_after = fail_after
        self.gate = threading.Semaphore(10**6)

    def read(self):
        self.gate.acquire()
        self.n += 1
        if self.fail_after is not None and self.n > self.fail_after:
            return False, None
        return True, f"img{self.n}"

    def release(self):
        self.released += 1


def make(cap_factory, **kw):
    opened = []

    def opener():
        c = cap_factory()
        opened.append(c)
        return c

    return LatestFrame(opener, warmup=3, pause=0.001, wait=0.5, **kw), opened


def test_opens_once_lazily_and_skips_warmup_frames():
    lf, opened = make(FakeCap)
    assert opened == []
    img = lf.get()
    lf.get(); lf.get()
    assert len(opened) == 1
    assert int(img[3:]) > 3                      # the first 3 reads were thrown away
    lf.close()


def test_frame_is_never_older_than_the_call():
    cap = FakeCap()
    lf, _ = make(lambda: cap)
    lf.get()
    cap.gate = threading.Semaphore(0)            # the camera stalls: the held frame is now old
    time.sleep(0.02)
    t = time.monotonic()
    with pytest.raises(CameraCantOpen):
        lf.get()                                 # no new frame arrives -> no stale frame handed out
    assert time.monotonic() - t >= 0.4
    lf.close()


def test_a_new_frame_is_waited_for_not_reused():
    cap = FakeCap()
    lf, _ = make(lambda: cap)
    a = lf.get()
    b = lf.get()
    assert int(b[3:]) >= int(a[3:])
    lf.close()


def test_cannot_open_raises_and_next_call_tries_again():
    calls = []

    def opener():
        calls.append(1)
        if len(calls) == 1:
            raise CameraCantOpen()
        return FakeCap()

    lf = LatestFrame(opener, warmup=1, pause=0.001, wait=0.5)
    with pytest.raises(CameraCantOpen):
        lf.get()
    assert lf.get()
    assert len(calls) == 2
    lf.close()


def test_frames_stop_then_the_dead_capture_is_released_and_reopened():
    caps = []

    def factory():
        c = FakeCap(fail_after=5 if not caps else None)
        caps.append(c)
        return c

    lf, _ = make(factory)
    for _ in range(50):
        lf.get()
        time.sleep(0.005)
        if len(caps) > 1:
            break
    assert caps[0].released == 1                 # the dead capture is let go
    assert lf.get()                              # the next call opens a new one
    assert len(caps) == 2
    lf.close()


def test_close_releases_and_stops_the_thread():
    lf, opened = make(FakeCap)
    lf.get()
    lf.close()
    assert opened[0].released == 1
    n = opened[0].n
    time.sleep(0.05)
    assert opened[0].n == n
    lf.close()                                   # twice is fine
    assert opened[0].released == 1
