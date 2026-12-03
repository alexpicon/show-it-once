import asyncio

from websockets.asyncio.client import connect

from test_server_fake import ask

SAY = "Nothing moved. Move the leader arm through the job, then stop teaching."


async def teach(rig, script):
    rig.arm.set_teach_script(script)
    async with connect(rig.url) as ws:
        await ask(ws, {"type": "record_start"}, {"status"})
        await asyncio.sleep(0.1)
        return await ask(ws, {"type": "record_stop"}, {"recorded", "error"})


async def test_a_still_leader_is_refused(rig):
    m = await teach(rig, [[0.0, 0.0, 0.0, 0.0, 0.0, 100.0]] * 40)
    assert m == {"type": "error", "reason": SAY}


async def test_tiny_jitter_counts_as_nothing_moved(rig):
    m = await teach(rig, [[0.1 * (i % 2), 0.0, 0.0, 0.0, 0.0, 100.0] for i in range(40)])
    assert m["type"] == "error" and m["reason"] == SAY


async def test_a_real_move_is_saved(rig):
    m = await teach(rig, [[i * 2.0, 0.0, 0.0, 0.0, 0.0, 100.0] for i in range(40)])
    assert m["type"] == "recorded"


async def test_only_the_gripper_moving_is_a_job(rig):
    m = await teach(rig, [[0.0, 0.0, 0.0, 0.0, 0.0, 100.0 - i * 2.0] for i in range(40)])
    assert m["type"] == "recorded"
