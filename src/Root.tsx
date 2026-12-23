import React from 'react';
import {Composition} from 'remotion';
import {FPS, plan, Video} from './kit/Video';
import type {Scene, VideoSpec, VoiceFile} from './kit/types';
import armSpec from './videos/arm/video.json';
import armVoice from './videos/arm/voice.json';
import {scenes as armScenes} from './videos/arm/scenes';
import doorSpec from './videos/door/video.json';
import doorVoice from './videos/door/voice.json';
import {scenes as doorScenes} from './videos/door/scenes';

// Add each new video to this list.
const videos: {spec: VideoSpec; voice: VoiceFile; scenes: Record<string, Scene>}[] = [
  {spec: armSpec, voice: armVoice as VoiceFile, scenes: armScenes},
  {spec: doorSpec, voice: doorVoice as VoiceFile, scenes: doorScenes},
];

const items = videos.map((v) => ({
  id: v.spec.id,
  frames: plan(v.spec, v.voice).reduce((n, p) => n + p.frames, 0),
  Component: () => <Video {...v} />,
}));

export const Root: React.FC = () => (
  <>
    {items.map((v) => (
      <Composition key={v.id} id={v.id} component={v.Component} durationInFrames={v.frames} fps={FPS} width={1080} height={1920} />
    ))}
  </>
);
