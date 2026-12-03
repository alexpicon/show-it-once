import argparse

import server


def test_check_keeps_the_plain_sentence_and_adds_the_real_error(monkeypatch, capsys):
    def boom(*a, **k): raise RuntimeError("could not open port /dev/ttyACM0: busy")
    monkeypatch.setattr(server, "make_service", boom)
    assert server.run_check(argparse.Namespace(fake=False, tick=0.02)) == 1
    lines = capsys.readouterr().out.strip().splitlines()
    assert lines == [
        "Not ready: I can't reach the arm. Check the cable and the port in arm.env.",
        "Details: could not open port /dev/ttyACM0: busy",
    ]


def test_an_error_with_no_text_still_gives_its_name(monkeypatch, capsys):
    def boom(*a, **k): raise KeyError()
    monkeypatch.setattr(server, "make_service", boom)
    server.run_check(argparse.Namespace(fake=False, tick=0.02))
    assert capsys.readouterr().out.splitlines()[1] == "Details: KeyError"
