"""Teaching is teleoperate: after the first move, every tick sends the leader's pose as it is. FakeArm only."""
import asyncio

from websockets.asyncio.client import connect

from arm import FakeArm
from camera import FakeCamera
import server as srv
from test_server_fake import ask

LEAD = [[6.0, 0, 0, 0, 0, 100.0]] * 30 + [[6.0 + 40.0 * k, -30.0 * k, 0, 0, 0, 100.0] for k in range(1, 40)]  # then 2000 deg/s jumps


async def test_after_the_first_move_every_tick_sends_exactly_the_leader_pose(rig):
    rig.arm.set_teach_script(LEAD)
    async with connect(rig.url) as ws:
        await ask(ws, {"type": "record_start"}, {"status"})
        await asyncio.sleep(0.4)
        await ask(ws, {"type": "stop"}, {"status"})
    cmds = rig.arm.commands
    assert len(cmds) > 50
    for i in range(25, len(cmds)):  # the first move (6 deg at 20 deg/s = 15 ticks) is over
        assert cmds[i] == LEAD[min(i, len(LEAD) - 1)]


async def test_each_teaching_tick_reads_the_leader_once_and_nothing_else():
    class Counting(FakeArm):
        reads = 0
        def read_joints(self):
            Counting.reads += 1
            return super().read_joints()

    arm = Counting(start=[6.0, 0, 0, 0, 0, 100.0])
    arm.set_teach_script(LEAD)
    s = srv.Service(arm, FakeCamera(), tick=0.001)

    class W:
        async def send(self, m): pass

    await s.record_start(W())
    await asyncio.sleep(0.2)
    s.sampler.cancel()
    assert Counting.reads == 1  # the follower is read once, at the start


async def test_teaching_ticks_at_the_teleoperate_rate_of_60_per_second():
    arm = FakeArm()
    arm.set_teach_script([[1.0, 0, 0, 0, 0, 100.0]] * 10000)
    s = srv.Service(arm, FakeCamera(), tick=0.02)  # the real service tick

    class W:
        async def send(self, m): pass

    await s.record_start(W())
    await asyncio.sleep(1.0)
    s.sampler.cancel()
    assert srv.TEACH_PERIOD == 1 / 60
    assert 53 <= len(arm.commands) <= 65  # more than the old 50 per second, allowing for timer slack
