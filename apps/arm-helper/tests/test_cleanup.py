from cleanup import trim_end_sag, downsample


def path():
    move = [[i * 5.0, i * 2.0, i * 3.0, 0.0, 0.0, 100.0] for i in range(10)]
    return move


def test_sag_removed_and_earlier_untouched():
    base = path()
    settle = base[-1]
    sag = [[settle[0], settle[1], settle[2], 3.0 * k, 2.0 * k, 100.0] for k in range(1, 6)]
    out = trim_end_sag(base + sag)
    assert out == base
    assert out[: len(base)] == base


def test_no_sag_no_change():
    base = path()
    assert trim_end_sag(base) == base


def test_wrist_only_motion_kept():
    wrist = [[0, 0, 0, float(i * 3), 0, 100.0] for i in range(6)]
    assert trim_end_sag(wrist) == wrist


def test_short_inputs():
    assert trim_end_sag([]) == []
    assert trim_end_sag([[1.0] * 6]) == [[1.0] * 6]


def test_downsample_keeps_ends_and_limit():
    s = [[float(i)] * 6 for i in range(101)]
    d = downsample(s, 10)
    assert len(d) <= 10 and d[0] == s[0] and d[-1] == s[-1]
    assert downsample(s[:5], 10) == s[:5]
