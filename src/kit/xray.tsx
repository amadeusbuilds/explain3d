import React, {useLayoutEffect, useMemo} from 'react';
import {useThree} from '@react-three/fiber';
import * as THREE from 'three';

/** Glass skin with a glowing edge. Use it as a mesh's material to show what is inside. */
export const XRay: React.FC<{color?: string; strength?: number}> = ({color = '#ffc22e', strength = 1}) => {
  const material = useMemo(() => {
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {c: {value: new THREE.Color(color)}, s: {value: strength}},
      vertexShader:
        'varying vec3 n; varying vec3 v; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalMatrix * normal; v = -p.xyz; gl_Position = projectionMatrix * p; }',
      fragmentShader:
        'uniform vec3 c; uniform float s; varying vec3 n; varying vec3 v; void main(){ float f = clamp(1.0 - abs(dot(normalize(n), normalize(v))), 0.001, 1.0); gl_FragColor = vec4(c * (0.55 + 1.3 * pow(f, 2.0)), clamp(s * (0.06 + 1.25 * pow(f, 2.2)), 0.0, 1.0));\n#include <colorspace_fragment>\n}',
    });
    m.userData.glass = true;
    return m;
  }, [color, strength]);
  return <primitive object={material} attach="material" />;
};

const twins = new WeakMap<THREE.Material, THREE.Material>();
const depthOnly = (m: THREE.Material) => {
  let twin = twins.get(m);
  if (!twin) {
    twin = m.clone();
    twin.colorWrite = false;
    twin.depthWrite = true;
    twin.userData = {};
    twins.set(m, twin);
  }
  return twin;
};

/**
 * A body is built from many overlapping pieces. Drawn as plain glass, every hidden joint would show.
 * This draws all glass into the depth buffer first, so only the outer skin is visible: one clean outline.
 * Solid things inside (bones, muscles) are drawn before it, so they always show.
 */
export const GlassPass: React.FC = () => {
  const scene = useThree((s) => s.scene);
  useLayoutEffect(() => {
    const before = scene.onBeforeRender;
    scene.onBeforeRender = (...args) => {
      const glass: THREE.Mesh[] = [];
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh && (m.material as THREE.Material)?.userData?.glass) glass.push(m);
      });
      glass.forEach((m) => {
        let twin = m.userData.twin as THREE.Mesh | undefined;
        if (!twin) {
          twin = new THREE.Mesh();
          m.userData.twin = twin;
          m.add(twin);
        }
        twin.geometry = m.geometry;
        twin.material = depthOnly(m.material as THREE.Material);
        twin.renderOrder = 1000;
        m.renderOrder = 1001;
        m.castShadow = false;
        twin.updateMatrixWorld(true);
      });
      before.apply(scene, args);
    };
    return () => {
      scene.onBeforeRender = before;
    };
  }, [scene]);
  return null;
};
