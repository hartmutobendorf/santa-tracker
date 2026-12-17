import test from 'node:test';
import assert from 'node:assert/strict';
import { SphereGeometry, Vector3 } from 'three';
import { earthSurfaceRotations } from './earthSurfaceGeometry.js';

// Sample the rendered geometry's actual UV triangles, rather than duplicating
// SphereGeometry's spherical position formula in the test. NASA's global maps
// are equirectangular: the centre is 0° longitude and north is at the top.
const geometry = new SphereGeometry(1, 192, 96);
const positions = geometry.getAttribute('position');
const uvs = geometry.getAttribute('uv');
const indices = geometry.getIndex();
const yAxis = new Vector3(0, 1, 0);
const zAxis = new Vector3(0, 0, 1);

function surfacePoint(latitude, longitude) {
  const u = (((longitude + 180) % 360) + 360) % 360 / 360;
  const v = (latitude + 90) / 180;
  for (let i = 0; i < indices.count; i += 3) {
    const a = indices.getX(i);
    const b = indices.getX(i + 1);
    const c = indices.getX(i + 2);
    const au = uvs.getX(a), av = uvs.getY(a);
    const bu = uvs.getX(b), bv = uvs.getY(b);
    const cu = uvs.getX(c), cv = uvs.getY(c);
    const denominator = (bv - cv) * (au - cu) + (cu - bu) * (av - cv);
    if (!denominator) continue;
    const wa = ((bv - cv) * (u - cu) + (cu - bu) * (v - cv)) / denominator;
    const wb = ((cv - av) * (u - cu) + (au - cu) * (v - cv)) / denominator;
    const wc = 1 - wa - wb;
    if (wa < -1e-6 || wb < -1e-6 || wc < -1e-6) continue;
    return new Vector3().fromBufferAttribute(positions, a).multiplyScalar(wa)
      .addScaledVector(new Vector3().fromBufferAttribute(positions, b), wb)
      .addScaledVector(new Vector3().fromBufferAttribute(positions, c), wc);
  }
  assert.fail(`No sphere triangle at ${latitude}, ${longitude}`);
}

function oriented(point, { tilt, spin }) {
  return point.applyAxisAngle(yAxis, spin).applyAxisAngle(zAxis, tilt);
}

const places = [
  ['Hamburg', 53.55, 9.99],
  ['Munich', 48.137, 11.575],
  ['London', 51.5074, -0.1278],
  ["St. John's", 47.5615, -52.7126],
  ['Cape Town', -33.9249, 18.4241],
  ['Sydney', -33.8688, 151.2093],
  ['Buenos Aires', -34.6037, -58.3816],
  ['eastern antimeridian', 12.34, 179.99],
  ['western antimeridian', -12.34, -179.99],
  ['high northern latitude', 85.1, 127.2],
  ['high southern latitude', -85.1, -127.2],
];

test('actual sphere UVs put each location on top with north -X and east -Z', () => {
  for (const [name, latitude, longitude] of places) {
    const rotation = earthSurfaceRotations([latitude, longitude]);
    const centre = oriented(surfacePoint(latitude, longitude), rotation);
    const top = centre.clone().normalize();
    assert.ok(Math.abs(top.x) < 0.001 && top.y > 0.999999 && Math.abs(top.z) < 0.001, `${name}: ${top.toArray()}`);

    const north = oriented(surfacePoint(latitude + 0.02, longitude), rotation).sub(centre).normalize();
    const east = oriented(surfacePoint(latitude, longitude + 0.02), rotation).sub(centre).normalize();
    assert.ok(north.x < -0.999 && Math.abs(north.y) < 0.04 && Math.abs(north.z) < 0.04, `${name} north: ${north.toArray()}`);
    assert.ok(east.z < -0.999 && Math.abs(east.x) < 0.04 && Math.abs(east.y) < 0.04, `${name} east: ${east.toArray()}`);
  }
});
