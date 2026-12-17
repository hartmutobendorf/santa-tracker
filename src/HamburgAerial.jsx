import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { AERIAL_PLANE_SIZE, aerialOffset } from './hamburgAerial.js';

function HouseSign({ position }) {
  const sign = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 96;
    const context = canvas.getContext('2d');
    context.font = 'bold 68px sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.lineWidth = 8;
    context.strokeStyle = '#211b19';
    context.fillStyle = '#fff5df';
    context.strokeText('A+H', 128, 48);
    context.fillText('A+H', 128, 48);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }, []);
  useEffect(() => () => sign.dispose(), [sign]);
  const [x, z] = aerialOffset(position, { latitude: 53.56645, longitude: 9.9714 });
  return <group position={[x, -1.14, z]}>
    <mesh position={[0, 0.18, 0]}><boxGeometry args={[0.95, 0.36, 0.7]} /><meshStandardMaterial color="#bbb2a4" roughness={1} /></mesh>
    <mesh position={[0, 0.39, 0]}><boxGeometry args={[1.04, 0.08, 0.79]} /><meshStandardMaterial color="#544e49" roughness={1} /></mesh>
    <mesh position={[0, 0.44, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.9, 0.34]} /><meshBasicMaterial map={sign} transparent depthWrite={false} toneMapped={false} /></mesh>
  </group>;
}

export default function HamburgAerial({ position, landmark, frame, opacityRef, renderOrder }) {
  const material = useRef();
  const house = useRef();
  useFrame(() => {
    if (material.current) material.current.opacity = opacityRef.current;
    if (house.current) house.current.visible = opacityRef.current > 0.99;
  });
  const [x, z] = aerialOffset(position, frame);
  return <>
    <mesh position={[x, -1.15, z]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={renderOrder}>
      <planeGeometry args={[AERIAL_PLANE_SIZE, AERIAL_PLANE_SIZE]} />
      <meshBasicMaterial ref={material} map={frame.texture} transparent opacity={opacityRef.current} depthWrite={false} toneMapped={false} />
    </mesh>
    {landmark === 'tower' && <group ref={house} visible={opacityRef.current > 0.99}><HouseSign position={position} /></group>}
  </>;
}
