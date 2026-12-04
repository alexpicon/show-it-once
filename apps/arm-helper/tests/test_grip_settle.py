"""The gripper settles before the grabbed-air check. The fake's gripper reading lags behind the command."""
import asyncio
import json
import math
import time

from arm import FakeArm, GRIPPER
from camera import FakeCamera
from checks import R_MISSED
import server as srv

TAU = 0.05  # seconds: how slowly the reading catches up


class LagArm(FakeArm):
    def __init__(self, **kw):
        super().__init__(**kw)
        self._from = self._to = self.joints[GRIPPER]
        self._t = time.monotonic()
        self.reads = 0

    def _reading(self):
        return self._to + (self._from - self._to) * math.exp(-(time.monotonic() - self._t) / TAU)

    def command_joints(self, target):
        before = self._reading()
        super().command_joints(target)
        if self.joints[GRIPPER] != self._to:
            self._from, self._to, self._t = before, self.joints[GRIPPER], time.monotonic()

    def read_joints(self):
        self.reads += 1
        j = super().read_joints()
        j[GRIPPER] = self._reading()
        return j


PATH = [[0, 0, 0, 0, 0, 100.0], [10, 0, 0, 0, 0, 100.0], [10, 0, 0, 0, 0, 12.0], [10, 0, 0, 0, 0, 12.0], [30, 0, 0, 0, 0, 12.0]]
STEPS = {
    "timed": {"id": "s1", "action": "move", "params": {"path": PATH, "times": [0, 0.5, 1.0, 1.5, 2.0]}, "expect": {}},
    "old": {"id": "s1", "action": "move", "params": {"path": PATH}, "expect": {}},
    "grip": {"id": "g", "action": "grip", "params": {"close": True}, "expect": {}},
}


class W:
    def __init__(self): self.sent = []
    async def send(self, m): self.sent.append(json.loads(m))


async def run(arm, step):
    s = srv.Service(arm, FakeCamera(), tick=0)
    s.slow = False
    w = W()
    t = time.monotonic()
    await s.run_step(w, step)
    return [m["type"] for m in w.sent], time.monotonic() - t


async def test_air_is_found_after_the_lagging_reading_settles():
    for name in ("timed", "old"):
        arm = LagArm(miss_grip=True, start=[0, 0, 0, 0, 0, 100.0])
        kinds, _ = await run(arm, STEPS[name])
        assert "check_result" in kinds and "done" not in kinds, name


async def test_a_cup_still_passes_and_the_wait_is_at_most_300_ms():
    arm = LagArm(start=[0, 0, 0, 0, 0, 100.0])
    kinds, _ = await run(arm, STEPS["timed"])
    assert "done" in kinds
    arm = LagArm(miss_grip=True, start=[0, 0, 0, 0, 0, 100.0])
    _, took = await run(arm, STEPS["grip"])
    assert took < 0.6  # ramp to closed plus a wait of at most 300 ms


async def test_the_old_grip_step_waits_too():
    arm = LagArm(miss_grip=True)
    kinds, _ = await run(arm, STEPS["grip"])
    assert "check_result" in kinds and "done" not in kinds


async def test_stop_cancels_during_the_wait():
    arm = LagArm(miss_grip=True, start=[0, 0, 0, 0, 0, 100.0])
    s = srv.Service(arm, FakeCamera(), tick=0)
    s.slow = False
    w = W()
    s.task = asyncio.create_task(s.run_step(w, STEPS["old"]))
    while not any(m.get("state") == "running" for m in w.sent):
        await asyncio.sleep(0)
    while arm.joints[0] < 9.99 or arm.joints[GRIPPER] > 12.01:  # at the closing point: the settle wait starts
        await asyncio.sleep(0.001)
    await asyncio.sleep(0.01)
    n = len(arm.commands)
    assert await s.halt()
    await asyncio.sleep(0.4)
    kinds = [m["type"] for m in w.sent]
    assert "done" not in kinds and "check_result" not in kinds and len(arm.commands) == n
