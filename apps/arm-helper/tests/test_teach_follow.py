"""While teaching, the follower keeps up with a hand at 60 degrees/s (like LeRobot's teleoperate). FakeArm only."""
import asyncio

from websockets.asyncio.client import connect

from motion import JOINT_MAX_SPEED, TICK_S
from test_server_fake import ask

HAND = [[1.2 * i, -0.6 * i, 0.0, 0.0, 0.0, 100.0] for i in range(120)]  # 60 deg/s on one joint, 30 on another


async def test_after_the_ramp_the_follower_is_never_more_than_one_tick_cap_behind(rig):
    rig.arm.set_teach_script(HAND)
    async with connect(rig.url) as ws:
        await ask(ws, {"type": "record_start"}, {"status"})
        await asyncio.sleep(0.4)
        await ask(ws, {"type": "stop"}, {"status"})
    cmds = rig.arm.commands
    assert len(cmds) > 60
    for follower, leader in zip(cmds, HAND):
        assert max(abs(a - b) for a, b in zip(leader, follower)) <= JOINT_MAX_SPEED * TICK_S + 1e-9
