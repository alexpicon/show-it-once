from camera import FakeCamera
from checks import mark_check, check_step_mark, grip_check


def test_object_present_ok():
    c = FakeCamera()
    assert check_step_mark({"mark": c.snapshot().to_json()}, c) is None


def test_object_moved_gives_reason():
    c = FakeCamera()
    exp = {"mark": c.snapshot().to_json()}
    c.move_object()
    assert check_step_mark(exp, c) == "The medicine bottle isn't on its spot."


def test_small_noise_tolerated():
    c = FakeCamera()
    a = c.snapshot()
    from camera import Frame
    b = Frame(a.w, a.h, bytes(min(255, x + 3) for x in a.data))
    assert mark_check(a, b) is None


def test_camera_unavailable_fails_not_skips():
    c = FakeCamera()
    exp = {"mark": c.snapshot().to_json()}
    c.available = False
    assert check_step_mark(exp, c) == "I can't see the camera."


def test_step_without_mark_has_nothing_to_check():
    assert check_step_mark({}, FakeCamera()) is None


def test_closed_grip_is_missed():
    assert grip_check(0.0) == "I missed it."
    assert grip_check(-3.0) == "I missed it."
    assert grip_check(30.0) is None
