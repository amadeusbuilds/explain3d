import React from 'react';
import {Figure, Limb} from '../../kit/Figure';
import {Glow, Solid} from '../../kit/materials';
import {lerp, pop, ramp, tremble, when} from '../../kit/motion';
import {Arrow, Box, Ruler} from '../../kit/Props';
import type {Scene, V3} from '../../kit/types';

const HINGE: V3 = [-0.45, 0, 0];
const W = 0.9;
const H = 2.05;
const RED = '#ff4d4d';
const GREEN = '#37e08a';
const GOLD = '#ffc22e';

/** The door turns around its hinge. Positive degrees swing it away from the person. */
const Door: React.FC<{open?: number; xray?: boolean; glow?: number; wall?: boolean}> = ({open = 0, xray = false, glow = 0, wall = true}) => (
  <group>
    {wall && (
      <>
        <Box at={[-1.75, 1.8, -0.06]} size={[2.5, 3.6, 0.12]} color="#f4f7ff" />
        <Box at={[1.75, 1.8, -0.06]} size={[2.5, 3.6, 0.12]} color="#f4f7ff" />
        <Box at={[0, 2.86, -0.06]} size={[1.0, 1.48, 0.12]} color="#f4f7ff" />
        <Box at={[-0.49, 1.06, -0.02]} size={[0.07, 2.12, 0.18]} color="#1b2b6b" />
        <Box at={[0.49, 1.06, -0.02]} size={[0.07, 2.12, 0.18]} color="#1b2b6b" />
        <Box at={[0, 2.09, -0.02]} size={[1.05, 0.07, 0.18]} color="#1b2b6b" />
      </>
    )}
    <group position={HINGE} rotation={[0, (open * Math.PI) / 180, 0]}>
      <mesh castShadow={!xray} receiveShadow={!xray} position={[W / 2, H / 2, 0]}>
        <boxGeometry args={[W, H, 0.05]} />{xray ? <Glow color="#e9f6ff" opacity={0.28} /> : <Solid color="#e8503a" rim="#ffb59e" rimPower={0.2} />}
      </mesh>
      {xray && ([[[0, 0, 0], [W, 0, 0]], [[W, 0, 0], [W, H, 0]], [[W, H, 0], [0, H, 0]], [[0, H, 0], [0, 0, 0]]] as [V3, V3][]).map(([a, b], i) => (
        <Limb key={i} a={a} b={b} r={0.016}><Glow color="#ffffff" /></Limb>
      ))}
      {!xray && [0.55, 1.5].map((y) => (
        <mesh key={y} castShadow position={[W / 2, y, 0.028]}><boxGeometry args={[0.6, y > 1 ? 0.75 : 0.65, 0.018]} /><Solid color="#f2644c" rim="#ffb59e" rimPower={0.2} /></mesh>
      ))}
      <mesh castShadow position={[W - 0.08, 1.02, 0.07]}><sphereGeometry args={[0.04, 28, 20]} /><Solid color="#ffd76a" metalness={0.5} roughness={0.25} /></mesh>
      {[0.3, 1.02, 1.75].map((y) => (
        <mesh key={y} position={[0, y, 0.03]}><cylinderGeometry args={[0.022 + glow * 0.02, 0.022 + glow * 0.02, 0.15, 20]} /><meshStandardMaterial color="#d7deea" emissive={GOLD} emissiveIntensity={glow * 2} /></mesh>
      ))}
    </group>
  </group>
);

/** A point on the door: `along` metres from the hinge, after it has opened. */
const onDoor = (open: number, along: number, y: number, off = 0.06): V3 => {
  const a = (open * Math.PI) / 180;
  return [HINGE[0] + along * Math.cos(a) + off * Math.sin(a), y, -along * Math.sin(a) + off * Math.cos(a)];
};

/** The person faces the door (turn 180), so x and z flip. */
const reach = (at: V3, p: V3): V3 => [-(p[0] - at[0]), p[1] - at[1], -(p[2] - at[2])];

const hinge: Scene = ({t, d, words}) => {
  const strain = ramp(t, 0.1, 0.5);
  const open = 2.2 * ramp(t, 0.5, d) + tremble(t, 0.25 * strain);
  const at: V3 = [-0.3, 0, 0.72];
  const hand = onDoor(open, 0.1, 1.2, 0.1);
  return {
    camera: [{t: 0, pos: [2.0, 1.65, 2.9], look: [-0.15, 1.05, 0.2], fov: 40}, {t: d, pos: [1.8, 1.55, 2.6], look: [-0.15, 1.08, 0.2], fov: 39}],
    tags: [{at: onDoor(open, 0, 1.75), text: 'HINGE', from: when(words, 'hinge', 1), color: GOLD, dx: 190, dy: -150}],
    children: (
      <>
        <Door open={open} />
        <Figure at={at} turn={180} lean={20 * strain} crouch={0.07 * strain} mood="strain" look={{turn: -28}}
          leftHand={reach(at, [hand[0] - 0.03, hand[1] + tremble(t, 0.006), hand[2]])} rightHand={reach(at, [hand[0] + 0.06, hand[1] - 0.14, hand[2]])}
          leftFoot={[0.12, 0.05, 0.12]} rightFoot={[-0.13, 0.05, -0.42]} />
      </>
    ),
  };
};

const handle: Scene = ({t, d, words}) => {
  const go = when(words, 'finger', 1.4);
  const open = 62 * ramp(t, go - 0.5, 1.2);
  const at: V3 = [0.02, 0, lerp(0.78, 0.6, ramp(t, go - 0.4, 1))];
  const touch = onDoor(Math.min(open, 12), 0.72, 1.2, 0.03);
  const hand: V3 = [touch[0], touch[1], touch[2] + 0.2];
  return {
    camera: [{t: 0, pos: [2.2, 1.65, 2.9], look: [0.02, 1.05, 0.15], fov: 41}, {t: d, pos: [1.9, 1.75, 2.75], look: [0.05, 1.05, 0], fov: 40}],
    title: {text: 'ONE FINGER', from: go, color: GREEN},
    children: (
      <>
        <Door open={open} />
        <Box at={[0, 1.2, -2.6]} size={[5, 2.6, 0.1]} color="#ffcf6b" />
        <Figure at={at} turn={180} rightHand={reach(at, hand)} mood="happy" lean={3} look={{turn: -30}}
          leftFoot={[0.1, 0.05, 0.06]} rightFoot={[-0.1, 0.05, -0.12]} />
        <Limb a={hand} b={touch} r={0.017} r2={0.014}><Solid color="#c98f68" rim="#ffe0a0" /></Limb>
      </>
    ),
  };
};

const same: Scene = ({t, d, words}) => {
  const k = when(words, 'distance', 1.8);
  return {
    world: 'night',
    camera: [{t: 0, pos: [0, 2.2, 3.3], look: [0, 1.0, 0], fov: 40}, {t: d, pos: [0.25, 1.9, 3.0], look: [0, 1.05, 0], fov: 40}],
    tags: [
      {at: [-0.35, 1.25, 0.1], text: '10 cm', from: k - 0.3, color: RED, dx: -95, dy: -190},
      {at: [0.35, 0.8, 0.1], text: '80 cm', from: k, color: GREEN, dx: 90, dy: 170},
    ],
    children: (
      <>
        <Door wall={false} glow={0.5} />
        <Ruler a={[-0.45, 1.25, 0.1]} b={[-0.35, 1.25, 0.1]} color={RED} grow={ramp(t, k - 0.5, 0.4)} thick={0.013} />
        <Ruler a={[-0.45, 0.8, 0.1]} b={[0.35, 0.8, 0.1]} color={GREEN} grow={ramp(t, k - 0.3, 0.6)} thick={0.013} />
      </>
    ),
  };
};

const lever: Scene = ({t, d, words}) => {
  const push = when(words, 'push', 2.6);
  const dist = when(words, 'distance', 3.6);
  const open = 24 * ramp(t, push, 1.6);
  const a = (open * Math.PI) / 180;
  const tip = onDoor(open, 0.8, 1.05, 0.04);
  const tail: V3 = [tip[0] + 0.55 * Math.sin(a), 1.05, tip[2] + 0.55 * Math.cos(a)];
  return {
    camera: [{t: 0, pos: [1.3, 2.1, 2.9], look: [-0.05, 1.0, 0], fov: 40}, {t: d, pos: [0.9, 3.0, 2.5], look: [-0.02, 1.0, -0.05], fov: 40}],
    tags: [
      {at: onDoor(open, 0, 1.75, 0), text: 'TURNS HERE', from: when(words, 'lever', 0.6), to: push - 0.2, color: GOLD, dx: 120, dy: -170},
      {at: tail, text: 'PUSH', from: push, color: RED, dx: -170, dy: 10},
      {at: onDoor(open, 0.4, 1.4, 0.06), text: 'DISTANCE', from: dist, color: GREEN, dx: 60, dy: -230},
    ],
    children: (
      <>
        <Door wall={false} xray open={open} glow={0.6 + 0.4 * Math.sin(t * 5)} />
        <Arrow from={tail} to={tip} color={RED} size={1.3} grow={pop(t, push)} />
        <Ruler a={onDoor(open, 0, 1.4, 0.06)} b={onDoor(open, 0.8, 1.4, 0.06)} color={GREEN} grow={ramp(t, dist - 0.2, 0.5)} thick={0.013} />
      </>
    ),
  };
};

const eight: Scene = ({t, d, words}) => {
  const big = when(words, 'eight', 2);
  const small = when(words, 'eighty', 3.6);
  // Eight arrows against one, so the picture shows the real ratio.
  return {
    world: 'night',
    camera: [{t: 0, pos: [1.9, 2.0, 3.2], look: [0, 0.95, 0.15], fov: 42}, {t: d, pos: [2.2, 1.85, 2.9], look: [0, 0.95, 0.15], fov: 42}],
    title: {text: '8x THE PUSH', from: big, color: RED},
    tags: [
      {at: [-0.35, 0.68, 0.5], text: '10 cm', from: big, color: RED, dx: 10, dy: 95},
      {at: [0.35, 1.02, 0.5], text: '80 cm', from: small, color: GREEN, dx: 70, dy: 130},
    ],
    children: (
      <>
        <Door wall={false} glow={0.4} />
        {Array.from({length: 8}, (_, i) => (
          <Arrow key={i} from={[-0.35, 0.68 + i * 0.15, 0.55]} to={[-0.35, 0.68 + i * 0.15, 0.06]} color={RED} size={0.95} grow={pop(t, big - 0.2 + i * 0.07)} />
        ))}
        <Arrow from={[0.35, 1.02, 0.55]} to={[0.35, 1.02, 0.06]} color={GREEN} size={0.95} grow={pop(t, small - 0.15)} />
      </>
    ),
  };
};

const end: Scene = ({t, d, words}) => {
  const ask = when(words, 'what', 2.4);
  const wave = ramp(t, ask, 0.4);
  return {
    camera: [{t: 0, pos: [0.75, 1.55, 4.6], look: [0.56, 1.12, 0.2], fov: 40}, {t: d, pos: [0.7, 1.55, 4.1], look: [0.66, 1.2, 0.2], fov: 40}],
    title: {text: 'WHAT ELSE\nIS A LEVER?', from: ask, color: GOLD},
    tags: [{at: onDoor(0, W - 0.08, 1.02, 0.1), text: 'FAR SIDE', from: when(words, 'far', 1.2), to: ask - 0.2, color: GREEN, dx: -150, dy: -130}],
    children: (
      <>
        <Door />
        <Figure at={[0.95, 0, 0.55]} turn={-14} mood="happy" look={{turn: 6}}
          rightHand={[lerp(-0.3, -0.5, wave), lerp(0.88, 1.5, wave) + Math.sin(t * 11) * 0.03 * wave, lerp(0.05, 0.16, wave)]} />
      </>
    ),
  };
};

export const scenes: Record<string, Scene> = {hinge, handle, same, lever, eight, end};
