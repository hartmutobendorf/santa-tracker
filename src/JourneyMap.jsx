import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LocateFixed } from 'lucide-react';
import { divIcon } from 'leaflet';
import { MapContainer, Marker, Polyline, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { zoomForSpeed } from './mapView.js';

function reindeerIcon(x, y, rudolph = false) {
  return `<g class="map-reindeer${rudolph ? ' map-reindeer--rudolph' : ''}" transform="translate(${x} ${y})" stroke-linecap="round" stroke-linejoin="round">
    <path d="M6 7 3 4m3 11-3 3m11-11 3-3m-3 11 3 3" fill="none" stroke="#503322" stroke-width="2.3" />
    <path d="m3 11-3-2v4Z" fill="#936442" stroke="#503322" stroke-width="1" />
    <ellipse cx="10" cy="11" rx="8" ry="5.5" fill="#936442" stroke="#503322" stroke-width="1.3" />
    <ellipse cx="10" cy="10" rx="4.5" ry="2.6" fill="#b58761" />
    <path d="m17 8 3-2 2 3m-5 5 3 2 2-3" fill="#936442" stroke="#503322" stroke-width="1.2" />
    <path d="M16 11c0-3 3-5 6-4l6 2v4l-6 2c-3 1-6-1-6-4Z" fill="#a77851" stroke="#503322" stroke-width="1.3" />
    <path d="m21 7 3-4 4-2m-4 2-1-3m3 2 1-2m-6 15 3 4 4 2m-4-2-1 3m3-2 1 2" fill="none" stroke="#d7b78a" stroke-width="1.6" />
    <circle cx="28.5" cy="11" r="${rudolph ? '2.5' : '1.2'}" fill="${rudolph ? '#eb342e' : '#382a23'}" />
  </g>`;
}

const REINDEER_TEAM = [[57, 53], [93, 53], [57, 85], [93, 85]].map(([x, y]) => reindeerIcon(x, y)).join('');
const RUDOLPH = reindeerIcon(128, 69, true);

function sleighMarker(bearing, reindeer) {
  // The team points right; rotate around Santa so the sleigh stays at the position.
  const angle = bearing * 180 / Math.PI - 90;
  return divIcon({
    className: 'santa-map-icon',
    html: `<svg class="santa-map-marker" viewBox="0 0 160 160" aria-hidden="true" style="transform:rotate(${angle}deg);transform-origin:15% 50%">
      <g fill="none" stroke="#8d6741" stroke-width="1.3" stroke-linecap="round">
        <path d="M42 74 57 64m-15 22 15 10m28-32h8m-8 32h8" />
        ${reindeer === 5 ? '<path d="M122 64 128 80m-6 16 6-16" />' : ''}
      </g>
      <path d="M7 65h31c5 0 8 2 9 5M7 95h31c5 0 8-2 9-5" fill="none" stroke="#bd8a38" stroke-width="2.6" stroke-linecap="round" />
      <path d="M10 68h27c6 0 10 5 10 12s-4 12-10 12H10c-3 0-5-5-5-12s2-12 5-12Z" fill="#b8322b" stroke="#692b26" stroke-width="1.5" />
      <path d="M10 71h27m-27 18h27" stroke="#f1c96e" stroke-width="1.5" stroke-linecap="round" />
      <path d="M10 73h10v8H10z" fill="#dfb65b" /><path d="M15 73v8m-5-4h10" fill="none" stroke="#a63b31" stroke-width="1" />
      <path d="M12 82h8v6h-8z" fill="#779c70" /><path d="M16 82v6m-4-3h8" fill="none" stroke="#f0d99b" stroke-width=".8" />
      <ellipse cx="29" cy="80" rx="7" ry="8" fill="#a92525" stroke="#692b26" stroke-width="1.2" />
      <circle cx="33" cy="80" r="4.8" fill="#f9f7ee" /><circle cx="33" cy="80" r="3.4" fill="#c53a32" /><circle cx="34" cy="78.5" r="1.2" fill="#fffaf0" />
      ${REINDEER_TEAM}${reindeer === 5 ? RUDOLPH : ''}
    </svg>`,
    iconSize: [100, 100],
    iconAnchor: [15, 50],
  });
}

function FollowPosition({ position, zoom, follow, onDrag }) {
  const map = useMap();
  useMapEvents({ dragstart: onDrag });
  useEffect(() => {
    if (follow) map.setZoom(zoom, { animate: false });
  }, [map, follow, zoom]);
  useEffect(() => {
    if (follow) map.panTo(position, { animate: false });
  }, [map, follow, position[0], position[1]]);
  return null;
}

export default function JourneyMap({ journey }) {
  const mapRef = useRef(null);
  const [tileError, setTileError] = useState(false);
  const [follow, setFollow] = useState(true);
  const tileHandlers = useMemo(() => ({ tileerror: () => setTileError(true) }), []);
  const center = journey.position;
  const zoom = zoomForSpeed(journey.speedKmh);
  const bearing = Math.round(journey.bearing * 180 / Math.PI / 5) * 5 * Math.PI / 180;
  const marker = useMemo(() => sleighMarker(bearing, journey.reindeer), [bearing, journey.reindeer]);
  return <div className="map-frame">
    <MapContainer ref={mapRef} center={center} zoom={zoom} zoomControl={false} scrollWheelZoom className="map-canvas" aria-label="Karte der Reise des Weihnachtsmanns">
      <FollowPosition position={center} zoom={zoom} follow={follow} onDrag={() => setFollow(false)} />
      <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" attribution={'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'} eventHandlers={tileHandlers} />
      <Polyline positions={journey.path} pathOptions={{ color: '#b84036', weight: 3, opacity: 0.7, dashArray: '5 9', lineCap: 'round' }} />
      <Marker position={center} icon={marker} interactive={false} keyboard={false} />
    </MapContainer>
    <button className="map-locate" onClick={() => { setFollow(true); mapRef.current?.setView(center, zoom, { animate: false }); }} aria-label="Zur aktuellen Position zurückkehren" title="Aktuelle Position"><LocateFixed size={19} /></button>
    {tileError && <p className="map-error" role="status">Die Karte konnte nicht vollständig geladen werden. Bitte prüfe deine Internetverbindung.</p>}
  </div>;
}
