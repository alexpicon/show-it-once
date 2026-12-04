"""Keeps one camera capture open and holds its newest frame. The capture is a parameter, so tests use a fake one.

get() opens the capture on first use (and again after it died), then returns a frame whose read STARTED after
the call began: never one older than the call. A capture that cannot open or stops giving frames raises
CameraCantOpen, and the next call tries to open it again.
"""
from __future__ import annotations

import threading
import time
from typing import Any, Callable

from camera import CameraCantOpen


class LatestFrame:
    def __init__(self, opener: Callable[[], Any], warmup: int = 10, pause: float = 0.005, wait: float = 2.0):
        self._opener, self._warmup, self._pause, self._wait = opener, warmup, pause, wait
        self._cond = threading.Condition()
        self._cap: Any = None
        self._thread: threading.Thread | None = None
        self._stop = threading.Event()
        self._frame: Any = None
        self._stamp = 0.0       # when the read that produced _frame began

    def _alive(self) -> bool:
        return self._thread is not None and self._thread.is_alive() and not self._stop.is_set()

    def _release(self, cap: Any) -> None:
        try:
            cap.release()
        except Exception:
            pass

    def _ensure_open(self) -> None:
        if self._alive():
            return
        self._drop()
        cap = self._opener()                      # may raise CameraCantOpen
        self._cap, self._frame, self._stamp = cap, None, 0.0
        stop = self._stop = threading.Event()
        self._thread = threading.Thread(target=self._loop, args=(cap, stop), daemon=True, name="camera-frames")
        self._thread.start()

    def _loop(self, cap: Any, stop: threading.Event) -> None:
        try:
            for _ in range(self._warmup):
                if stop.is_set() or not cap.read()[0]:
                    return
            while not stop.is_set():
                began = time.monotonic()
                ok, img = cap.read()
                if not ok or img is None:
                    return
                with self._cond:
                    if stop.is_set():
                        return
                    self._frame, self._stamp = img, began
                    self._cond.notify_all()
                stop.wait(self._pause)
        finally:
            stop.set()                            # a dead loop means: reopen on the next call

    def get(self) -> Any:
        began = time.monotonic()
        with self._cond:
            self._ensure_open()
            stop = self._stop
            end = began + self._wait
            while not (self._frame is not None and self._stamp >= began):
                left = end - time.monotonic()
                if stop.is_set() or left <= 0:
                    self._drop()
                    raise CameraCantOpen()
                self._cond.wait(min(left, 0.02))   # short slices: a dead loop is noticed
            return self._frame

    def _drop(self) -> None:
        self._stop.set()
        cap, t = self._cap, self._thread
        self._cap = self._thread = None
        self._frame = None
        if t is not None and t is not threading.current_thread():
            t.join(0.3)
        if cap is not None:
            self._release(cap)

    def close(self) -> None:
        with self._cond:
            self._drop()
