import React, {useMemo} from 'react';
import * as THREE from 'three';

/** Solid material with a soft coloured edge light. This edge is most of the look. */
export const Solid: React.FC<{color: string; rim?: string; rimPower?: number; roughness?: number; metalness?: number}> = ({
  color, rim = '#ffffff', rimPower = 0.45, roughness = 0.62, metalness = 0,
}) => {
  const material = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({color, roughness, metalness});
    m.onBeforeCompile = (shader) => {
      shader.uniforms.rimColor = {value: new THREE.Color(rim)};
      shader.uniforms.rimPower = {value: rimPower};
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 rimColor;\nuniform float rimPower;')
        .replace(
          '#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\nfloat rimK = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0);\ntotalEmissiveRadiance += rimColor * rimK * rimPower;',
        );
    };
    m.customProgramCacheKey = () => 'solid-rim';
    return m;
  }, [color, rim, rimPower, roughness, metalness]);
  return <primitive object={material} attach="material" />;
};

/** Flat glowing colour, for arrows and highlights. */
export const Glow: React.FC<{color: string; opacity?: number}> = ({color, opacity = 1}) => (
  <meshBasicMaterial color={color} toneMapped={false} transparent={opacity < 1} opacity={opacity} />
);
