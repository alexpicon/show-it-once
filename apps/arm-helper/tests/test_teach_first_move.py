"""The first move ends only when close to the leader, and never jumps. FakeArm only, no serial port."""
from motion import FIRST_MOVE_SPEED, JOINT_MAX_SPEED
from test_teach_clock import ClockArm, _teach

DONE = 3.0


async def test_a_leader_moving_away_never_causes_a_jump_before_the_switch():
    arm = ClockArm([0, 0, 0, 0, 0, 100.0], lambda t: [10.0 + 30.0 * t, 0, 0, 0, 0, 100.0])
    await _teach(arm, 2.5)
    log = arm.log
    prev_t, prev_cmd, switched = None, [0, 0, 0, 0, 0, 100.0], False
    for t, leader, cmd in log:
        if prev_t is not None:
            dt = min(t - prev_t, 0.1) + 0.01  # timer jitter between the read and the loop clock
            step = max(abs(a - b) for a, b in zip(cmd, prev_cmd))
            if cmd == leader:  # the direct copy
                if not switched:
                    switched = True
                    assert max(abs(a - b) for a, b in zip(prev_cmd, leader)) <= DONE + JOINT_MAX_SPEED * dt + 1e-9
            else:
                assert not switched
            if not switched:
                assert step <= JOINT_MAX_SPEED * dt + 1e-9
        prev_t, prev_cmd = t, cmd
    assert switched  # 120 deg/s catches a 30 deg/s hand


async def test_the_first_move_starts_at_first_move_speed():
    arm = ClockArm([0, 0, 0, 0, 0, 100.0], lambda t: [90.0 + 30.0 * t, 0, 0, 0, 0, 100.0])
    await _teach(arm, 1.0)
    t_prev = None
    for t, _, cmd in arm.log:
        if t_prev is not None and t - t_prev > 0:
            assert abs(cmd[0]) <= FIRST_MOVE_SPEED * (t - arm.log[0][0]) + 2.0  # still slow in the first 1.5 s
        t_prev = t
