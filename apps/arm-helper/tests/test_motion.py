import random
import motion
from motion import ramp_to_start, clamp_delta, clamp_speed, ARM_MAX_SPEED, MAX_STEP


def test_ramp_reaches_start_without_jump():
    cur, start = [0, 0, 0, 0, 0, 100.0], [50, -40, 30, 10, -10, 20.0]
    pos, n = list(cur), 0
    for p in ramp_to_start(cur, start):
        assert max(abs(a - b) for a, b in zip(p, pos)) <= MAX_STEP + 1e-9
        pos, n = p, n + 1
    assert pos == start and n > 1


def test_ramp_already_there_yields_nothing():
    assert list(ramp_to_start([1.0] * 6, [1.0] * 6)) == []


def test_requested_speed_above_cap_is_clamped():
    assert clamp_speed(10_000) == ARM_MAX_SPEED
    assert clamp_speed(-5) == 0 and clamp_speed("fast") == 0 and clamp_speed(True) == 0
    steps = list(ramp_to_start([0.0] * 6, [100.0] * 6, max_speed=10_000))
    prev = [0.0] * 6
    for p in steps:
        assert max(abs(a - b) for a, b in zip(p, prev)) <= MAX_STEP + 1e-9
        prev = p


def test_clamp_delta_never_above_cap_even_if_asked():
    rnd = random.Random(1)
    for _ in range(200):
        c = [rnd.uniform(-100, 100) for _ in range(6)]
        t = [rnd.uniform(-100, 100) for _ in range(6)]
        out = clamp_delta(c, t, max_step=rnd.uniform(0, 1000))
        assert all(abs(a - b) <= MAX_STEP + 1e-9 for a, b in zip(out, c))


def test_no_setter_for_cap():
    assert not any(n.startswith("set_") for n in dir(motion))


def test_units_and_safer_defaults():
    # joints in degrees/s, gripper (0-100) on its own cap, first move slow, default replay below the cap
    assert motion.FIRST_MOVE_SPEED == 20.0 and motion.DEFAULT_SPEED == 30.0
    assert motion.FIRST_MOVE_SPEED < motion.DEFAULT_SPEED < motion.JOINT_MAX_SPEED
    assert motion.MAX_RELATIVE_TARGET_DEG == 4.0
    assert motion.GRIPPER_MAX_SPEED > 0


def test_gripper_has_its_own_cap():
    out = clamp_delta([0.0] * 6, [100.0] * 6, max_step=1000)
    assert out[5] == motion.GRIPPER_MAX_SPEED * motion.TICK_S  # the gripper's own, lower cap sets the pace
    assert out[0] == out[5] <= MAX_STEP                         # and the whole move is scaled with it


def test_ramp_default_is_first_move_speed():
    pts = list(ramp_to_start([0.0] * 6, [10, 0, 0, 0, 0, 0.0]))
    assert abs(pts[0][0] - motion.FIRST_MOVE_SPEED * motion.TICK_S) < 1e-9


def test_caps_set_on_2026_12_03_after_the_first_real_run():
    assert motion.JOINT_MAX_SPEED == 120.0 and motion.GRIPPER_MAX_SPEED == 100.0
    assert motion.FIRST_MOVE_SPEED == 20.0 and motion.DEFAULT_SPEED == 30.0
    assert motion.SLOW_SPEED == motion.DEFAULT_SPEED / 3
    assert motion.MAX_RELATIVE_TARGET_DEG == 4.0 and motion.MAX_RELATIVE_TARGET_GRIPPER == 8.0
