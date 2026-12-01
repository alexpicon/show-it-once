"""Hiwonder webcam through OpenCV. Hardware only: tests never import or run this.

The mark region must be set with ALL of MARK_X, MARK_Y, MARK_W, MARK_H (pixels). CAMERA_INDEX is optional.
Without every MARK_* the camera refuses ("I can't see the camera") instead of guessing a region.
"""
from __future__ import annotations

import os

from camera import CameraBase, CameraUnavailable, Frame

PATCH = 8  # the mark patch is shrunk to PATCH x PATCH grayscale
WARMUP_FRAMES = 10  # frames thrown away after opening: the first ones are dark or still adjusting
MARK_VARS = ("MARK_X", "MARK_Y", "MARK_W", "MARK_H")


class HiwonderCamera(CameraBase):
    def snapshot(self) -> Frame:
        if any(not os.environ.get(v) for v in MARK_VARS):
            raise CameraUnavailable()
        try:
            import cv2  # lazy
        except ImportError as e:
            raise CameraUnavailable() from e
        cap = cv2.VideoCapture(int(os.environ.get("CAMERA_INDEX", "0")))
        try:
            for _ in range(WARMUP_FRAMES):
                cap.read()
            ok, img = cap.read()
        finally:
            cap.release()
        if not ok or img is None:
            raise CameraUnavailable()
        try:
            x, y, w, h = (int(os.environ[v]) for v in MARK_VARS)
        except ValueError as e:
            raise CameraUnavailable() from e
        gray = cv2.cvtColor(img[y : y + h, x : x + w], cv2.COLOR_BGR2GRAY)
        small = cv2.resize(gray, (PATCH, PATCH), interpolation=cv2.INTER_AREA)
        return Frame(PATCH, PATCH, bytes(small.flatten().tolist()))
