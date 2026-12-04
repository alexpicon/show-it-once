"""The gripper is part of the path: grab, carry, release where it was taught. FakeArm only."""
import asyncio
import json

from websockets.asyncio.client import connect

from arm import FakeArm, GRIPPER
from camera import FakeCamera
from checks import R_MISSED
import server as srv
from test_server_fake import ask

# open, close on the cup (to 0, the fake fingers stop at the cup's width), carry, open again
GRAB = [
    [0, 0, 0, 0, 0, 100.0],
    [10, 0, 0, 0, 0, 100.0],
    [10, 0, 0, 0, 0, 60.0],
    [10, 0, 0, 0, 0, 0.0],
    [30, 10, 0, 0, 0, 0.0],
    [50, 10, 0, 0, 0, 0.0],
    [50, 10, 0, 0, 0, 100.0],
    [50, 10, 0, 0, 0, 100.0],
]
STEP = {"id": "s1", "action": "move", "params": {"path": GRAB}, "expect": {}}


class W:
    def __init__(self): self.sent = []
    async def send(self, m): self.sent.append(json.loads(m))


async def run(arm, step):
    s = srv.Service(arm, FakeCamera(), tick=0)
    s.slow = False
    w = W()
    await s.run_step(w, step)
    return w.sent


def types(sent):
    return [m["type"] for m in sent]


async def test_the_gripper_closes_and_opens_at_the_taught_points():
    arm = FakeArm()
    sent = await run(arm, STEP)
    assert "done" in types(sent)
    g = [c[GRIPPER] for c in arm.commands]
    xs = [c[0] for c in arm.commands]
    closed_at = next(i for i, v in enumerate(g) if v <= 30.0)
    opened_at = next(i for i in range(closed_at, len(g)) if g[i] > 30.0)
    assert 9.9 < xs[closed_at] < 10.1          # closed where the cup is
    assert xs[opened_at] > 49.9                # let go at the drop-off
    assert all(v <= 30.0 for v in g[closed_at:opened_at])  # held it all the way over
    assert arm.joints[GRIPPER] == 100.0


async def test_grabbing_air_stops_the_job_with_the_same_reason():
    arm = FakeArm(miss_grip=True)
    sent = await run(arm, STEP)
    bad = [m for m in sent if m["type"] == "check_result"]
    assert bad and bad[0]["ok"] is False and bad[0]["reason"] == R_MISSED
    assert "done" not in types(sent) and sent[-1] == {"type": "status", "state": "stopped"}
    assert arm.held and arm.joints[0] < 20  # it did not carry on to the drop-off


async def test_an_old_job_still_runs_five_values_and_a_grip_step():
    arm = FakeArm()
    old = {"id": "s1", "action": "move", "params": {"path": [[0, 0, 0, 0, 0], [20, 0, 0, 0, 0]]}, "expect": {}}
    sent = await run(arm, old)
    assert "done" in types(sent) and all(c[GRIPPER] == 100.0 for c in arm.commands)
    sent = await run(arm, {"id": "s2", "action": "grip", "params": {"close": True}, "expect": {}})
    assert "done" in types(sent) and arm.joints[GRIPPER] == 30.0


async def test_old_job_grabbing_air_still_stops():
    arm = FakeArm(miss_grip=True)
    sent = await run(arm, {"id": "s2", "action": "grip", "params": {"close": True}, "expect": {}})
    assert any(m["type"] == "check_result" and not m["ok"] for m in sent)


async def test_recording_keeps_six_values_and_no_end_grip_step(rig):
    rig.arm.set_teach_script(
        [[i * 4.0, 0, 0, 0, 0, 100.0] for i in range(15)]
        + [[56.0, 0, 0, 0, 0, 100.0 - 8 * k] for k in range(1, 12)]
    )
    async with connect(rig.url) as ws:
        await ask(ws, {"type": "record_start"}, {"status"})
        await asyncio.sleep(0.1)
        m = await ask(ws, {"type": "record_stop"}, {"recorded", "error"})
    assert m["type"] == "recorded" and len(m["steps"]) == 1
    path = m["steps"][0]["params"]["path"]
    assert all(len(p) == 6 for p in path) and path[-1][5] < 20
