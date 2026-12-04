"""A run follows the pace that was taught (params.times), never faster than the caps. FakeArm, fast tick."""
import asyncio
import json
import math

from websockets.asyncio.client import connect

import motion
from arm import FakeArm
from camera import FakeCamera
import server as srv
from test_server_fake import ask

T = motion.TICK_S
# 30 degrees in 6 seconds, 5 deg/s: gentle, under every cap including slow mode
GENTLE = {
    "id": "s1", "action": "move", "expect": {},
    "params": {"path": [[0, 0, 0, 0, 0, 100.0], [15, 0, 0, 0, 0, 100.0], [30, 6, 0, 0, 0, 100.0]], "times": [0.0, 3.0, 6.0]},
}


class W:
    def __init__(self): self.sent = []
    async def send(self, m): self.sent.append(json.loads(m))


async def run(step, slow=False, start=None):
    arm = FakeArm(start=start or [0.0, 0, 0, 0, 0, 100.0])
    s = srv.Service(arm, FakeCamera(), tick=0)
    s.slow = slow
    w = W()
    await s.run_step(w, step)
    assert any(m["type"] == "done" for m in w.sent)
    return arm


def seconds(arm):
    return len(arm.commands) * T


async def test_a_taught_job_replays_in_its_taught_time():
    arm = await run(GENTLE)
    assert abs(seconds(arm) - 6.0) <= 3 * T
    assert arm.joints[:2] == [30, 6]
    # halfway through the time it is at the middle point
    mid = arm.commands[len(arm.commands) // 2 - 1]
    assert abs(mid[0] - 15) < 0.5


async def test_slow_mode_takes_three_times_as_long_and_stays_capped():
    arm = await run(GENTLE, slow=True)
    assert abs(seconds(arm) - 18.0) <= 3 * T
    prev = [0.0, 0, 0, 0, 0, 100.0]
    for c in arm.commands:
        assert max(abs(a - b) for a, b in zip(c[:5], prev[:5])) <= motion.SLOW_SPEED * T + 1e-9
        prev = c


async def test_a_segment_taught_faster_than_the_cap_is_capped_and_the_rest_shifts_later():
    fast = {
        "id": "s1", "action": "move", "expect": {},
        "params": {"path": [[0, 0, 0, 0, 0, 100.0], [90, 0, 0, 0, 0, 100.0], [90, 0, 0, 0, 0, 100.0]], "times": [0.0, 0.1, 2.1]},
    }
    arm = await run(fast)
    prev = [0.0, 0, 0, 0, 0, 100.0]
    for c in arm.commands:
        assert max(abs(a - b) for a, b in zip(c, prev)) <= motion.JOINT_MAX_SPEED * T + 1e-9
        prev = c
    capped = 90 / motion.JOINT_MAX_SPEED
    assert seconds(arm) >= capped + 2.0 - 3 * T    # the 2 s hold after it starts later, not at 2.1 s


async def test_old_jobs_without_times_keep_default_speed():
    old = {"id": "s1", "action": "move", "expect": {}, "params": {"path": [[0, 0, 0, 0, 0], [9, 0, 0, 0, 0]]}}
    arm = await run(old)
    expect = 9 / motion.DEFAULT_SPEED
    assert abs(seconds(arm) - expect) <= 3 * T


async def test_the_first_move_to_the_start_pose_keeps_the_ramp_speed():
    arm = await run(GENTLE, start=[20.0, 0, 0, 0, 0, 100.0])
    first = [abs(b[0] - a[0]) for a, b in zip([[20.0] + [0] * 4 + [100.0]] + arm.commands, arm.commands)][: int(20 / (motion.FIRST_MOVE_SPEED * T)) - 2]
    assert max(first) <= motion.FIRST_MOVE_SPEED * T + 1e-9


async def test_bad_times_are_refused():
    s = srv.Service(FakeArm(), FakeCamera(), tick=0)
    for bad in ([0.0, 1.0], [0.0, 2.0, 1.0], [0.0, "a", 2.0], [0.0, float("nan"), 2.0], [-1.0, 0.0, 1.0]):
        step = {**GENTLE, "params": {**GENTLE["params"], "times": bad}}
        assert s.validate_step(step) is not None
    assert s.validate_step(GENTLE) is None


async def test_recording_stores_the_time_of_each_point(rig):
    rig.arm.set_teach_script([[i * 3.0, 0, 0, 0, 0, 100.0] for i in range(30)])
    async with connect(rig.url) as ws:
        await ask(ws, {"type": "record_start"}, {"status"})
        await asyncio.sleep(0.15)
        m = await ask(ws, {"type": "record_stop"}, {"recorded", "error"})
    p = m["steps"][0]["params"]
    assert len(p["times"]) == len(p["path"]) and all(b >= a for a, b in zip(p["times"], p["times"][1:]))
    assert p["times"][-1] > p["times"][0] and all(math.isfinite(t) for t in p["times"])


async def test_stop_still_works_in_a_timed_run():
    arm = FakeArm()
    s = srv.Service(arm, FakeCamera(), tick=0.001)
    w = W()
    s.task = asyncio.create_task(s.run_step(w, {**GENTLE, "params": {**GENTLE["params"], "times": [0.0, 30.0, 60.0]}}))
    await asyncio.sleep(0.05)
    assert await s.halt() and arm.held and arm.joints[0] < 30


async def test_a_timed_run_reads_the_follower_once_at_the_start():
    class Counting(FakeArm):
        reads = 0
        def read_joints(self):
            Counting.reads += 1
            return super().read_joints()

    arm = Counting(start=[3.0, 0, 0, 0, 0, 100.0])  # off the start pose, so the ramp runs too
    s = srv.Service(arm, FakeCamera(), tick=0)
    s.slow = False
    w = W()
    await s.run_step(w, GENTLE)
    assert any(m["type"] == "done" for m in w.sent)
    assert Counting.reads == 1  # no read per tick, none for the ramp or the schedule
