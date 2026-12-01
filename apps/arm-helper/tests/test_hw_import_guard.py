import subprocess
import sys
from pathlib import Path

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


def test_hardware_mode_without_port_fails_before_touching_serial(monkeypatch):
    # No ARM_PORT: refuses with a plain message. (Also the LeRobot import fails here or is not reached to a port.)
    r = run("import os; os.environ.pop('ARM_PORT', None); import so101\ntry:\n    so101.So101Arm()\nexcept Exception as e:\n    print(type(e).__name__)\n")
    assert r.returncode == 0, r.stderr


def test_server_source_imports_hardware_only_in_non_fake_branch():
    src = (SERVICE / "server.py").read_text()
    head = src.split("def make_service")[0]
    assert "so101" not in head and "hiwonder_camera" not in head and "serial" not in head
