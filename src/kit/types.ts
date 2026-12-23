import type {ReactNode} from 'react';

export type V3 = [number, number, number];
export type Word = {text: string; start: number; end: number};

export type CamKey = {t: number; pos: V3; look: V3; fov?: number};
export type TagSpec = {at: V3; text: string; from?: number; to?: number; color?: string; dx?: number; dy?: number};
export type TitleSpec = {text: string; from?: number; to?: number; color?: string};

/** What a scene gets: t = seconds since it started, d = its length, words = when each word is spoken. */
export type SceneInfo = {t: number; d: number; words: Word[]};

export type SceneResult = {
  world?: 'studio' | 'night' | 'warm';
  camera: CamKey[];
  tags?: TagSpec[];
  title?: TitleSpec;
  children: ReactNode;
};
export type Scene = (info: SceneInfo) => SceneResult;

export type VideoSpec = {id: string; title: string; voice?: string; scenes: {id: string; say: string}[]};
export type VoiceFile = Record<string, {file: string; duration: number; words: Word[]}>;
