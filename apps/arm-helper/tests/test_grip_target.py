"""The grabbed-air check compares the gripper with the value the job commanded, not a fixed 0. FakeArm only."""
import json

from arm import FakeArm
from camera import FakeCamera
from checks import R_MISSED, grip_check
import server as srv

# taught closing value 12: the fingers stop at 12 on air, at the cup's width (30) on a cup
def path(closed):
    return [[0, 0, 0, 0, 0, 100.0], [10, 0, 0, 0, 0, 100.0], [10, 0, 0, 0, 0, 60.0], [10, 0, 0, 0, 0, closed],
            [30, 10, 0, 0, 0, closed], [50, 10, 0, 0, 0, closed], [50, 10, 0, 0, 0, 100.0], [50, 10, 0, 0, 0, 100.0]]


class W:
    def __init__(self): self.sent = []
    async def send(self, m): self.sent.append(json.loads(m))


async def run(arm, step):
    s = srv.Service(arm, FakeCamera(), tick=0)
    s.slow = False
    w = W()
    await s.run_step(w, step)
    return [m["type"] for m in w.sent], w.sent


def step(closed, times=False):
    p = {"path": path(closed)}
    if times:
        p["times"] = [i * 0.5 for i in range(len(p["path"]))]
    return {"id": "s1", "action": "move", "params": p, "expect": {}}


async def test_closing_on_air_all_the_way_fails():
    for times in (False, True):
        arm = FakeArm(miss_grip=True)
        kinds, sent = await run(arm, step(2.0, times))
        bad = [m for m in sent if m["type"] == "check_result"]
        assert bad and bad[0]["reason"] == R_MISSED and "done" not in kinds, times
        assert arm.held and arm.joints[0] < 20


async def test_a_light_grab_at_the_taught_value_is_not_a_miss():
    for times in (False, True):
        kinds, sent = await run(FakeArm(miss_grip=True), step(12.0, times))
        assert "done" in kinds and not [m for m in sent if m["type"] == "check_result"], times


async def test_closing_on_a_cup_at_a_taught_value_of_12_passes():
    for times in (False, True):
        kinds, _ = await run(FakeArm(), step(12.0, times))
        assert "done" in kinds, times


def test_grip_check_uses_the_commanded_value_and_keeps_the_old_default():
    # a miss is only a claw shut all the way, whatever the job commanded
    assert grip_check(12.5) is None and grip_check(12.0) is None and grip_check(30.0) is None
    assert grip_check(2.0) == R_MISSED and grip_check(0.5) == R_MISSED and grip_check(5.0) == R_MISSED
    assert grip_check(5.5) is None


async def test_the_old_grip_step_still_checks_against_closed():
    kinds, sent = await run(FakeArm(miss_grip=True), {"id": "g", "action": "grip", "params": {"close": True}, "expect": {}})
    assert any(m["type"] == "check_result" for m in sent) and "done" not in kinds
