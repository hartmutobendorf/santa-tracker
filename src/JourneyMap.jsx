import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LocateFixed } from 'lucide-react';
import { divIcon } from 'leaflet';
import { MapContainer, Marker, Polyline, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { zoomForSpeed } from './mapView.js';

function sleighMarker(bearing) {
  // The sleigh points right in the SVG; bearings are clockwise from north.
  const angle = bearing * 180 / Math.PI - 90;
  return divIcon({
    className: 'santa-map-icon',
    html: `<div class="santa-map-marker"><svg viewBox="0 0 48 48" aria-hidden="true" style="transform:rotate(${angle}deg)"><path d="M8 37h28c5 0 8-2 8-6M15 33l-2 4m19-4 2 4" fill="none" stroke="#ffd778" stroke-width="3" stroke-linecap="round"/><path d="M10 15h11v10H10z" fill="#ffd778"/><path d="M15.5 15v10m-5.5-6h11" fill="none" stroke="#b64b3c" stroke-width="1.5"/><path d="M5 22h29c3 0 5-2 5-5v-2h4v3c0 10-5 16-15 16H16c-6 0-9-4-11-12z" fill="#fff7e6"/><path d="M12 27h19" stroke="#d5a856" stroke-width="2" stroke-linecap="round"/></svg></div>`,
    iconSize: [52, 60],
    iconAnchor: [26, 54],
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
  const marker = useMemo(() => sleighMarker(bearing), [bearing]);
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
