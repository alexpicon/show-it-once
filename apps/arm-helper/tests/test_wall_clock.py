"""Replay follows the clock, not the tick count: a slow arm (every command takes time) still takes the taught time."""
import json
import time

import motion
from arm import FakeArm
from camera import FakeCamera
import server as srv

JOB = {"id": "s1", "action": "move", "expect": {},
       "params": {"path": [[0, 0, 0, 0, 0, 100.0], [5, 0, 0, 0, 0, 100.0], [10, 0, 0, 0, 0, 100.0]], "times": [0.0, 1.0, 2.0]}}


class SlowSerialArm(FakeArm):
    def command_joints(self, target):
        time.sleep(0.015)  # a serial write
        super().command_joints(target)

    def read_joints(self):
        time.sleep(0.005)  # a serial read
        return super().read_joints()


class W:
    async def send(self, m): self.last = json.loads(m)


async def test_a_2_second_job_takes_about_2_seconds_when_every_command_takes_15_ms():
    arm = SlowSerialArm(start=[0, 0, 0, 0, 0, 100.0])
    s = srv.Service(arm, FakeCamera(), tick=0.02)
    s.slow = False
    t = time.monotonic()
    await s.run_step(W(), JOB)
    took = time.monotonic() - t
    assert 1.9 <= took <= 2.5, took
    assert arm.joints[0] == 10
    prev = [0.0, 0, 0, 0, 0, 100.0]
    for c in arm.commands:  # never a jump: every step is within the cap
        assert max(abs(a - b) for a, b in zip(c[:5], prev[:5])) <= motion.JOINT_MAX_SPEED * motion.TICK_S + 1e-9
        prev = c


async def test_slow_mode_still_takes_three_times_as_long_on_the_clock():
    arm = SlowSerialArm(start=[0, 0, 0, 0, 0, 100.0])
    s = srv.Service(arm, FakeCamera(), tick=0.02)
    s.slow = True
    t = time.monotonic()
    await s.run_step(W(), {**JOB, "params": {**JOB["params"], "times": [0.0, 0.2, 0.4]}})
    assert 1.1 <= time.monotonic() - t <= 1.6
