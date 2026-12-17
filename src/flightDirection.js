// Bearings are clockwise from north. The route interpolates latitude and
// longitude directly, so use its local east/north tangent rather than a
// great-circle bearing.
export function bearingBetween(from, to) {
  const north = to[0] - from[0];
  const east = (to[1] - from[1]) * Math.cos(from[0] * Math.PI / 180);
  return Math.atan2(east, north);
}

// EarthSurface has north along -X and east along -Z. SleighTeam faces +X.
export const sceneRotationForBearing = (bearing) => bearing + Math.PI;

// The aerial texture has north along -Z and east along +X.
export const AERIAL_TO_GLOBE_ROTATION = Math.PI / 2;
