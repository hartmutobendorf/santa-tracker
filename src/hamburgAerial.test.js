import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AERIAL_PLANE_SIZE, aerialOffset, hamburgAerialRequest,
  isHamburgAerialPosition, isPositionInAerialFrame,
} from './hamburgAerial.js';

test('Hamburg aerial request defaults to the open 2025 leaf-off layer', () => {
  const position = [53.550826, 9.992960];
  const request = hamburgAerialRequest(position);
  const url = new URL(request.url);
  assert.equal(url.pathname, '/wms_dop_zeitreihe_unbelaubt');
  assert.equal(url.searchParams.get('LAYERS'), 'dop_zeitreihe_unbelaubt');
  assert.equal(url.searchParams.get('TIME'), '2025');
  assert.equal(url.searchParams.get('CRS'), 'CRS:84');
  const [west, south, east, north] = url.searchParams.get('BBOX').split(',').map(Number);
  assert.ok(west < position[1] && position[1] < east);
  assert.ok(south < position[0] && position[0] < north);
  assert.ok(Math.abs(aerialOffset(position, request)[0]) <= AERIAL_PLANE_SIZE / 2);
  assert.ok(Math.abs(aerialOffset(position, request)[1]) <= AERIAL_PLANE_SIZE / 2);
});

test('summer and winter requests cover the same area at the same resolution', () => {
  const position = [53.550826, 9.992960];
  const winter = new URL(hamburgAerialRequest(position).url);
  const summer = new URL(hamburgAerialRequest(position, 'summer').url);
  assert.equal(summer.pathname, '/wms_dop_zeitreihe_belaubt');
  assert.equal(summer.searchParams.get('LAYERS'), 'dop_zeitreihe_belaubt');
  assert.equal(summer.searchParams.get('TIME'), '2024');
  for (const key of ['CRS', 'BBOX', 'WIDTH', 'HEIGHT']) {
    assert.equal(summer.searchParams.get(key), winter.searchParams.get(key));
  }
});

test('nearby positions reuse one request while moving the image under the sleigh', () => {
  const first = [53.55, 9.99];
  const next = [53.5502, 9.9902];
  const a = hamburgAerialRequest(first);
  const b = hamburgAerialRequest(next);
  assert.equal(a.url, b.url);
  const [x1, z1] = aerialOffset(first, a);
  const [x2, z2] = aerialOffset(next, b);
  assert.ok(x2 < x1);
  assert.ok(z2 > z1);
});

test('aerial coverage follows Hamburg coordinates, not route labels', () => {
  const included = [
    ['Alster', [53.5682, 10.0013]],
    ['Rathaus', [53.550826, 9.992960]],
    ['Planten un Blomen', [53.5637, 9.9835]],
    ['Hafen und Elbe', [53.5437, 9.9716]],
    ['Sternschanze tower', [53.5662, 9.9705]],
    ['Wilhelmsburg', [53.5100, 9.9950]],
  ];
  const excluded = [
    ['Hamburg Airport', [53.6304, 9.9882]],
    ['Lüneburg', [53.2464, 10.4115]],
    ['Hannover', [52.3759, 9.7320]],
    ['Berlin', [52.5200, 13.4050]],
  ];
  for (const [name, position] of included) {
    assert.equal(isHamburgAerialPosition(position), true, name);
  }
  for (const [name, position] of excluded) {
    assert.equal(isHamburgAerialPosition(position), false, name);
  }
});

test('aerial coverage includes each rectangle edge but not beyond it', () => {
  const epsilon = 0.000001;
  const cases = [
    [[53.49, 9.99], [53.49 - epsilon, 9.99]],
    [[53.575, 9.99], [53.575 + epsilon, 9.99]],
    [[53.55, 9.96], [53.55, 9.96 - epsilon]],
    [[53.55, 10.015], [53.55, 10.015 + epsilon]],
  ];
  for (const [edge, outside] of cases) {
    assert.equal(isHamburgAerialPosition(edge), true, `edge ${edge}`);
    assert.equal(isHamburgAerialPosition(outside), false, `outside ${outside}`);
  }
});

test('request snapping changes at latitude and longitude half-step boundaries', () => {
  const epsilon = 0.0000001;
  const latBefore = hamburgAerialRequest([53.556 - epsilon, 9.99]);
  const latAfter = hamburgAerialRequest([53.556 + epsilon, 9.99]);
  const lonBefore = hamburgAerialRequest([53.55, 9.992 - epsilon]);
  const lonAfter = hamburgAerialRequest([53.55, 9.992 + epsilon]);
  assert.notEqual(latBefore.url, latAfter.url);
  assert.ok(Math.abs(latAfter.latitude - latBefore.latitude - 0.008) < 1e-10);
  assert.equal(latBefore.longitude, latAfter.longitude);
  assert.notEqual(lonBefore.url, lonAfter.url);
  assert.ok(Math.abs(lonAfter.longitude - lonBefore.longitude - 0.016) < 1e-10);
  assert.equal(lonBefore.latitude, lonAfter.latitude);
  // Crossing a snap boundary does not immediately invalidate the old frame.
  assert.equal(isPositionInAerialFrame([53.556 + epsilon, 9.99], latBefore), true);
  assert.equal(isPositionInAerialFrame([53.55, 9.992 + epsilon], lonBefore), true);
});

test('a stale frame is valid exactly within its advertised WMS bbox', () => {
  const frame = { ...hamburgAerialRequest([53.550826, 9.992960]), texture: {} };
  const [west, south, east, north] = new URL(frame.url).searchParams.get('BBOX').split(',').map(Number);
  const epsilon = 0.0000001;
  const cases = [
    [[south, frame.longitude], [south - epsilon, frame.longitude]],
    [[north, frame.longitude], [north + epsilon, frame.longitude]],
    [[frame.latitude, west], [frame.latitude, west - epsilon]],
    [[frame.latitude, east], [frame.latitude, east + epsilon]],
  ];
  for (const [edge, outside] of cases) {
    assert.equal(isPositionInAerialFrame(edge, frame), true, `edge ${edge}`);
    assert.equal(isPositionInAerialFrame(outside, frame), false, `outside ${outside}`);
    assert.equal(isPositionInAerialFrame(outside, hamburgAerialRequest(outside)), true);
  }
  assert.equal(isPositionInAerialFrame([53.58, 10.04], frame), false);
});

test('a centered 3×3 tile-sized aerial image preserves resolution in every direction', () => {
  const position = [53.55, 9.99];
  const frame = hamburgAerialRequest(position);
  const params = new URL(frame.url).searchParams;
  const [west, south, east, north] = params.get('BBOX').split(',').map(Number);
  assert.equal(Number(params.get('WIDTH')), 3072);
  assert.equal(Number(params.get('HEIGHT')), 3072);
  assert.equal(frame.sizeX, 96);
  assert.equal(frame.sizeZ, 96);
  assert.ok(Math.abs((east - west) / 3072 - 0.016 / 1024) < 1e-12);
  assert.ok(Math.abs((north - south) / 3072 - 0.008 / 1024) < 1e-12);
  assert.ok(position[1] - west >= 0.016 && east - position[1] >= 0.016);
  assert.ok(position[0] - south >= 0.008 && north - position[0] >= 0.008);
});
