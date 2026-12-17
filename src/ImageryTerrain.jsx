import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useLoader, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import EarthSurface, { SatelliteTileSurface } from './EarthSurface.jsx';
import HamburgAerial from './HamburgAerial.jsx';
import { hamburgAerialRequest, isHamburgAerialPosition, isPositionInAerialFrame } from './hamburgAerial.js';
import { AERIAL_TO_GLOBE_ROTATION } from './flightDirection.js';
import { advanceImageryTransition, canAcceptAerialFrame } from './imageryTransition.js';
import { AUGUST_GLOBE_URL, WINTER_GLOBE_URL, createSatelliteTileStore, satelliteTileAt, selectSatelliteTiles } from './satelliteTiles.js';

const asset = (name) => `${import.meta.env.BASE_URL}assets/${name}`;
const SATELLITE = { key: 'satellite', kind: 'satellite' };

export default function ImageryTerrain({ position, landmark, complete, aerialSeason, onAerialStatus, onAerialVisible }) {
  const satellite = useLoader(THREE.TextureLoader, asset('earth-winter.jpg'));
  const loader = useMemo(() => new THREE.TextureLoader().setCrossOrigin('anonymous'), []);
  const invalidate = useThree((state) => state.invalidate);
  const [frame, setFrame] = useState(null);
  const aerialTextures = useRef(new Set());
  const alive = useRef(true);
  const requestSequence = useRef(0);
  const lastAccepted = useRef(0);
  const currentPosition = useRef(position);
  const currentSeason = useRef(aerialSeason);
  const aerialEnabled = useRef(false);
  const request = !complete && isHamburgAerialPosition(position) ? hamburgAerialRequest(position, aerialSeason) : null;
  currentPosition.current = position;
  currentSeason.current = aerialSeason;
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
      if (!alive.current || !canAcceptAerialFrame(currentPosition.current, request, aerialEnabled.current, sequence, lastAccepted.current, currentSeason.current)) {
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

  // Match the global image to the tile source before fading in local detail.
  // The bundled December globe remains available beneath missing MODIS data.
  const [seasonalGlobe, setSeasonalGlobe] = useState(null);
  const [seasonalActive, setSeasonalActive] = useState(false);
  const [tilesEnabled, setTilesEnabled] = useState(false);
  const seasonalOpacity = useRef(0);
  useEffect(() => {
    let active = true;
    let loaded = null;
    loader.load(aerialSeason === 'summer' ? AUGUST_GLOBE_URL : WINTER_GLOBE_URL, (texture) => {
      if (!active) { texture.dispose(); return; }
      loaded = texture;
      setSeasonalGlobe(texture);
      invalidate();
    });
    return () => { active = false; loaded?.dispose(); };
  }, [loader, invalidate, aerialSeason]);

  const [store, setStore] = useState(null);
  const [tileVersion, setTileVersion] = useState(0);
  const [level, setLevel] = useState(7);
  const levelRef = useRef(7);
  useEffect(() => {
    const next = createSatelliteTileStore({
      load: (tile, success, failure) => loader.load(tile.url, success, undefined, failure),
      onChange: () => { setTileVersion((version) => version + 1); invalidate(); },
    });
    setStore(next);
    return () => next.dispose();
  }, [loader, invalidate]);
  const centerKey = satelliteTileAt(position, level, aerialSeason).key;
  const selected = useMemo(() => selectSatelliteTiles(position, level, aerialSeason), [centerKey]);
  useEffect(() => { store?.update(selected); }, [store, selected]);
  useEffect(() => {
    if (seasonalGlobe && store?.has(centerKey)) { setSeasonalActive(true); invalidate(); }
  }, [seasonalGlobe, store, centerKey, tileVersion, invalidate]);

  const desired = request && frame && isPositionInAerialFrame(position, frame)
    ? { key: frame.texture.uuid, kind: 'aerial', frame }
    : SATELLITE;
  const [displayed, setDisplayed] = useState(() => ({ current: SATELLITE, previous: null }));
  const transition = useRef({ ...displayed, opacity: 1 });
  const opacity = useRef(1);
  const inverseOpacity = useRef(0);
  const fullOpacity = useRef(1);
  const target = useRef(desired);
  target.current = desired;

  useEffect(() => { invalidate(); }, [desired.key, invalidate]);
  useEffect(() => {
    const seasons = [];
    if (displayed.previous?.kind === 'aerial') seasons.push(displayed.previous.frame.season);
    if (displayed.current.kind === 'aerial' && !seasons.includes(displayed.current.frame.season)) seasons.push(displayed.current.frame.season);
    onAerialVisible(seasons);
  }, [displayed, onAerialVisible]);
  useEffect(() => {
    for (const texture of aerialTextures.current) {
      if (texture !== frame?.texture && texture !== displayed.current.frame?.texture && texture !== displayed.previous?.frame?.texture && texture !== transition.current.current.frame?.texture && texture !== transition.current.previous?.frame?.texture) {
        texture.dispose();
        aerialTextures.current.delete(texture);
      }
    }
  }, [displayed, frame]);

  useFrame((state, delta) => {
    const elapsed = Math.min(delta, 0.05);
    const fading = transition.current;
    if (advanceImageryTransition(fading, target.current, elapsed)) {
      setDisplayed({ current: fading.current, previous: fading.previous });
      state.invalidate();
    }
    opacity.current = fading.opacity;
    inverseOpacity.current = 1 - fading.opacity;
    if (fading.previous || fading.current.key !== target.current.key) state.invalidate();

    if (seasonalActive && !tilesEnabled) {
      seasonalOpacity.current = Math.min(1, seasonalOpacity.current + elapsed / 0.65);
      if (seasonalOpacity.current === 1) setTilesEnabled(true);
      state.invalidate();
    }
    if (tilesEnabled && store?.advance(elapsed)) state.invalidate();

    // Hysteresis prevents tiny zoom changes from repeatedly switching LOD.
    const distance = state.camera.position.length();
    const nextLevel = levelRef.current === 7 ? (distance > 27 ? 6 : 7) : (distance < 23 ? 7 : 6);
    if (nextLevel !== levelRef.current) { levelRef.current = nextLevel; setLevel(nextLevel); }
  }, -1);

  // The opaque globe always remains underneath the local imagery. Only the
  // incoming layer is faded, so source changes never pass through black.
  const aerialLayers = displayed.previous ? [displayed.previous, displayed.current] : [displayed.current];
  // MODIS has black acquisition gaps. Preserve actual polar night at Nordkap.
  const maskMissing = aerialSeason === 'winter' && position[0] < 66.56;
  return <>
    <EarthSurface position={position} texture={satellite} opacityRef={fullOpacity} renderOrder={0} />
    {seasonalActive && <EarthSurface position={position} texture={seasonalGlobe} opacityRef={seasonalOpacity} renderOrder={1} maskNoData={maskMissing} />}
    {tilesEnabled && store && <SatelliteTileSurface position={position} entries={store.visible()} maskNoData={maskMissing} />}
    {aerialLayers.map((source, index) => {
      if (source.kind !== 'aerial') return null;
      const layerOpacity = !displayed.previous ? fullOpacity : index === 1 ? opacity : displayed.current.kind === 'satellite' ? inverseOpacity : fullOpacity;
      return <group key={source.key} rotation={[0, AERIAL_TO_GLOBE_ROTATION, 0]}><HamburgAerial position={position} landmark={landmark} frame={source.frame} opacityRef={layerOpacity} renderOrder={100 + index} /></group>;
    })}
  </>;
}
