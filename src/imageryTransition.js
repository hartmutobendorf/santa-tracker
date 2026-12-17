import { isPositionInAerialFrame } from './hamburgAerial.js';

const FADE_SECONDS = 0.65;

// Keep the old image underneath until the new one has faded in. Finish an
// in-flight fade before switching again, then use the newest available target.
export function advanceImageryTransition(state, target, elapsed) {
  if (state.previous) {
    state.opacity = Math.min(1, state.opacity + elapsed / FADE_SECONDS);
    if (state.opacity === 1) {
      state.previous = null;
      return true;
    }
  } else if (state.current.key !== target.key) {
    state.previous = state.current;
    state.current = target;
    state.opacity = 0;
    return true;
  }
  return false;
}

// A slightly older response is useful while a newer request is still in
// flight, but never let it replace a newer image or cover the wrong position.
export function canAcceptAerialFrame(position, frame, enabled, sequence, lastAccepted, season) {
  return enabled && frame.season === season && sequence > lastAccepted && isPositionInAerialFrame(position, frame);
}
