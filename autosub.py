"""autosub: turn a video into an .srt subtitle file, offline, on a normal CPU.

Usage:
    python autosub.py my_video.mp4
    python autosub.py my_video.mp4 -o subs.srt --language en --model small
"""
import argparse
import time
from pathlib import Path

MAX_LINE = 42      # characters per subtitle line (common broadcast/Netflix limit)
MAX_SECONDS = 6.0  # longest a single cue stays on screen


def srt_time(seconds):
    ms = round(seconds * 1000)
    h, ms = divmod(ms, 3_600_000)
    m, ms = divmod(ms, 60_000)
    s, ms = divmod(ms, 1000)
    return f"{h:02}:{m:02}:{s:02},{ms:03}"


def wrap(text):
    """Split text into at most two lines of roughly equal length."""
    if len(text) <= MAX_LINE:
        return text
    words, best = text.split(), None
    for i in range(1, len(words)):
        a, b = " ".join(words[:i]), " ".join(words[i:])
        score = max(len(a), len(b))
        if best is None or score < best[0]:
            best = (score, f"{a}\n{b}")
    return best[1] if best else text  # no space to split at, as in Thai or a long link


def group_words(words):
    """Group (start, end, word) tuples into readable cues: (start, end, text)."""
    cues, cur = [], []
    for w in words:
        if cur:
            text = "".join(x[2] for x in cur + [w]).strip()
            # measure the wrapped lines: 84 characters can split into 45 and 38
            too_long = max(map(len, wrap(text).split("\n"))) > MAX_LINE or w[1] - cur[0][0] > MAX_SECONDS
            if too_long:
                cues.append((cur[0][0], cur[-1][1], "".join(x[2] for x in cur).strip()))
                cur = []
        cur.append(w)
        # end a cue at sentence boundaries so subtitles don't straddle sentences
        if w[2].rstrip().endswith((".", "?", "!", "।")):  # the last one ends a Hindi sentence
            cues.append((cur[0][0], cur[-1][1], "".join(x[2] for x in cur).strip()))
            cur = []
    if cur:
        cues.append((cur[0][0], cur[-1][1], "".join(x[2] for x in cur).strip()))
    return cues


def to_srt(cues):
    return "\n".join(
        f"{i}\n{srt_time(s)} --> {srt_time(e)}\n{wrap(t)}\n" for i, (s, e, t) in enumerate(cues, 1)
    )


def main():
    p = argparse.ArgumentParser(description="Generate .srt subtitles from a video or audio file.")
    p.add_argument("input", type=Path, help="video or audio file (mp4, mkv, mov, mp3, wav...)")
    p.add_argument("-o", "--output", type=Path, help="output .srt (default: next to the input)")
    p.add_argument("-m", "--model", default="small", help="tiny, base, small, medium (default: small)")
    p.add_argument("-l", "--language", help="e.g. en, hi. Leave out to auto-detect")
    p.add_argument("--translate", action="store_true", help="translate speech to English subtitles")
    args = p.parse_args()

    if not args.input.is_file():
        p.error(f"file not found: {args.input}")
    out = args.output or args.input.with_suffix(".srt")
    if out.is_dir() or not out.parent.is_dir():  # checked now, because saving comes after the long part
        p.error(f"can't save to {out}: give a file name in a folder that exists")

    from faster_whisper import WhisperModel, decode_audio  # slow import, keep --help fast

    try:
        sound = decode_audio(str(args.input))
    except IndexError:  # how a video without a sound track fails
        p.error(f"no sound track in {args.input}")

    print(f"Loading '{args.model}' model (first run downloads it)...")
    model = WhisperModel(args.model, device="cpu", compute_type="int8")

    t0 = time.time()
    segments, info = model.transcribe(
        sound,
        language=args.language,
        task="translate" if args.translate else "transcribe",
        beam_size=5,
        vad_filter=True,        # skip silence: faster, and stops Whisper inventing text in quiet parts
        word_timestamps=True,   # needed to cut segments into short, readable cues
    )
    print(f"Language: {info.language} ({info.language_probability:.0%}), length {info.duration:.0f}s")

    words = []
    for seg in segments:  # a generator: transcription actually runs here
        words += [(w.start, w.end, w.word) for w in seg.words]
        print(f"\r  {seg.end / max(info.duration, 1):5.1%} transcribed", end="", flush=True)

    cues = group_words(words)
    out.write_text(to_srt(cues), encoding="utf-8")
    took = time.time() - t0
    print(f"\nWrote {len(cues)} subtitles to {out} in {took:.0f}s "
          f"({info.duration / max(took, 1):.1f}x real time)")


if __name__ == "__main__":
    main()
