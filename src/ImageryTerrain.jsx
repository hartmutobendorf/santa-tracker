import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useLoader, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import EarthSurface from './EarthSurface.jsx';
import HamburgAerial from './HamburgAerial.jsx';
import { hamburgAerialRequest, isHamburgAerialPosition, isPositionInAerialFrame } from './hamburgAerial.js';
import { AERIAL_TO_GLOBE_ROTATION } from './flightDirection.js';
import { advanceImageryTransition, canAcceptAerialFrame } from './imageryTransition.js';

const asset = (name) => `${import.meta.env.BASE_URL}assets/${name}`;

export default function ImageryTerrain({ position, landmark, complete, onAerialStatus, onAerialVisible }) {
  const satellite = useLoader(THREE.TextureLoader, asset('earth-winter.jpg'));
  const loader = useMemo(() => new THREE.TextureLoader().setCrossOrigin('anonymous'), []);
  const invalidate = useThree((state) => state.invalidate);
  const [frame, setFrame] = useState(null);
  const aerialTextures = useRef(new Set());
  const alive = useRef(true);
  const requestSequence = useRef(0);
  const lastAccepted = useRef(0);
  const currentPosition = useRef(position);
  const aerialEnabled = useRef(false);
  const request = !complete && isHamburgAerialPosition(position) ? hamburgAerialRequest(position) : null;
  currentPosition.current = position;
  aerialEnabled.current = Boolean(request);

  useEffect(() => {
    if (!request) {
      onAerialStatus('inactive');
      setFrame(null);
      return;
    }
    const sequence = ++requestSequence.current;
    onAerialStatus('loading');
    loader.load(request.url, (texture) => {
      if (!alive.current || !canAcceptAerialFrame(currentPosition.current, request, aerialEnabled.current, sequence, lastAccepted.current)) {
        texture.dispose();
        return;
      }
      lastAccepted.current = sequence;
      texture.colorSpace = THREE.SRGBColorSpace;
      aerialTextures.current.add(texture);
      setFrame({ ...request, texture });
      onAerialStatus('ready');
    }, undefined, () => {
      if (alive.current && aerialEnabled.current && sequence === requestSequence.current) onAerialStatus('error');
    });
  }, [loader, request?.url, onAerialStatus]);


  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      for (const texture of aerialTextures.current) texture.dispose();
      aerialTextures.current.clear();
    };
  }, []);

  const desired = request && frame && isPositionInAerialFrame(position, frame)
    ? { key: frame.texture.uuid, kind: 'aerial', frame }
    : { key: 'satellite', kind: 'satellite', texture: satellite };
  const [displayed, setDisplayed] = useState(() => ({ current: { key: 'satellite', kind: 'satellite', texture: satellite }, previous: null }));
  const transition = useRef({ ...displayed, opacity: 1 });
  const opacity = useRef(1);
  const fullOpacity = useRef(1);
  const target = useRef(desired);
  target.current = desired;

  useEffect(() => { invalidate(); }, [desired.key, invalidate]);
  useEffect(() => { onAerialVisible(displayed.current.kind === 'aerial' || displayed.previous?.kind === 'aerial'); }, [displayed, onAerialVisible]);
  useEffect(() => {
    for (const texture of aerialTextures.current) {
      if (texture !== frame?.texture && texture !== displayed.current.frame?.texture && texture !== displayed.previous?.frame?.texture && texture !== transition.current.current.frame?.texture && texture !== transition.current.previous?.frame?.texture) {
        texture.dispose();
        aerialTextures.current.delete(texture);
      }
    }
  }, [displayed, frame]);

  useFrame((state, delta) => {
    const fading = transition.current;
    if (advanceImageryTransition(fading, target.current, Math.min(delta, 0.05))) {
      setDisplayed({ current: fading.current, previous: fading.previous });
      state.invalidate();
    }
    opacity.current = fading.opacity;
    if (fading.previous || fading.current.key !== target.current.key) state.invalidate();
  }, -1);

  const layers = displayed.previous ? [displayed.previous, displayed.current] : [displayed.current];
  return layers.map((source, index) => source.kind === 'aerial'
    ? <group key={source.key} rotation={[0, AERIAL_TO_GLOBE_ROTATION, 0]}><HamburgAerial position={position} landmark={landmark} frame={source.frame} opacityRef={displayed.previous && index === layers.length - 1 ? opacity : fullOpacity} renderOrder={index} /></group>
    : <EarthSurface key={source.key} position={position} texture={source.texture} opacityRef={displayed.previous && index === layers.length - 1 ? opacity : fullOpacity} renderOrder={index} />);
}
