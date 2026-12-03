"""Proof it worked: the after picture while teaching, and the drop-off check after a run. Reads only."""
import asyncio

import pytest
from websockets.asyncio.client import connect

import server as srv
from arm import FakeArm
from camera import FakeCamera
from marks import MarksStore
from test_server_fake import ask

DROP = {"x": 0.6, "y": 0.5, "w": 0.2, "h": 0.2}
START = {"x": 0.1, "y": 0.5, "w": 0.2, "h": 0.2}


@pytest.fixture
async def rig():
    s = srv.Service(FakeArm(), FakeCamera(), tick=0.001, marks=MarksStore(None))
    server = await srv.serve(s, 0)
    s.url = f"ws://127.0.0.1:{server.sockets[0].getsockname()[1]}"
    yield s
    server.close()
    await server.wait_closed()


async def teach(ws, rig):
    rig.arm.set_teach_script([[i * 2.0, 0, 0, 0, 0, 100.0] for i in range(20)])
    await ask(ws, {"type": "record_start"}, {"status"})
    await asyncio.sleep(0.05)
    return await ask(ws, {"type": "record_stop"}, {"recorded", "error"})


async def test_teaching_with_a_drop_spot_saves_an_after_picture(rig):
    rig.marks.set({"start": START, "drop": DROP}, None)
    rig.camera.drop_has_cup = True
    async with connect(rig.url) as ws:
        m = await teach(ws, rig)
    assert m["type"] == "recorded" and m["after"]["w"] == 8 and m["after"]["data"]


async def test_teaching_without_a_drop_spot_has_no_after(rig):
    async with connect(rig.url) as ws:
        m = await teach(ws, rig)
    assert m["type"] == "recorded" and "after" not in m


async def proof(rig, after):
    async with connect(rig.url) as ws:
        return await ask(ws, {"type": "proof", "after": after}, {"proof_result", "error"})


async def test_proof_passes_when_the_drop_spot_looks_the_same(rig):
    rig.marks.set({"drop": DROP}, None)
    rig.camera.drop_has_cup = True
    after = rig.camera.snapshot("drop").to_json()
    m = await proof(rig, after)
    assert m == {"type": "proof_result", "skipped": False, "ok": True}


async def test_proof_fails_when_it_does_not(rig):
    rig.marks.set({"drop": DROP}, None)
    rig.camera.drop_has_cup = True
    after = rig.camera.snapshot("drop").to_json()
    rig.camera.drop_has_cup = False
    m = await proof(rig, after)
    assert m["ok"] is False and m["reason"] == "The drop-off spot doesn't look right."


async def test_no_drop_spot_or_no_after_says_nothing(rig):
    after = rig.camera.snapshot("drop").to_json()
    assert (await proof(rig, after))["skipped"] is True      # no drop-off spot set
    rig.marks.set({"drop": DROP}, None)
    assert (await proof(rig, None))["skipped"] is True        # an old job with no after picture


async def test_camera_gone_is_reported_as_unseen_not_as_failure_of_the_job(rig):
    rig.marks.set({"drop": DROP}, None)
    after = rig.camera.snapshot("drop").to_json()
    rig.camera.available = False
    m = await proof(rig, after)
    assert m["ok"] is False and m["unseen"] is True and m["reason"] == "I can't see the camera."


async def test_proof_never_moves_the_arm(rig):
    rig.marks.set({"drop": DROP}, None)
    await proof(rig, rig.camera.snapshot("drop").to_json())
    assert rig.arm.commands == [] and not rig.arm.held
