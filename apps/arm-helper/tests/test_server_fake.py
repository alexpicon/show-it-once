import json
import subprocess
import sys
from pathlib import Path

import pytest
from websockets.asyncio.client import connect

import server as srv
from arm import FakeArm
from camera import FakeCamera

SERVICE = Path(__file__).resolve().parents[1] / "service"


@pytest.fixture
async def svc():
    arm, cam = FakeArm(), FakeCamera()
    s = srv.Service(arm, cam, tick=0.001)
    server = await srv.serve(s, 0)
    port = server.sockets[0].getsockname()[1]
    s.url, s.arm_, s.cam_, s.host = f"ws://127.0.0.1:{port}", arm, cam, server.sockets[0].getsockname()[0]
    yield s
    server.close()
    await server.wait_closed()


async def ask(ws, msg, until):
    await ws.send(json.dumps(msg) if not isinstance(msg, str) else msg)
    while True:
        m = json.loads(await ws.recv())
        if m["type"] in until:
            return m


async def test_listens_on_localhost_only(svc):
    assert svc.host == "127.0.0.1"


async def test_record_returns_skill_steps(svc):
    svc.arm_.set_teach_script(
        [[i * 4.0, i * 2.0, 0, 0, 0, 100.0] for i in range(15)]
        + [[56.0, 28.0, 0, 3.0 * k, 2.0 * k, 100.0] for k in range(1, 6)]  # sag
        + [[56.0, 28.0, 0, 15, 10, 100.0 - 20 * k] for k in range(1, 5)]    # then gripper closes
    )
    async with connect(svc.url) as ws:
        await ask(ws, {"type": "record_start"}, {"status"})
        import asyncio
        await asyncio.sleep(0.1)
        m = await ask(ws, {"type": "record_stop"}, {"recorded", "error"})
    assert m["type"] == "recorded"
    move = m["steps"][0]
    assert move["action"] == "move" and move["expect"]["mark"]["w"] == 8
    assert all(len(p) == 6 for p in move["params"]["path"])
    assert len(m["steps"]) == 1  # the gripper is in the path now: no separate grip step
    assert all(s["id"] and isinstance(s["params"], dict) and isinstance(s["expect"], dict) for s in m["steps"])


async def test_record_without_camera_fails_loudly(svc):
    svc.cam_.available = False
    svc.arm_.set_teach_script([[float(i)] * 6 for i in range(10)])
    import asyncio
    async with connect(svc.url) as ws:
        await ask(ws, {"type": "record_start"}, {"status"})
        await asyncio.sleep(0.05)
        m = await ask(ws, {"type": "record_stop"}, {"recorded", "error"})
    assert m == {"type": "error", "reason": "I can't see the camera."}


def move_step(svc, n=10):
    return {"id": "s1", "action": "move", "params": {"path": [[i * 2.0, 0, 0, 0, 0] for i in range(n)]},
            "expect": {"mark": svc.cam_.snapshot().to_json()}}


async def test_check_ok_then_object_moved(svc):
    step = move_step(svc)
    async with connect(svc.url) as ws:
        assert (await ask(ws, {"type": "check", "step": step}, {"check_result"}))["ok"] is True
        svc.cam_.move_object()
        m = await ask(ws, {"type": "check", "step": step}, {"check_result"})
    assert m == {"type": "check_result", "ok": False, "reason": "The medicine bottle isn't on its spot."}
    assert svc.arm_.commands == []  # a check never moves the arm


async def test_run_move_done_and_reaches_end(svc):
    async with connect(svc.url) as ws:
        m = await ask(ws, {"type": "run", "step": move_step(svc)}, {"done", "error"})
    assert m == {"type": "done", "stepId": "s1"}
    assert svc.arm_.read_joints()[:5] == [18.0, 0, 0, 0, 0]


async def test_run_never_exceeds_cap(svc):
    step = move_step(svc)
    step["params"]["speed"] = 1  # the largest allowed fraction of the cap
    async with connect(svc.url) as ws:
        await ask(ws, {"type": "run", "step": step}, {"done"})
    prev = [0, 0, 0, 0, 0, 100.0]
    for c in svc.arm_.commands:
        assert max(abs(a - b) for a, b in zip(c, prev)) <= 120.0 * 0.02 + 1e-9  # JOINT_MAX_SPEED
        prev = c


async def test_grip_closes_on_object_and_misses_air(svc):
    grip = {"id": "s2", "action": "grip", "params": {"close": True}, "expect": {}}
    async with connect(svc.url) as ws:
        assert (await ask(ws, {"type": "run", "step": grip}, {"done", "check_result"}))["type"] == "done"
        svc.arm_.miss_grip = True
        svc.arm_.command_joints([0, 0, 0, 0, 0, 100.0])
        m = await ask(ws, {"type": "run", "step": grip}, {"done", "check_result"})
    assert m == {"type": "check_result", "ok": False, "reason": "I missed it."}


@pytest.mark.parametrize("raw", [
    "not json", "[]", "42", '{"type":"dance"}', '{}', '{"type":"run"}', '{"type":"run","step":5}',
    '{"type":"run","step":{"id":"x","action":"move","params":{"path":"no"},"expect":{}}}',
    '{"type":"run","step":{"id":"x","action":"fly","params":{},"expect":{}}}',
    '{"type":"check","step":{}}',
    '{"type":"run","step":{"id":"x","action":"move","params":{"path":[[1,2,3,4,5]],"speed":0},"expect":{}}}',
    '{"type":"run","step":{"id":"x","action":"move","params":{"path":[[1,2,3,4,5]],"speed":1e9},"expect":{}}}',
])
async def test_malformed_answers_error_and_no_move(svc, raw):
    async with connect(svc.url) as ws:
        m = await ask(ws, raw, {"error"})
        assert m["reason"]
        assert (await ask(ws, {"type": "stop"}, {"status"}))["state"] == "stopped"  # still alive
    assert svc.arm_.commands == []


def test_fake_mode_imports_no_serial_or_hardware():
    code = (f"import sys; sys.path.insert(0, {str(SERVICE)!r}); import server; server.make_service(True); "
            "bad=[m for m in sys.modules if m.split('.')[0] in ('serial','lerobot','cv2','so101','hiwonder_camera')]; "
            "assert not bad, bad")
    subprocess.run([sys.executable, "-c", code], check=True)
