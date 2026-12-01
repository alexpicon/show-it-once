import pytest
from websockets.asyncio.client import connect
from websockets.exceptions import InvalidStatus

import server as srv
from arm import FakeArm
from camera import FakeCamera


@pytest.fixture
async def url():
    server = await srv.serve(srv.Service(FakeArm(), FakeCamera(), tick=0.001), 0)
    yield f"ws://127.0.0.1:{server.sockets[0].getsockname()[1]}"
    server.close()
    await server.wait_closed()


@pytest.mark.parametrize("origin", ["http://localhost:5173", "http://127.0.0.1:5173"])
async def test_dev_origins_accepted(url, origin):
    async with connect(url, origin=origin) as ws:
        await ws.send('{"type":"stop"}')
        assert "stopped" in await ws.recv()


@pytest.mark.parametrize("origin", ["https://evil.example", "http://localhost:5174", "http://localhost", "null"])
async def test_other_websites_refused(url, origin):
    with pytest.raises(InvalidStatus) as e:
        async with connect(url, origin=origin):
            pass
    assert e.value.response.status_code == 403
