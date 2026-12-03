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


async def test_slow_fraction_moves_slower_and_first_move_keeps_its_speed():
    """Slow mode sends a smaller fraction. The first move to the start pose stays at FIRST_MOVE_SPEED, never above any cap."""
    slow = (motion.DEFAULT_SPEED / motion.JOINT_MAX_SPEED) / 3
    arm = FakeArm()
    s = srv.Service(arm, FakeCamera(), tick=0)
    sent = []

    class W:
        async def send(self, m): sent.append(m)

    st = {"id": "s1", "action": "move", "params": {"path": [[20, 0, 0, 0, 0], [40, 0, 0, 0, 0]], "speed": slow}, "expect": {}}
    assert s.validate_step(st) is None
    await s.run_step(W(), st)
    deltas = [abs(b[0] - a[0]) for a, b in zip([[0.0] * 6] + arm.commands, arm.commands)]
    first = [d for d in deltas[: int(20 / (motion.FIRST_MOVE_SPEED * motion.TICK_S)) - 1]]
    assert max(first) <= motion.FIRST_MOVE_SPEED * motion.TICK_S + 1e-9
    assert max(deltas[len(first) + 2:]) <= slow * motion.JOINT_MAX_SPEED * motion.TICK_S + 1e-9
    assert slow * motion.JOINT_MAX_SPEED < motion.DEFAULT_SPEED < motion.JOINT_MAX_SPEED
