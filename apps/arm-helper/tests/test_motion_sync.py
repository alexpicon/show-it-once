"""Joints arrive together on the straight line between two poses."""
from motion import MAX_STEP, clamp_delta, ramp_to_start


def test_ninety_and_ten_keep_their_ratio_and_arrive_on_the_same_tick():
    start, goal = [0.0] * 6, [90.0, 10.0, 0, 0, 0, 0]
    pos, ticks = list(start), []
    while pos != goal:
        pos = clamp_delta(pos, goal, MAX_STEP)
        ticks.append(pos)
        assert abs(pos[1] * 9 - pos[0]) < 1e-6  # 90:10 at every tick
        assert len(ticks) < 10_000
    assert max(abs(a - b) for a, b in zip(ticks[0], start)) <= MAX_STEP + 1e-9
    assert ticks[-1] == goal
    assert all(t[0] != 90.0 for t in ticks[:-1])  # the small joint did not arrive early


def test_ramp_uses_the_same_straight_line():
    for p in ramp_to_start([0.0] * 6, [60.0, -20.0, 0, 0, 0, 0]):
        assert abs(p[1] * 3 + p[0]) < 1e-6
