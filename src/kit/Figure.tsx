import React from 'react';
import * as THREE from 'three';
import {add, armPoints, ArmInside, facing, Flesh, GRIP, Hand, LegInside, TorsoInside} from './Anatomy';
import {mix3} from './motion';
import {Solid} from './materials';
import type {V3} from './types';
import {XRay} from './xray';

const UP = new THREE.Vector3(0, 1, 0);

/** A plain rounded stick from a to b. */
export const Limb: React.FC<{a: V3; b: V3; r: number; r2?: number; children: React.ReactNode}> = ({a, b, r, r2 = r, children}) => {
  const A = new THREE.Vector3(...a);
  const B = new THREE.Vector3(...b);
  const dir = B.clone().sub(A);
  const length = Math.max(dir.length(), 0.001);
  const q = new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize());
  return (
    <group position={A.clone().add(B).multiplyScalar(0.5)} quaternion={q}>
      <mesh castShadow><cylinderGeometry args={[r2, r, length, 24]} />{children}</mesh>
      <mesh castShadow position={[0, -length / 2, 0]}><sphereGeometry args={[r, 24, 16]} />{children}</mesh>
      <mesh castShadow position={[0, length / 2, 0]}><sphereGeometry args={[r2, 24, 16]} />{children}</mesh>
    </group>
  );
};

const Ball: React.FC<{at: V3; r: number; children: React.ReactNode}> = ({at, r, children}) => (
  <mesh castShadow position={at}><sphereGeometry args={[r, 32, 22]} />{children}</mesh>
);

/** Two-bone reach: where the elbow or knee goes so the limb ends at `target`. */
const bend = (root: V3, target: V3, l1: number, l2: number, hint: V3): {mid: V3; end: V3} => {
  const R = new THREE.Vector3(...root);
  const to = new THREE.Vector3(...target).sub(R);
  const d = THREE.MathUtils.clamp(to.length(), Math.abs(l1 - l2) + 0.01, l1 + l2 - 0.002);
  const dir = to.normalize();
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  const h = new THREE.Vector3(...hint);
  h.sub(dir.clone().multiplyScalar(h.dot(dir))).normalize();
  const mid = R.clone().addScaledVector(dir, along).addScaledVector(h, out);
  const end = R.clone().addScaledVector(dir, d);
  return {mid: mid.toArray() as V3, end: end.toArray() as V3};
};

export type Part = 'leftArm' | 'rightArm' | 'leftLeg' | 'rightLeg' | 'torso';

export type FigureProps = {
  at?: V3;
  /** Degrees. 0 faces +z, towards the default camera. */
  turn?: number;
  /** Where each wrist goes, in the figure's own space. Left is +x. Leave out for arms at rest. */
  leftHand?: V3;
  rightHand?: V3;
  /** Which way each palm faces, in the figure's own space. Default: inwards. */
  leftPalm?: V3;
  rightPalm?: V3;
  /** Something gripped in the hand. Its bar should run along x. */
  leftHold?: React.ReactNode;
  rightHold?: React.ReactNode;
  /** How far the elbows stick out. 0 = tucked in, 0.5 = relaxed. */
  elbows?: number;
  /** Feet, in the figure's own space. */
  leftFoot?: V3;
  rightFoot?: V3;
  /** Degrees the upper body leans forward. */
  lean?: number;
  /** Degrees the head turns and nods. */
  look?: {turn?: number; nod?: number};
  /** Metres the hips drop. */
  crouch?: number;
  shirt?: string;
  trousers?: string;
  skin?: string;
  hair?: string;
  mood?: 'calm' | 'strain' | 'happy';
  /** Glass skin. `true` for the whole body, or a list such as ['rightArm']. */
  xray?: boolean | Part[];
  /** Which parts show bones and muscles. Default: everything that is glass. */
  inside?: Part[];
  muscles?: boolean;
  /** 0 to 1: how hard the muscles in a part are working. They glow and swell. */
  pull?: Partial<Record<Part, number>>;
  glass?: string;
};

const UPPER_ARM = 0.3;
const FOREARM = 0.24;

/** All the joints, in the figure's own space. */
const solve = ({leftHand, rightHand, leftFoot = [0.11, 0.05, 0], rightFoot = [-0.11, 0.05, 0], lean = 0, crouch = 0, elbows = 0.5}: FigureProps) => {
  const hipY = 0.93 - crouch;
  const L = (lean * Math.PI) / 180;
  // Points on the upper body are written upright, then leaned around the hips.
  const up = (x: number, y: number, z = 0): V3 => [x, hipY + y * Math.cos(L) - z * Math.sin(L), y * Math.sin(L) + z * Math.cos(L)];
  const arm = (side: 1 | -1, hand?: V3) => {
    const shoulder = up(0.215 * side, 0.5);
    const {mid, end} = bend(shoulder, hand ?? up(0.27 * side, -0.02, 0.05), UPPER_ARM, FOREARM, [elbows * side, -0.7, -0.5]);
    return {shoulder, elbow: mid, wrist: end};
  };
  const leg = (side: 1 | -1, foot: V3) => {
    const hip: V3 = [0.1 * side, hipY, 0];
    const {mid, end} = bend(hip, [foot[0], foot[1] + 0.04, foot[2]], 0.45, 0.44, [0.05 * side, 0, 1]);
    return {hip, knee: mid, ankle: end};
  };
  return {L, up, hipY, leftArm: arm(1, leftHand), rightArm: arm(-1, rightHand), leftLeg: leg(1, leftFoot), rightLeg: leg(-1, rightFoot)};
};

/** World positions of an arm's joints and parts, for labels, arrows and rulers. Pass the same props as the figure. */
export const armOf = (props: FigureProps, which: 'leftArm' | 'rightArm') => {
  const {shoulder, elbow, wrist} = solve(props)[which];
  const side = which === 'leftArm' ? 1 : -1;
  const p = armPoints(shoulder, elbow, wrist, side);
  const palm = (side === 1 ? props.leftPalm : props.rightPalm) ?? [-side, 0, 0];
  const grip = new THREE.Vector3(...GRIP).applyQuaternion(facing(add(wrist, elbow, -1), [-palm[0], -palm[1], -palm[2]])).add(new THREE.Vector3(...wrist)).toArray() as V3;
  const world = (v: V3): V3 => {
    const w = new THREE.Vector3(...v).applyAxisAngle(UP, ((props.turn ?? 0) * Math.PI) / 180);
    return add([w.x, w.y, w.z], props.at ?? [0, 0, 0]);
  };
  return {shoulder: world(shoulder), elbow: world(elbow), wrist: world(wrist), grip: world(grip), biceps: world(p.biceps), insert: world(p.insert), bicepsEnd: world(p.bicepsEnd)};
};

/** A simple 1.78 m person. Pose it by saying where the wrists and feet go. */
export const Figure: React.FC<FigureProps> = (props) => {
  const {at = [0, 0, 0], turn = 0, look = {}, shirt = '#ffb800', trousers = '#26305c', skin = '#c98f68', hair = '#3a2a22', mood = 'calm', xray = false, muscles = true, pull = {}, glass = '#ffc22e'} = props;
  const j = solve(props);
  const {up, L} = j;
  const clear = (part: Part) => xray === true || (Array.isArray(xray) && xray.includes(part));
  const shows = (part: Part) => clear(part) && (!props.inside || props.inside.includes(part));
  const m = (part: Part, color: string, rim = '#ffe0a0') => (clear(part) ? <XRay color={glass} /> : <Solid color={color} rim={rim} />);

  const arm = (side: 1 | -1) => {
    const part = side === 1 ? 'leftArm' : 'rightArm';
    const {shoulder, elbow, wrist} = j[part];
    const palm = (side === 1 ? props.leftPalm : props.rightPalm) ?? ([-side, 0, 0] as V3);
    const hold = side === 1 ? props.leftHold : props.rightHold;
    const sleeve = mix3(shoulder, elbow, 0.62);
    return (
      <group>
        <Ball at={shoulder} r={0.068}>{m(part, shirt)}</Ball>
        <Flesh a={shoulder} b={elbow} r={0.056} kind="upperArm">{m(part, skin)}</Flesh>
        {!clear(part) && <Limb a={shoulder} b={sleeve} r={0.068} r2={0.062}>{m(part, shirt)}</Limb>}
        <Ball at={elbow} r={0.0425}>{m(part, skin)}</Ball>
        <Flesh a={elbow} b={wrist} r={0.045} kind="forearm">{m(part, skin)}</Flesh>
        <Hand side={side} elbow={elbow} wrist={wrist} palm={palm} skin={m(part, skin)}>{hold}</Hand>
        {shows(part) && <ArmInside shoulder={shoulder} elbow={elbow} wrist={wrist} side={side} palm={palm} pull={pull[part]} muscles={muscles} />}
      </group>
    );
  };

  const leg = (side: 1 | -1) => {
    const part = side === 1 ? 'leftLeg' : 'rightLeg';
    const {hip, knee, ankle} = j[part];
    return (
      <group>
        <Ball at={hip} r={0.098}>{m(part, trousers, '#8fa2ff')}</Ball>
        <Flesh a={hip} b={knee} r={0.096} kind="thigh">{m(part, trousers, '#8fa2ff')}</Flesh>
        <Ball at={knee} r={0.0645}>{m(part, trousers, '#8fa2ff')}</Ball>
        <Flesh a={knee} b={ankle} r={0.075} kind="calf">{m(part, trousers, '#8fa2ff')}</Flesh>
        <Limb a={add(ankle, [0, -0.035, -0.03])} b={add(ankle, [0, -0.045, 0.15])} r={0.055} r2={0.045}>{m(part, '#f3f5fb', '#ffffff')}</Limb>
        {shows(part) && <LegInside hip={hip} knee={knee} ankle={ankle} side={side} pull={pull[part]} muscles={muscles} />}
      </group>
    );
  };

  const brow = mood === 'strain' ? 0.35 : mood === 'happy' ? -0.12 : 0;
  return (
    <group position={at} rotation={[0, (turn * Math.PI) / 180, 0]}>
      {leg(1)}
      {leg(-1)}
      <group position={up(0, 0)} rotation={[L, 0, 0]}>
        <mesh castShadow scale={[1, 0.62, 0.72]}><sphereGeometry args={[0.185, 32, 20]} />{m('torso', trousers, '#8fa2ff')}</mesh>
        {shows('torso') && <TorsoInside />}
      </group>
      <group position={up(0, 0.4)} rotation={[L, 0, 0]}>
        <mesh castShadow position={[0, -0.14, 0]} scale={[1, 1, 0.66]}><cylinderGeometry args={[0.215, 0.168, 0.46, 48]} />{m('torso', shirt)}</mesh>
        <mesh castShadow position={[0, 0.09, 0]} scale={[1, 0.36, 0.66]}><sphereGeometry args={[0.215, 48, 24]} />{m('torso', shirt)}</mesh>
      </group>
      <Limb a={up(0, 0.52)} b={up(0, 0.64, 0.01)} r={0.056}>{m('torso', skin)}</Limb>
      {arm(1)}
      {arm(-1)}
      <group position={up(0, 0.74, 0.02)} rotation={[L * 0.4 + ((look.nod ?? 0) * Math.PI) / 180, ((look.turn ?? 0) * Math.PI) / 180, 0]}>
        <mesh castShadow scale={[0.86, 1.08, 0.94]}><sphereGeometry args={[0.122, 40, 32]} />{m('torso', skin)}</mesh>
        {!clear('torso') && (
          <>
            <mesh castShadow position={[0, 0.035, -0.018]} scale={[0.93, 1, 0.98]}>
              <sphereGeometry args={[0.125, 36, 20, 0, Math.PI * 2, 0, Math.PI * 0.47]} /><Solid color={hair} rim="#b98a60" />
            </mesh>
            {[1, -1].map((s) => (
              <group key={s}>
                <mesh position={[0.038 * s, 0.006, 0.109]} scale={[1, mood === 'strain' ? 0.55 : 1.25, 0.5]}><sphereGeometry args={[0.0115, 16, 12]} /><meshBasicMaterial color="#1a1420" /></mesh>
                <mesh position={[0.039 * s, 0.036, 0.11]} rotation={[0, 0, brow * s]}><boxGeometry args={[0.034, 0.007, 0.008]} /><meshBasicMaterial color={hair} /></mesh>
              </group>
            ))}
            <mesh position={[0, -0.018, 0.117]}><sphereGeometry args={[0.015, 16, 12]} />{m('torso', skin)}</mesh>
            <mesh position={[0, mood === 'happy' ? -0.043 : -0.056, 0.108]} rotation={[0, 0, mood === 'strain' ? 0 : Math.PI]}>
              <torusGeometry args={[0.024, 0.0038, 10, 24, Math.PI]} /><meshBasicMaterial color="#5c2c26" />
            </mesh>
          </>
        )}
      </group>
    </group>
  );
};
