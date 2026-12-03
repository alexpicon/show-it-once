"""Joint check: past a limit blocks, near a limit only warns, wrist_roll is a full-turn joint."""
from arm import FakeArm
from camera import FakeCamera
from marks import MarksStore
from ready import joint_problems, ready_report

# The calibration ranges: +-110.8, +-76.7, +-97.1, +-90, +-180, gripper 0-100
RANGES = [(-110.8, 110.8), (-76.7, 76.7), (-97.1, 97.1), (-90.0, 90.0), (-180.0, 180.0), (0.0, 100.0)]
FOLDED_REST = [0.0, -75.0, 95.0, 80.0, 0.0, 2.0]


class Arm(FakeArm):
    def __init__(self, pose):
        super().__init__(start=pose)
        self.ranges = RANGES


def test_the_folded_rest_pose_is_ready_with_at_most_a_warning():
    r = ready_report(Arm(FOLDED_REST), FakeCamera(), MarksStore(None))
    assert r["ok"] and r["summary"] == "Ready"
    assert any("near its limit" in l for l in r["lines"])  # warned, not blocked


def test_near_is_a_warning_with_a_five_percent_margin():
    past, near = joint_problems([0, 0, 0, 90 - 0.05 * 180 + 1, 0, 50], RANGES)
    assert past == [] and near == ["The wrist is near its limit."]
    past, near = joint_problems([0, 0, 0, 90 - 0.05 * 180 - 1, 0, 50], RANGES)
    assert past == [] and near == []


def test_wrist_roll_never_warns_near_its_limit_but_past_still_blocks():
    assert joint_problems([0, 0, 0, 0, 179, 50], RANGES) == ([], [])
    past, near = joint_problems([0, 0, 0, 0, 181, 50], RANGES)
    assert past == ["The wrist turn is past its limit."]


def test_past_the_limit_blocks():
    r = ready_report(Arm([0, 80.0, 0, 0, 0, 50]), FakeCamera(), MarksStore(None))
    assert not r["ok"] and r["summary"] == "Not ready: The shoulder is past its limit."
