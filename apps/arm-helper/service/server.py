"""Arm helper service: localhost websocket, JSON in, JSON out.

  python service/server.py --fake [--port 8765]

--fake uses FakeArm and FakeCamera and imports no hardware driver.
The service enforces only the physical speed cap and instant halt. The skeleton owns the rest of safety.
"""
from __future__ import annotations

import argparse
import asyncio
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from arm import ArmBase, FakeArm, GRIPPER, GRIP_CLOSED, GRIP_OPEN, N_ARM  # noqa: E402
from camera import CameraBase, CameraUnavailable, FakeCamera  # noqa: E402
from checks import R_CAMERA, check_step_mark, grip_check  # noqa: E402
from cleanup import downsample, trim_end_sag  # noqa: E402
from motion import DEFAULT_SPEED, FIRST_MOVE_SPEED, fraction_to_speed, ramp_to_start  # noqa: E402

HOST = "127.0.0.1"
# Only pages served by our own dev server may open the socket. A browser always sends Origin, so other
# websites are refused. None = a client that is not a browser (tests, scripts on this machine).
ALLOWED_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"]
MAX_POINTS = 60
COMMANDS = {"record_start", "record_stop", "check", "run", "stop"}


def _is_pose(p: object, n: int) -> bool:
    return (
        isinstance(p, list)
        and len(p) >= n
        and all(isinstance(v, (int, float)) and not isinstance(v, bool) and v == v for v in p)
    )


class Service:
    def __init__(self, arm: ArmBase, camera: CameraBase, tick: float = 0.02):
        self.arm, self.camera, self.tick = arm, camera, tick
        self.state = "idle"
        self.task: asyncio.Task | None = None       # the running step
        self.sampler: asyncio.Task | None = None    # the recorder
        self.samples: list[list[float]] = []
        self.ws = None

    async def send(self, ws, **msg) -> None:
        try:
            await ws.send(json.dumps(msg))
        except Exception:
            pass

    async def _status(self, ws, state: str) -> None:
        self.state = state
        await self.send(ws, type="status", state=state)

    async def handler(self, ws) -> None:
        try:
            async for raw in ws:
                await self.dispatch(ws, raw)
        finally:
            await self.halt()  # a dropped connection never leaves a move running

    async def dispatch(self, ws, raw) -> None:
        try:
            msg = json.loads(raw)
        except (TypeError, ValueError):
            return await self.send(ws, type="error", reason="I couldn't read that message.")
        if not isinstance(msg, dict) or msg.get("type") not in COMMANDS:
            return await self.send(ws, type="error", reason="I don't know that command.")
        kind = msg["type"]
        if kind == "stop":
            await self.halt()
            return await self._status(ws, "stopped")
        if self.task and not self.task.done():
            return await self.send(ws, type="error", reason="I'm busy. Press STOP first.")
        if kind == "record_start":
            return await self.record_start(ws)
        if kind == "record_stop":
            return await self.record_stop(ws)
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
    async def halt(self) -> None:
        """Stop at once, in any state, and hold position."""
        self.arm.hold()
        for t in (self.task, self.sampler):
            if t and not t.done():
                t.cancel()
                try:
                    await t
                except BaseException:
                    pass
        self.task = self.sampler = None
        self.arm.end_teach()
        self.arm.hold()

    # ---- teach ------------------------------------------------------
    async def record_start(self, ws) -> None:
        if self.sampler and not self.sampler.done():
            return await self.send(ws, type="error", reason="I'm already recording.")
        self.samples = []
        self.arm.begin_teach()
        self.sampler = asyncio.create_task(self._sample())
        await self._status(ws, "recording")

    async def _sample(self) -> None:
        while True:
            self.samples.append(list(self.arm.read_joints()))
            await asyncio.sleep(self.tick)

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
        try:
            mark = self.camera.snapshot().to_json()
        except CameraUnavailable:
            return await self.send(ws, type="error", reason=R_CAMERA)
        path = [s[:N_ARM] for s in downsample(samples, MAX_POINTS)]
        steps = [{"id": "s1", "action": "move", "params": {"path": path}, "expect": {"mark": mark}}]
        g0, g1 = samples[0][GRIPPER], samples[-1][GRIPPER]
        if g1 < g0 - 10 and g1 < 50:
            steps.append({"id": "s2", "action": "grip", "params": {"close": True}, "expect": {}})
        await self.send(ws, type="recorded", steps=steps)

    # ---- check ------------------------------------------------------
    async def check(self, ws, step: dict) -> None:
        expect = step.get("expect")
        reason = check_step_mark(expect if isinstance(expect, dict) else {}, self.camera)
        if reason:
            await self.send(ws, type="check_result", ok=False, reason=reason)
        else:
            await self.send(ws, type="check_result", ok=True)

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
            return None
        if step["action"] == "grip":
            if params.get("close") is True or _is_pose([params.get("target")], 1):
                return None
            return "That grip step has no target."
        return "I don't know that kind of step."

    async def _go(self, target: list[float], speed: float) -> None:
        for p in ramp_to_start(self.arm.read_joints(), target, speed):
            self.arm.command_joints(p)
            await asyncio.sleep(self.tick)

    async def run_step(self, ws, step: dict) -> None:
        try:
            await self._status(ws, "running")
            params = step["params"]
            speed = fraction_to_speed(params["speed"]) if "speed" in params else DEFAULT_SPEED
            if step["action"] == "move":
                grip = self.arm.read_joints()[GRIPPER]
                for i, point in enumerate(params["path"]):
                    # first point is the start pose: ramp there slowly (FIRST_MOVE_SPEED), never jump
                    await self._go([float(v) for v in point[:N_ARM]] + [grip], FIRST_MOVE_SPEED if i == 0 else speed)
            else:
                cur = self.arm.read_joints()
                closing = params.get("close") is True
                goal = GRIP_CLOSED if closing else float(params["target"])
                await self._go(cur[:GRIPPER] + [goal], speed)
                if closing:
                    reason = grip_check(self.arm.read_joints()[GRIPPER])
                    if reason:
                        self.arm.hold()
                        await self.send(ws, type="check_result", ok=False, reason=reason)
                        return await self._status(ws, "stopped")
            await self.send(ws, type="done", stepId=step["id"])
            await self._status(ws, "idle")
        except asyncio.CancelledError:
            raise
        except Exception:
            self.arm.hold()
            await self.send(ws, type="error", reason="Something went wrong with the arm. I stopped.")
            await self._status(ws, "stopped")


def make_service(fake: bool, tick: float = 0.02) -> Service:
    if fake:
        return Service(FakeArm(), FakeCamera(), tick)
    from so101 import So101Arm  # noqa: E402 (hardware, lazy)
    from hiwonder_camera import HiwonderCamera  # noqa: E402

    return Service(So101Arm(), HiwonderCamera(), tick)


async def serve(service: Service, port: int):
    from websockets.asyncio.server import serve as ws_serve

    return await ws_serve(service.handler, HOST, port, origins=[*ALLOWED_ORIGINS, None])


async def main_async(args) -> None:
    service = make_service(args.fake, args.tick)
    server = await serve(service, args.port)
    print(f"arm service on ws://{HOST}:{args.port} ({'fake' if args.fake else 'hardware'})", flush=True)
    await server.serve_forever()


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--fake", action="store_true", help="simulated arm and camera, no serial port")
    ap.add_argument("--port", type=int, default=8765)
    ap.add_argument("--tick", type=float, default=0.02, help="seconds between motion increments")
    asyncio.run(main_async(ap.parse_args()))


if __name__ == "__main__":
    main()
