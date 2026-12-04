"""Teaching follows the clock, and the first move ends while the hand keeps moving. FakeArm only, no serial port."""
import asyncio
import json
import time

from arm import FakeArm
from camera import FakeCamera
from motion import JOINT_MAX_SPEED
import server as srv


class W:
    async def send(self, m): pass


class ClockArm(FakeArm):
    """A leader on a moving schedule; every read and write of the USB takes 15 ms."""

    def __init__(self, start, leader_at):
        super().__init__(start=start)
        self.leader_at, self.t0 = leader_at, None
        self.log = []  # (read time, leader pose, follower command)
        self._last = None

    def read_leader(self):
        time.sleep(0.015)
        now = time.monotonic()
        self.t0 = self.t0 or now
        self._last = (now, self.leader_at(now - self.t0))
        return list(self._last[1])

    def follow(self, target):
        time.sleep(0.015)
        self.log.append((*self._last, list(target)))
        super().follow(target)


async def _teach(arm, seconds):
    s = srv.Service(arm, FakeCamera(), tick=0.02)
    await s.record_start(W())
    await asyncio.sleep(seconds)
    s.sampler.cancel()
    return s


async def test_with_slow_reads_and_writes_the_follower_keeps_within_one_tick_cap_of_a_60_deg_s_hand():
    arm = ClockArm([0, 0, 0, 0, 0, 100.0], lambda t: [60.0 * max(0.0, t - 0.2), 0, 0, 0, 0, 100.0])  # still, then 60 deg/s
    await _teach(arm, 1.5)
    log = arm.log
    assert len(log) > 15
    for (t_prev, *_), (t, leader, cmd) in zip(log[3:], log[4:]):
        cap = JOINT_MAX_SPEED * min(t - t_prev, 0.1)
        assert max(abs(a - b) for a, b in zip(leader, cmd)) <= cap + 1e-9
    assert abs(log[-1][2][0] - log[-1][1][0]) < 1.0  # and it really is caught up (60 < 120)
