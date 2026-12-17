const LAT_STEP = 0.008;
const LON_STEP = 0.016;
const HALF_LAT = 0.004;
const HALF_LON = 0.008;
export const AERIAL_PLANE_SIZE = 32;

const AERIAL_ATTRIBUTION = 'Freie und Hansestadt Hamburg, Landesbetrieb Geoinformation und Vermessung (LGV)';
const AERIAL_LICENSE = 'Datenlizenz Deutschland – Namensnennung 2.0';
const AERIAL_LICENSE_URL = 'https://www.govdata.de/dl-de/by-2-0';
export const HAMBURG_AERIAL_SOURCES = {
  winter: {
    layer: 'dop_zeitreihe_unbelaubt', year: '2025',
    name: `Hamburger Luftbilder 2025 (unbelaubt) – ${AERIAL_ATTRIBUTION}`,
    url: 'https://geoportal-hamburg.de/?mdid=86bbb89e-df36-4436-b394-913998629ba5',
    license: AERIAL_LICENSE, licenseUrl: AERIAL_LICENSE_URL,
  },
  summer: {
    layer: 'dop_zeitreihe_belaubt', year: '2024',
    name: `Hamburger Luftbilder 2024 (belaubt) – ${AERIAL_ATTRIBUTION}`,
    url: 'https://geoportal-hamburg.de/?mdid=5DF0990B-9195-41E7-9960-9214BC85B4DA',
    license: AERIAL_LICENSE, licenseUrl: AERIAL_LICENSE_URL,
  },
};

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
  return longitude >= wmsCoordinate(frame.longitude - frame.halfLongitude)
    && longitude <= wmsCoordinate(frame.longitude + frame.halfLongitude)
    && latitude >= wmsCoordinate(frame.latitude - frame.halfLatitude)
    && latitude <= wmsCoordinate(frame.latitude + frame.halfLatitude);
}

// One seamless 3×3 tile-sized WMS image, centred on the current grid cell.
// The matching pixel dimensions preserve the original aerial resolution.
export function hamburgAerialRequest([lat, lon], season = 'winter') {
  const source = HAMBURG_AERIAL_SOURCES[season];
  const latitude = Math.round(lat / LAT_STEP) * LAT_STEP;
  const longitude = Math.round(lon / LON_STEP) * LON_STEP;
  const halfLatitude = HALF_LAT * 3;
  const halfLongitude = HALF_LON * 3;
  const bounds = [longitude - halfLongitude, latitude - halfLatitude, longitude + halfLongitude, latitude + halfLatitude];
  const params = new URLSearchParams({
    SERVICE: 'WMS', VERSION: '1.3.0', REQUEST: 'GetMap',
    LAYERS: source.layer, STYLES: '', FORMAT: 'image/jpeg',
    CRS: 'CRS:84', BBOX: bounds.map((n) => n.toFixed(6)).join(','),
    WIDTH: '3072', HEIGHT: '3072', TIME: source.year,
  });
  return {
    url: `https://geodienste.hamburg.de/wms_${source.layer}?${params}`,
    latitude, longitude, halfLatitude, halfLongitude, season,
    sizeX: AERIAL_PLANE_SIZE * 3,
    sizeZ: AERIAL_PLANE_SIZE * 3,
  };
}

export function aerialOffset(position, center) {
  return [
    (center.longitude - position[1]) / (HALF_LON * 2) * AERIAL_PLANE_SIZE,
    (position[0] - center.latitude) / (HALF_LAT * 2) * AERIAL_PLANE_SIZE,
  ];
}
