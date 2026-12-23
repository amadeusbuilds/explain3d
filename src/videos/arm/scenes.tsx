import React from 'react';
import {add} from '../../kit/Anatomy';
import {armOf, Figure, type FigureProps} from '../../kit/Figure';
import {Glow} from '../../kit/materials';
import {lerp, pop, ramp, tremble, when} from '../../kit/motion';
import {Arrow, Dumbbell, Ruler} from '../../kit/Props';
import type {Scene, V3} from '../../kit/types';

const RED = '#ff5a48';
const GREEN = '#37e08a';
const GOLD = '#ffc22e';

/** Holding a dumbbell with the upper arm straight down. `up` = degrees the forearm is raised above level. */
const holding = (up: number): FigureProps => {
  const a = (up * Math.PI) / 180;
  const elbow: V3 = [-0.215, 1.13, 0];
  return {
    rightHand: add(elbow, [0, Math.sin(a), Math.cos(a)], 0.24),
    rightPalm: [0, Math.cos(a), -Math.sin(a)],
    rightHold: <Dumbbell />,
    elbows: 0,
  };
};

const Hinge: React.FC<{at: V3; k: number}> = ({at, k}) => (
  <mesh position={add(at, [-0.055, 0, 0])} rotation={[0, Math.PI / 2, 0]} scale={k}><torusGeometry args={[0.026, 0.0045, 14, 48]} /><Glow color={GOLD} /></mesh>
);

const hold: Scene = ({t, d, words}) => {
  const five = when(words, 'five', 0.3);
  const big = when(words, 'forty', 2.8);
  const pull = ramp(t, when(words, 'biceps', 1.6), 0.6);
  const pose = holding(tremble(t, 0.5 * pull));
  const arm = armOf(pose, 'rightArm');
  return {
    camera: [{t: 0, pos: [-1.25, 1.6, 1.95], look: [-0.1, 1.24, 0.08], fov: 38}, {t: d, pos: [-1.25, 1.52, 1.72], look: [-0.12, 1.33, 0.08], fov: 38}],
    title: {text: '40 KG OF PULL', from: big, color: RED},
    tags: [{at: arm.grip, text: '5 KG', from: five, color: GREEN, dx: -130, dy: 210}],
    children: <Figure {...pose} xray={['rightArm']} pull={{rightArm: pull}} mood="strain" look={{turn: -18, nod: 8}} />,
  };
};

const inside: Scene = ({t, d, words}) => {
  const muscle = when(words, 'muscle', 1.2);
  const tied = when(words, 'tied', 1.8);
  const pose = holding(0);
  const arm = armOf(pose, 'rightArm');
  return {
    camera: [{t: 0, pos: [-1.75, 1.5, 1.35], look: [-0.15, 1.2, 0.1], fov: 36}, {t: tied + 0.6, pos: [-1.72, 1.34, 0.5], look: [-0.215, 1.23, 0.16], fov: 34}, {t: d, pos: [-1.62, 1.32, 0.42], look: [-0.215, 1.23, 0.16], fov: 34}],
    tags: [
      {at: arm.biceps, text: 'BICEPS', from: muscle, color: '#ffffff', dx: 240, dy: -170},
      {at: arm.insert, text: 'TIED HERE', from: tied, color: RED, dx: 230, dy: -150},
    ],
    children: <Figure {...pose} xray inside={['rightArm']} pull={{rightArm: 0.3 + 0.2 * Math.sin(t * 5)}} />,
  };
};

const distance: Scene = ({t, d, words}) => {
  const four = when(words, 'four', 0.4);
  const hinge = when(words, 'hinge', 1.4);
  const far = when(words, 'thirty', 2.6);
  const pose = holding(0);
  const {elbow, insert, grip} = armOf(pose, 'rightArm');
  const row = (z: number, y: number): V3 => [-0.29, elbow[1] + y, z];
  return {
    camera: [{t: 0, pos: [-1.72, 1.24, 0.22], look: [-0.215, 1.19, 0.165], fov: 34}, {t: d, pos: [-1.8, 1.24, 0.22], look: [-0.215, 1.19, 0.165], fov: 34}],
    tags: [
      {at: row(insert[2] / 2, -0.075), text: '4 cm', from: four, color: RED, dx: 170, dy: 0},
      {at: add(elbow, [-0.06, 0, 0]), text: 'HINGE', from: hinge, color: GOLD, dx: -70, dy: -230},
      {at: row(grip[2] * 0.6, -0.12), text: '32 cm', from: far, color: GREEN, dx: 60, dy: 0},
    ],
    children: (
      <>
        <Figure {...pose} xray inside={['rightArm']} />
        <Hinge at={elbow} k={pop(t, hinge)} />
        <Ruler a={row(0, -0.075)} b={row(0.04, -0.075)} color={RED} grow={ramp(t, four - 0.1, 0.3)} thick={0.0035} />
        <Ruler a={row(0, -0.12)} b={row(grip[2], -0.12)} color={GREEN} grow={ramp(t, far - 0.2, 0.6)} thick={0.0035} />
      </>
    ),
  };
};

const lever: Scene = ({t, d, words}) => {
  const pullAt = when(words, 'pull', 1);
  const big = when(words, 'eight', 1.4);
  const weight = when(words, 'weight', 2.6);
  const pull = ramp(t, pullAt, 0.7);
  const pose = holding(tremble(t, 0.5 * pull));
  const {insert, grip} = armOf(pose, 'rightArm');
  // Arrow length = force. The red one is exactly eight times the green one.
  const unit = 0.045;
  const from: V3 = [-0.32, insert[1], insert[2]];
  const down: V3 = [-0.33, grip[1] - 0.075, grip[2]];
  return {
    world: 'night',
    camera: [{t: 0, pos: [-1.8, 1.3, 0.24], look: [-0.215, 1.25, 0.165], fov: 34}, {t: d, pos: [-1.95, 1.3, 0.24], look: [-0.215, 1.25, 0.165], fov: 34}],
    title: {text: '8x HARDER', from: big, color: RED},
    tags: [
      {at: add(from, [0, unit * 5, 0]), text: 'MUSCLE', from: pullAt, color: RED, dx: 230, dy: -60},
      {at: add(down, [0, -unit * 0.6, 0]), text: 'WEIGHT', from: weight, color: GREEN, dx: -190, dy: 10},
    ],
    children: (
      <>
        <Figure {...pose} xray inside={['rightArm']} pull={{rightArm: pull}} />
        <Arrow from={from} to={add(from, [0, unit * 8, 0])} color={RED} size={0.3} grow={ramp(t, pullAt, 0.9)} />
        <Arrow from={down} to={add(down, [0, -unit, 0])} color={GREEN} size={0.42} grow={pop(t, weight)} />
      </>
    ),
  };
};

const speed: Scene = ({t, d, words}) => {
  const one = when(words, 'one', 2.6);
  const eight = when(words, 'eight', 4.2);
  // Raising the hand 8 cm at 32 cm from the elbow is 14.5 degrees.
  const lift = ramp(t, one - 0.35, eight - one + 0.55);
  const pose = holding(lerp(-7.25, 7.25, lift));
  const low = armOf(holding(-7.25), 'rightArm');
  const now = armOf(pose, 'rightArm');
  const at = (p: V3, z: number, y = p[1]): V3 => [-0.31, y, p[2] + z];
  return {
    camera: [{t: 0, pos: [-1.95, 1.36, 0.6], look: [-0.215, 1.22, 0.17], fov: 34}, {t: d, pos: [-1.85, 1.3, 0.3], look: [-0.215, 1.22, 0.18], fov: 34}],
    tags: [
      {at: now.biceps, text: 'MUSCLE: 1 cm', from: one, color: RED, dx: 230, dy: -170},
      {at: at(low.grip, 0.075, (low.grip[1] + now.grip[1]) / 2), text: 'HAND: 8 cm', from: eight, color: GREEN, dx: -130, dy: 210},
    ],
    children: (
      <>
        <Figure {...pose} xray inside={['rightArm']} pull={{rightArm: lift}} />
        <Ruler a={at(low.grip, 0.075)} b={at(low.grip, 0.075, Math.max(now.grip[1], low.grip[1] + 0.001))} color={GREEN} grow={lift > 0.02 ? 1 : 0} thick={0.004} />
      </>
    ),
  };
};

const end: Scene = ({t, d, words}) => {
  const ask = when(words, 'what', 2.6);
  const curl = 20 + 22 * Math.sin(t * 3.2);
  return {
    world: 'night',
    camera: [{t: 0, pos: [0, 1.35, 2.9], look: [0, 1.12, 0], fov: 38}, {t: d, pos: [0, 1.35, 3.9], look: [0, 1.16, 0], fov: 38}],
    title: {text: 'WHAT SHOULD I\nX-RAY NEXT?', from: ask, color: GOLD},
    children: <Figure {...holding(curl)} turn={-38 + 60 * ramp(t, 0, d)} xray pull={{rightArm: 0.5 + 0.5 * Math.sin(t * 3.2)}} />,
  };
};

export const scenes: Record<string, Scene> = {hold, inside, distance, lever, speed, end};
