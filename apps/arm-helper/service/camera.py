"""Camera interface. A frame is a small grayscale patch: (w, h, bytes). HiwonderCamera is in hiwonder_camera.py."""
from __future__ import annotations

import base64
import struct
import zlib
from dataclasses import dataclass


class CameraUnavailable(Exception):
    pass


class CameraCantOpen(CameraUnavailable):
    """The camera would not open or gave no picture. On a Mac this is usually the Camera permission."""


class CameraNotSetUp(CameraUnavailable):
    """The camera works but no spot has been marked yet."""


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
    def snapshot(self, spot: str = "start", region: dict | None = None) -> Frame:
        """The patch of the image at a spot ("start" or "drop"). region is a box in fractions 0..1 of the picture.
        Raises CameraUnavailable (CameraNotSetUp when there is no box yet)."""
        raise NotImplementedError

    def picture(self) -> tuple[str, int, int, bytes]:
        """One whole picture as (mime, width, height, bytes) for the camera setup panel."""
        raise NotImplementedError

    def close(self) -> None:
        """Let the camera go (service shutdown). Nothing to do for a camera that is not kept open."""


def _png(w: int, h: int, rgb) -> bytes:
    raw = b"".join(b"\x00" + b"".join(bytes(rgb(x, y)) for x in range(w)) for y in range(h))

    def chunk(kind: bytes, body: bytes) -> bytes:
        return struct.pack(">I", len(body)) + kind + body + struct.pack(">I", zlib.crc32(kind + body) & 0xFFFFFFFF)

    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b""))


class FakeCamera(CameraBase):
    W = H = 8

    def __init__(self, available: bool = True, set_up: bool = True):
        self.available = available
        self.set_up = set_up          # False: behaves like the real camera before any spot is marked
        self.object_present = True    # the medicine bottle is on the start spot
        self.drop_has_cup = False     # the cup is on the drop-off spot
        self.snapshots = 0

    def move_object(self) -> None:
        self.object_present = False

    def put_object_back(self) -> None:
        self.object_present = True

    def snapshot(self, spot: str = "start", region: dict | None = None) -> Frame:
        if not self.available:
            raise CameraUnavailable()
        if not self.set_up:
            raise CameraNotSetUp()
        self.snapshots += 1
        n = self.W * self.H
        present = self.drop_has_cup if spot == "drop" else self.object_present
        if present:
            data = bytes((i * 7) % 200 + 30 for i in range(n))  # a fixed pattern: the cup
        else:
            data = bytes([20] * n)  # empty table
        return Frame(self.W, self.H, data)

    def picture(self) -> tuple[str, int, int, bytes]:
        """A simple table with a cup on the start spot (left) and, if it is there, on the drop-off spot (right)."""
        if not self.available:
            raise CameraUnavailable()
        w, h = 160, 120
        cups = [(40, 70)] if self.object_present else []
        if self.drop_has_cup:
            cups.append((120, 70))

        def rgb(x, y):
            for cx, cy in cups:
                if abs(x - cx) <= 8 and abs(y - cy) <= 10:
                    return (240, 240, 235)
            return (150, 110, 70) if y > 40 else (200, 200, 195)

        return "image/png", w, h, _png(w, h, rgb)


class SlowFakeCamera(FakeCamera):
    """Test only (`--fake --slow-camera S`): a fake camera that behaves like the real one on a bad day.
    Every picture or snapshot takes S seconds, pictures are as big as the real JPEGs, and every camera call
    fails between fail_from and fail_until seconds after the first call (like the real camera reopening). With an arm to watch, the bottle leaves the start
    spot for the drop-off spot once the arm's first joint passes `moved_at` degrees."""

    def __init__(self, delay: float = 0.3, fail_from: float = 0.0, fail_until: float = 0.0, arm=None, moved_at: float = 9.5):
        super().__init__()
        self.delay, self.fail_from, self.fail_until = delay, fail_from, fail_until
        self.arm, self.moved_at = arm, moved_at
        self._t0: float | None = None

    def _wait(self, may_fail: bool) -> None:
        import time
        now = time.monotonic()
        self._t0 = self._t0 if self._t0 is not None else now
        time.sleep(self.delay)
        if self.arm is not None and self.arm.joints[0] >= self.moved_at:
            self.object_present, self.drop_has_cup = False, True
        if may_fail and self.fail_from <= time.monotonic() - self._t0 < self.fail_until:
            raise CameraCantOpen()

    def snapshot(self, spot: str = "start", region: dict | None = None) -> Frame:
        self._wait(True)
        return super().snapshot(spot, region)

    def picture(self) -> tuple[str, int, int, bytes]:
        self._wait(True)
        mime, w, h, data = super().picture()
        return mime, w, h, data + bytes(250_000)  # as big as a real 1280-wide JPEG (the page ignores the tail)
