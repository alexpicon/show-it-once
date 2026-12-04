"""While teaching, the first move to a far leader is capped (after it, the follower copies the leader). FakeArm only."""
import asyncio
import json

from websockets.asyncio.client import connect

from motion import FIRST_MOVE_SPEED, MAX_STEP, TICK_S
from test_server_fake import ask

FAR = [[90.0, -80.0, 70.0, 60.0, 50.0, 100.0]] * 400


async def test_far_leader_never_moves_follower_more_than_the_first_move_cap_during_the_first_move(rig):
    rig.arm.set_teach_script(FAR)
    async with connect(rig.url) as ws:
        await ask(ws, {"type": "record_start"}, {"status"})
        await asyncio.sleep(0.3)
        await ask(ws, {"type": "stop"}, {"status"})
    cmds = [[0.0] * 5 + [100.0]] + rig.arm.commands[:70]  # the first 1.4 s (70 ticks) run at FIRST_MOVE_SPEED, then the chase starts
    assert len(cmds) > 20
    for a, b in zip(cmds, cmds[1:]):
        assert max(abs(x - y) for x, y in zip(a, b)) <= FIRST_MOVE_SPEED * TICK_S + 1e-9


async def test_first_teach_move_ramps_at_first_move_speed(rig):
    rig.arm.set_teach_script(FAR)
    async with connect(rig.url) as ws:
        await ask(ws, {"type": "record_start"}, {"status"})
        await asyncio.sleep(0.2)
        await ask(ws, {"type": "stop"}, {"status"})
    cmds = [[0.0] * 5 + [100.0]] + rig.arm.commands
    first = max(abs(x - y) for x, y in zip(cmds[0], cmds[1]))
    assert first <= FIRST_MOVE_SPEED * TICK_S + 1e-9
    assert FIRST_MOVE_SPEED * TICK_S < MAX_STEP


async def test_the_recording_still_records_the_leader(rig):
    rig.arm.set_teach_script([[i * 3.0, 0, 0, 0, 0, 100.0] for i in range(30)])
    async with connect(rig.url) as ws:
        await ask(ws, {"type": "record_start"}, {"status"})
        await asyncio.sleep(0.15)
        m = await ask(ws, {"type": "record_stop"}, {"recorded", "error"})
    assert m["type"] == "recorded"
    path = m["steps"][0]["params"]["path"]
    assert path[-1][0] > 50  # the leader went far, though the follower was capped
