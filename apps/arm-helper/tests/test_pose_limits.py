"""P2: poses and times are finite and bounded; a lost leader arm stops teaching with a plain line."""
import asyncio
import json

import server as srv
from arm import FakeArm
from camera import FakeCamera

OK = [0, 0, 0, 0, 0, 100.0]


def step(path, times=None):
    p = {"path": path}
    if times is not None:
        p["times"] = times
    return {"id": "s1", "action": "move", "params": p, "expect": {}}


def test_infinity_and_nan_poses_are_refused():
    s = srv.Service(FakeArm(), FakeCamera())
    for bad in (float("inf"), float("-inf"), float("nan")):
        assert s.validate_step(step([OK, [bad, 0, 0, 0, 0, 100.0]])) is not None
        assert s.validate_step({"id": "g", "action": "grip", "params": {"target": bad}, "expect": {}}) is not None
    assert s.validate_step(step([OK, [10, 0, 0, 0, 0, 100.0]])) is None


def test_times_are_capped_at_600_seconds():
    s = srv.Service(FakeArm(), FakeCamera())
    assert s.validate_step(step([OK, OK], [0.0, 600.0])) is None
    assert s.validate_step(step([OK, OK], [0.0, 600.5])) is not None
    assert s.validate_step(step([OK, OK], [0.0, float("inf")])) is not None


class LostLeader(FakeArm):
    def read_leader(self):
        self.n = getattr(self, "n", 0) + 1
        if self.n > 3:
            raise OSError("leader unplugged")
        return list(self.joints)


class W:
    def __init__(self): self.sent = []
    async def send(self, m): self.sent.append(json.loads(m))


async def test_a_leader_read_error_stops_teaching_with_a_plain_line():
    arm = LostLeader()
    s = srv.Service(arm, FakeCamera(), tick=0.001)
    w = W()
    await s.record_start(w)
    await asyncio.sleep(0.1)
    errs = [m for m in w.sent if m["type"] == "error"]
    assert errs and errs[0]["reason"] == "I lost the leader arm. Stop teaching and try again."
    assert w.sent[-1] == {"type": "status", "state": "stopped"}
    assert arm.held and not arm.teaching
    await s.record_stop(w)  # does not crash; teaching is already over
