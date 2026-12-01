"""Contract: every arm step in the shipped skills is one the real service accepts."""
import json
from pathlib import Path

import pytest

import server as srv
from arm import FakeArm
from camera import FakeCamera

WEB = Path(__file__).resolve().parents[3] / "web" / "src"
SERVICE_ACTIONS = {"move", "grip"}


def _steps():
    out = []
    for f in sorted((WEB / "skills").glob("arm-*.json")):
        d = json.loads(f.read_text())
        if "steps" in d and d.get("kind") == "arm":
            out += [(f"{f.name}:{s['id']}", s) for s in d["steps"]]
    return out


def test_found_shipped_arm_steps():
    assert len(_steps()) >= 9


@pytest.mark.parametrize("name,step", _steps())
def test_shipped_arm_step_passes_validate_step(name, step):
    svc = srv.Service(FakeArm(), FakeCamera(), tick=0.001)
    assert step["action"] in SERVICE_ACTIONS
    assert svc.validate_step(step) is None


def test_mixed_job_arm_step_passes_validate_step():
    """The arm step inside CALL_FOR_HELP is the one in arm-call-button.json it reuses (s2)."""
    src = (WEB / "mixed.ts").read_text()
    assert "'press'" not in src
    call = json.loads((WEB / "skills" / "arm-call-button.json").read_text())
    s2 = next(s for s in call["steps"] if s["id"] == "s2")
    assert srv.Service(FakeArm(), FakeCamera(), tick=0.001).validate_step(s2) is None
    assert "callButton.steps.find" in src
