import asyncio

from websockets.asyncio.client import connect

from test_server_fake import ask


async def teach_and_carry(rig):
    """Teach a pick-and-place: the medicine bottle is on the start spot at record_start and gone at record_stop."""
    rig.arm.set_teach_script([[i * 2.0, 0.0, 0.0, 0.0, 0.0, 100.0] for i in range(40)])
    async with connect(rig.url) as ws:
        await ask(ws, {"type": "record_start"}, {"status"})
        rig.camera.move_object()
        await asyncio.sleep(0.1)
        return await ask(ws, {"type": "record_stop"}, {"recorded", "error"})


async def test_job_remembers_the_start_spot_with_the_object_on_it(rig):
    m = await teach_and_carry(rig)
    assert m["type"] == "recorded"
    step = m["steps"][0]
    async with connect(rig.url) as ws:
        rig.camera.put_object_back()
        assert (await ask(ws, {"type": "check", "step": step}, {"check_result"}))["ok"] is True
        rig.camera.move_object()
        assert (await ask(ws, {"type": "check", "step": step}, {"check_result"}))["ok"] is False


async def test_camera_failing_at_the_start_still_gives_the_camera_error(rig):
    rig.camera.available = False
    rig.arm.set_teach_script([[i * 2.0, 0.0, 0.0, 0.0, 0.0, 100.0] for i in range(40)])
    async with connect(rig.url) as ws:
        await ask(ws, {"type": "record_start"}, {"status"})
        rig.camera.available = True  # back by the end: the start picture is still missing
        await asyncio.sleep(0.1)
        m = await ask(ws, {"type": "record_stop"}, {"recorded", "error"})
    assert m == {"type": "error", "reason": "I can't see the camera."}
