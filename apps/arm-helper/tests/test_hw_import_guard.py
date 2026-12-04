import subprocess
import sys
from pathlib import Path

import pytest

SERVICE = Path(__file__).resolve().parents[1] / "service"
HW = ("serial", "lerobot", "cv2", "so101", "hiwonder_camera")


def run(code: str) -> subprocess.CompletedProcess:
    return subprocess.run([sys.executable, "-c", f"import sys; sys.path.insert(0, {str(SERVICE)!r}); " + code],
                          capture_output=True, text=True)


def test_fake_mode_never_imports_hardware():
    r = run(f"import server; server.make_service(True); bad=[m for m in sys.modules if m.split('.')[0] in {HW!r}]; assert not bad, bad")
    assert r.returncode == 0, r.stderr


def test_hardware_modules_import_without_driver_or_port():
    # importing is harmless: no driver is loaded and nothing is opened until the class is constructed
    r = run(f"import so101, hiwonder_camera; bad=[m for m in sys.modules if m.split('.')[0] in ('serial','lerobot','cv2')]; assert not bad, bad")
    assert r.returncode == 0, r.stderr


def test_hardware_mode_without_port_fails_before_touching_serial():
    # Fake path: a stub `lerobot` goes into sys.modules first, so the real one is never imported.
    # If the real lerobot is importable here (LeRobot python), skip instead of risking it.
    r = run("import importlib.util as u; sys.exit(77 if u.find_spec('lerobot') else 0)")
    if r.returncode == 77:
        pytest.skip("lerobot is importable here: not importing it from a test")
    stub = (
        "import types, os\n"
        "for n in ('lerobot','lerobot.robots','lerobot.robots.so_follower','lerobot.teleoperators','lerobot.teleoperators.so_leader'):\n"
        "    m = types.ModuleType(n); m.__path__ = []; sys.modules[n] = m\n"
        "for n, attrs in (('lerobot.robots.so_follower', ('SO101Follower','SO101FollowerConfig')), ('lerobot.teleoperators.so_leader', ('SO101Leader','SO101LeaderConfig'))):\n"
        "    for a in attrs: setattr(sys.modules[n], a, lambda *a, **k: (_ for _ in ()).throw(AssertionError('serial opened')))\n"
        "os.environ.pop('ARM_PORT', None); import so101\n"
        "try:\n    so101.So101Arm()\nexcept RuntimeError as e:\n    print('refused:', e)\nelse:\n    raise SystemExit('no refusal')\n"
        "assert getattr(sys.modules['lerobot'], '__file__', None) is None, 'real lerobot imported'\n"
    )
    r = run(stub)
    assert r.returncode == 0, r.stderr
    assert "ARM_PORT" in r.stdout


def test_server_source_imports_hardware_only_in_non_fake_branch():
    src = (SERVICE / "server.py").read_text()
    head = src.split("def make_service")[0]
    assert "so101" not in head and "hiwonder_camera" not in head and "serial" not in head
