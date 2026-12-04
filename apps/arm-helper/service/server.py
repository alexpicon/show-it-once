"""Arm helper service: localhost websocket, JSON in, JSON out.

  python service/server.py --fake [--port 8765]

--fake uses FakeArm and FakeCamera and imports no hardware driver.
The service enforces only the physical speed cap and instant halt. The skeleton owns the rest of safety.
"""
from __future__ import annotations

import argparse
import asyncio
import json
import math
import os
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from arm import ArmBase, CalibrationMismatch, FakeArm, GRIPPER, GRIP_CLOSED, GRIP_OPEN, N_ARM  # noqa: E402
import base64  # noqa: E402
from camera import CameraBase, CameraNotSetUp, CameraUnavailable, FakeCamera, Frame, SlowFakeCamera  # noqa: E402
from checks import R_CAMERA, R_PROOF, R_SETUP, camera_reason, check_step_mark, grip_check, mark_check  # noqa: E402
from marks import MarksStore  # noqa: E402
from ready import ready_report  # noqa: E402
from cleanup import closing_ends, downsample, trim_end_sag  # noqa: E402
from motion import DEFAULT_SPEED, JOINT_MAX_SPEED, FIRST_MOVE_SPEED, MAX_STEP, SLOW_SPEED, TICK_S, clamp_delta, fraction_to_speed, ramp_to_start  # noqa: E402

HOST = "127.0.0.1"
# Only pages served by our own dev server may open the socket. A browser always sends Origin, so other
# websites are refused. None = a client that is not a browser (tests, scripts on this machine).
ALLOWED_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"]
MAX_POINTS = 60
MAX_TIME_S = 600.0  # a taught job may last at most ten minutes
R_LOST_LEADER = "I lost the leader arm. Stop teaching and try again."
COMMANDS = {"record_start", "record_stop", "check", "run", "stop", "ready", "picture", "marks", "proof", "set_slow"}
R_STOP_FAILED = "I couldn't confirm the arm stopped. Switch off the power."
R_NO_AFTER = "I saved the job, but I couldn't take the after picture."
R_NOTHING_MOVED = "Nothing moved. Move the leader arm through the job, then stop teaching."
SETTLE_EVERY, SETTLE_WITHIN, SETTLE_MAX = 0.05, 0.5, 0.3  # seconds, units, seconds: gripper settling before the grab check
MIN_MOVE = 1.0  # a joint (degrees) or the gripper (0-100) must travel at least this much, else nothing moved
TEACH_PERIOD = 1 / 60  # lerobot-teleoperate's default fps is 60
FIRST_CHASE_AFTER = 1.5  # seconds: after this the first move chases the leader at JOINT_MAX_SPEED (still clamp_delta)
FIRST_MOVE_DONE = 3.0  # degrees (gripper: units): the first move ends when every joint is this close to the leader
R_TEACHING = "I'm learning a job right now. Stop teaching first."
# ARM_MARKS_FILE lets tests point at a temporary file instead of the real, gitignored arm-marks.json
MARKS_FILE = Path(os.environ.get("ARM_MARKS_FILE") or Path(__file__).resolve().parent.parent / "arm-marks.json")


def _is_pose(p: object, n: int) -> bool:
    return (
        isinstance(p, list)
        and len(p) >= n
        and all(isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v) for v in p)
    )


class _Once(CameraBase):
    """A camera that hands back one picture (or error) already taken off the event loop."""

    def __init__(self, result):
        self.result = result

    def snapshot(self, spot: str = "start", region: dict | None = None) -> Frame:
        if isinstance(self.result, BaseException):
            raise self.result
        return self.result


class Service:
    def __init__(self, arm: ArmBase, camera: CameraBase, tick: float = 0.02, marks: MarksStore | None = None):
        self.arm, self.camera, self.tick = arm, camera, tick
        self.marks = marks or MarksStore(None)
        self.state = "idle"
        self.task: asyncio.Task | None = None       # the running step
        self.sampler: asyncio.Task | None = None    # the recorder
        self.samples: list[list[float]] = []
        self.start_mark: dict | None = None         # the start spot's picture from record_start
        self.start_error: Exception | None = None   # why that picture failed
        self.times: list[float] = []                # seconds from the start of teaching, one per sample
        self.ws = None
        self.pages: list = []                       # open page connections, oldest first
        self._cmds: set[asyncio.Task] = set()       # commands in flight; STOP cancels them
        self._order = asyncio.Lock()
        self.slow = False                           # off unless set_slow turns it on (the page has no Slow mode since step 23)

    async def send(self, ws, **msg) -> None:
        try:
            await ws.send(json.dumps(msg))
        except Exception:
            pass

    async def _status(self, ws, state: str) -> None:
        self.state = state
        await self.send(ws, type="status", state=state)

    async def handler(self, ws) -> None:
        for old in self.pages:  # a newer page takes over: tell the older ones, so they don't call it a lost arm
            await self.send(old, type="replaced")
        self.pages.append(ws)
        try:
            async for raw in ws:
                if self._is_stop(raw):
                    await self.dispatch(ws, raw)  # STOP never waits behind another command (a slow camera, say)
                elif self._is_busy_picture(raw):
                    t = asyncio.create_task(self.dispatch(ws, raw))  # a slow picture never holds up record_stop or the next command
                    self._cmds.add(t)
                    t.add_done_callback(self._cmds.discard)
                else:
                    t = asyncio.create_task(self._in_order(ws, raw))
                    self._cmds.add(t)
                    t.add_done_callback(self._cmds.discard)
        finally:
            if ws in self.pages:
                self.pages.remove(ws)
            if not await self.halt():  # a dropped connection never leaves a move running
                await self.send(ws, type="stop_failed", reason=R_STOP_FAILED)

    @staticmethod
    def _is_stop(raw) -> bool:
        try:
            m = json.loads(raw)
        except (TypeError, ValueError):
            return False
        return isinstance(m, dict) and m.get("type") == "stop"

    def _is_busy_picture(self, raw) -> bool:
        busy = bool(self.sampler and not self.sampler.done()) or bool(self.task and not self.task.done())
        try:
            m = json.loads(raw)
        except (TypeError, ValueError):
            return False
        return busy and isinstance(m, dict) and m.get("type") == "picture"

    async def _in_order(self, ws, raw) -> None:
        """Commands other than STOP run one after the other, in the order they arrived."""
        async with self._order:
            await self.dispatch(ws, raw)

    async def dispatch(self, ws, raw) -> None:
        try:
            msg = json.loads(raw)
        except (TypeError, ValueError):
            return await self.send(ws, type="error", reason="I couldn't read that message.")
        if not isinstance(msg, dict) or msg.get("type") not in COMMANDS:
            return await self.send(ws, type="error", reason="I don't know that command.")
        kind = msg["type"]
        if kind == "stop":
            held = await self.halt()
            if not held:
                await self.send(ws, type="stop_failed", reason=R_STOP_FAILED)
            return await self._status(ws, "stopped")
        if kind == "picture":  # only reads the newest camera frame in a thread: allowed while teaching or running
            return await self.picture(ws)
        if self.sampler and not self.sampler.done() and kind != "record_stop":
            return await self.send(ws, type="error", reason=R_TEACHING)
        if self.task and not self.task.done():
            return await self.send(ws, type="error", reason="I'm busy. Press STOP first.")
        if kind == "record_start":
            return await self.record_start(ws)
        if kind == "record_stop":
            return await self.record_stop(ws)
        if kind == "set_slow":
            if not isinstance(msg.get("on"), bool):
                return await self.send(ws, type="error", reason="Slow mode needs on or off.")
            self.slow = msg["on"]
            return await self.send(ws, type="slow", on=self.slow)
        if kind == "ready":
            return await self.send(ws, type="ready_result", **await self.ready(msg.get("jobs")))
        if kind == "picture":
            return await self.picture(ws)
        if kind == "marks":
            return await self.set_marks(ws, msg.get("set"))
        if kind == "proof":
            return await self.proof(ws, msg.get("after"))
        step = msg.get("step")
        if not isinstance(step, dict) or not isinstance(step.get("id"), str) or not isinstance(step.get("action"), str):
            return await self.send(ws, type="error", reason="That step is not valid.")
        if kind == "check":
            return await self.check(ws, step)
        err = self.validate_step(step)
        if err:
            return await self.send(ws, type="error", reason=err)
        self.task = asyncio.create_task(self.run_step(ws, step))

    # ---- stop -------------------------------------------------------
    def _hold(self) -> bool:
        """Hold position. False if the arm could not be told (the caller must say so, never stay silent)."""
        try:
            self.arm.hold()
            return True
        except Exception:
            return False

    async def halt(self) -> bool:
        """Stop at once, in any state, and hold position. Returns False if holding failed."""
        held = self._hold()
        for t in (self.task, self.sampler):
            if t and not t.done():
                t.cancel()
                try:
                    await t
                except BaseException:
                    pass
        self.task = self.sampler = None
        for t in list(self._cmds):
            if t is not asyncio.current_task() and not t.done():
                t.cancel()  # e.g. a record_stop still waiting on the camera: no late answer after STOP
        self.arm.end_teach()
        return self._hold() and held

    # ---- teach ------------------------------------------------------
    async def record_start(self, ws) -> None:
        if self.sampler and not self.sampler.done():
            return await self.send(ws, type="error", reason="I'm already recording.")
        self.samples, self.times = [], []
        # the start spot's picture is taken now, before anything moves: by the end of a pick-and-place the object has left it
        try:
            self.start_mark, self.start_error = (await self._camera(self.camera.snapshot, "start", self.marks.region("start"))).to_json(), None
        except Exception as e:
            self.start_mark, self.start_error = None, e  # record_stop says why, like before
        self.arm.begin_teach()
        self.sampler = asyncio.create_task(self._sample(ws))
        await self._status(ws, "recording")

    async def _sample(self, ws) -> None:
        # The recording is the leader. The follower copies it like lerobot-teleoperate: a ramped first move
        # to the leader's pose (FIRST_MOVE_SPEED, through clamp_delta, never a jump), then the leader's pose each tick.
        follower = list(self.arm.read_joints())
        t0 = last = time.monotonic()
        virtual = self.tick < TICK_S  # fast tests: each tick counts as TICK_S, like replay
        arrived, first_time = False, 0.0  # the first move: FIRST_MOVE_SPEED, then JOINT_MAX_SPEED after FIRST_CHASE_AFTER
        while True:
            now = time.monotonic()
            dt = TICK_S if virtual else min(now - last, 0.1)  # real time since the last tick, a stall never jumps
            last = now
            try:
                leader = list(self.arm.read_leader())
            except Exception:
                self._hold()
                self.arm.end_teach()
                await self.send(ws, type="error", reason=R_LOST_LEADER)
                await self._status(ws, "stopped")
                return
            self.samples.append(leader)
            self.times.append(time.monotonic() - t0)
            # like lerobot-teleoperate: after the first move the leader's pose goes straight to the follower
            speed = FIRST_MOVE_SPEED if first_time < FIRST_CHASE_AFTER else JOINT_MAX_SPEED  # catch up with a moving hand
            follower = leader if arrived else clamp_delta(follower, leader, speed * dt, dt)
            self.arm.follow(follower)
            first_time += dt
            # the first move ends only when close (3 degrees or units): the switch to the direct copy is never a jump
            if not arrived and (all(abs(a - b) <= FIRST_MOVE_DONE for a, b in zip(follower, leader))):
                arrived = True
            # teleoperate runs at 60 fps and waits out the rest of each period
            await asyncio.sleep(self.tick if virtual else max(0.0, TEACH_PERIOD - (time.monotonic() - now)))

    async def record_stop(self, ws) -> None:
        if not (self.sampler and not self.sampler.done()):
            return await self.send(ws, type="error", reason="I'm not recording.")
        self.sampler.cancel()
        try:
            await self.sampler
        except BaseException:
            pass
        self.sampler = None
        self.arm.end_teach()
        samples = trim_end_sag(self.samples)
        await self._status(ws, "idle")
        if len(samples) < 2:
            return await self.send(ws, type="error", reason="I didn't see the arm move.")
        if max(max(col) - min(col) for col in zip(*samples)) < MIN_MOVE:
            return await self.send(ws, type="error", reason=R_NOTHING_MOVED)
        if self.start_mark is None:
            return await self.send(ws, type="error", reason=camera_reason(self.start_error or CameraUnavailable()))
        mark = self.start_mark
        after, note = None, None
        if self.marks.box("drop"):
            try:
                after = (await self._camera(self.camera.snapshot, "drop", self.marks.box("drop"))).to_json()
            except Exception:
                note = R_NO_AFTER  # the job is kept: it just has no proof picture
        # all 6 values (5 joints and the gripper) and the taught time of each point (trim only cuts the end)
        rows = downsample([s + [t] for s, t in zip(samples, self.times)], MAX_POINTS)
        path, times = [r[:-1] for r in rows], [round(r[-1], 3) for r in rows]
        steps = [{"id": "s1", "action": "move", "params": {"path": path, "times": times}, "expect": {"mark": mark}}]
        extra = {"after": after} if after else {}
        if note:
            extra["note"] = note
        await self.send(ws, type="recorded", steps=steps, **extra)

    # ---- camera: every call runs in a thread, so teaching and STOP never wait on it -------
    async def _camera(self, fn, *args):
        return await asyncio.to_thread(fn, *args)

    async def _look(self, spot: str, region) -> CameraBase:
        try:
            return _Once(await self._camera(self.camera.snapshot, spot, region))
        except Exception as e:
            return _Once(e)

    # ---- check ------------------------------------------------------
    async def check(self, ws, step: dict) -> None:
        expect = step.get("expect")
        expect = expect if isinstance(expect, dict) else {}
        region = self.marks.region("start")
        cam = await self._look("start", region) if "mark" in expect else self.camera
        reason = check_step_mark(expect, cam, region)
        if reason:
            await self.send(ws, type="check_result", ok=False, reason=reason)
        else:
            await self.send(ws, type="check_result", ok=True)

    # ---- read-only helpers: none of these ever moves the arm --------
    async def ready(self, jobs=None) -> dict:
        cam = await self._look("start", self.marks.region("start"))
        return ready_report(self.arm, cam, self.marks, jobs)

    async def picture(self, ws) -> None:
        try:
            mime, w, h, data = await self._camera(self.camera.picture)
        except Exception as e:
            return await self.send(ws, type="picture_error", reason=camera_reason(e) if not isinstance(e, CameraNotSetUp) else R_CAMERA)
        await self.send(ws, type="picture", mime=mime, w=w, h=h, data=base64.b64encode(data).decode("ascii"))

    async def set_marks(self, ws, new) -> None:
        if new is not None:
            ref = None
            if isinstance(new, dict) and "start" in new:
                try:
                    ref = (await self._camera(self.camera.snapshot, "start", new["start"] if isinstance(new["start"], dict) else None)).to_json()
                except Exception as e:
                    return await self.send(ws, type="error", reason=camera_reason(e) if not isinstance(e, CameraNotSetUp) else R_CAMERA)
            err = self.marks.set(new, ref)
            if err:
                return await self.send(ws, type="error", reason=err)
        await self.send(ws, type="marks", start=self.marks.box("start"), drop=self.marks.box("drop"))

    async def proof(self, ws, after) -> None:
        """Look at the drop-off spot and compare it with the teach picture. Nothing to compare: say nothing."""
        if not self.marks.box("drop") or not after:
            return await self.send(ws, type="proof_result", skipped=True)
        try:
            ref = Frame.from_json(after)
            now = await self._camera(self.camera.snapshot, "drop", self.marks.box("drop"))
        except CameraUnavailable as e:
            return await self.send(ws, type="proof_result", skipped=False, ok=False, unseen=True, reason=camera_reason(e) if not isinstance(e, CameraNotSetUp) else R_CAMERA)
        except Exception:
            return await self.send(ws, type="proof_result", skipped=True)
        bad = mark_check(ref, now)
        await self.send(ws, type="proof_result", skipped=False, ok=bad is None, **({"reason": R_PROOF} if bad else {}))

    # ---- run --------------------------------------------------------
    def validate_step(self, step: dict) -> str | None:
        params = step.get("params")
        if not isinstance(params, dict):
            return "That step is not valid."
        # speed is a fraction (0..1] of the Python cap JOINT_MAX_SPEED; missing means DEFAULT_SPEED
        if "speed" in params and fraction_to_speed(params["speed"]) is None:
            return "That speed is not usable."
        if step["action"] == "move":
            path = params.get("path")
            if not isinstance(path, list) or not path or not all(_is_pose(p, N_ARM) for p in path):
                return "That move has no usable path."
            times = params.get("times")
            if times is not None and not (
                isinstance(times, list) and len(times) == len(path)
                and all(isinstance(t, (int, float)) and not isinstance(t, bool) and math.isfinite(t) and 0 <= t <= MAX_TIME_S for t in times)
                and all(b >= a for a, b in zip(times, times[1:]))
            ):
                return "That move has no usable path."
            return None
        if step["action"] == "grip":
            if params.get("close") is True or _is_pose([params.get("target")], 1):
                return None
            return "That grip step has no target."
        return "I don't know that kind of step."

    def _speed(self, speed: float) -> float:
        """The speed to use: never above SLOW_SPEED while Slow mode is on."""
        return min(speed, SLOW_SPEED) if self.slow else speed

    async def _go(self, target: list[float], speed: float, start: list[float] | None = None) -> None:
        speed = self._speed(speed)
        for p in ramp_to_start(self.arm.read_joints() if start is None else start, target, speed):
            self.arm.command_joints(p)
            await asyncio.sleep(self.tick)

    async def _run_timed(self, ws, step: dict, ends: set[int], grip: float, start: list[float]) -> bool:
        """Reach each point at its taught time (x3 in Slow mode), never faster than the caps. Time is the clock
        (time.monotonic), so slow reads and writes do not stretch the job: each tick aims at the pose for
        the time elapsed in this segment, through clamp_delta. A capped segment takes longer and the rest starts
        later. With a tick shorter than TICK_S (tests) each tick counts as TICK_S of time. False = stopped."""
        params, path, times = step["params"], step["params"]["path"], step["params"]["times"]
        scale = 3.0 if self.slow else 1.0
        cap = JOINT_MAX_SPEED if "speed" not in params else fraction_to_speed(params["speed"])
        max_step = self._speed(cap) * TICK_S
        poses = [[float(v) for v in p[:N_ARM]] + [min(GRIP_OPEN, max(GRIP_CLOSED, float(p[GRIPPER]))) if len(p) > GRIPPER else grip] for p in path]
        await self._go(poses[0], FIRST_MOVE_SPEED, start)  # the one read of the run is `start`; after this, commands only
        pos = list(poses[0])  # the ramp ends exactly there: the schedule rests on commanded positions
        virtual = self.tick < TICK_S
        t0, now = time.monotonic(), 0.0

        def clock(prev: float) -> float:
            return prev + TICK_S if virtual else time.monotonic() - t0

        for i in range(1, len(poses)):
            began, begin_pose = now, list(pos)
            span = (times[i] - times[i - 1]) * scale
            while True:
                tick_start = time.monotonic()
                now = clock(now)
                frac = 1.0 if span <= 0 else min(1.0, (now - began) / span)
                want = poses[i] if frac >= 1 else [a + (b - a) * frac for a, b in zip(begin_pose, poses[i])]
                pos = clamp_delta(pos, want, max_step)
                self.arm.command_joints(pos)
                if frac >= 1 and all(abs(a - b) <= 1e-9 for a, b in zip(pos, poses[i])):  # a pause takes its time too
                    break
                await asyncio.sleep(self.tick if virtual else max(0.0, self.tick - (time.monotonic() - tick_start)))
            if i in ends and await self._missed(ws, poses[i][GRIPPER]):
                return False
        return True

    async def _settle(self) -> None:
        """Wait until the gripper reading stops changing: two reads SETTLE_EVERY apart agree within SETTLE_WITHIN,
        or SETTLE_MAX at most. STOP cancels the task, so it cancels the wait too."""
        last = self.arm.read_joints()[GRIPPER]
        for _ in range(round(SETTLE_MAX / SETTLE_EVERY)):
            await asyncio.sleep(SETTLE_EVERY)
            now = self.arm.read_joints()[GRIPPER]
            if abs(now - last) <= SETTLE_WITHIN:
                return
            last = now

    async def _missed(self, ws, target: float = GRIP_CLOSED) -> bool:
        """After a closing move: if the fingers closed on nothing (the claw shut all the way), stop the job and say why. True = stopped."""
        await self._settle()
        reason = grip_check(self.arm.read_joints()[GRIPPER])
        if not reason:
            return False
        if not self._hold():
            await self.send(ws, type="stop_failed", reason=R_STOP_FAILED)
        await self.send(ws, type="check_result", ok=False, reason=reason)
        await self._status(ws, "stopped")
        return True

    async def run_step(self, ws, step: dict) -> None:
        try:
            await self._status(ws, "running")
            params = step["params"]
            speed = fraction_to_speed(params["speed"]) if "speed" in params else DEFAULT_SPEED
            if step["action"] == "move":
                path = params["path"]
                ends = set(closing_ends(path)) if all(len(p) > GRIPPER for p in path) else set()
                start = self.arm.read_joints()
                grip = start[GRIPPER]  # old 5-value paths hold the gripper as it is
                if isinstance(params.get("times"), list):
                    if not await self._run_timed(ws, step, ends, grip, start):
                        return
                else:
                    for i, point in enumerate(path):
                        g = min(GRIP_OPEN, max(GRIP_CLOSED, float(point[GRIPPER]))) if len(point) > GRIPPER else grip
                        # first point is the start pose: ramp there slowly (FIRST_MOVE_SPEED), never jump
                        await self._go([float(v) for v in point[:N_ARM]] + [g], FIRST_MOVE_SPEED if i == 0 else speed)
                        if i in ends and await self._missed(ws, g):
                            return
            else:
                cur = self.arm.read_joints()
                closing = params.get("close") is True
                goal = GRIP_CLOSED if closing else float(params["target"])
                await self._go(cur[:GRIPPER] + [goal], speed)
                if closing and await self._missed(ws):
                    return
            await self.send(ws, type="done", stepId=step["id"])
            await self._status(ws, "idle")
        except asyncio.CancelledError:
            raise
        except Exception:
            if not self._hold():
                await self.send(ws, type="stop_failed", reason=R_STOP_FAILED)
            await self.send(ws, type="error", reason="Something went wrong with the arm. I stopped.")
            await self._status(ws, "stopped")


def make_service(fake: bool, tick: float = 0.02, leader: bool = True, marks_path=None, check: bool = False, slow_camera: float = 0.0, camera_fails: tuple[float, float] = (0.0, 0.0)) -> Service:
    marks = MarksStore(marks_path)
    if fake:
        arm = FakeArm()
        cam = SlowFakeCamera(slow_camera, *camera_fails, arm) if slow_camera else FakeCamera()
        return Service(arm, cam, tick, marks)
    from so101 import So101Arm  # noqa: E402 (hardware, lazy)
    from hiwonder_camera import HiwonderCamera  # noqa: E402

    return Service(So101Arm(leader=leader, check=check), HiwonderCamera(), tick, marks)


async def serve(service: Service, port: int):
    from websockets.asyncio.server import serve as ws_serve

    return await ws_serve(service.handler, HOST, port, origins=[*ALLOWED_ORIGINS, None])


def run_check(args) -> int:
    """`--check`: is the arm OK? Reads only. Prints plain lines, exit 0 only when Ready."""
    try:
        service = make_service(args.fake, args.tick, leader=False, marks_path=MARKS_FILE, check=True)
    except CalibrationMismatch as e:
        print(str(e))
        return 1
    except Exception as e:
        print("Not ready: I can't reach the arm. Check the cable and the port in arm.env.")
        print(f"Details: {str(e).strip() or type(e).__name__}")
        return 1
    report = ready_report(service.arm, service.camera, service.marks)
    for line in report["lines"]:
        print(line)
    print(report["summary"])
    return 0 if report["ok"] else 1


async def main_async(args) -> None:
    service = make_service(args.fake, args.tick, marks_path=MARKS_FILE, slow_camera=args.slow_camera, camera_fails=tuple(args.camera_fails))
    server = await serve(service, args.port)
    print(f"arm service on ws://{HOST}:{args.port} ({'fake' if args.fake else 'hardware'})", flush=True)
    try:
        await server.serve_forever()
    finally:
        service.camera.close()


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--fake", action="store_true", help="simulated arm and camera, no serial port")
    ap.add_argument("--port", type=int, default=8765)
    ap.add_argument("--tick", type=float, default=0.02, help="seconds between motion increments")
    ap.add_argument("--slow-camera", type=float, default=0.0, help="test only, with --fake: every camera call takes this many seconds")
    ap.add_argument("--camera-fails", type=float, nargs=2, default=[0.0, 0.0], metavar=("FROM", "UNTIL"), help="test only, with --slow-camera: camera calls fail in this window (seconds after the first call)")
    ap.add_argument("--check", action="store_true", help="is the arm OK? Reads only, never moves")
    args = ap.parse_args()
    if not args.fake and args.tick < TICK_S:
        sys.exit("--tick below 0.02 is only for --fake.")
    if args.slow_camera and not args.fake:
        sys.exit("--slow-camera is only for --fake.")
    if args.check:
        sys.exit(run_check(args))
    asyncio.run(main_async(args))


if __name__ == "__main__":
    main()
