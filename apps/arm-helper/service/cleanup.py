"""Clean up a recording. Pure functions."""
from __future__ import annotations

WRIST = (3, 4)
SETTLE_EPS = 0.5   # a joint counts as still when it moves less than this per sample
MIN_SETTLED = 2    # samples that must be still on the non-wrist joints


def trim_end_sag(samples: list[list[float]], eps: float = SETTLE_EPS) -> list[list[float]]:
    """Drop trailing samples where only the wrist joints drift after the other joints settled.

    Walk back from the end while the non-wrist joints (all but joints 3, 4) are still
    (change < eps between neighbours) and the sample still differs from the earlier one only
    in the wrist. Samples before the settle point are never touched.
    """
    n = len(samples)
    if n < 2:
        return [list(s) for s in samples]

    def still_non_wrist(a: list[float], b: list[float]) -> bool:
        return all(abs(x - y) < eps for i, (x, y) in enumerate(zip(a, b)) if i not in WRIST)

    # find the earliest index k such that from k to the end the non-wrist joints are still
    k = n - 1
    while k > 0 and still_non_wrist(samples[k - 1], samples[k]):
        k -= 1
    # samples[k..] are settled. Keep sample k (the settle point), drop the drift after it.
    if k == 0 or n - k < MIN_SETTLED:  # k == 0: the arm never moved, nothing to trim
        return [list(s) for s in samples]
    wrist_moved = any(abs(samples[-1][i] - samples[k][i]) >= eps for i in WRIST)
    if not wrist_moved:
        return [list(s) for s in samples]
    return [list(s) for s in samples[: k + 1]]


def downsample(samples: list[list[float]], max_points: int) -> list[list[float]]:
    """Keep at most max_points samples, evenly spread, always keeping first and last."""
    n = len(samples)
    if max_points < 2 or n <= max_points:
        return [list(s) for s in samples]
    idx = sorted({round(i * (n - 1) / (max_points - 1)) for i in range(max_points)})
    return [list(samples[i]) for i in idx]


CLOSE_MIN = 10.0   # the gripper must close by more than this (0-100 scale) to count as a grab
CLOSE_EPS = 0.5    # a drop of more than this between two points is "still closing"


def closing_ends(path: list[list[float]], gripper: int = 5) -> list[int]:
    """Indices in the path where a closing move of the gripper has finished: it closed by more than
    CLOSE_MIN and then stopped closing (it rose, held still, or the path ended). Paths without a gripper value give []."""
    if not path or any(len(p) <= gripper for p in path):
        return []
    out, hi = [], None
    for i in range(1, len(path)):
        prev, cur = path[i - 1][gripper], path[i][gripper]
        if cur < prev - CLOSE_EPS:
            hi = prev if hi is None else hi
            if i == len(path) - 1 and hi - cur > CLOSE_MIN:
                out.append(i)
        elif hi is not None:
            if hi - prev > CLOSE_MIN:
                out.append(i - 1)
            hi = None
    return out
