"""The "Is the arm OK?" check. It only reads: no motion command, no hold."""
from __future__ import annotations

from arm import GRIPPER, JOINT_NAMES, ArmBase
from camera import CameraBase, CameraNotSetUp, CameraUnavailable, Frame
from checks import R_CAMERA, R_OBJECT, R_SETUP, mark_check
from marks import MarksStore

NEAR = 0.05  # within 5% of the range from a limit is "near"
JOINT_WORDS = {
    "shoulder_pan": "The shoulder turn", "shoulder_lift": "The shoulder", "elbow_flex": "The elbow",
    "wrist_flex": "The wrist", "wrist_roll": "The wrist turn", "gripper": "The gripper",
}


def joint_problems(pos: list[float], ranges: list[tuple[float, float]]) -> list[str]:
    out = []
    for i, (p, (lo, hi)) in enumerate(zip(pos, ranges)):
        name = JOINT_WORDS[JOINT_NAMES[i]]
        margin = (hi - lo) * NEAR
        if p < lo or p > hi:
            out.append(f"{name} is past its limit.")
        elif i != GRIPPER and (p < lo + margin or p > hi - margin):  # an open or closed gripper is normal
            out.append(f"{name} is near its limit.")
    return out


def ready_report(arm: ArmBase, camera: CameraBase, marks: MarksStore, jobs: list | None = None) -> dict:
    lines: list[str] = []
    problems: list[str] = []
    arm_problems: list[str] = []  # problems with the arm itself: they block every arm job

    def ok(t): lines.append(t)
    def bad(t): lines.append(t); problems.append(t)

    try:
        pos = arm.read_joints()
        ok("The arm answers.")
    except Exception:
        pos = None
        bad("I can't reach the arm.")
        arm_problems.append("I can't reach the arm.")
    if pos is not None:
        ranges = arm.joint_ranges()
        if not ranges:
            ok("I don't know this arm's joint limits.")
        else:
            found = joint_problems(pos, ranges)
            if found:
                for f in found:
                    bad(f)
                    if "past its limit" in f:
                        arm_problems.append(f)
            else:
                ok("Every joint is well inside its limits.")

    region = marks.region("start")
    cur: Frame | None = None
    try:
        cur = camera.snapshot("start", region)
        ok("The camera works.")
    except CameraNotSetUp:
        # the camera may be fine, but there is no start spot to look at
        ok("The start spot is not set. Set up the camera first.")
    except CameraUnavailable:
        bad(R_CAMERA)
    except Exception:
        bad(R_CAMERA)

    ref = marks.start_ref
    if cur is not None and ref is not None:
        try:
            r = mark_check(Frame.from_json(ref), cur)
        except Exception:
            r = None
        if r:
            bad("The cup isn't on its spot.")
        else:
            ok("The cup is on its spot.")
    elif cur is not None:
        ok("No start spot is set yet, so I did not look for the cup.")

    job_results = []
    for j in jobs if isinstance(jobs, list) else []:
        if not isinstance(j, dict) or not isinstance(j.get("id"), str):
            continue
        reason = None
        if arm_problems:
            reason = arm_problems[0]
        elif cur is None:
            reason = R_SETUP if marks.region("start") is None and j.get("mark") else R_CAMERA
        elif j.get("mark"):
            try:
                reason = mark_check(Frame.from_json(j["mark"]), cur)
            except Exception:
                reason = "I can't read what the cup should look like."
            if reason == R_OBJECT:
                reason = "The cup isn't on its spot."
        job_results.append({"id": j["id"], "ok": reason is None, **({"reason": reason} if reason else {})})

    summary = "Ready" if not problems else f"Not ready: {problems[0]}"
    return {"ok": not problems, "lines": lines, "summary": summary, "jobs": job_results}
