// Discrete levels avoid zoom jitter while a segment is in progress. Manual
// zoom remains untouched until the journey enters a different speed band.
export function zoomForSpeed(speedKmh) {
  if (speedKmh === 0) return 13;
  if (speedKmh < 25) return 12;
  if (speedKmh < 100) return 10;
  if (speedKmh < 300) return 8;
  if (speedKmh < 1000) return 6;
  return 4;
}
