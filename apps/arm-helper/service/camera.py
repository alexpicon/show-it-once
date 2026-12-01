"""Camera interface. A frame is a small grayscale patch: (w, h, bytes). HiwonderCamera is in hiwonder_camera.py."""
from __future__ import annotations

import base64
from dataclasses import dataclass


class CameraUnavailable(Exception):
    pass


@dataclass(frozen=True)
class Frame:
    w: int
    h: int
    data: bytes

    def to_json(self) -> dict:
        return {"w": self.w, "h": self.h, "data": base64.b64encode(self.data).decode("ascii")}

    @staticmethod
    def from_json(d: object) -> "Frame":
        if not isinstance(d, dict):
            raise ValueError("bad snapshot")
        w, h = d.get("w"), d.get("h")
        if not isinstance(w, int) or not isinstance(h, int) or w <= 0 or h <= 0:
            raise ValueError("bad snapshot")
        data = base64.b64decode(str(d.get("data", "")), validate=True)
        if len(data) != w * h:
            raise ValueError("bad snapshot")
        return Frame(w, h, data)


class CameraBase:
    def snapshot(self) -> Frame:
        """The patch of the image at the object's mark. Raises CameraUnavailable."""
        raise NotImplementedError


class FakeCamera(CameraBase):
    W = H = 8

    def __init__(self, available: bool = True):
        self.available = available
        self.object_present = True

    def move_object(self) -> None:
        self.object_present = False

    def put_object_back(self) -> None:
        self.object_present = True

    def snapshot(self) -> Frame:
        if not self.available:
            raise CameraUnavailable()
        n = self.W * self.H
        if self.object_present:
            data = bytes((i * 7) % 200 + 30 for i in range(n))  # a fixed pattern: the object
        else:
            data = bytes([20] * n)  # empty table
        return Frame(self.W, self.H, data)
