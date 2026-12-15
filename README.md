# autosub: offline auto-subtitles for video editors

One command turns a video into a ready-to-import `.srt` subtitle file. It runs fully offline on an ordinary laptop CPU (built and tested for an Intel i3), with no paid API and no upload.

```
python autosub.py my_reel.mp4
# -> my_reel.srt, import into CapCut / DaVinci Resolve / Premiere
```

## Problem

I edit short-form and YouTube videos. Captions boost watch time, but typing them by hand takes me about **[YOUR NUMBER] minutes per minute of video**. Built-in auto-captions (CapCut's) are locked to one app, need an internet connection, and [ANY OTHER LIMIT YOU HIT, e.g. paywalled export / weak Hinglish support].

Raw speech-to-text output is also not good subtitles: Whisper produces segments up to 30 seconds long, which become walls of text on screen.

## Process

1. **Model choice.** I used [faster-whisper](https://github.com/SYSTRAN/faster-whisper), a CTranslate2 port of OpenAI's Whisper that is roughly 4x faster on CPU. I picked the `small` model with `int8` quantisation: `tiny`/`base` made too many mistakes, and `medium` was too slow on an i3. *(Replace this with what you actually saw when you tried them.)*
2. **Skip silence.** Voice-activity detection (`vad_filter=True`) skips quiet parts. That makes it faster and stops Whisper "hallucinating" text during music or silence.
3. **Readable cues, not raw segments.** With word-level timestamps, `group_words()` rebuilds the subtitles following common captioning rules:
   - max 42 characters per line, max 2 lines (balanced by `wrap()`)
   - max 6 seconds on screen
   - a new cue starts at each sentence end
4. **Tests.** `test_autosub.py` checks the timestamp format, line wrapping, and cue grouping. Run `python -m pytest`.

## Result

| Clip | Length | Time on my i3 | Speed | Manual edits needed |
|---|---|---|---|---|
| [clip 1] | [mm:ss] | [mm:ss] | [x]× real time | [n] words fixed |
| [clip 2, e.g. Hindi/Hinglish] | | | | |

*(Fill this in from the script's own output. It prints the time taken and the speed.)*

## Before / after demo

To make the demo assets yourself:

1. Pick a 30 to 60 second clip with clear speech (a vlog or a talking-head reel works best).
2. **Before:** screen-record or screenshot the clip with no captions.
3. Run `python autosub.py clip.mp4` and screenshot the terminal output (it shows the speed).
4. **After:** import `clip.srt` into CapCut or Resolve, style the captions, and export a 10 to 15 second sample.
5. Put a side-by-side GIF or a short video link at the top of this README, and drop the screenshots in a `demo/` folder.

## Install (Windows)

```
# Python 3.9+ from python.org (tick "Add to PATH")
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
