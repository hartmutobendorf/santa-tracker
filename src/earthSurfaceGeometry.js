// With the texture's default flipY, equirectangular longitude 0 is at u=0.5
// and latitude 0 at v=0.5. SphereGeometry puts this point at +X and east at
// -Z. Rotate the selected meridian to +X, then its latitude to the top;
// the resulting local tangents are north -X and east -Z.
export function earthSurfaceRotations([latitude, longitude]) {
  const radians = Math.PI / 180;
  return { tilt: Math.PI / 2 - latitude * radians, spin: -longitude * radians };
}

// Tile image UVs run west-to-east and north-to-south, just like the globe.
// SphereGeometry's phi origin is -180° longitude and theta starts at 90°N.
export function satelliteTileSphereArgs(tile, radius) {
  const radians = Math.PI / 180;
  return [radius, 12, 12, (tile.west + 180) * radians, tile.span * radians, (90 - tile.north) * radians, tile.span * radians];
}
