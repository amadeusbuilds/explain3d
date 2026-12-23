import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Captions} from './Captions';
import {Stage} from './Stage';
import type {Scene, VideoSpec, VoiceFile, Word} from './types';

export const FPS = 30;
const LEAD = 0.1;
const GAP = 0.25;
const TAIL = 0.9;

/** Rough timing, used until you run the voice script. You can work on the pictures first. */
const guess = (say: string): {duration: number; words: Word[]} => {
  let t = 0;
  const words = say.split(/\s+/).map((text) => {
    const start = t;
    const end = start + 0.14 + text.length * 0.042;
    t = end + (/[.,!?:;]$/.test(text) ? 0.22 : 0.02);
    return {text, start, end};
  });
  return {duration: t, words};
};

export const plan = (spec: VideoSpec, voice: VoiceFile) => {
  let from = 0;
  return spec.scenes.map((s, i) => {
    const v = voice[s.id] ?? {...guess(s.say), file: undefined};
    const seconds = LEAD + v.duration + (i === spec.scenes.length - 1 ? TAIL : GAP);
    const frames = Math.round(seconds * FPS);
    const words = v.words.map((w) => ({...w, start: w.start + LEAD, end: w.end + LEAD}));
    const part = {id: s.id, from, frames, words, file: v.file};
    from += frames;
    return part;
  });
};

const Part: React.FC<{scene: Scene; words: Word[]; frames: number; file?: string}> = ({scene, words, frames, file}) => {
  const {fps} = useVideoConfig();
  const t = useCurrentFrame() / fps;
  const info = {t, d: frames / fps, words};
  return (
    <AbsoluteFill>
      <Stage scene={scene(info)} info={info} />
      <Captions words={words} t={t} />
      {file && <Sequence from={Math.round(LEAD * fps)}><Audio src={staticFile(file)} /></Sequence>}
    </AbsoluteFill>
  );
};

export const Video: React.FC<{spec: VideoSpec; voice: VoiceFile; scenes: Record<string, Scene>}> = ({spec, voice, scenes}) => (
  <AbsoluteFill style={{background: '#0d1330'}}>
    {plan(spec, voice).map((p) => {
      const scene = scenes[p.id];
      if (!scene) throw new Error(`No scene called "${p.id}" in the scenes file for "${spec.id}"`);
      return (
        <Sequence key={p.id} name={p.id} from={p.from} durationInFrames={p.frames}>
          <Part scene={scene} words={p.words} frames={p.frames} file={p.file} />
        </Sequence>
      );
    })}
  </AbsoluteFill>
);
