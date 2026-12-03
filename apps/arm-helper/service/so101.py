"""SO-101 follower and leader through LeRobot. Hardware only: tests never import or run this.

LeRobot is imported inside __init__ so that merely importing this module is harmless,
and server.py only imports it when --fake is absent.
Ports and calibration come from env vars (no secrets here):
  ARM_PORT (follower), ARM_ID (default "follower"), LEADER_PORT (leader), LEADER_ID (default "leader").
The ids match the calibration done with ~/hiwonder-lerobot/arm.sh.
"""
from __future__ import annotations

import os

from arm import JOINT_NAMES, ArmBase, CalibrationMismatch  # noqa: F401 (re-exported)
from motion import MAX_RELATIVE_TARGET_DEG, MAX_RELATIVE_TARGET_GRIPPER


class So101Arm(ArmBase):
    def __init__(self, leader: bool = True, check: bool = False) -> None:
        from lerobot.robots.so_follower import SO101Follower, SO101FollowerConfig  # lazy: opens serial
        from lerobot.teleoperators.so_leader import SO101Leader, SO101LeaderConfig

        port = os.environ.get("ARM_PORT")
        leader_port = os.environ.get("LEADER_PORT")
        if not port:
            raise RuntimeError("Set ARM_PORT to the follower's serial port, or use --fake.")
        if leader and not leader_port:
            raise RuntimeError("Set LEADER_PORT to the leader's serial port, or use --fake.")
        # Per send, the follower may move at most 4 degrees (joints) or 8 units (gripper, 0-100).
        caps = {n: (MAX_RELATIVE_TARGET_GRIPPER if n == "gripper" else MAX_RELATIVE_TARGET_DEG) for n in JOINT_NAMES}
        cfg = SO101FollowerConfig(port=port, id=os.environ.get("ARM_ID", "follower"), max_relative_target=caps)
        self._robot = SO101Follower(cfg)
        self._leader = SO101Leader(SO101LeaderConfig(port=leader_port, id=os.environ.get("LEADER_ID", "leader"))) if leader else None
        self._teaching = False
        if check:
            # `--check` must stay hands-off: connect() would otherwise wait on input() and write calibration.
            self._robot.connect(calibrate=False)
            if not self._robot.is_calibrated:
                raise CalibrationMismatch(
                    "The arm's calibration doesn't match this Mac. Run ~/hiwonder-lerobot/arm.sh follower with someone holding the arm."
                )
        else:
            self._robot.connect()
        if self._leader:
            self._leader.connect()

    def joint_ranges(self):
        """Calibrated range in degrees: the body joints span (range_max - range_min) ticks of 4096 per turn, centred on 0."""
        try:
            cal = self._robot.bus.calibration
            out = []
            for n in JOINT_NAMES:
                if n == "gripper":
                    out.append((0.0, 100.0))
                else:
                    half = (cal[n].range_max - cal[n].range_min) / 2 * 360 / 4095
                    out.append((-half, half))
            return out
        except Exception:
            return None

    def begin_teach(self) -> None:
        self._teaching = True

    def end_teach(self) -> None:
        self._teaching = False

    def read_leader(self) -> list[float]:
        """The leader is what the caregiver moves. The follower is NOT sent anything here: the service
        moves it through the same per-tick cap as a run (follow)."""
        action = self._leader.get_action()
        return [float(action[f"{n}.pos"]) for n in JOINT_NAMES]

    def read_joints(self) -> list[float]:
        obs = self._robot.get_observation()
        return [float(obs[f"{n}.pos"]) for n in JOINT_NAMES]

    def command_joints(self, target: list[float]) -> None:
        self._robot.send_action({f"{n}.pos": float(v) for n, v in zip(JOINT_NAMES, target)})

    def hold(self) -> None:
        # Re-send the follower's current position so the arm stays where it is.
        # Errors are NOT swallowed: the service must know that STOP could not be confirmed.
        obs = self._robot.get_observation()
        self._robot.send_action({f"{n}.pos": float(obs[f"{n}.pos"]) for n in JOINT_NAMES})
