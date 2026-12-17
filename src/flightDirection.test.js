import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { AERIAL_TO_GLOBE_ROTATION, bearingBetween, sceneRotationForBearing } from './flightDirection.js';
import { getJourney } from './journey.js';

const up = new Vector3(0, 1, 0);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
const at = (day, hour, minute = 0) => new Date(Date.UTC(2026, 11, day, hour - 1, minute));

test('globe and aerial terrain move behind the sleigh for every compass direction', () => {
  const from = [53, 10];
  for (const [north, east] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]]) {
    const to = [from[0] + north, from[1] + east];
    const localEast = east * Math.cos(from[0] * Math.PI / 180);
    const rotation = sceneRotationForBearing(bearingBetween(from, to));
    const globe = new Vector3(-north, 0, -localEast).normalize();
    const aerial = new Vector3(localEast, 0, -north).normalize().applyAxisAngle(up, AERIAL_TO_GLOBE_ROTATION);
    for (const direction of [globe, aerial]) {
      direction.applyAxisAngle(up, rotation);
      near(direction.x, 1);
      near(direction.z, 0);
    }
  }
});

test('the heading follows actual map movement throughout the itinerary', () => {
  const start = at(23, 0).getTime();
  const end = at(24, 23).getTime();
  for (let time = start; time < end; time += 5 * 60_000) {
    const current = getJourney(new Date(time));
    const next = getJourney(new Date(time + 1000));
    if (current.stopped) continue;
    const north = next.position[0] - current.position[0];
    const east = (next.position[1] - current.position[1]) * Math.cos(current.position[0] * Math.PI / 180);
    const distance = Math.hypot(north, east);
    if (!distance) continue;
    const alignment = (north * Math.cos(current.bearing) + east * Math.sin(current.bearing)) / distance;
    assert.ok(alignment > 0.999999, `Wrong heading at ${new Date(time).toISOString()}`);
  }
});

test('countdown, a stationary stop, and landing retain a meaningful heading', () => {
  const departure = getJourney(at(23, 0));
  near(getJourney(at(22, 23, 59)).bearing, departure.bearing);
  const stopped = getJourney(at(23, 16, 3));
  assert.equal(stopped.stopped, true);
  near(stopped.bearing, getJourney(at(23, 16, 8)).bearing);
  const landing = getJourney(at(24, 23));
  assert.equal(landing.stopped, true);
  near(landing.bearing, bearingBetween([51.5, -48.0], [47.5615, -52.7126]));
});
