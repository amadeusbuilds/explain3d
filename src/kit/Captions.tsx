import React from 'react';
import {AbsoluteFill, useVideoConfig} from 'remotion';
import {FONT} from './Stage';
import type {Word} from './types';

const chunk = (words: Word[]) => {
  const out: Word[][] = [];
  let line: Word[] = [];
  words.forEach((w) => {
    line.push(w);
    if (line.map((x) => x.text).join(' ').length >= 17 || line.length === 4 || /[.,!?:;]$/.test(w.text)) {
      out.push(line);
      line = [];
    }
  });
  if (line.length) out.push(line);
  return out;
};

/** Short captions. Each word lights up as it is spoken. */
export const Captions: React.FC<{words: Word[]; t: number}> = ({words, t}) => {
  const {width, height} = useVideoConfig();
  const s = width / 1080;
  const lines = chunk(words);
  const i = lines.findIndex((l, n) => t >= l[0].start - 0.05 && (n === lines.length - 1 || t < lines[n + 1][0].start - 0.05));
  if (i === -1) return null;
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', top: height * 0.735, width: '100%', display: 'flex', justifyContent: 'center'}}>
        <div style={{background: 'rgba(10,14,34,0.92)', borderRadius: 18 * s, padding: `${16 * s}px ${30 * s}px`, font: `800 ${62 * s}px/1.15 ${FONT}`, letterSpacing: -0.5 * s, whiteSpace: 'nowrap'}}>
          {lines[i].map((w, n) => (
            <span key={n} style={{color: t >= w.start - 0.03 ? '#ffffff' : '#8089ad'}}>{n ? ' ' : ''}{w.text}</span>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};
