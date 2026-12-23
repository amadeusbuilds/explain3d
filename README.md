# explain3d

**Give Claude a topic. Get a 3D explainer video.**

No video editor, no camera, no 3D software. Claude writes the script, builds the scenes in code, adds a free voiceover and captions, then checks its own frames.

![Frames from the arm example](docs/arm.png)

## Install

```
npx skills add amadeusbuilds/explain3d
```

Then ask Claude Code:

> Make a 3D explainer about why my knees crack when I squat

## Try the examples

You need [Node 20+](https://nodejs.org).

```
git clone https://github.com/amadeusbuilds/explain3d
cd explain3d
npm install
npm run render -- arm out/arm.mp4
npm run render -- door out/door.mp4
```

![Frames from the door example](docs/door.png)

`npm run studio` opens a live preview you can scrub through.

## What's inside

- **See-through bodies.** Turn an arm, a leg or the whole person to glass and show the bones, muscles and tendons inside. Working muscles glow.
- **A poseable 3D person.** Say where the hands and feet go, and the elbows and knees follow. Hands can grip things.
- **Arrows, rulers and labels** for showing why something happens.
- **Captions timed to each word**, and moves you can tie to a spoken word.
- **A voice that runs on your computer**, so there are no credits or API keys.
- **The skill**, which is the process: script, build, look at the frames, fix.

## Make your own voiceover

You need Python 3.10+.

```
pip install -r scripts/requirements.txt
npm run voice -- arm
```

The first run tells you which two voice files to download (about 340 MB). Change the `voice` in `video.json` to try [other voices](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md).

## Good to know

- Videos are 1080 x 1920, made for Reels, Shorts, TikTok and X.
- Claude can get facts wrong. Check the script before you post it.
- The anatomy is simplified for explaining. Don't use it for medical advice.
- The arm example treats the elbow as a simple lever with one muscle. In real life other muscles help.

## Licence

This project is MIT. It runs on [Remotion](https://remotion.dev), which is free for individuals and companies of up to 3 people. Larger companies need a [Remotion licence](https://remotion.dev/license). The voice is [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0).

Made by [@amadeusbuilds](https://x.com/amadeusbuilds).
