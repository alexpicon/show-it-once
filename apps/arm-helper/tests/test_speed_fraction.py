import motion
import server as srv
from arm import FakeArm
from camera import FakeCamera

svc = srv.Service(FakeArm(), FakeCamera())


def step(**params):
    return {"id": "s1", "action": "move", "params": {"path": [[0, 0, 0, 0, 0]], **params}, "expect": {}}


def test_fraction_converted_against_python_cap():
    assert motion.fraction_to_speed(1) == motion.JOINT_MAX_SPEED
    assert motion.fraction_to_speed(0.5) == motion.JOINT_MAX_SPEED / 2


def test_bad_fractions_rejected():
    for bad in (0, -0.1, 1.01, 30, 1e9, "1", True, None, float("nan")):
        assert svc.validate_step(step(speed=bad)) == "That speed is not usable.", bad


def test_missing_speed_is_valid_and_safe_default():
    assert svc.validate_step(step()) is None
    assert motion.DEFAULT_SPEED < motion.JOINT_MAX_SPEED
