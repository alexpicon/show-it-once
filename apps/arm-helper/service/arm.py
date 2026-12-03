"""Arm interface. FakeArm needs no hardware. So101Arm lives in so101.py (lazy import)."""
from __future__ import annotations

JOINT_NAMES = ["shoulder_pan", "shoulder_lift", "elbow_flex", "wrist_flex", "wrist_roll", "gripper"]
N_ARM = 5          # joints 0..4 move the arm, joint 5 is the gripper
WRIST = (3, 4)     # wrist_flex, wrist_roll
GRIPPER = 5
GRIP_OPEN = 100.0
GRIP_CLOSED = 0.0  # fully closed: nothing between the fingers


class CalibrationMismatch(Exception):
    """The motors' stored calibration differs from this Mac's calibration file. Its text is said out loud."""


class ArmBase:
    def read_joints(self) -> list[float]:
        raise NotImplementedError

    def command_joints(self, target: list[float]) -> None:
        raise NotImplementedError

    def hold(self) -> None:
        """Stay where you are now."""
        raise NotImplementedError

    def joint_ranges(self) -> list[tuple[float, float]] | None:
        """(low, high) per joint from the calibration, or None if unknown."""
        return None

    def read_leader(self) -> list[float]:
        """Where the caregiver's leader arm is. Only meaningful while teaching. Default: the arm itself."""
        return self.read_joints()

    def follow(self, target: list[float]) -> None:
        """Move the follower toward `target` while teaching. The service has already capped the step."""
        self.command_joints(target)

    def begin_teach(self) -> None:
        """Leader arm is about to be moved by the caregiver (default: nothing to do)."""

    def end_teach(self) -> None:
        pass


class FakeArm(ArmBase):
    """Simulated arm. Deterministic. Opens no serial port."""

    def __init__(self, start: list[float] | None = None, miss_grip: bool = False, object_width: float = 30.0):
        self.joints = list(start) if start else [0.0, 0.0, 0.0, 0.0, 0.0, GRIP_OPEN]
        self.miss_grip = miss_grip
        self.object_width = object_width
        self.ranges = [(-100.0, 100.0)] * N_ARM + [(0.0, 100.0)]
        self.held = False
        self.commands: list[list[float]] = []
        self._script: list[list[float]] = []
        self._i = 0
        self.teaching = False

    def joint_ranges(self):
        return list(self.ranges)

    def set_teach_script(self, samples: list[list[float]]) -> None:
        """What the caregiver will do with the leader arm."""
        self._script = [list(s) for s in samples]
        self._i = 0

    def begin_teach(self) -> None:
        self.teaching = True
        self._i = 0

    def end_teach(self) -> None:
        self.teaching = False

    def read_leader(self) -> list[float]:
        """The scripted leader pose, one sample per call. The follower (self.joints) is not touched."""
        if not self._script:
            return list(self.joints)
        p = list(self._script[min(self._i, len(self._script) - 1)])
        self._i += 1
        return p

    def read_joints(self) -> list[float]:
        return list(self.joints)

    def command_joints(self, target: list[float]) -> None:
        if len(target) != len(JOINT_NAMES):
            raise ValueError("A pose needs 6 joint values.")
        self.held = False
        t = list(target)
        if t[GRIPPER] < self.object_width and not self.miss_grip:
            t[GRIPPER] = self.object_width  # the fingers stop on the object
        self.joints = t
        self.commands.append(list(t))

    def hold(self) -> None:
        self.held = True
