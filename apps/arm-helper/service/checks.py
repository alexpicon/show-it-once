"""World checks with plain-language reasons."""
from __future__ import annotations

from camera import CameraBase, CameraCantOpen, CameraNotSetUp, CameraUnavailable, Frame

MARK_THRESHOLD = 25.0   # mean absolute difference (0..255) above which the object is "not there"
GRIP_CLOSED_VALUE = 0.0
GRIP_SHUT_TOLERANCE = 5.0   # a reading this close to fully shut means the claw closed on nothing

R_OBJECT = "The medicine bottle isn't on its spot."
R_CAMERA = "I can't see the camera."
R_MAC_HINT = "On a Mac, allow Camera for the Terminal app in System Settings, Privacy & Security, Camera."
R_SETUP = "I can't see the camera. Set up the camera first."
R_PROOF = "The drop-off spot doesn't look right."
R_MISSED = "I missed it."


def camera_reason(e: BaseException) -> str:
    """The plain sentence for a camera problem. A camera that would not open also gets the Mac permission hint."""
    if isinstance(e, CameraNotSetUp):
        return R_SETUP
    return f"{R_CAMERA} {R_MAC_HINT}" if isinstance(e, CameraCantOpen) else R_CAMERA


def mark_check(ref: Frame, frame: Frame, threshold: float = MARK_THRESHOLD) -> str | None:
    """None if the mark region matches the teach snapshot, else a plain reason."""
    if (ref.w, ref.h) != (frame.w, frame.h):
        return R_OBJECT
    diff = sum(abs(a - b) for a, b in zip(ref.data, frame.data)) / len(ref.data)
    return R_OBJECT if diff > threshold else None


def check_step_mark(expect: dict, camera: CameraBase, region: dict | None = None) -> str | None:
    """Camera check for a step. A step with no mark has nothing to look at."""
    if "mark" not in expect:
        return None
    try:
        ref = Frame.from_json(expect["mark"])
    except Exception:
        return "I can't read what the medicine bottle should look like."
    try:
        frame = camera.snapshot("start", region)
    except Exception as e:
        return camera_reason(e)
    return mark_check(ref, frame)


def grip_check(position: float) -> str | None:
    """None if something is between the fingers. Only a claw shut all the way is a miss, whatever the job commanded."""
    return R_MISSED if position <= GRIP_CLOSED_VALUE + GRIP_SHUT_TOLERANCE else None
