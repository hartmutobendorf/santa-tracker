import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';

const asset = (name) => `${import.meta.env.BASE_URL}assets/sleigh-team/${name}.glb`;
const up = new THREE.Vector3(0, 1, 0);
const cylinder = new THREE.CylinderGeometry(1, 1, 1, 8);
const leather = new THREE.MeshStandardMaterial({ color: '#493021', roughness: 0.84 });
const brass = new THREE.MeshStandardMaterial({ color: '#cba360', metalness: 0.72, roughness: 0.34 });
const nose = new THREE.MeshStandardMaterial({ color: '#ef1521', emissive: '#e00010', emissiveIntensity: 1.1, roughness: 0.45 });
const noseGeometry = new THREE.SphereGeometry(0.055, 12, 8);
const harnessGeometry = new THREE.TorusGeometry(1, 0.035, 6, 24);

function Rod({ from, to, radius = 0.014 }) {
  const transform = useMemo(() => {
    const start = new THREE.Vector3(...from);
    const end = new THREE.Vector3(...to);
    const direction = end.clone().sub(start);
    return {
      position: start.add(end).multiplyScalar(0.5),
      quaternion: new THREE.Quaternion().setFromUnitVectors(up, direction.clone().normalize()),
      length: direction.length(),
    };
  }, [from[0], from[1], from[2], to[0], to[1], to[2]]);
  return <mesh geometry={cylinder} material={leather} position={transform.position} quaternion={transform.quaternion} scale={[radius, transform.length, radius]} />;
}

// The CC0 deer meshes have no rig. A small alternating displacement below the
// knees supplies a flying gait without duplicating geometry or skinning five animals.
function Animal({ x, z, rudolph, clock }) {
  const { scene } = useLoader(GLTFLoader, asset(rudolph ? 'rudolph' : 'reindeer'));
  const animal = useMemo(() => {
    const copy = scene.clone(true);
    copy.traverse((object) => {
      if (!object.isMesh) return;
      object.material = object.material.clone();
      object.material.onBeforeCompile = (shader) => {
        shader.uniforms.flightTime = clock;
        shader.vertexShader = shader.vertexShader.replace(
          '#include <common>',
          '#include <common>\nuniform float flightTime;',
        ).replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float legWeight = 1.0 - smoothstep(-0.82, -0.18, position.y);
          float diagonal = (step(0.0, position.x) * 2.0 - 1.0) * (step(0.0, position.z) * 2.0 - 1.0);
          float stride = sin(flightTime * 3.0) * diagonal;
          transformed.z += legWeight * stride * 0.11;
          transformed.y += legWeight * abs(stride) * 0.035;`,
        );
      };
      object.material.customProgramCacheKey = () => 'sleigh-team-flight-v1';
    });
    return copy;
  }, [scene, clock]);
  useEffect(() => () => {
    animal.traverse((object) => { if (object.isMesh) object.material.dispose(); });
  }, [animal]);

  return <group position={[x, 1.04, z]} rotation={[0, Math.PI / 2, 0]} scale={1.1}>
    <primitive object={animal} />
    <mesh geometry={harnessGeometry} material={leather} position={[0, -0.02, 0.22]} scale={[0.32, 0.37, 1]} />
    {[-1, 1].map((side) => <mesh key={side} geometry={noseGeometry} material={brass} position={[side * 0.32, 0.03, 0.22]} scale={0.7} />)}
    {rudolph && <mesh geometry={noseGeometry} material={nose} position={[0, 0.268, 0.727]} />}
  </group>;
}

function turnBone(bone, radians) {
  const parentRotation = bone.parent.getWorldQuaternion(new THREE.Quaternion());
  const worldTurn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), radians);
  bone.quaternion.premultiply(parentRotation.clone().invert().multiply(worldTurn).multiply(parentRotation));
  bone.updateMatrixWorld(true);
}

function Santa() {
  const { scene } = useLoader(GLTFLoader, asset('santa-realistic'));
  const seated = useMemo(() => {
    const copy = cloneSkeleton(scene);
    copy.updateMatrixWorld(true);
    for (const side of ['Left', 'Right']) {
      turnBone(copy.getObjectByName(`${side}UpLeg`), -1.15);
      turnBone(copy.getObjectByName(`${side}Leg`), 1.15);
      turnBone(copy.getObjectByName(`${side}Arm`), -0.5);
      turnBone(copy.getObjectByName(`${side}ForeArm`), -0.25);
    }
    return copy;
  }, [scene]);
  return <primitive object={seated} position={[-3.23, -0.08, 0]} rotation={[0, Math.PI / 2, 0]} />;
}

function Sleigh() {
  const { scene } = useLoader(GLTFLoader, asset('sleigh'));
  return <primitive object={scene} position={[-3.5, 0, 0]} rotation={[0, Math.PI, 0]} />;
}

export default function SleighTeam({ reindeer, stopped }) {
  const team = useRef();
  const clock = useRef({ value: 0 }).current;
  const hasRudolph = Number(reindeer) === 5;
  useFrame((_, delta) => {
    if (stopped) return;
    clock.value += Math.min(delta, 0.1);
    if (team.current) {
      team.current.position.y = Math.sin(clock.value * 1.5) * 0.055;
      team.current.rotation.z = Math.sin(clock.value * 0.8) * 0.008;
    }
  });

  const deer = [
    { x: -0.6, z: -0.7 }, { x: -0.6, z: 0.7 },
    { x: 1.45, z: -0.7 }, { x: 1.45, z: 0.7 },
    ...(hasRudolph ? [{ x: 3.5, z: 0, rudolph: true }] : []),
  ];

  return <group ref={team} dispose={null}>
    <Sleigh />
    <Santa />
    {deer.map((animal, index) => <Animal key={index} {...animal} clock={clock} />)}
    {[-1, 1].map((side) => <group key={side}>
      <Rod from={[-2.95, 1.24, side * 0.35]} to={[-2.26, 1.05, side * 0.45]} />
      <Rod from={[-2.26, 1.05, side * 0.45]} to={[-0.36, 1.02, side * 1.05]} />
      <Rod from={[-0.36, 1.02, side * 1.05]} to={[1.69, 1.02, side * 1.05]} />
      {hasRudolph && <Rod from={[1.69, 1.02, side * 1.05]} to={[3.74, 1.02, side * 0.35]} />}
    </group>)}
  </group>;
}
