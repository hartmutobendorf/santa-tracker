import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDebugClock, debugAt, setDebugDay, setDebugTime, setDebugSpeed, debugFields,
} from './previewClock.js';
import { getJourney } from './journey.js';

const real = Date.parse('2026-12-17T12:00:00Z');
const start = Date.parse('2026-12-23T14:50:00Z');

test('starts at 15:50 Berlin time on 23 December at normal speed', () => {
  const clock = createDebugClock(real);
  assert.deepEqual(clock, { year: 2026, base: start, resumedAt: real, speed: 1 });
  assert.deepEqual(debugFields(clock, real), { day: 23, time: '15:50', speed: 1 });
  assert.equal(getJourney(new Date(debugAt(clock, real))).current, 'Hamburg · Alster');
});

test('uses the Berlin calendar year, not the UTC year or the host timezone', () => {
  const now = Date.parse('2026-12-31T23:30:00Z');
  const clock = createDebugClock(now);
  assert.equal(clock.year, 2027);
  assert.equal(debugAt(clock, now), Date.parse('2027-12-23T14:50:00Z'));
  assert.deepEqual(debugFields(clock, now), { day: 23, time: '15:50', speed: 1 });
});

test('runs continuously at each selectable speed and changes speed without a jump', () => {
  let clock = createDebugClock(real);
  let now = real;
  let expected = start;
  for (const speed of [1, 2, 10, 20, 1]) {
    now += 1_234;
    expected += 1_234 * clock.speed;
    clock = setDebugSpeed(clock, speed, now);
    assert.equal(debugAt(clock, now), expected);
    assert.equal(debugFields(clock, now).speed, speed);
    assert.equal(debugAt(clock, now + 1_000), expected + speed * 1_000);
  }
});

test('changing day preserves the running Berlin time, seconds, and speed', () => {
  let clock = setDebugSpeed(createDebugClock(real), 10, real);
  const now = real + 6_123;
  clock = setDebugDay(clock, 24, now);
  assert.equal(debugAt(clock, now), Date.parse('2026-12-24T14:51:01.230Z'));
  assert.deepEqual(debugFields(clock, now), { day: 24, time: '15:51', speed: 10 });
  assert.equal(debugAt(clock, now + 500), Date.parse('2026-12-24T14:51:06.230Z'));
  clock = setDebugDay(clock, 23, now + 500);
  assert.equal(debugAt(clock, now + 500), Date.parse('2026-12-23T14:51:06.230Z'));
});

test('changing time preserves the simulated Berlin day, seconds, and speed', () => {
  let clock = setDebugDay(createDebugClock(real), 24, real);
  clock = setDebugSpeed(clock, 2, real);
  const now = real + 15_625;
  clock = setDebugTime(clock, '00:05', now);
  assert.equal(debugAt(clock, now), Date.parse('2026-12-23T23:05:31.250Z'));
  assert.deepEqual(debugFields(clock, now), { day: 24, time: '00:05', speed: 2 });
  assert.equal(debugAt(clock, now + 1_000), Date.parse('2026-12-23T23:05:33.250Z'));
  assert.equal(debugAt(setDebugTime(clock, '00:05', now), now), debugAt(clock, now));
});

test('crosses midnight naturally and continues beyond 24 December', () => {
  let clock = setDebugTime(createDebugClock(real), '23:59', real);
  clock = setDebugSpeed(clock, 20, real);
  assert.deepEqual(debugFields(clock, real + 2_999), { day: 23, time: '23:59', speed: 20 });
  assert.deepEqual(debugFields(clock, real + 3_000), { day: 24, time: '00:00', speed: 20 });
  assert.deepEqual(debugFields(clock, real + 4_323_000), { day: 25, time: '00:00', speed: 20 });
  assert.equal(debugAt(clock, real + 4_324_000), Date.parse('2026-12-24T23:00:20Z'));
});

test('time selection preserves the Berlin date even when UTC is on the previous day', () => {
  let clock = setDebugDay(createDebugClock(real), 24, real);
  clock = setDebugTime(clock, '00:10', real);
  clock = setDebugTime(clock, '23:45', real);
  assert.equal(debugAt(clock, real), Date.parse('2026-12-24T22:45:00Z'));
  assert.deepEqual(debugFields(clock, real), { day: 24, time: '23:45', speed: 1 });
});

test('time selection follows Berlin offset changes on a simulated DST transition day', () => {
  const summerTransition = Date.parse('2027-03-28T00:30:15.500Z');
  const clock = { ...createDebugClock(real), base: summerTransition };
  const changed = setDebugTime(clock, '04:30', real);
  assert.equal(debugAt(changed, real), Date.parse('2027-03-28T02:30:15.500Z'));
  assert.deepEqual(debugFields(changed, real), { day: 28, time: '04:30', speed: 1 });
});
