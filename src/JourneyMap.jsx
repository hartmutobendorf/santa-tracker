import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LocateFixed } from 'lucide-react';
import { divIcon } from 'leaflet';
import { MapContainer, Marker, Polyline, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { zoomForSpeed } from './mapView.js';

function reindeerIcon(x, y, rudolph = false) {
  return `<g class="map-reindeer${rudolph ? ' map-reindeer--rudolph' : ''}" transform="translate(${x} ${y})" stroke-linecap="round" stroke-linejoin="round">
    <path d="M6 15 4 21l3 2m10-8 2 6 4 2" fill="none" stroke="#503322" stroke-width="2.4" />
    <path d="M4 10 0 7l4 1m1 1c2-3 10-4 15-1l4 2-1 6-5 1H8c-3 0-5-3-3-8Z" fill="#936442" stroke="#503322" stroke-width="1.3" />
    <path d="m21 10 3-5 5 1 1 5-6 2-2 3" fill="#a77851" stroke="#503322" stroke-width="1.3" />
    <path d="m24 5-1-4m0 2-3-2m4 2 3-3" fill="none" stroke="#d7b78a" stroke-width="1.6" />
    <circle cx="29.5" cy="8.5" r="${rudolph ? '2.5' : '1.2'}" fill="${rudolph ? '#eb342e' : '#382a23'}" />
  </g>`;
}

const REINDEER_TEAM = [[57, 49], [93, 49], [57, 83], [93, 83]].map(([x, y]) => reindeerIcon(x, y)).join('');
const RUDOLPH = reindeerIcon(128, 66, true);

function sleighMarker(bearing, reindeer) {
  // The team points right; rotate around Santa so the sleigh stays at the position.
  const angle = bearing * 180 / Math.PI - 90;
  return divIcon({
    className: 'santa-map-icon',
    html: `<svg class="santa-map-marker" viewBox="0 0 160 160" aria-hidden="true" style="transform:rotate(${angle}deg);transform-origin:15% 50%">
      <g fill="none" stroke="#8d6741" stroke-width="1.3" stroke-linecap="round">
        <path d="M39 80 58 57m-19 25 19 9m29-33 7-1m-7 35 7-1" />
        ${reindeer === 5 ? '<path d="M123 57 129 74m-6 17 6-9" />' : ''}
      </g>
      <path d="M5 94h32c5 0 7-2 8-5M12 89l-2 5m23-5 2 5" fill="none" stroke="#bd8a38" stroke-width="2.6" stroke-linecap="round" />
      <path d="M5 77h34c3 0 5-2 5-5v-2h3v3c0 11-5 17-15 17H16c-6 0-10-4-11-13Z" fill="#b8322b" stroke="#692b26" stroke-width="1.5" />
      <path d="M11 82h27" stroke="#f1c96e" stroke-width="1.6" stroke-linecap="round" />
      <path d="M9 69h11v9H9z" fill="#dfb65b" /><path d="M14.5 69v9M9 73h11" fill="none" stroke="#a63b31" stroke-width="1" />
      <path d="M23 77c0-5 2-9 6-9s7 4 7 9" fill="#a92525" stroke="#692b26" stroke-width="1.2" />
      <circle cx="30" cy="69" r="4" fill="#f4d8b8" /><path d="M26 70c0 5 3 6 5 6s4-2 4-5c-2 1-3 1-4-1-1 2-3 2-5 0Z" fill="#f9f7ee" />
      <path d="M26 67c1-5 5-7 9-4l-1 4Z" fill="#c53a32" /><path d="M26 67h9" stroke="#fffaf0" stroke-width="1.7" stroke-linecap="round" />
      ${REINDEER_TEAM}${reindeer === 5 ? RUDOLPH : ''}
    </svg>`,
    iconSize: [112, 112],
    iconAnchor: [16.8, 56],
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
