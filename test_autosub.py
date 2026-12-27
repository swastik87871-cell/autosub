from unittest.mock import patch

from autosub import srt_time, wrap, group_words, to_srt, main, MAX_LINE


def test_srt_time():
    assert srt_time(0) == "00:00:00,000"
    assert srt_time(3723.4567) == "01:02:03,457"


def test_wrap_balances_two_lines():
    text = "this is a fairly long subtitle line that needs to be split in two"
    a, b = wrap(text).split("\n")
    assert len(a) <= MAX_LINE and len(b) <= MAX_LINE
    assert wrap("short") == "short"


def test_wrap_keeps_text_without_spaces():
    assert wrap("a" * 50) == "a" * 50


def test_group_words_splits_on_sentence_and_length():
    words = [(0.0, 0.5, " Hello"), (0.5, 1.0, " there."), (1.2, 1.5, " Next")]
    assert group_words(words) == [(0.0, 1.0, "Hello there."), (1.2, 1.5, "Next")]
    long = [(i * 0.3, i * 0.3 + 0.3, " word") for i in range(40)]
    cues = group_words(long)
    assert all(e - s <= 6.0 for s, e, _ in cues)
    assert all(len(line) <= MAX_LINE for _, _, t in cues for line in wrap(t).split("\n"))
    assert sum(len(t.split()) for _, _, t in cues) == 40


def test_group_words_splits_after_a_hindi_sentence():
    assert len(group_words([(0.0, 0.5, " नमस्ते।"), (0.5, 1.0, " हाँ")])) == 2


def test_bad_output_path_is_refused_before_transcribing():
    for bad in ("no-such-folder/a.srt", "."):  # "." is a folder, not a file
        with patch("sys.argv", ["autosub.py", __file__, "-o", bad]):
            try:
                main()
            except SystemExit:
                continue
        raise AssertionError(f"accepted {bad}")


def test_to_srt():
    assert to_srt([(1.0, 2.5, "Hi.")]) == "1\n00:00:01,000 --> 00:00:02,500\nHi.\n"
