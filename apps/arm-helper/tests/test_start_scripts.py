"""The start scripts, run in a temp folder. Real mode only ever gets as far as its own checks: no port is opened."""
import os
import shutil
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]
REPO = HERE.parents[1]


def sandbox(tmp_path, env_text=None):
    shutil.copy(HERE / "start-arm.sh", tmp_path)
    shutil.copy(HERE / "find-ports.sh", tmp_path)
    (tmp_path / "service").mkdir()
    if env_text is not None:
        (tmp_path / "arm.env").write_text(env_text)
    return tmp_path


def run(d, *args, env=None):
    e = {**os.environ, **(env or {})}
    return subprocess.run(["bash", str(d / "start-arm.sh"), *args], capture_output=True, text=True, env=e, cwd=d)


def test_missing_env_file_says_so(tmp_path):
    r = run(sandbox(tmp_path))
    assert r.returncode == 1 and "I can't find arm.env" in r.stderr


def test_missing_python_and_ports_each_get_a_sentence(tmp_path):
    d = sandbox(tmp_path, "LEROBOT_PYTHON=/nope/python\nARM_PORT=/dev/cu.usbmodemNOPE\nLEADER_PORT=/dev/cu.usbmodemNOPE2\n")
    assert "LeRobot python" in run(d).stderr
    py = tmp_path / "py"; py.write_text("#!/bin/sh\necho RAN \"$@\"\n"); py.chmod(0o755)
    (d / "arm.env").write_text(f"LEROBOT_PYTHON={py}\nARM_PORT=/dev/cu.usbmodemNOPE\nLEADER_PORT=/dev/cu.usbmodemNOPE2\n")
    r = run(d)
    assert "follower port" in r.stderr and "RAN" not in r.stdout
    (d / "arm.env").write_text(f"LEROBOT_PYTHON={py}\nARM_PORT={py}\nLEADER_PORT=/dev/cu.usbmodemNOPE2\n")
    r = run(d)
    assert "leader port" in r.stderr and "RAN" not in r.stdout


def test_fake_starts_the_fake_service_with_no_env(tmp_path):
    d = sandbox(tmp_path)
    py = tmp_path / "py"; py.write_text("#!/bin/sh\necho RAN \"$@\"\n"); py.chmod(0o755)
    r = run(d, "--fake", "--check", env={"START_ARM_PYTHON": str(py)})
    assert r.returncode == 0 and "No hardware" in r.stdout and "server.py --fake --check" in r.stdout


def test_find_ports_lists_and_hints_without_opening():
    r = subprocess.run(["bash", str(HERE / "find-ports.sh")], capture_output=True, text=True)
    assert r.returncode == 0
    assert "Unplug one arm and run me again to tell them apart." in r.stdout or "I see no arm ports" in r.stdout
    assert "open(" not in (HERE / "find-ports.sh").read_text()


def test_real_env_is_ignored_and_example_is_not():
    for f, ignored in (("arm.env", True), ("arm-marks.json", True), ("arm.env.example", False)):
        r = subprocess.run(["git", "check-ignore", "-q", f"apps/arm-helper/{f}"], cwd=REPO)
        assert (r.returncode == 0) is ignored
    assert "FOLLOWER" in (HERE / "arm.env.example").read_text()
