"""--check connects without calibrating, and stops with a plain message if the calibration doesn't match."""
import sys
import types

import pytest

from arm import JOINT_NAMES

POS = {f"{n}.pos": 0.0 for n in JOINT_NAMES}
MSG = "The arm's calibration doesn't match this Mac. Run ~/hiwonder-lerobot/arm.sh follower with someone holding the arm."


@pytest.fixture
def stub(monkeypatch):
    log = types.SimpleNamespace(connect_args=[], calibrated=True, calibrate_calls=0, sent=[])

    class Cfg:
        def __init__(self, **kw): pass

    class Follower:
        def __init__(self, cfg): pass
        def connect(self, calibrate=True):
            log.connect_args.append(calibrate)
            if calibrate and not log.calibrated:
                log.calibrate_calls += 1  # the real one would wait on input() here
        @property
        def is_calibrated(self): return log.calibrated
        def get_observation(self): return dict(POS)
        def send_action(self, a): log.sent.append(a)

    def mod(name, **attrs):
        m = types.ModuleType(name); m.__dict__.update(attrs); monkeypatch.setitem(sys.modules, name, m)

    mod("lerobot"); mod("lerobot.robots"); mod("lerobot.teleoperators")
    mod("lerobot.robots.so_follower", SO101Follower=Follower, SO101FollowerConfig=Cfg)
    mod("lerobot.teleoperators.so_leader", SO101Leader=object, SO101LeaderConfig=Cfg)
    monkeypatch.setenv("ARM_PORT", "/dev/fake-follower")
    return log


def test_check_mode_connects_without_calibrating(stub):
    import so101
    so101.So101Arm(leader=False, check=True)
    assert stub.connect_args == [False]
    assert stub.calibrate_calls == 0


def test_check_mode_stops_when_calibration_does_not_match(stub):
    import so101
    stub.calibrated = False
    with pytest.raises(so101.CalibrationMismatch) as e:
        so101.So101Arm(leader=False, check=True)
    assert str(e.value) == MSG
    assert stub.calibrate_calls == 0 and stub.sent == []


def test_normal_mode_still_connects_the_usual_way(stub, monkeypatch):
    import so101
    monkeypatch.setenv("LEADER_PORT", "/dev/fake-leader")
    class L:
        def __init__(self, cfg): pass
        def connect(self): pass
    sys.modules["lerobot.teleoperators.so_leader"].SO101Leader = L
    so101.So101Arm()
    assert stub.connect_args == [True]


def test_run_check_prints_the_mismatch_and_exits_1(monkeypatch, capsys):
    import argparse
    import server
    import so101

    def boom(*a, **k): raise so101.CalibrationMismatch(MSG)
    monkeypatch.setattr(server, "make_service", boom)
    assert server.run_check(argparse.Namespace(fake=False, tick=0.02)) == 1
    assert MSG in capsys.readouterr().out


def test_start_script_tells_the_truth_about_check():
    from pathlib import Path
    sh = (Path(__file__).resolve().parents[1] / "start-arm.sh").read_text()
    assert "Checking the arm. It may go loose for a second. It won't move on its own." in sh
