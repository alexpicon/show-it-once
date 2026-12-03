import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "service"))


import pytest  # noqa: E402


@pytest.fixture
async def rig():
    """A fake-arm service on a free localhost port. No serial port, no lerobot."""
    import server as srv
    from arm import FakeArm
    from camera import FakeCamera
    from marks import MarksStore

    s = srv.Service(FakeArm(), FakeCamera(), tick=0.001, marks=MarksStore(None))
    server = await srv.serve(s, 0)
    s.url = f"ws://127.0.0.1:{server.sockets[0].getsockname()[1]}"
    yield s
    server.close()
    await server.wait_closed()
