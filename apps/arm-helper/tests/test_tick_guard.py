import pytest

import server as srv


def test_real_arm_rejects_tick_below_002(monkeypatch):
    monkeypatch.setattr("sys.argv", ["server.py", "--tick", "0.001"])
    called = []
    monkeypatch.setattr(srv, "make_service", lambda *a, **k: called.append(1))
    with pytest.raises(SystemExit) as e:
        srv.main()
    assert "--tick below 0.02 is only for --fake." in str(e.value.code)
    assert not called


def test_check_mode_on_real_arm_also_rejects(monkeypatch):
    monkeypatch.setattr("sys.argv", ["server.py", "--check", "--tick", "0.005"])
    called = []
    monkeypatch.setattr(srv, "make_service", lambda *a, **k: called.append(1))
    with pytest.raises(SystemExit) as e:
        srv.main()
    assert "only for --fake" in str(e.value.code)
    assert not called


def test_fake_keeps_any_tick(monkeypatch):
    monkeypatch.setattr("sys.argv", ["server.py", "--fake", "--tick", "0.001"])
    seen = []
    monkeypatch.setattr(srv.asyncio, "run", lambda coro: (coro.close(), seen.append(1)))
    srv.main()
    assert seen


def test_real_arm_accepts_default_tick(monkeypatch):
    monkeypatch.setattr("sys.argv", ["server.py", "--tick", "0.02"])
    seen = []
    monkeypatch.setattr(srv.asyncio, "run", lambda coro: (coro.close(), seen.append(1)))
    srv.main()
    assert seen
