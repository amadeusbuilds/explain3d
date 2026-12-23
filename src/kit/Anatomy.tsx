import React from 'react';
import * as THREE from 'three';
import {lerp, mix3} from './motion';
import {capsule, polygonize, roundBox, smin} from './sdf';
import type {V3} from './types';

// Shapes and textures are made once, then reused on every frame.
const store: Record<string, unknown> = {};
const once = <T,>(key: string, make: () => T): T => (store[key] ??= make()) as T;

export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a: V3, b: V3): V3 => add(a, b, -1);
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** The part of `a` that is square to direction `u`. */
const square = (a: V3, u: V3): V3 => add(a, u, -dot(a, u));

/** Turns things so +y points along `dir` and +z points as close to `front` as it can. */
export const facing = (dir: V3, front: V3) => {
  const y = unit(dir);
  let z = square(front, y);
  if (Math.hypot(...z) < 1e-4) z = square([1, 0, 0], y);
  z = unit(z);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...cross(y, z)), new THREE.Vector3(...y), new THREE.Vector3(...z)));
};

const random = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

const paint = (draw: (g: CanvasRenderingContext2D, r: () => number) => void, repeat: [number, number], seed: number) => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  draw(canvas.getContext('2d')!, random(seed));
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  return t;
};

const fibres = () => once('fibres', () => paint((g, r) => {
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 130; i++) {
    const x = r() * 256;
    g.strokeStyle = i % 3 ? `rgba(150,40,50,${0.12 + r() * 0.24})` : 'rgba(255,255,255,0.4)';
    g.lineWidth = 1 + r() * 2.5;
    g.beginPath();
    g.moveTo(x, 0);
    g.bezierCurveTo(x + 6, 80, x - 6, 180, x, 256);
    g.stroke();
  }
}, [3, 1], 17));

const pores = () => once('pores', () => paint((g, r) => {
  g.fillStyle = '#808080';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(${r() < 0.5 ? '40,40,40' : '210,210,210'},${0.08 + r() * 0.12})`;
    g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 2 + r() * 7);
  }
}, [2, 3], 23));

const lathe = (key: string, radius: (v: number) => number, flat = 1) => once(key, () => {
  const points = Array.from({length: 65}, (_, i) => new THREE.Vector2(Math.max(0.0001, radius(i / 64)), i / 64));
  const g = new THREE.LatheGeometry(points, 36);
  g.scale(1, 1, flat);
  g.computeVertexNormals();
  return g;
});

/** A long shape from a to b. The geometry runs along +y from 0 to 1. */
const Between: React.FC<{a: V3; b: V3; geometry: THREE.BufferGeometry; r: number; r2?: number; front?: V3; children: React.ReactNode}> = ({a, b, geometry, r, r2 = r, front = [0, 0, 1], children}) => {
  const d = sub(b, a);
  const length = Math.hypot(...d);
  if (length < 1e-4) return null;
  return <mesh castShadow geometry={geometry} position={a} quaternion={facing(d, front)} scale={[r, length, r2]}>{children}</mesh>;
};

export const BoneSkin: React.FC<{color?: string; glow?: number}> = ({color = '#f3f1e8', glow = 0.16}) => (
  <meshPhysicalMaterial color={color} roughness={0.55} clearcoat={0.35} clearcoatRoughness={0.4} bumpMap={pores()} bumpScale={0.6} emissive={color} emissiveIntensity={glow} />
);

const bump = (v: number, at: number, width: number, height: number) => Math.exp(-((v - at) ** 2) / width) * height;
const capEnds = (v: number) => Math.sqrt(Math.min(1, Math.sin(Math.PI * Math.min(v, 1 - v)) * 7 + 0.02));
const BONES = {
  plain: (v: number) => 0.55 + bump(v, 0.03, 0.004, 0.9) + bump(v, 0.97, 0.004, 0.75),
  /** Upper arm */
  humerus: (v: number) => 0.52 + bump(v, 0.02, 0.0035, 0.9) + bump(v, 0.96, 0.006, 0.55),
  /** Forearm, thumb side: wide at the wrist */
  radius: (v: number) => 0.5 * (0.85 + 0.35 * v) + bump(v, 0.02, 0.0012, 0.32) - bump(v, 0.07, 0.0015, 0.12) + bump(v, 0.95, 0.004, 0.62),
  /** Forearm, little-finger side: wide at the elbow */
  ulna: (v: number) => 0.5 * (1.15 - 0.4 * v) + bump(v, 0.03, 0.0025, 0.75) + bump(v, 0.97, 0.0016, 0.25),
};
/** A long bone from a to b. */
export const Bone: React.FC<{a: V3; b: V3; r?: number; kind?: keyof typeof BONES; front?: V3; color?: string; glow?: number}> = ({a, b, r = 0.012, kind = 'plain', front, color, glow}) => (
  <Between a={a} b={b} r={r} front={front} geometry={lathe(`bone-${kind}`, (v) => BONES[kind](v) * capEnds(v), 0.82)}><BoneSkin color={color} glow={glow} /></Between>
);

/** A muscle from a to b. `pull` (0 to 1) makes it glow and swell. */
export const Muscle: React.FC<{a: V3; b: V3; r: number; r2?: number; pull?: number; front?: V3; color?: string}> = ({a, b, r, r2 = r, pull = 0, front, color = '#df7f7a'}) => (
  <Between a={a} b={b} r={r * (1 + 0.14 * pull)} r2={r2 * (1 + 0.14 * pull)} front={front} geometry={lathe('muscle', (v) => Math.sin(Math.PI * v) ** 0.75 * (v < 0.5 ? 1 : 1 - 0.18 * (v - 0.5)))}>
    <meshPhysicalMaterial color={color} map={fibres()} bumpMap={fibres()} bumpScale={1.2} roughness={0.5} clearcoat={0.55} clearcoatRoughness={0.32} sheen={0.6} sheenColor="#ffc2b8" emissive="#ff4a2a" emissiveIntensity={0.05 + 0.4 * pull} />
  </Between>
);

const rope = () => once('rope', () => {
  const strands = Array.from({length: 3}, (_, s) => {
    const curve = new THREE.CatmullRomCurve3(Array.from({length: 50}, (_, i) => {
      const angle = (i / 49) * Math.PI * 5 + (s * Math.PI * 2) / 3;
      return new THREE.Vector3(Math.cos(angle) * 0.5, i / 49, Math.sin(angle) * 0.5);
    }));
    return new THREE.TubeGeometry(curve, 90, 0.52, 10);
  });
  // The strands are thin tubes squeezed by the mesh scale, so give them clean outward normals.
  const merged = new THREE.BufferGeometry();
  const position: number[] = [];
  const normal: number[] = [];
  const index: number[] = [];
  strands.forEach((g, s) => {
    const offset = position.length / 3;
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const ring = Math.floor(i / 11) / 90;
      const angle = ring * Math.PI * 5 + (s * Math.PI * 2) / 3;
      const around = ((i % 11) / 10) * Math.PI * 2;
      const [nx, nz] = [Math.cos(around), Math.sin(around)];
      position.push(Math.cos(angle) * 0.5 + nx * 0.52, ring, Math.sin(angle) * 0.5 + nz * 0.52);
      normal.push(nx, 0, nz);
    }
    for (const i of Array.from(g.getIndex()!.array)) index.push(i + offset);
  });
  merged.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  merged.setIndex(index);
  return merged;
});
/** A tendon, drawn as a twisted rope so it reads as "this is what holds on". `pull` makes it glow. */
export const Tendon: React.FC<{a: V3; b: V3; r?: number; pull?: number; color?: string}> = ({a, b, r = 0.006, pull = 0, color = '#ff4a3d'}) => (
  <Between a={a} b={b} r={r} geometry={rope()}>
    <meshPhysicalMaterial color={color} side={THREE.DoubleSide} roughness={0.4} clearcoat={0.4} emissive={color} emissiveIntensity={0.25 + 0.9 * pull} />
  </Between>
);

const SHAPES = {
  upperArm: (v: number) => 1 + 0.1 * Math.sin(Math.PI * v) - 0.26 * v,
  forearm: (v: number) => 0.92 + bump(v, 0.24, 0.05, 0.2) - 0.36 * v,
  thigh: (v: number) => 1.02 + 0.06 * Math.sin(Math.PI * v) - 0.36 * v,
  calf: (v: number) => 0.84 + bump(v, 0.27, 0.035, 0.26) - 0.3 * v,
};
/** Skin of a limb from a to b, with a real outline. Give it a material: `Solid` or `XRay`. */
export const Flesh: React.FC<{a: V3; b: V3; r: number; kind: keyof typeof SHAPES; children: React.ReactNode}> = ({a, b, r, kind, children}) => (
  <Between a={a} b={b} r={r} geometry={lathe(`flesh-${kind}`, SHAPES[kind])}>{children}</Between>
);

/** Middle of the grip in the hand's own space, in metres: +y to the fingertips, palm towards -z. */
export const GRIP: V3 = [0, 0.083, -0.025];
const fist = () => once('fist', () => {
  // Centimetres while building. Fingers curl round a bar of radius R.
  const R = 1.45;
  const [cy, cz] = [8.3, -2.5];
  const fingers = [{x: 2.45, r: 0.9, y: 8.5, end: -2.35}, {x: 0.8, r: 0.97, y: 8.85, end: -2.6}, {x: -0.88, r: 0.92, y: 8.6, end: -2.5}, {x: -2.42, r: 0.8, y: 8.0, end: -2.2}];
  const chains = fingers.map((f) => {
    const reach = R + f.r * 1.02;
    const start = Math.atan2(-0.3 - cz, f.y - cy);
    const points: {p: V3; r: number}[] = [{p: [f.x, f.y, -0.3], r: f.r * 1.05}];
    for (let i = 1; i <= 9; i++) {
      const u = i / 9;
      const angle = lerp(start, f.end, u);
      points.push({p: [f.x * (1 - 0.08 * u), cy + reach * Math.cos(angle), cz + reach * Math.sin(angle)], r: f.r * lerp(1, 0.78, u)});
    }
    return points;
  });
  chains.push([{p: [3.2, 2.4, -0.4], r: 1.35}, {p: [3.7, 4.4, -2.2], r: 1.18}, {p: [3.1, 5.6, cz - R - 0.6], r: 1.02}, {p: [1.7, 6.6, cz - R - 1.15], r: 0.86}]);
  const g = polygonize((x, y, z) => {
    let d = roundBox(x, y, z, [0.1, 4.6, -0.05], [2.95, 3.55, 0.5], 0.95);
    d = smin(d, capsule(x, y, z * 1.2, [0, -3, 0], [0, 1, 0], 2.55, 2.3) / 1.1, 1.4);
    d = smin(d, capsule(x, y, z, [2.3, 1.9, -0.55], [2.75, 4.6, -0.95], 1.55, 1.25), 0.9);
    d = smin(d, capsule(x, y, z, [-2.5, 2.3, -0.4], [-2.55, 6.5, -0.55], 1.05, 0.95), 0.8);
    chains.forEach((chain, n) => {
      let e = 1e9;
      for (let i = 0; i < chain.length - 1; i++) e = Math.min(e, capsule(x, y, z, chain[i].p, chain[i + 1].p, chain[i].r, chain[i + 1].r));
      d = smin(d, e, n === 4 ? 0.9 : 0.45);
    });
    return d;
  }, [-4.6, -6, cz - R - 2.6], [5.6, cy + R + 2.6, 2.6], 0.2);
  g.scale(0.01, 0.01, 0.01);
  return g;
});

/** A hand closed round a bar. `wrist` and `elbow` place it, `palm` is where the palm faces. Children sit in the grip. */
export const Hand: React.FC<{side: 1 | -1; elbow: V3; wrist: V3; palm: V3; skin: React.ReactNode; children?: React.ReactNode}> = ({side, elbow, wrist, palm, skin, children}) => (
  <group position={wrist} quaternion={facing(sub(wrist, elbow), [-palm[0], -palm[1], -palm[2]])}>
    <mesh castShadow geometry={fist()} scale={[side, 1, 1]}>{skin}</mesh>
    {children && <group position={GRIP}>{children}</group>}
  </group>
);

/** Bones of a closed hand, in the same space as `Hand`. */
const HandBones: React.FC<{side: 1 | -1; elbow: V3; wrist: V3; palm: V3}> = ({side, elbow, wrist, palm}) => (
  <group position={wrist} quaternion={facing(sub(wrist, elbow), [-palm[0], -palm[1], -palm[2]])}>
    <group scale={[side, 1, 1]}>
      {[[-0.012, 0.006], [0.006, 0.004], [0.02, 0.01], [-0.005, 0.018], [0.013, 0.02]].map(([x, y], i) => (
        <mesh key={i} position={[x, y, 0]} scale={0.0085}><sphereGeometry args={[1, 16, 12]} /><BoneSkin /></mesh>
      ))}
      {[0.0245, 0.008, -0.0088, -0.0242].map((x, i) => {
        const y = [0.083, 0.086, 0.083, 0.078][i];
        const knuckle: V3 = [x, y, -0.001];
        const middle: V3 = [x, 0.107, -0.02];
        const tip: V3 = [x * 0.95, 0.1, -0.043];
        return (
          <React.Fragment key={i}>
            <Bone a={[x * 0.55, 0.024, 0]} b={knuckle} r={0.0058} />
            <Bone a={knuckle} b={middle} r={0.0052} />
            <Bone a={middle} b={tip} r={0.0045} />
          </React.Fragment>
        );
      })}
      <Bone a={[0.024, 0.016, -0.003]} b={[0.036, 0.046, -0.022]} r={0.0062} />
      <Bone a={[0.036, 0.046, -0.022]} b={[0.024, 0.062, -0.047]} r={0.0055} />
    </group>
  </group>
);

/** Where the parts of an arm sit. The biceps is tied to the forearm 4 cm past the elbow. */
export const armPoints = (shoulder: V3, elbow: V3, wrist: V3, side: 1 | -1) => {
  const u = unit(sub(elbow, shoulder));
  const fore = unit(sub(wrist, elbow));
  let front = square(fore, u);
  if (Math.hypot(...front) < 0.12) front = square([0, 0, 1], u);
  front = unit(front);
  const out = cross(u, front);
  const on = (v: number, f: number, o = 0): V3 => add(add(mix3(shoulder, elbow, v), front, f), out, o);
  const upSide = unit(square(add([0, 0, 0], u, -1), fore));
  const insert = add(add(elbow, fore, 0.04), Math.abs(dot(u, fore)) > 0.95 ? front : upSide, 0.012);
  return {u, fore, front, out, on, insert, bicepsTop: on(0.1, 0.018), bicepsEnd: on(0.76, 0.03), biceps: on(0.43, 0.026), side};
};

/** Bones and muscles of an arm. */
export const ArmInside: React.FC<{shoulder: V3; elbow: V3; wrist: V3; side: 1 | -1; palm: V3; pull?: number; muscles?: boolean}> = ({shoulder, elbow, wrist, side, palm, pull = 0, muscles = true}) => {
  const p = armPoints(shoulder, elbow, wrist, side);
  const thumb = cross(p.fore, palm);
  const t = add([0, 0, 0], unit(thumb), side * 0.012);
  return (
    <group>
      <Bone a={p.on(-0.03, -0.002)} b={elbow} kind="humerus" r={0.0125} front={p.front} />
      <mesh position={p.on(0, -0.004)} scale={0.022}><sphereGeometry args={[1, 28, 20]} /><BoneSkin /></mesh>
      <Bone a={add(elbow, t, 0.8)} b={add(wrist, t, 1)} kind="radius" r={0.009} />
      <Bone a={add(add(elbow, t, -0.9), p.fore, -0.012)} b={add(wrist, t, -1)} kind="ulna" r={0.009} />
      <HandBones side={side} elbow={elbow} wrist={wrist} palm={palm} />
      {muscles && (
        <>
          <Muscle a={p.on(0.08, -0.022)} b={p.on(0.92, -0.018)} r={0.022} r2={0.018} front={p.front} color="#c7696a" />
          <Muscle a={p.on(0.48, 0.01)} b={add(elbow, p.fore, 0.02)} r={0.016} front={p.front} color="#c7696a" />
          <Muscle a={p.bicepsTop} b={p.bicepsEnd} r={0.023} r2={0.026} front={p.front} pull={pull} />
          <Tendon a={mix3(p.bicepsEnd, p.bicepsTop, 0.03)} b={p.insert} pull={pull} />
          <Tendon a={p.bicepsTop} b={p.on(-0.02, 0.012)} r={0.004} color="#f3e6d8" />
          <Muscle a={add(p.on(0.93, 0), t, 1.1)} b={add(mix3(elbow, wrist, 0.72), t, 0.9)} r={0.014} color="#d47472" />
          <Muscle a={add(p.on(0.95, 0), t, -1.3)} b={add(mix3(elbow, wrist, 0.7), t, -0.9)} r={0.014} color="#c7696a" />
        </>
      )}
    </group>
  );
};

/** Bones and muscles of a leg. */
export const LegInside: React.FC<{hip: V3; knee: V3; ankle: V3; side: 1 | -1; pull?: number; muscles?: boolean}> = ({hip, knee, ankle, side, pull = 0, muscles = true}) => {
  const thigh = unit(sub(knee, hip));
  const front = unit(square([0, 0, 1], thigh));
  const shin = unit(sub(ankle, knee));
  const back = unit(square([0, 0, -1], shin));
  const on = (v: number, f: number, o = 0): V3 => add(add(mix3(hip, knee, v), front, f), [side, 0, 0], o);
  const low = (v: number, f: number, o = 0): V3 => add(add(mix3(knee, ankle, v), back, f), [side, 0, 0], o);
  return (
    <group>
      <Bone a={on(0, 0)} b={on(0.98, 0)} kind="humerus" r={0.017} />
      <mesh position={on(0, 0, -0.012)} scale={0.024}><sphereGeometry args={[1, 24, 16]} /><BoneSkin /></mesh>
      <Bone a={low(0.02, 0, -0.006)} b={low(1, 0, -0.004)} r={0.0145} />
      <Bone a={low(0.05, 0.008, 0.024)} b={low(1.02, 0.004, 0.02)} r={0.0065} />
      <mesh position={on(0.98, 0.04)} scale={[0.02, 0.022, 0.011]}><sphereGeometry args={[1, 20, 14]} /><BoneSkin /></mesh>
      <Bone a={add(ankle, [0, -0.02, -0.05])} b={add(ankle, [0, -0.04, 0.12])} r={0.011} />
      {muscles && (
        <>
          <Muscle a={on(0.06, 0.03, 0.012)} b={on(0.9, 0.034, 0.012)} r={0.032} r2={0.026} pull={pull} />
          <Muscle a={on(0.2, 0.02, -0.03)} b={on(0.93, 0.024, -0.024)} r={0.022} pull={pull} color="#d47472" />
          <Muscle a={on(0.05, -0.034)} b={on(0.95, -0.03)} r={0.026} color="#c7696a" />
          <Tendon a={on(0.88, 0.036)} b={low(0.1, -0.022)} r={0.006} color="#f3e6d8" />
          <Muscle a={low(0.02, 0.026, 0.012)} b={low(0.58, 0.028, 0.008)} r={0.024} />
          <Muscle a={low(0.02, 0.026, -0.02)} b={low(0.62, 0.028, -0.012)} r={0.025} />
          <Tendon a={low(0.56, 0.028)} b={add(ankle, [0, -0.02, -0.045])} r={0.005} color="#f3e6d8" />
        </>
      )}
    </group>
  );
};

/** Spine, ribs, collarbones, hips and skull, in the upright body's own space: y = 0 at the hips. */
export const TorsoInside: React.FC = () => (
  <group>
    {Array.from({length: 18}, (_, i) => {
      const y = i * 0.037;
      const z = -0.055 + 0.018 * Math.sin((i / 17) * Math.PI * 2);
      return (
        <group key={i} position={[0, y, z]}>
          <mesh castShadow><cylinderGeometry args={[0.02 - i * 0.0004, 0.021 - i * 0.0004, 0.025, 20]} /><BoneSkin /></mesh>
          <mesh position={[0, -0.004, -0.024]} rotation={[0.5, 0, 0]}><boxGeometry args={[0.008, 0.012, 0.03]} /><BoneSkin /></mesh>
        </group>
      );
    })}
    {Array.from({length: 9}, (_, i) => {
      const y = 0.5 - i * 0.034;
      const w = 0.082 + 0.05 * Math.sin(((i + 1.2) / 10) * Math.PI * 0.72);
      return [1, -1].map((s) => {
        const front = i < 7 ? 0.014 : 0.06;
        const curve = new THREE.CatmullRomCurve3([[0.014, 0, -0.058], [w * 0.72, 0.006, -0.082], [w, -0.018, -0.01], [w * 0.72, -0.045, 0.066], [front, -0.05, 0.088]].map(([x, dy, z]) => new THREE.Vector3(x * s, dy, z)));
        return <mesh key={`${i}${s}`} position={[0, y, 0]}><tubeGeometry args={[curve, 40, 0.0052, 10]} /><BoneSkin /></mesh>;
      });
    })}
    <mesh position={[0, 0.36, 0.09]} scale={[0.016, 0.1, 0.007]}><sphereGeometry args={[1, 20, 20]} /><BoneSkin /></mesh>
    {[1, -1].map((s) => (
      <React.Fragment key={s}>
        <Bone a={[0.015 * s, 0.505, 0.075]} b={[0.19 * s, 0.525, 0]} r={0.0065} />
        <mesh position={[0.1 * s, 0.42, -0.088]} rotation={[0.12, 0.25 * s, 0.2 * s]} scale={[0.042, 0.066, 0.006]}><sphereGeometry args={[1, 24, 20]} /><BoneSkin /></mesh>
        <mesh position={[0.066 * s, 0.02, -0.02]} rotation={[0.35, 0.5 * s, -0.45 * s]} scale={[0.062, 0.062, 0.018]}><sphereGeometry args={[1, 28, 20]} /><BoneSkin /></mesh>
      </React.Fragment>
    ))}
    <group position={[0, 0.755, 0.012]}>
      <mesh castShadow position={[0, 0.02, -0.01]} scale={[0.078, 0.086, 0.094]}><sphereGeometry args={[1, 36, 28]} /><BoneSkin /></mesh>
      <mesh position={[0, -0.04, 0.036]} scale={[0.05, 0.052, 0.046]}><sphereGeometry args={[1, 28, 20]} /><BoneSkin /></mesh>
      {[1, -1].map((s) => <mesh key={s} position={[0.029 * s, 0.002, 0.072]} scale={[0.017, 0.016, 0.012]}><sphereGeometry args={[1, 20, 14]} /><meshBasicMaterial color="#2a3a6e" /></mesh>)}
      <mesh position={[0, -0.03, 0.079]} scale={[0.008, 0.012, 0.006]}><sphereGeometry args={[1, 16, 12]} /><meshBasicMaterial color="#2a3a6e" /></mesh>
      <mesh position={[0, -0.064, 0.073]}><boxGeometry args={[0.04, 0.003, 0.012]} /><meshBasicMaterial color="#8d8a80" /></mesh>
    </group>
  </group>
);
