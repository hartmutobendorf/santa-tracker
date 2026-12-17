import test from 'node:test';
import assert from 'node:assert/strict';
import { getJourney } from './journey.js';
import { zoomForSpeed } from './mapView.js';
import { createDebugClock, debugAt, setDebugDay, setDebugSpeed, setDebugTime } from './previewClock.js';

// Berlin is UTC+1 throughout the scheduled December dates.
const berlin = (day, hour, minute = 0) => new Date(Date.UTC(2026, 11, day, hour - 1, minute));
const viewAt = (time) => {
  const journey = getJourney(new Date(time));
  return { ...journey, zoom: zoomForSpeed(journey.speedKmh) };
};

test('map framing follows the current segment across stops, travel and landing', () => {
  const countdown = viewAt(berlin(22, 23, 59));
  const approach = viewAt(berlin(23, 15, 50));
  const stop = viewAt(berlin(23, 16));
  const departure = viewAt(berlin(23, 16, 8));
  const fast = viewAt(berlin(24, 20));
  const landing = viewAt(berlin(24, 23));

  assert.ok(countdown.zoom > approach.zoom);
  assert.ok(stop.zoom > approach.zoom);
  assert.ok(approach.zoom > departure.zoom);
  assert.ok(departure.zoom > fast.zoom);
  assert.ok(landing.zoom > fast.zoom);
  assert.equal(viewAt(berlin(23, 15, 55)).zoom, approach.zoom);
  assert.equal(viewAt(berlin(24, 20, 30)).zoom, fast.zoom);
});

test('debug playback rate does not change framing and seeks use the new segment', () => {
  const now = Date.UTC(2026, 11, 1);
  let clock = setDebugTime(createDebugClock(now), '15:55', now);
  const normal = setDebugSpeed(clock, 1, now);
  const accelerated = setDebugSpeed(clock, 10, now);
  const normalView = viewAt(debugAt(normal, now + 60_000));
  const acceleratedView = viewAt(debugAt(accelerated, now + 6_000));
  assert.deepEqual(acceleratedView.position, normalView.position);
  assert.equal(acceleratedView.speedKmh, normalView.speedKmh);
  assert.equal(acceleratedView.zoom, normalView.zoom);

  clock = setDebugDay(clock, 24, now);
  clock = setDebugTime(clock, '20:30', now);
  const sought = viewAt(debugAt(clock, now));
  assert.ok(sought.speedKmh > normalView.speedKmh);
  assert.ok(sought.zoom < normalView.zoom);
  clock = setDebugDay(clock, 23, now);
  clock = setDebugTime(clock, '16:00', now);
  const stopped = viewAt(debugAt(clock, now));
  assert.equal(stopped.speedKmh, 0);
  assert.ok(stopped.zoom > sought.zoom);
});
