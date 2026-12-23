import React from 'react';
import * as THREE from 'three';
import {Glow, Solid} from './materials';
import type {V3} from './types';

const UP = new THREE.Vector3(0, 1, 0);

/** A push or pull. `size` changes the thickness, `grow` (0 to 1) draws it in. */
export const Arrow: React.FC<{from: V3; to: V3; size?: number; color?: string; grow?: number}> = ({from, to, size = 1, color = '#ff4d4d', grow = 1}) => {
  if (grow <= 0.01) return null;
  const A = new THREE.Vector3(...from);
  const dir = new THREE.Vector3(...to).sub(A);
  const length = dir.length() * grow;
  const q = new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize());
  const tip = Math.min(0.13 * size, length * 0.5);
  return (
    <group position={A} quaternion={q}>
      <mesh position={[0, (length - tip) / 2, 0]}><cylinderGeometry args={[0.026 * size, 0.026 * size, length - tip, 24]} /><Glow color={color} /></mesh>
      <mesh position={[0, length - tip / 2, 0]}><coneGeometry args={[0.07 * size, tip, 28]} /><Glow color={color} /></mesh>
    </group>
  );
};

/** A measuring line with end caps. `grow` (0 to 1) draws it from a to b. */
export const Ruler: React.FC<{a: V3; b: V3; color?: string; grow?: number; thick?: number}> = ({a, b, color = '#ffffff', grow = 1, thick = 0.01}) => {
  if (grow <= 0.01) return null;
  const A = new THREE.Vector3(...a);
  const B = A.clone().lerp(new THREE.Vector3(...b), grow);
  const dir = B.clone().sub(A);
  const q = new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize());
  return (
    <>
      <mesh position={A.clone().add(B).multiplyScalar(0.5)} quaternion={q}><cylinderGeometry args={[thick, thick, dir.length(), 12]} /><Glow color={color} /></mesh>
      {[A, B].map((p, i) => (
        <mesh key={i} position={p} quaternion={q}><cylinderGeometry args={[thick * 4, thick * 4, thick * 1.6, 20]} /><Glow color={color} /></mesh>
      ))}
    </>
  );
};

export const Box: React.FC<{at: V3; size: V3; color: string; rim?: string; turn?: number}> = ({at, size, color, rim = '#bcd4ff', turn = 0}) => (
  <mesh castShadow receiveShadow position={at} rotation={[0, (turn * Math.PI) / 180, 0]}>
    <boxGeometry args={size} /><Solid color={color} rim={rim} rimPower={0.15} />
  </mesh>
);

/** A dumbbell lying along x, centred on the origin. Put it in a figure's hand with `rightHold` or `leftHold`. */
export const Dumbbell: React.FC<{color?: string; size?: number}> = ({color = '#44538c', size = 1}) => (
  <group scale={size} rotation={[0, 0, Math.PI / 2]}>
    <mesh castShadow><cylinderGeometry args={[0.0135, 0.0135, 0.15, 28]} /><Solid color="#cfd6e2" metalness={0.6} roughness={0.3} /></mesh>
    {[1, -1].map((s) => (
      <group key={s} position={[0, 0.093 * s, 0]}>
        <mesh castShadow><cylinderGeometry args={[0.052, 0.052, 0.058, 6]} /><Solid color={color} rim="#9db4ff" roughness={0.45} /></mesh>
        <mesh castShadow position={[0, 0.034 * s, 0]}><cylinderGeometry args={[0.036, 0.046, 0.012, 6]} /><Solid color={color} rim="#9db4ff" roughness={0.45} /></mesh>
      </group>
    ))}
  </group>
);
