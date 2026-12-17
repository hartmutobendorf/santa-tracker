const LAT_STEP = 0.002;
const LON_STEP = 0.003;
const HALF_LAT = 0.004;
const HALF_LON = 0.008;
export const AERIAL_PLANE_SIZE = 32;

// Cover the inner city, Sternschanze and Wilhelmsburg, but not the wider route.
const SOUTH = 53.49;
const NORTH = 53.575;
const WEST = 9.96;
const EAST = 10.015;

export function isHamburgAerialPosition([latitude, longitude]) {
  return latitude >= SOUTH && latitude <= NORTH && longitude >= WEST && longitude <= EAST;
}

// Request centres are snapped well inside six-decimal rounding boundaries.
function wmsCoordinate(coordinate) {
  return Math.round(coordinate * 1e6) / 1e6;
}

export function isPositionInAerialFrame([latitude, longitude], frame) {
  return longitude >= wmsCoordinate(frame.longitude - HALF_LON)
    && longitude <= wmsCoordinate(frame.longitude + HALF_LON)
    && latitude >= wmsCoordinate(frame.latitude - HALF_LAT)
    && latitude <= wmsCoordinate(frame.latitude + HALF_LAT);
}

// The Geoportal's 2024 layer is openly usable with LGV attribution. CRS:84
// uses longitude,latitude order. A snapped centre prevents requests every second.
export function hamburgAerialRequest([lat, lon]) {
  const latitude = Math.round(lat / LAT_STEP) * LAT_STEP;
  const longitude = Math.round(lon / LON_STEP) * LON_STEP;
  const bounds = [longitude - HALF_LON, latitude - HALF_LAT, longitude + HALF_LON, latitude + HALF_LAT];
  const params = new URLSearchParams({
    SERVICE: 'WMS', VERSION: '1.3.0', REQUEST: 'GetMap',
    LAYERS: 'dop_zeitreihe_belaubt', STYLES: '', FORMAT: 'image/jpeg',
    CRS: 'CRS:84', BBOX: bounds.map((n) => n.toFixed(6)).join(','),
    WIDTH: '1024', HEIGHT: '1024', TIME: '2024',
  });
  return { url: `https://geodienste.hamburg.de/wms_dop_zeitreihe_belaubt?${params}`, latitude, longitude };
}

export function aerialOffset(position, center) {
  return [
    (center.longitude - position[1]) / (HALF_LON * 2) * AERIAL_PLANE_SIZE,
    (position[0] - center.latitude) / (HALF_LAT * 2) * AERIAL_PLANE_SIZE,
  ];
}
