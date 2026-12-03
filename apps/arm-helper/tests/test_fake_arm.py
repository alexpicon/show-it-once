import subprocess, sys
from pathlib import Path
from arm import FakeArm, GRIP_OPEN
from camera import FakeCamera, Frame

SERVICE = Path(__file__).resolve().parents[1] / "service"


def test_fake_arm_deterministic():
    a, b = FakeArm(), FakeArm()
    for arm in (a, b):
        arm.command_joints([1, 2, 3, 4, 5, GRIP_OPEN])
    assert a.read_joints() == b.read_joints() == [1, 2, 3, 4, 5, GRIP_OPEN]


def test_grip_stops_on_object_unless_miss():
    a = FakeArm()
    a.command_joints([0, 0, 0, 0, 0, 0])
    assert a.read_joints()[5] == 30.0
    m = FakeArm(miss_grip=True)
    m.command_joints([0, 0, 0, 0, 0, 0])
    assert m.read_joints()[5] == 0


def test_teach_script_replays_samples():
    a = FakeArm()
    a.set_teach_script([[1] * 6, [2] * 6])
    a.begin_teach()
    assert a.read_leader() == [1] * 6 and a.read_leader() == [2] * 6 and a.read_leader() == [2] * 6
    assert a.read_joints() == [0, 0, 0, 0, 0, 100.0]  # the follower is not the leader


def test_fake_camera_moves_object_and_roundtrips():
    c = FakeCamera()
    f1 = c.snapshot()
    assert Frame.from_json(f1.to_json()) == f1
    c.move_object()
    assert c.snapshot() != f1


def test_importing_fake_modules_loads_no_serial():
    code = "import sys; sys.path.insert(0, %r); import arm, camera; assert 'serial' not in sys.modules and 'lerobot' not in sys.modules" % str(SERVICE)
    subprocess.run([sys.executable, "-c", code], check=True)
