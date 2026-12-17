import React, { useLayoutEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { earthSurfaceRotations, satelliteTileSphereArgs } from './earthSurfaceGeometry.js';

// MODIS gaps are black in the source. Keep the underlying globe visible there,
// except in polar night, where darkness is the intended winter view.

const RADIUS = 250;

const discardMissingData = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    if (max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b) < 0.001) discard;`);
};

export default function EarthSurface({ position, texture, opacityRef, renderOrder, maskNoData = false }) {
  const gl = useThree((state) => state.gl);
  const materialRef = useRef();
  useLayoutEffect(() => {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    texture.needsUpdate = true;
  }, [texture, gl]);
  useLayoutEffect(() => { materialRef.current.needsUpdate = true; }, [maskNoData]);
  useFrame(() => {
    if (materialRef.current) materialRef.current.opacity = opacityRef.current;
  });
  const { tilt, spin } = earthSurfaceRotations(position);

  return (
    <group position={[0, -RADIUS - 1.2, 0]} rotation={[0, 0, tilt]}>
      <mesh rotation={[0, spin, 0]} renderOrder={renderOrder}>
        <sphereGeometry args={[RADIUS, 192, 96]} />
        <meshBasicMaterial ref={materialRef} map={texture} transparent opacity={opacityRef.current} depthWrite={false} toneMapped={false} onBeforeCompile={maskNoData ? discardMissingData : THREE.Material.prototype.onBeforeCompile} />
      </mesh>
    </group>
  );
}

function SatelliteTile({ entry, maskNoData }) {
  const gl = useThree((state) => state.gl);
  const materialRef = useRef();
  useLayoutEffect(() => {
    entry.texture.colorSpace = THREE.SRGBColorSpace;
    entry.texture.anisotropy = Math.min(4, gl.capabilities.getMaxAnisotropy());
    entry.texture.needsUpdate = true;
  }, [entry, gl]);
  useLayoutEffect(() => { materialRef.current.needsUpdate = true; }, [maskNoData]);
  useFrame(() => { if (materialRef.current) materialRef.current.opacity = entry.opacity; });
  return <mesh renderOrder={10 + entry.tile.level}>
    <sphereGeometry args={satelliteTileSphereArgs(entry.tile, RADIUS + 0.02)} />
    <meshBasicMaterial ref={materialRef} map={entry.texture} transparent opacity={entry.opacity} depthWrite={false} toneMapped={false} onBeforeCompile={maskNoData ? discardMissingData : THREE.Material.prototype.onBeforeCompile} />
  </mesh>;
}

export function SatelliteTileSurface({ position, entries, maskNoData }) {
  const { tilt, spin } = earthSurfaceRotations(position);
  return <group position={[0, -RADIUS - 1.2, 0]} rotation={[0, 0, tilt]}>
    <group rotation={[0, spin, 0]}>{entries.map((entry) => <SatelliteTile key={entry.tile.key} entry={entry} maskNoData={maskNoData} />)}</group>
  </group>;
}
