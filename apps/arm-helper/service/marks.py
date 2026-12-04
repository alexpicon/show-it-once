"""Where the medicine bottle starts and where it is dropped off: two boxes on the camera picture.

Boxes are fractions (0..1) of the picture: {"x","y","w","h"}, so they do not depend on the camera's size.
Saved in arm-marks.json (gitignored). path=None keeps them in memory only (tests).
Also holds "startRef": what the start spot looked like when the boxes were saved.
"""
from __future__ import annotations

import json
import os
from pathlib import Path

SPOTS = ("start", "drop")
MIN_SIDE = 0.01


def valid_box(b: object) -> bool:
    if not isinstance(b, dict):
        return False
    try:
        x, y, w, h = (b[k] for k in ("x", "y", "w", "h"))
    except KeyError:
        return False
    if any(isinstance(v, bool) or not isinstance(v, (int, float)) or v != v for v in (x, y, w, h)):
        return False
    return x >= 0 and y >= 0 and w >= MIN_SIDE and h >= MIN_SIDE and x + w <= 1 + 1e-9 and y + h <= 1 + 1e-9


class MarksStore:
    def __init__(self, path: Path | str | None = None):
        self.path = Path(path) if path else None
        self.data: dict = {}
        if self.path and self.path.exists():
            try:
                d = json.loads(self.path.read_text())
                if isinstance(d, dict):
                    self.data = {k: d[k] for k in (*SPOTS, "startRef") if k in d}
            except (OSError, ValueError):
                self.data = {}

    def box(self, spot: str) -> dict | None:
        b = self.data.get(spot)
        return dict(b) if valid_box(b) else None

    def region(self, spot: str) -> dict | None:
        """MARK_* env vars (pixels) still win for the start spot; the camera reads those itself."""
        return self.box(spot)

    @property
    def start_ref(self) -> dict | None:
        r = self.data.get("startRef")
        return r if isinstance(r, dict) else None

    def set(self, boxes: dict, start_ref: dict | None) -> str | None:
        """Save the given boxes. Returns a plain reason if they are not usable."""
        if not isinstance(boxes, dict) or not any(k in boxes for k in SPOTS):
            return "Draw the Start spot first."
        new = dict(self.data)
        for k in SPOTS:
            if k in boxes:
                if not valid_box(boxes[k]):
                    return "That box is not usable. Draw it again."
                new[k] = {c: float(boxes[k][c]) for c in "xywh"}
        if "start" in boxes and start_ref is not None:
            new["startRef"] = start_ref
        if self.path:
            try:
                tmp = self.path.with_suffix(".tmp")
                tmp.write_text(json.dumps(new))
                os.replace(tmp, self.path)
            except OSError:
                return "I couldn't save the camera spots."
        self.data = new
        return None


def env_marks_set() -> bool:
    return all(os.environ.get(v) for v in ("MARK_X", "MARK_Y", "MARK_W", "MARK_H"))
