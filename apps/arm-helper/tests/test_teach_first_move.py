"""The first move of teaching ends while the hand keeps moving. FakeArm only, no serial port."""
from motion import FIRST_MOVE_SPEED
from test_teach_clock import ClockArm, _teach


async def test_a_hand_that_keeps_moving_still_lets_the_first_move_end():
    # leader starts 10 away and moves at 25 deg/s: the follower (20 deg/s) never gets within 3 degrees by chasing
    arm = ClockArm([0, 0, 0, 0, 0, 100.0], lambda t: [10.0 + 25.0 * t, 0, 0, 0, 0, 100.0])
    await _teach(arm, 1.4)
    t0 = arm.log[0][0]
    late = [(t, l, c) for t, l, c in arm.log if t - t0 > 1.0]
    assert late
    assert all(abs(l[0] - c[0]) <= 3.0 for _, l, c in late)
    assert FIRST_MOVE_SPEED < 25.0
