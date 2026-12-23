---
name: explain3d
description: Make a short vertical 3D explainer video (about 20 to 40 seconds) in code from a topic, with a free local voiceover and word-timed captions. Use when the user asks for an explainer video, a 3D explainer, a "why does X happen" reel, short or TikTok, or wants to change a video made with explain3d.
argument-hint: "[topic, e.g. why door handles are far from the hinge]"
---

# explain3d

Turn one surprising, physical fact into a short video people watch to the end. You write the script, build the 3D scenes in code, look at the frames, and fix them.

## 0. Setup (once)

If the current folder has no `src/kit/Stage.tsx`, get the starter project:

```
git clone https://github.com/amadeusbuilds/explain3d && cd explain3d && npm install
```

Voice needs Python 3.10+ and `pip install -r scripts/requirements.txt`, plus the two model files named at the top of `scripts/voice.py`. Ask before downloading them (about 340 MB). Without a voice the video still renders, silent, with estimated caption timing.

## 1. Pick an angle

Good topics are things people touch or do every day, where the reason is physical and can be seen. If the topic is vague, offer three angles and let the user pick.

**Check the facts first.** Look up the claim, keep the source, and tell the user how sure you are. Never invent a number, study or quote. For health or safety topics, use a proper medical or official source and avoid giving personal advice.

## 2. Write the script and show it before building

Six scenes, 55 to 90 words in total, one or two short sentences per scene:

| Scene | Job |
|---|---|
| 1 | The surprising thing, already happening. No greeting, no "did you know". |
| 2 | The contrast |
| 3 | What changed |
| 4 | The reason, seen from inside or as a diagram |
| 5 | One number the viewer can picture |
| 6 | The answer in one line, then a question worth replying to |

Use everyday words. Write numbers as words so the voice reads them correctly. Show the script and wait for a yes.

## 3. Build it

1. Make `src/videos/<id>/video.json` and `scenes.tsx`. Copy the shape of `src/videos/arm` (bodies) or `src/videos/door` (objects). Put `{}` in `voice.json`.
2. Add the video to the list in `src/Root.tsx`.
3. Run `npm run voice -- <id>`. Listen to any line it flags.

Each scene is a function of `{t, d, words}` and returns `camera`, `children`, and optionally `world`, `tags` and `title`.

- **Units are metres.** y is up. The floor is y = 0.
- **Tie every move to the voice:** `when(words, 'finger')` gives the second that word is spoken.
- **Motion:** `ramp` for moving, `pop` for appearing, `tremble` for strain. Never use `Math.random()` or the clock, because every frame must render the same each time.
- **Parts:** `Figure`, `Arrow`, `Ruler`, `Box`, `Dumbbell`, `Limb`, and the materials `Solid`, `XRay` and `Glow`. Build anything else from three.js shapes.
- **Figure:** pose it with wrist and foot positions. At `turn={180}` it faces away from the camera, so its x and z flip. Use the arm nearest the camera.
- **Holding things:** `rightHold={<Dumbbell />}` puts an object in the grip. `rightPalm` sets which way the palm faces.

### See inside the body

This is the look people stop for. Use it whenever the topic involves a body.

- `xray={['rightArm']}` turns one part to glass and shows its bones and muscles. Parts: `leftArm`, `rightArm`, `leftLeg`, `rightLeg`, `torso`.
- `xray` on its own makes the whole body glass. Add `inside={['rightArm']}` to show only the part you are explaining.
- `pull={{rightArm: 0.8}}` makes the working muscle glow and swell. Tie it to the voice.
- `armOf(pose, 'rightArm')` gives the shoulder, elbow, wrist, grip, biceps and tendon positions. Use them for labels, arrows and rulers. Never guess these numbers.
- For other parts (a nerve, a knee disc, a stomach), build them from `Bone`, `Muscle` and `Tendon` in `src/kit/Anatomy.tsx`, or add a shape there. Solid parts always show through glass.
- Side views explain joints best. An upright phone screen is narrow, so at `fov: 34` stand about 1.7 m away to fit a whole arm.
- The anatomy is simplified. Say so if it matters, and never show gore.

## 4. Look at it, then fix it

Always look at real frames. Never say a video is done from reading the code.

```
npm run frames -- <id>            14 pictures, evenly spread, in out/frames/<id>
npm run frames -- <id> 4.2 9.5    only these seconds
```

Check at least two frames from every scene:

- Is the main action big, uncovered and in the middle?
- Is anything cropped, floating or passing through something else?
- Do hands actually touch what they push or hold?
- Is any label hidden by the captions? Captions sit 73% of the way down, so keep labels above that.
- With the sound off, does the idea still make sense?
- Does the picture match the fact? Eight times the force means eight arrows, or one arrow eight times longer.

Fix and render again until every answer is right. Then make the final file:

```
npm run render -- <id> out/<id>.mp4
```

## 5. Hand over

Give the user the file, the source for the main fact, and one caption that ends with the question from scene 6. Suggest they mark the voice as AI-generated where the platform asks.
