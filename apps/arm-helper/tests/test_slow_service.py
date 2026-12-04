"""The service holds slow mode (default off, set by set_slow) and applies it to every motion."""
import json

from websockets.asyncio.client import connect

from motion import FIRST_MOVE_SPEED, SLOW_SPEED, TICK_S
from test_server_fake import ask

FAST = {"id": "s1", "action": "move", "params": {"path": [[6, 0, 0, 0, 0], [18, 0, 0, 0, 0]], "speed": 1.0}, "expect": {}}


def biggest_jump(cmds, prev=None):
    prev, worst = prev or [0.0] * 5 + [100.0], 0.0
    for c in cmds:
        worst = max(worst, max(abs(a - b) for a, b in zip(c[:5], prev[:5])))
        prev = c
    return worst


async def run_it(ws, step=FAST):
    await ws.send(json.dumps({"type": "run", "step": step}))
    while json.loads(await ws.recv()).get("type") != "done":
        pass


async def test_slow_is_off_by_default(rig):
    assert rig.slow is False


async def test_slow_on_caps_the_ramp_and_the_run(rig):
    rig.slow = True
    async with connect(rig.url) as ws:
        await run_it(ws)
    assert biggest_jump(rig.arm.commands) <= SLOW_SPEED * TICK_S + 1e-9
    assert SLOW_SPEED < FIRST_MOVE_SPEED


async def test_set_slow_off_lets_the_normal_speeds_through(rig):
    rig.slow = True
    async with connect(rig.url) as ws:
        m = await ask(ws, {"type": "set_slow", "on": False}, {"slow", "error"})
        assert m == {"type": "slow", "on": False}
        await run_it(ws)
    ramp = rig.arm.commands[:10]  # the first 4 degrees: the ramp, at the first-move speed
    assert SLOW_SPEED * TICK_S < biggest_jump(ramp) <= FIRST_MOVE_SPEED * TICK_S + 1e-9
    assert biggest_jump(rig.arm.commands) > FIRST_MOVE_SPEED * TICK_S  # the fast step runs at its own speed


async def test_slow_caps_a_fast_step_after_the_ramp(rig):
    rig.slow = True
    rig.arm.joints = [6.0, 0, 0, 0, 0, 100.0]
    async with connect(rig.url) as ws:
        await run_it(ws)
    assert len(rig.arm.commands) > 10
    assert biggest_jump(rig.arm.commands, [6.0, 0, 0, 0, 0, 100.0]) <= SLOW_SPEED * TICK_S + 1e-9


async def test_bad_set_slow_is_refused(rig):
    async with connect(rig.url) as ws:
        m = await ask(ws, {"type": "set_slow", "on": "yes"}, {"slow", "error"})
        assert m["type"] == "error" and rig.slow is False


async def test_stop_works_in_a_slow_run(rig):
    import asyncio
    rig.slow = True
    slow_long = {"id": "s1", "action": "move", "params": {"path": [[90.0, 0, 0, 0, 0]]}, "expect": {}}
    async with connect(rig.url) as ws:
        await ws.send(json.dumps({"type": "run", "step": slow_long}))
        await ask(ws, {"type": "ready"}, {"error", "ready_result"})  # refused: the run is busy (or fine); either way the run is going
        await asyncio.sleep(0.05)
        await ws.send(json.dumps({"type": "stop"}))
        while json.loads(await ws.recv()).get("state") != "stopped":
            pass
        assert rig.arm.held and rig.arm.joints[0] < 90
