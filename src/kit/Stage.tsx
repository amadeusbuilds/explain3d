import React, {useLayoutEffect} from 'react';
import {useThree} from '@react-three/fiber';
import {ThreeCanvas} from '@remotion/three';
import {AbsoluteFill, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {clamp01, lerp, mix3, pop, smooth} from './motion';
import {GlassPass} from './xray';
import type {CamKey, SceneInfo, SceneResult, V3} from './types';

export const FONT = '"Inter", "Segoe UI", "Helvetica Neue", Arial, sans-serif';

const WORLDS = {
  studio: {sky: 'linear-gradient(#1f6fe0 0%, #58b2ff 62%, #8fd0ff 100%)', floor: '#4ba3f5', sun: 2.5, fill: 1.5},
  night: {sky: 'linear-gradient(#0b1030 0%, #27358c 70%, #4356b8 100%)', floor: '#222f78', sun: 2.0, fill: 0.9},
  warm: {sky: 'linear-gradient(#ff8a3d 0%, #ffc46b 65%, #ffe2a8 100%)', floor: '#ffb65c', sun: 2.5, fill: 1.5},
} as const;

type Shot = {pos: V3; look: V3; fov: number};

const cameraAt = (keys: CamKey[], t: number): Shot => {
  const next = keys.findIndex((k) => k.t > t);
  const b = next === -1 ? keys[keys.length - 1] : keys[next];
  const a = next <= 0 ? b : keys[next - 1];
  const k = a === b ? 0 : smooth(clamp01((t - a.t) / (b.t - a.t)));
  return {pos: mix3(a.pos, b.pos, k), look: mix3(a.look, b.look, k), fov: lerp(a.fov ?? 38, b.fov ?? 38, k)};
};

const aim = (cam: THREE.PerspectiveCamera, shot: Shot) => {
  cam.fov = shot.fov;
  cam.near = 0.05;
  cam.far = 200;
  cam.position.set(...shot.pos);
  cam.lookAt(...shot.look);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  return cam;
};

const Camera: React.FC<{shot: Shot}> = ({shot}) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  useLayoutEffect(() => {
    aim(camera, shot);
  });
  return null;
};

/** One 3D shot with its floor, light, camera, title and labels. */
export const Stage: React.FC<{scene: SceneResult; info: SceneInfo}> = ({scene, info}) => {
  const {width, height} = useVideoConfig();
  const world = WORLDS[scene.world ?? 'studio'];
  const shot = cameraAt(scene.camera, info.t);
  const cam = aim(new THREE.PerspectiveCamera(shot.fov, width / height), shot);
  const s = width / 1080;
  const shown = (from = 0, to?: number) => pop(info.t, from, 0.35) * (to === undefined ? 1 : 1 - clamp01((info.t - to) / 0.2));
  const {title} = scene;
  const titleK = title ? shown(title.from, title.to) : 0;

  return (
    <AbsoluteFill style={{background: world.sky}}>
      <ThreeCanvas width={width} height={height} shadows gl={{antialias: true, alpha: true}} style={{background: 'transparent'}}>
        <Camera shot={shot} />
        <GlassPass />
        <hemisphereLight args={['#ffffff', world.floor, world.fill]} />
        <directionalLight position={[3.5, 6, 4.5]} intensity={world.sun} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.02}>
          <orthographicCamera attach="shadow-camera" args={[-4, 4, 4, -4, 0.1, 20]} />
        </directionalLight>
        <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0]}>
          <planeGeometry args={[60, 60]} /><shadowMaterial opacity={0.28} color="#04123f" />
        </mesh>
        {scene.children}
      </ThreeCanvas>

      {(scene.tags ?? []).map((tag, i) => {
        const k = shown(tag.from, tag.to);
        if (k <= 0) return null;
        const p = new THREE.Vector3(...tag.at).project(cam);
        const x = ((p.x + 1) / 2) * width;
        const y = ((1 - p.y) / 2) * height;
        const dx = (tag.dx ?? 150) * s;
        const dy = (tag.dy ?? -120) * s;
        const color = tag.color ?? '#ffffff';
        return (
          <React.Fragment key={i}>
            <svg width={width} height={height} style={{position: 'absolute', opacity: clamp01(k)}}>
              <line x1={x} y1={y} x2={x + dx * k} y2={y + dy * k} stroke={color} strokeWidth={4 * s} />
              <circle cx={x} cy={y} r={9 * s} fill={color} />
            </svg>
            <div style={{position: 'absolute', left: x + dx, top: y + dy, transform: `translate(-50%, -50%) scale(${k})`, background: '#0d1330', color, border: `${3 * s}px solid ${color}`, borderRadius: 12 * s, padding: `${12 * s}px ${22 * s}px`, font: `800 ${38 * s}px ${FONT}`, whiteSpace: 'nowrap'}}>
              {tag.text}
            </div>
          </React.Fragment>
        );
      })}

      {title && titleK > 0 && (
        <div style={{position: 'absolute', top: height * 0.1, width: '100%', display: 'flex', justifyContent: 'center', transform: `scale(${titleK})`}}>
          <div style={{background: '#0d1330', color: title.color ?? '#ffffff', borderRadius: 20 * s, padding: `${24 * s}px ${40 * s}px`, maxWidth: '84%', textAlign: 'center', font: `900 ${76 * s}px/1.1 ${FONT}`, letterSpacing: -s, whiteSpace: 'pre-line'}}>
            {title.text}
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};
