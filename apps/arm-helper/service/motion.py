"""Motion helpers. The caps are constants: no setter, nothing in a message or skill can raise them.

Units: joints 0..4 are in DEGREES. The gripper (joint 5) is 0-100 (0 closed, 100 open).
Speeds are per second. This Python cap is the real one: the TypeScript side only sends a 0..1 fraction of it.
"""
from __future__ import annotations

from typing import Iterator

# The caps below were set by Alex on 2026-12-03 after the first real run. Never raise them further without him saying so.
JOINT_MAX_SPEED = 120.0    # deg/s, hard cap for joints 0..4
GRIPPER_MAX_SPEED = 100.0  # gripper units/s (0-100 scale), hard cap for joint 5
ARM_MAX_SPEED = JOINT_MAX_SPEED  # older name, same value
FIRST_MOVE_SPEED = 20.0    # deg/s, the ramp from where the arm is to the start pose
DEFAULT_SPEED = 30.0       # deg/s, replay speed when a step has no speed
SLOW_SPEED = DEFAULT_SPEED / 3  # deg/s, the ceiling for every motion while Slow mode is on (below every other cap)
MAX_RELATIVE_TARGET_DEG = 4.0       # deg per send, set on the follower config (joints 0..4)  # no longer set on the follower (step 23, like arm.sh teleop)
MAX_RELATIVE_TARGET_GRIPPER = 8.0   # gripper units (0-100) per send
TICK_S = 0.02              # seconds per increment
MAX_STEP = JOINT_MAX_SPEED * TICK_S  # largest change of any joint (degrees) in one tick
GRIPPER_INDEX = 5


def clamp_speed(requested: object) -> float:
    """Speed to use per second, never above JOINT_MAX_SPEED. Bad input gives 0 (not usable)."""
    if isinstance(requested, bool) or not isinstance(requested, (int, float)) or requested != requested:
        return 0.0
    return min(JOINT_MAX_SPEED, max(0.0, float(requested)))


def fraction_to_speed(fraction: object) -> float | None:
    """A step's speed is a 0..1 fraction of JOINT_MAX_SPEED. Returns deg/s, or None if not usable.
    Missing speed is handled by the caller (DEFAULT_SPEED)."""
    if isinstance(fraction, bool) or not isinstance(fraction, (int, float)) or fraction != fraction:
        return None
    if not 0 < fraction <= 1:
        return None
    return float(fraction) * JOINT_MAX_SPEED


def _caps(n: int, step: float, dt: float = TICK_S) -> list[float]:
    """Per-joint step limit for a step of `dt` seconds: joints in degrees, the gripper on its own 0-100 cap.
    The speed caps are unchanged; dt is the real time the step covers (default one tick)."""
    out = []
    for i in range(n):
        cap = (GRIPPER_MAX_SPEED if i == GRIPPER_INDEX else JOINT_MAX_SPEED) * dt
        out.append(min(step, cap))
    return out


def clamp_delta(current: list[float], target: list[float], max_step: float = MAX_STEP, dt: float = TICK_S) -> list[float]:
    """One increment from current toward target. If any joint would go over its cap, the whole move is
    scaled by the same factor, so every joint arrives on the same tick on the straight line between the poses."""
    caps = _caps(len(current), max_step, dt)
    scale = 1.0
    for c, t, k in zip(current, target, caps):
        d = abs(t - c)
        if d > k + 1e-9:
            scale = min(scale, k / d)
    if scale >= 1.0:
        return list(target)
    return [c + (t - c) * scale for c, t in zip(current, target)]


def ramp_to_start(current: list[float], start: list[float], max_speed: float = FIRST_MOVE_SPEED) -> Iterator[list[float]]:
    """Yield small increments from current to start. The last one equals start. Never jumps."""
    step = clamp_speed(max_speed) * TICK_S
    pos = list(current)
    if step <= 0:
        return
    while any(abs(t - c) > 1e-9 for c, t in zip(pos, start)):
        pos = clamp_delta(pos, start, step)
        yield list(pos)
