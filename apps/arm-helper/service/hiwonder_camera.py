"""Hiwonder webcam through OpenCV. Hardware only: tests never import or run this.

The start spot comes from ALL of MARK_X, MARK_Y, MARK_W, MARK_H (pixels) if set, else from the box saved in
arm-marks.json (fractions). No box at all: CameraNotSetUp, never a guess. CAMERA_INDEX is optional.
"""
from __future__ import annotations

import os

from latest_frame import LatestFrame
from camera import CameraBase, CameraCantOpen, CameraNotSetUp, CameraUnavailable, Frame

PICTURE_WIDTH = 1280  # the page picture is shrunk to this width (sharp in the hero)
PICTURE_QUALITY = 85  # JPEG quality of that picture
PATCH = 8  # the mark patch is shrunk to PATCH x PATCH grayscale
WARMUP_FRAMES = 10  # frames thrown away after opening: the first ones are dark or still adjusting
MARK_VARS = ("MARK_X", "MARK_Y", "MARK_W", "MARK_H")


def _open_capture():
    try:
        import cv2  # lazy
    except ImportError as e:
        raise CameraUnavailable() from e
    cap = cv2.VideoCapture(int(os.environ.get("CAMERA_INDEX", "0")))
    if hasattr(cap, "isOpened") and not cap.isOpened():
        cap.release()
        raise CameraCantOpen()
    return cap


class HiwonderCamera(CameraBase):
    """The webcam is opened once, on first use. A thread keeps the newest frame; calls use a frame read after they began."""

    def __init__(self):
        self._frames = LatestFrame(_open_capture, warmup=WARMUP_FRAMES)

    def _grab(self):
        img = self._frames.get()
        import cv2  # lazy (already imported by _open_capture)
        return cv2, img

    def close(self) -> None:
        self._frames.close()

    def snapshot(self, spot: str = "start", region: dict | None = None) -> Frame:
        env_set = all(os.environ.get(v) for v in MARK_VARS)
        use_env = spot == "start" and env_set          # MARK_* env vars win for the start spot
        if not use_env and not region:
            raise CameraNotSetUp()
        cv2, img = self._grab()
        try:
            if use_env:
                x, y, w, h = (int(os.environ[v]) for v in MARK_VARS)
            else:
                ih, iw = img.shape[:2]
                x, y, w, h = (round(region["x"] * iw), round(region["y"] * ih), max(1, round(region["w"] * iw)), max(1, round(region["h"] * ih)))
        except (ValueError, KeyError, TypeError, AttributeError) as e:
            raise CameraUnavailable() from e
        gray = cv2.cvtColor(img[y : y + h, x : x + w], cv2.COLOR_BGR2GRAY)
        small = cv2.resize(gray, (PATCH, PATCH), interpolation=cv2.INTER_AREA)
        return Frame(PATCH, PATCH, bytes(small.flatten().tolist()))

    def picture(self) -> tuple[str, int, int, bytes]:
        cv2, img = self._grab()
        ih, iw = img.shape[:2]
        if iw > PICTURE_WIDTH:
            img = cv2.resize(img, (PICTURE_WIDTH, round(ih * PICTURE_WIDTH / iw)), interpolation=cv2.INTER_AREA)
        ok, buf = cv2.imencode(".jpg", img, [int(cv2.IMWRITE_JPEG_QUALITY), PICTURE_QUALITY])
        if not ok:
            raise CameraUnavailable()
        h, w = img.shape[:2]
        return "image/jpeg", int(w), int(h), bytes(buf.tobytes())
