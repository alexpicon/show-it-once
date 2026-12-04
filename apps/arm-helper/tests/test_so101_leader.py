"""So101Arm with stub lerobot modules: no serial port, no real driver."""
import sys
import types

import pytest

from arm import JOINT_NAMES

POS = {f"{n}.pos": float(i) for i, n in enumerate(JOINT_NAMES)}
LEAD = {f"{n}.pos": 10.0 + i for i, n in enumerate(JOINT_NAMES)}


@pytest.fixture
def stub(monkeypatch):
    log = types.SimpleNamespace(sent=[], follower_cfg=None, leader_cfg=None, connected=[])

    class FCfg:
        def __init__(self, **kw):
            log.follower_cfg = kw

    class Follower:
        def __init__(self, cfg): pass
        def connect(self): log.connected.append("follower")
        def get_observation(self): return dict(POS)
        def send_action(self, a): log.sent.append(dict(a))

    class LCfg:
        def __init__(self, **kw):
            log.leader_cfg = kw

    class Leader:
        def __init__(self, cfg): pass
        def connect(self): log.connected.append("leader")
        def get_action(self): return dict(LEAD)

    def mod(name, **attrs):
        m = types.ModuleType(name)
        m.__dict__.update(attrs)
        monkeypatch.setitem(sys.modules, name, m)

    mod("lerobot")
    mod("lerobot.robots")
    mod("lerobot.robots.so_follower", SO101Follower=Follower, SO101FollowerConfig=FCfg)
    mod("lerobot.teleoperators")
    mod("lerobot.teleoperators.so_leader", SO101Leader=Leader, SO101LeaderConfig=LCfg)
    monkeypatch.setenv("ARM_PORT", "/dev/fake-follower")
    monkeypatch.setenv("LEADER_PORT", "/dev/fake-leader")
    return log


def test_opens_both_with_calibration_ids_and_no_max_relative_target(stub):
    import so101
    so101.So101Arm()
    assert stub.connected == ["follower", "leader"]
    assert stub.follower_cfg["id"] == "follower" and stub.leader_cfg["id"] == "leader"
    assert stub.leader_cfg["port"] == "/dev/fake-leader"
    assert "max_relative_target" not in stub.follower_cfg  # like arm.sh teleop: it adds a read before every send


def test_teaching_reads_leader_and_never_sends_to_the_follower_itself(stub):
    import so101
    arm = so101.So101Arm()
    assert arm.read_joints() == [float(i) for i in range(6)]  # the follower
    arm.begin_teach()
    assert arm.read_leader() == [10.0 + i for i in range(6)]
    assert arm.read_joints() == [float(i) for i in range(6)]  # still the follower
    assert stub.sent == []  # the service moves the follower, through its cap


def test_leader_port_required(stub, monkeypatch):
    import so101
    monkeypatch.delenv("LEADER_PORT")
    with pytest.raises(RuntimeError):
        so101.So101Arm()
