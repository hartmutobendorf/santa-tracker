import React, { Component, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import SleighTeam from './SleighTeam.jsx';
import ImageryTerrain from './ImageryTerrain.jsx';
import { HAMBURG_AERIAL_SOURCES, isHamburgAerialPosition } from './hamburgAerial.js';
import { sceneRotationForBearing } from './flightDirection.js';


function Stars() {
  const positions = useMemo(() => {
    const values = new Float32Array(540 * 3);
    const fraction = (n) => n - Math.floor(n);
    for (let i = 0; i < values.length / 3; i++) {
      values[i * 3] = fraction(Math.sin(i * 42.37 + 3) * 9182.12) * 150 - 45;
      values[i * 3 + 1] = fraction(Math.sin(i * 91.73 + 7) * 4375.18) * 65 + 8;
      values[i * 3 + 2] = fraction(Math.sin(i * 63.14 + 5) * 1542.79) * 120 - 85;
    }
    return values;
  }, []);
  return <points><bufferGeometry><bufferAttribute attach="attributes-position" args={[positions, 3]} /></bufferGeometry><pointsMaterial color="#f1f8ff" size={0.28} sizeAttenuation transparent opacity={0.85} depthWrite={false} /></points>;
}

function CameraRig({ complete }) {
  const { camera, size, gl, invalidate } = useThree();
  const controls = useRef(null);
  useLayoutEffect(() => {
    camera.position.set(complete ? -8.5 : -10, complete ? 5 : 7, complete ? 12 : 10);
    // Keep the horizontal framing as the immersive portrait viewport gets taller.
    const framingScale = Math.max(1, 0.8 * size.height / size.width);
    camera.fov = size.width < size.height ? 2 * Math.atan(Math.tan(26 * Math.PI / 180) * framingScale) * 180 / Math.PI : 46;
    camera.near = 0.1;
    camera.far = 800;
    camera.lookAt(0, complete ? -0.3 : 1, 0);
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height, complete]);
  useEffect(() => {
    const orbit = new OrbitControls(camera, gl.domElement);
    orbit.target.set(0, complete ? -0.3 : 1, 0);
    orbit.enableDamping = true;
    orbit.dampingFactor = 0.1;
    orbit.minDistance = 6;
    orbit.maxDistance = 35;
    orbit.minPolarAngle = 0.15;
    orbit.maxPolarAngle = Math.PI / 2 - 0.04;
    orbit.screenSpacePanning = true;
    orbit.addEventListener('change', invalidate);
    orbit.update();
    controls.current = orbit;
    return () => { orbit.removeEventListener('change', invalidate); orbit.dispose(); controls.current = null; };
  }, [camera, gl, invalidate, complete]);
  useFrame(() => controls.current?.update());
  return null;
}

function FlightScene({ phase, reindeer, landmark, stopped, position, bearing, aerialSeason, onAerialStatus, onAerialVisible }) {
  const complete = phase === 'complete';
  return <>
    <CameraRig complete={complete} />
    <color attach="background" args={['#020711']} />
    <group rotation={[0, sceneRotationForBearing(bearing), 0]}>
      <Stars /><Suspense fallback={null}><ImageryTerrain position={position} landmark={landmark} complete={complete} aerialSeason={aerialSeason} onAerialStatus={onAerialStatus} onAerialVisible={onAerialVisible} /></Suspense>
    </group>
    <ambientLight intensity={0.85} />
    <hemisphereLight args={['#daeafa', '#706c61', 0.9]} />
    <directionalLight position={[-6, 12, 9]} intensity={2.2} color="#fff0db" />
    <directionalLight position={[5, 5, -8]} intensity={0.6} color="#b7d6f0" />
    <Suspense fallback={null}><group position={[0, complete ? -1 : 0, 0]}><SleighTeam reindeer={complete ? 5 : reindeer} stopped={stopped || complete} /></group></Suspense>
  </>;
}

function CameraFallback() {
  return <div role="img" aria-label="Die 3D-Kamera ist auf diesem Gerät leider nicht verfügbar." style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', padding: 24, background: '#123449', color: '#fff7df', textAlign: 'center' }}>Die 3D-Kamera ist auf diesem Gerät leider nicht verfügbar.</div>;
}

class SceneErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { failed: false }; }
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <CameraFallback /> : this.props.children; }
}

export default function CameraScene({ phase, reindeer, landmark, stopped, position, bearing, aerialSeason }) {
  const [aerialStatus, setAerialStatus] = useState('inactive');
  const [aerialSeasons, setAerialSeasons] = useState([]);
  const aerialRequested = phase !== 'complete' && isHamburgAerialPosition(position);
  return <div className="camera-surface"><SceneErrorBoundary><Canvas camera={{ position: [-10, 7, 10], fov: 52, near: 0.1, far: 800 }} dpr={[1, 1.5]} gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }} frameloop={stopped || phase === 'complete' ? 'demand' : 'always'} fallback={<CameraFallback />} style={{ width: '100%', height: '100%' }}><FlightScene phase={phase} reindeer={reindeer} landmark={landmark} stopped={stopped} position={position} bearing={bearing} aerialSeason={aerialSeason} onAerialStatus={setAerialStatus} onAerialVisible={setAerialSeasons} /></Canvas></SceneErrorBoundary>{aerialSeasons.length > 0 && <div className="imagery-credit">{aerialSeasons.map((season) => { const credit = HAMBURG_AERIAL_SOURCES[season]; return <div key={season}>{credit.name} · bearbeitet · dl-de/by-2-0<span className="visually-hidden"> Lizenz: {credit.licenseUrl}. Datensatz: {credit.url}</span></div>; })}</div>}{aerialRequested && aerialStatus === 'error' && <p className="aerial-error" role="status">Das Hamburger Luftbild ist derzeit nicht verfügbar.</p>}</div>;
}
