"""Make the voiceover for a video and work out when each word is spoken. Runs on your computer, for free.

    pip install -r scripts/requirements.txt
    npm run voice -- door

Reads src/videos/<id>/video.json. Writes public/voice/<id>/<scene>.wav and src/videos/<id>/voice.json.
The two voice model files (about 340 MB) go in ./models, or set KOKORO_DIR to a folder that has them:
https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0
"""
import argparse
import difflib
import json
import os
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def clean(word):
    return re.sub(r"[^a-z0-9]", "", word.lower())


ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split()
UNITS = {"cm": "centimetres", "mm": "millimetres", "kg": "kilos", "km": "kilometres", "m": "metres"}


def spell(n):
    if n < 20:
        return [ONES[n]]
    if n < 100:
        return [TENS[n // 10 - 2]] + ([ONES[n % 10]] if n % 10 else [])
    if n < 1000:
        return [ONES[n // 100], "hundred"] + (spell(n % 100) if n % 100 else [])
    if n < 1000000:
        return spell(n // 1000) + ["thousand"] + (spell(n % 1000) if n % 1000 else [])
    return [str(n)]


def as_spoken(heard):
    """The listener writes "32 cm" for "thirty two centimetres". Turn it back into words, sharing out the time."""
    out = []
    for word, start, end in heard:
        found = re.fullmatch(r"(\d+)(cm|mm|kg|km|m)?", clean(word))
        words = spell(int(found[1])) + ([UNITS[found[2]]] if found[2] else []) if found else [UNITS.get(clean(word), word)]
        step = (end - start) / len(words)
        out += [(w, start + step * i, start + step * (i + 1)) for i, w in enumerate(words)]
    return out


def align(script, heard, duration):
    """Keep the script's words, take the timing from what was heard, and fill any gaps evenly."""
    times = [None] * len(script)
    matcher = difflib.SequenceMatcher(None, [clean(w) for w in script], [clean(w[0]) for w in heard], autojunk=False)
    for a, b, size in matcher.get_matching_blocks():
        for i in range(size):
            times[a + i] = (heard[b + i][1], heard[b + i][2])
    i = 0
    while i < len(times):
        if times[i] is None:
            j = i
            while j < len(times) and times[j] is None:
                j += 1
            start = times[i - 1][1] if i else 0.0
            end = times[j][0] if j < len(times) else duration
            step = max(end - start, 0.0) / (j - i)
            for n in range(i, j):
                times[n] = (start + step * (n - i), start + step * (n - i + 1))
            i = j
        i += 1
    return [{"text": w, "start": round(float(s), 3), "end": round(float(e), 3)} for w, (s, e) in zip(script, times)]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("video", help="folder name in src/videos")
    parser.add_argument("--speed", type=float, default=1.1)
    args = parser.parse_args()

    folder = ROOT / "src" / "videos" / args.video
    if not (folder / "video.json").exists():
        sys.exit(f"Can't find {folder / 'video.json'}")
    models = Path(os.environ.get("KOKORO_DIR", ROOT / "models"))
    model, voices = models / "kokoro-v1.0.onnx", models / "voices-v1.0.bin"
    if not (model.exists() and voices.exists()):
        sys.exit(f"Voice model files not found in {models}.\n{__doc__}")

    import numpy as np
    import soundfile as sf
    from faster_whisper import WhisperModel
    from kokoro_onnx import Kokoro

    spec = json.loads((folder / "video.json").read_text(encoding="utf-8"))
    voice = spec.get("voice", "am_michael")
    out = ROOT / "public" / "voice" / args.video
    out.mkdir(parents=True, exist_ok=True)
    speaker = Kokoro(str(model), str(voices))
    listener = WhisperModel("base.en", device="cpu", compute_type="int8")

    result = {}
    for scene in spec["scenes"]:
        audio, rate = speaker.create(scene["say"], voice=voice, speed=args.speed, lang="en-gb" if voice[0] == "b" else "en-us")
        # Phone speakers need a louder voice than the model gives. tanh rounds off the peaks so it can't clip.
        audio = 0.9 * np.tanh(audio * (0.16 / max(float(np.sqrt(np.mean(audio**2))), 1e-6)))
        path = out / f"{scene['id']}.wav"
        sf.write(path, audio, rate)
        duration = len(audio) / rate
        script = scene["say"].split()
        wanted = {clean(w) for w in script}
        matched, heard = -1, []
        # With the script as a hint it spells better, but sometimes skips a sentence. Then try without.
        for hint in (scene["say"], None):
            segments, _ = listener.transcribe(str(path), word_timestamps=True, initial_prompt=hint)
            words = as_spoken([(w.word.strip(), w.start, w.end) for s in segments for w in s.words])
            score = len(wanted & {clean(w[0]) for w in words}) / len(wanted)
            if score > matched:
                matched, heard = score, words
            if matched >= 0.95:
                break
        note = "" if matched >= 0.8 else "  <- listen to this one, it may be misread"
        print(f"{scene['id']:10} {duration:5.2f}s  {matched:.0%} of words heard{note}")
        result[scene["id"]] = {"file": f"voice/{args.video}/{scene['id']}.wav", "duration": round(duration, 3), "words": align(script, heard, duration)}

    (folder / "voice.json").write_text(json.dumps(result, indent=1) + "\n", encoding="utf-8")
    print(f"Done: {sum(r['duration'] for r in result.values()):.1f}s of voice")


if __name__ == "__main__":
    main()
