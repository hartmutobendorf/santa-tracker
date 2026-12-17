import test from 'node:test';
import assert from 'node:assert/strict';
import { SphereGeometry, Vector3 } from 'three';
import { earthSurfaceRotations, satelliteTileSphereArgs } from './earthSurfaceGeometry.js';
import { createSatelliteTileStore, satelliteTile, satelliteTileAt, selectSatelliteTiles } from './satelliteTiles.js';

test('GIBS CRS84 rows start in the north and columns start in the west', () => {
  const hamburg = satelliteTileAt([53.55, 9.99]);
  assert.equal(hamburg.key, 'winter/7/16/84');
  assert.equal(hamburg.west, 9);
  assert.equal(hamburg.north, 54);
  assert.equal(hamburg.span, 2.25);
  assert.equal(hamburg.url, 'https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/2024-12-24/250m/7/16/84.jpg');
  assert.equal(satelliteTileAt([90, -180]).key, 'winter/7/0/0');
  assert.equal(satelliteTileAt([-90, 180]).key, 'winter/7/79/0');
  assert.equal(satelliteTileAt([-33.9, 151.2]).key, 'winter/7/55/147');
  assert.equal(satelliteTileAt([51.5, -0.1]).key, 'winter/7/17/79');
  assert.equal(satelliteTileAt([53.55, 9.99], 6).key, 'winter/6/8/42');
  const summer = satelliteTileAt([53.55, 9.99], 7, 'summer');
  assert.equal(summer.key, 'summer/7/16/84');
  assert.equal(summer.url, 'https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/BlueMarble_NextGeneration/default/500m/7/16/84.jpeg');
  assert.ok(selectSatelliteTiles([53.55, 9.99], 7, 'summer').every((tile) => tile.season === 'summer'));
});

test('tile geometry places its actual UV corners and centre on the corresponding globe', () => {
  for (const [latitude, longitude] of [[53.55, 9.99], [-33.9, 151.2], [12, 179.99], [-12, -179.99]]) {
    const tile = satelliteTileAt([latitude, longitude]);
    const geometry = new SphereGeometry(...satelliteTileSphereArgs(tile, 1));
    const positions = geometry.getAttribute('position');
    const uvs = geometry.getAttribute('uv');
    for (const [row, col] of [[0, 0], [6, 6], [12, 12]]) {
      const index = row * 13 + col;
      const lat = (tile.north - tile.span * row / 12) * Math.PI / 180;
      const lon = (tile.west + tile.span * col / 12) * Math.PI / 180;
      const expected = new Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon));
      assert.ok(new Vector3().fromBufferAttribute(positions, index).distanceTo(expected) < 1e-6);
      assert.ok(Math.abs(uvs.getX(index) - col / 12) < 1e-6);
      assert.ok(Math.abs(uvs.getY(index) - (1 - row / 12)) < 1e-6);
    }
    const center = new Vector3().fromBufferAttribute(positions, 6 * 13 + 6);
    const centerLat = tile.north - tile.span / 2;
    const centerLon = tile.west + tile.span / 2;
    const { spin, tilt } = earthSurfaceRotations([centerLat, centerLon]);
    center.applyAxisAngle(new Vector3(0, 1, 0), spin).applyAxisAngle(new Vector3(0, 0, 1), tilt);
    assert.ok(center.y > 0.999999 && Math.abs(center.x) < 1e-6 && Math.abs(center.z) < 1e-6);
    geometry.dispose();
  }
});

test('nearby selection is bounded, prioritizes the centre and wraps longitude only', () => {
  const east = selectSatelliteTiles([10, 179.99]);
  assert.equal(east.length, 15);
  assert.equal(east[0].key, satelliteTileAt([10, 179.99]).key);
  assert.ok(east.some((tile) => tile.col === 159));
  assert.ok(east.some((tile) => tile.col === 0));
  assert.ok(east.some((tile) => tile.col === 1));
  assert.equal(new Set(east.map((tile) => tile.key)).size, east.length);
  const polar = selectSatelliteTiles([90, -179.99]);
  assert.equal(polar.length, 10);
  assert.ok(polar.every((tile) => tile.row === 0 || tile.row === 1));
  const south = selectSatelliteTiles([-90, 0]);
  assert.ok(south.every((tile) => tile.row === 78 || tile.row === 79));
});

function harness(options = {}) {
  const requests = [];
  let changes = 0;
  const store = createSatelliteTileStore({
    ...options,
    load: (tile, success, failure) => requests.push({ tile, success, failure }),
    onChange: () => { changes++; },
  });
  const texture = () => ({ disposed: false, dispose() { this.disposed = true; } });
  return { store, requests, texture, changes: () => changes };
}

test('loading and failures leave the underlying globe exposed; successful tiles fade to opaque', () => {
  const { store, requests, texture } = harness({ maxConcurrent: 1 });
  const first = satelliteTile(7, 16, 84);
  const second = satelliteTile(7, 16, 85);
  store.update([first, second]);
  assert.equal(requests.length, 1);
  assert.deepEqual(store.visible(), []);
  requests[0].failure();
  assert.equal(requests.length, 2);
  assert.equal(store.has(first.key), false);
  assert.deepEqual(store.visible(), []);
  const image = texture();
  requests[1].success(image);
  assert.equal(store.visible()[0].opacity, 0);
  assert.equal(store.advance(0.325), true);
  assert.equal(store.visible()[0].opacity, 0.5);
  assert.equal(store.advance(0.325), false);
  assert.equal(store.visible()[0].opacity, 1);
  store.update([]);
  assert.equal(store.advance(0.325), true);
  assert.equal(store.visible()[0].opacity, 0.5);
  assert.equal(store.advance(0.325), false);
  assert.deepEqual(store.visible(), []);
  store.dispose();
  assert.equal(image.disposed, true);
});

test('jumps discard stale responses, keep concurrency bounded and reuse valid cached tiles', () => {
  const { store, requests, texture } = harness({ maxConcurrent: 2, maxCache: 2 });
  const a = satelliteTile(7, 16, 84);
  const b = satelliteTile(7, 16, 85);
  const c = satelliteTile(7, 21, 60);
  const d = satelliteTile(7, 21, 61);
  store.update([a, b]);
  assert.equal(requests.length, 2);
  store.update([c, d]);
  assert.equal(requests.length, 2);
  const stale = texture();
  requests[0].success(stale);
  assert.equal(stale.disposed, true);
  assert.equal(store.has(a.key), false);
  assert.equal(requests[2].tile.key, c.key);
  const staleFailure = requests[1];
  staleFailure.failure();
  assert.equal(requests[3].tile.key, d.key);
  const current = texture();
  requests[2].success(current);
  store.advance(0.65);
  store.update([c]);
  const late = texture();
  requests[3].success(late);
  assert.equal(late.disposed, true);
  store.update([]);
  store.advance(0.65);
  store.update([c]);
  assert.equal(requests.length, 4);
  assert.equal(store.has(c.key), true);
  store.dispose();
  assert.equal(current.disposed, true);
});

test('bounded cache disposes the oldest unused tile without evicting the current one', () => {
  const { store, requests, texture } = harness({ maxConcurrent: 1, maxCache: 1 });
  const a = satelliteTile(7, 16, 84);
  const b = satelliteTile(7, 21, 60);
  store.update([a]);
  const old = texture();
  requests[0].success(old);
  store.advance(0.65);
  store.update([b]);
  const current = texture();
  requests[1].success(current);
  assert.equal(old.disposed, true);
  assert.equal(current.disposed, false);
  assert.equal(store.has(a.key), false);
  assert.equal(store.has(b.key), true);
  store.dispose();
  assert.equal(current.disposed, true);
});

test('in-flight responses after disposal are disposed and never published', () => {
  const { store, requests, texture, changes } = harness();
  store.update([satelliteTile(7, 16, 84)]);
  store.dispose();
  const before = changes();
  const image = texture();
  requests[0].success(image);
  assert.equal(image.disposed, true);
  assert.equal(changes(), before);
});
