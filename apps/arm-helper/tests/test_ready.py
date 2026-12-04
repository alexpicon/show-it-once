"""The "Is the arm OK?" check. It reads only: a spy arm fails the test on any command or hold."""
import json
import os
import subprocess
import sys
from pathlib import Path

import pytest

import server as srv
from arm import FakeArm
from camera import FakeCamera
from marks import MarksStore
from ready import ready_report
from test_server_fake import ask, svc  # noqa: F401  (fixture)

from websockets.asyncio.client import connect

SERVICE = Path(__file__).resolve().parents[1] / "service"


class SpyArm(FakeArm):
    def command_joints(self, target):
        raise AssertionError("ready must never move the arm")

    def hold(self):
        raise AssertionError("ready must never send hold either")


def test_ready_when_all_fine():
    r = ready_report(SpyArm(), FakeCamera(), MarksStore(None))
    assert r["ok"] and r["summary"] == "Ready" and "The arm answers." in r["lines"]


def test_near_warns_and_past_limits_block_in_plain_words():
    arm = SpyArm(start=[0, 0, 0, 98, 0, 50])
    r = ready_report(arm, FakeCamera(), MarksStore(None))
    assert r["ok"] and r["summary"] == "Ready" and "Heads up: The wrist is near its limit." in r["lines"]
    r = ready_report(SpyArm(start=[0, 120, 0, 0, 0, 50]), FakeCamera(), MarksStore(None))
    assert "The shoulder is past its limit." in r["lines"]


def test_open_or_closed_gripper_is_not_a_problem():
    assert ready_report(SpyArm(start=[0, 0, 0, 0, 0, 100]), FakeCamera(), MarksStore(None))["ok"]


def test_camera_missing_is_the_first_problem_after_joints():
    r = ready_report(SpyArm(), FakeCamera(available=False), MarksStore(None))
    assert r["summary"] == "Not ready: I can't see the camera."


def test_not_set_up_is_said_but_not_a_failure():
    r = ready_report(SpyArm(), FakeCamera(set_up=False), MarksStore(None))
    assert r["ok"] and any("Set up the camera first" in line for line in r["lines"])


def test_start_spot_checked_when_set():
    cam, marks = FakeCamera(), MarksStore(None)
    assert marks.set({"start": {"x": .1, "y": .1, "w": .2, "h": .2}}, cam.snapshot().to_json()) is None
    assert ready_report(SpyArm(), cam, marks)["ok"]
    cam.move_object()
    r = ready_report(SpyArm(), cam, marks)
    assert r["summary"] == "Not ready: The medicine bottle isn't on its spot."


def test_per_job_result():
    cam = FakeCamera()
    mark = cam.snapshot().to_json()
    cam.move_object()
    r = ready_report(SpyArm(), cam, MarksStore(None), [{"id": "a", "mark": mark}, {"id": "b"}])
    assert r["jobs"][0] == {"id": "a", "ok": False, "reason": "The medicine bottle isn't on its spot."}
    assert r["jobs"][1]["ok"]


async def test_ready_command_over_the_socket_never_commands(svc):  # noqa: F811
    async with connect(svc.url) as ws:
        m = await ask(ws, {"type": "ready"}, {"ready_result"})
    assert m["summary"] == "Ready" and svc.arm_.commands == [] and not svc.arm_.held


def test_cli_check_fake_prints_lines_and_ready(tmp_path):
    env = {**os.environ, "ARM_MARKS_FILE": str(tmp_path / "marks.json")}  # never the real arm-marks.json
    r = subprocess.run([sys.executable, str(SERVICE / "server.py"), "--fake", "--check"], capture_output=True, text=True, env=env)
    assert r.returncode == 0 and r.stdout.strip().splitlines()[-1] == "Ready"


class DeadArm(FakeArm):
    def read_joints(self):
        raise OSError("port gone")


JOBS = [{"id": "a"}, {"id": "b", "mark": FakeCamera().snapshot("start").to_json()}]


def test_unreachable_arm_blocks_every_job():
    r = ready_report(DeadArm(), FakeCamera(), MarksStore(None), JOBS)
    assert not r["ok"]
    assert [(j["id"], j["ok"], j["reason"]) for j in r["jobs"]] == [("a", False, "I can't reach the arm."), ("b", False, "I can't reach the arm.")]


def test_joint_past_its_limit_blocks_every_job():
    r = ready_report(SpyArm(start=[0, 120, 0, 0, 0, 50]), FakeCamera(), MarksStore(None), JOBS)
    assert [(j["ok"], j["reason"]) for j in r["jobs"]] == [(False, "The shoulder is past its limit.")] * 2


def test_a_healthy_arm_leaves_the_jobs_alone():
    r = ready_report(SpyArm(start=[0, 0, 0, 0, 0, 50]), FakeCamera(), MarksStore(None), JOBS)
    assert all(j["ok"] for j in r["jobs"])


def test_unreadable_start_reference_is_not_ready_not_on_its_spot():
    cam, marks = FakeCamera(), MarksStore(None)
    assert marks.set({"start": {"x": .1, "y": .1, "w": .2, "h": .2}}, {"junk": True}) is None
    r = ready_report(SpyArm(), cam, marks)
    assert not r["ok"]
    assert r["summary"] == "Not ready: I can't read the saved start spot. Mark the spots again."
    assert "The medicine bottle is on its spot." not in r["lines"]
