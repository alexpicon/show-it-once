"""--slow-camera (test only): a fake camera that is slow and fails in a window, like the real one. Fake mode only."""
import subprocess
import sys
import time
from pathlib import Path

import pytest

from arm import FakeArm
from camera import CameraCantOpen, SlowFakeCamera
import server as srv

SERVER = Path(__file__).resolve().parents[1] / "service" / "server.py"


def test_slow_camera_is_slow_and_fails_only_in_its_window():
    cam = SlowFakeCamera(0.05, 0.1, 0.25)
    t = time.monotonic()
    cam.picture()
    assert time.monotonic() - t >= 0.05
    time.sleep(0.1)
    with pytest.raises(CameraCantOpen):
        cam.snapshot("start", {"x": 0, "y": 0, "w": 1, "h": 1})
    time.sleep(0.2)
    assert cam.picture()[0] == "image/png"


def test_bottle_moves_when_the_fake_arm_gets_there():
    arm = FakeArm()
    cam = SlowFakeCamera(0.0, arm=arm, moved_at=9.5)
    cam.snapshot()
    assert cam.object_present and not cam.drop_has_cup
    arm.joints[0] = 10.0
    cam.snapshot()
    assert not cam.object_present and cam.drop_has_cup


def test_make_service_uses_it_only_when_asked():
    assert type(srv.make_service(True).camera).__name__ == "FakeCamera"
    s = srv.make_service(True, slow_camera=0.2, camera_fails=(1.0, 2.0))
    assert isinstance(s.camera, SlowFakeCamera) and s.camera.arm is s.arm
    assert (s.camera.delay, s.camera.fail_from, s.camera.fail_until) == (0.2, 1.0, 2.0)


def test_slow_camera_is_refused_without_fake():
    r = subprocess.run([sys.executable, str(SERVER), "--slow-camera", "0.3"], capture_output=True, text=True, timeout=20)
    assert r.returncode != 0 and "only for --fake" in r.stderr
