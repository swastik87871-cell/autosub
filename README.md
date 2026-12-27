# autosub: offline auto-subtitles for video editors

**Live:** https://swastik87871-cell.github.io/autosub/ · Captions in your browser: free, no sign-up, nothing is uploaded, and you can save the video with the captions on it. The rest of this page is about the laptop version.

One command turns a video into a ready-to-import `.srt` subtitle file. It runs fully offline on an ordinary laptop CPU (built and tested for an Intel i3), with no paid API and no upload.

```
python autosub.py my_reel.mp4
# -> my_reel.srt, import into CapCut / DaVinci Resolve / Premiere
```

## Problem

I edit short-form and YouTube videos. Captions boost watch time, but typing them by hand is slow. Built-in auto-captions (like CapCut's) only work inside that one app and need an internet connection. I wanted a plain `.srt` file that works in any editor, made offline on my own laptop.

Raw speech-to-text output is also not good subtitles: Whisper produces segments up to 30 seconds long, which become walls of text on screen.

## Process

1. **Model choice.** I used [faster-whisper](https://github.com/SYSTRAN/faster-whisper), a CTranslate2 port of OpenAI's Whisper that is roughly 4x faster on CPU. I picked the `small` model with `int8` quantisation as the middle ground: `medium` would be far too slow on a 2-core i3, and `small` is noticeably more accurate than `tiny`/`base` on Whisper's published benchmarks. (`-m base` is there when speed matters more.)
2. **Skip silence.** Voice-activity detection (`vad_filter=True`) skips quiet parts. That makes it faster and stops Whisper "hallucinating" text during music or silence.
3. **Readable cues, not raw segments.** With word-level timestamps, `group_words()` rebuilds the subtitles following common captioning rules:
   - max 42 characters per line, max 2 lines (balanced by `wrap()`)
   - max 6 seconds on screen
   - a new cue starts at each sentence end
4. **A dependency bug found on a fresh install.** The first real run crashed with `TypeError: open() got an unexpected keyword argument 'metadata_errors'`. A clean `pip install` pulled PyAV 19, which dropped an argument that faster-whisper 1.2.1 still passes. Pinning `av<16` in `requirements.txt` fixed it.
5. **Tests.** `test_autosub.py` checks the timestamp format, line wrapping, and cue grouping. Run `pip install pytest`, then `python -m pytest`.

## Result

Measured on my laptop: Intel Core i3-1005G1 (2 cores, 1.2 GHz), 12 GB RAM, Windows 11, `small` model, int8, CPU only. The time covers transcription only. The one-time model download took about 2.5 minutes.

| Clip | Speech | Length | Time | Speed | Quality |
|---|---|---|---|---|---|
| Football commentary | English | 43 s | 46 s | 0.9x real time | 8 cues, near-perfect. Got Donnarumma, Mbappé and Di Marco right, but misheard Frattesi as "Fretese" |
| Short clip | Hindi + English | 14 s | 25 s | 0.6x real time | Detected Hindi (98%) and the switch to English, but the Hindi words are only partly right |

Sample output (clip 1):

```
3
00:00:11,790 --> 00:00:15,210
I know Donnarumma made that
very good save from Mbappe.
```

**Takeaways:**
- On a low-end 2-core CPU, `small` runs at about real time: a 1-minute video takes about 1 to 1.5 minutes.
- English is ready to use after a quick proofread. Hinglish is the weak spot and needs a bigger model or manual fixing.
- Clips with only music or game sound give 0 subtitles instead of made-up text. That's the silence filter working.

## Before / after demo

To make the demo assets yourself:

1. Pick a 30 to 60 second clip with clear speech (a vlog or a talking-head reel works best).
2. **Before:** screen-record or screenshot the clip with no captions.
3. Run `python autosub.py clip.mp4` and screenshot the terminal output (it shows the speed).
4. **After:** import `clip.srt` into CapCut or Resolve, style the captions, and export a 10 to 15 second sample.
5. Put a side-by-side GIF or a short video link at the top of this README, and drop the screenshots in a `demo/` folder.

## Install (Windows)

```
# Python 3.9 to 3.12 from python.org (newer versions may not have wheels yet) (tick "Add to PATH")
pip install -r requirements.txt
python autosub.py path\to\video.mp4
```

The first run downloads the `small` model (about 480 MB) once. After that it works offline. No separate ffmpeg install is needed, because faster-whisper decodes audio itself.

## Options

```
-o subs.srt      output path (default: same name as the video)
-m base          smaller/faster model (tiny, base, small, medium)
-l hi            force a language instead of auto-detecting it
--translate      English subtitles from non-English speech
```

## Limits

- Accuracy drops with music under speech, heavy accents, or several people talking at once. Always proofread before publishing.
- It does not label speakers.
- CPU only by design. With an NVIDIA GPU you could switch to `device="cuda"`, but that is not handled here.
