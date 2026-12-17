import test from 'node:test';
import assert from 'node:assert/strict';
import { hamburgAerialRequest } from './hamburgAerial.js';
import { advanceImageryTransition, canAcceptAerialFrame } from './imageryTransition.js';

const satellite = { key: 'satellite' };
const aerial = { key: 'aerial' };
const nextAerial = { key: 'next-aerial' };

test('the existing image stays visible while the next image fades in', () => {
  const state = { current: satellite, previous: null, opacity: 1 };
  assert.equal(advanceImageryTransition(state, aerial, 0), true);
  assert.equal(state.previous, satellite);
  assert.equal(state.current, aerial);
  assert.equal(state.opacity, 0);
  assert.equal(advanceImageryTransition(state, aerial, 0.325), false);
  assert.equal(state.previous, satellite);
  assert.equal(state.opacity, 0.5);
  assert.equal(advanceImageryTransition(state, aerial, 0.325), true);
  assert.equal(state.previous, null);
  assert.equal(state.current, aerial);
  assert.equal(state.opacity, 1);
});

test('the latest target follows the current fade without dropping the background', () => {
  const state = { current: satellite, previous: null, opacity: 1 };
  advanceImageryTransition(state, aerial, 0);
  advanceImageryTransition(state, nextAerial, 0.325);
  assert.equal(state.previous, satellite);
  assert.equal(state.current, aerial);
  advanceImageryTransition(state, nextAerial, 0.325);
  assert.equal(state.previous, null);
  assert.equal(state.current, aerial);
  assert.equal(advanceImageryTransition(state, nextAerial, 0), true);
  assert.equal(state.previous, aerial);
  assert.equal(state.current, nextAerial);
  assert.equal(state.opacity, 0);
});

test('delayed aerial responses are used only while current and geographically valid', () => {
  const position = [53.550826, 9.992960];
  const frame = hamburgAerialRequest(position);
  assert.equal(canAcceptAerialFrame(position, frame, true, 3, 2, 'winter'), true);
  assert.equal(canAcceptAerialFrame(position, frame, true, 2, 3, 'winter'), false);
  assert.equal(canAcceptAerialFrame([53.50, 9.99], frame, true, 4, 3, 'winter'), false);
  assert.equal(canAcceptAerialFrame(position, frame, false, 4, 3, 'winter'), false);
  assert.equal(canAcceptAerialFrame(position, frame, true, 4, 3, 'summer'), false);
  const summer = hamburgAerialRequest(position, 'summer');
  assert.equal(canAcceptAerialFrame(position, summer, true, 4, 3, 'winter'), false);
  assert.equal(canAcceptAerialFrame(position, summer, true, 4, 3, 'summer'), true);
});
