const berlinDateTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Berlin',
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});

function berlinParts(timestamp) {
  const parts = {};
  for (const { type, value } of berlinDateTime.formatToParts(timestamp)) {
    if (type !== 'literal') parts[type] = Number(value);
  }
  return parts;
}

function civilTimestamp({ year, month, day, hour, minute, second }) {
  return Date.UTC(year, month - 1, day, hour, minute, second);
}

export function createDebugClock(now) {
  const { year } = berlinParts(now);
  // Both selectable December dates are in CET (UTC+1).
  return { year, base: Date.UTC(year, 11, 23, 14, 50), resumedAt: now, speed: 1 };
}

export function debugAt(clock, now) {
  return clock.base + (now - clock.resumedAt) * clock.speed;
}

export function setDebugDay(clock, day, now) {
  const current = debugAt(clock, now);
  const { hour, minute, second } = berlinParts(current);
  const millisecond = ((current % 1000) + 1000) % 1000;
  return {
    ...clock,
    base: Date.UTC(clock.year, 11, day, hour - 1, minute, second, millisecond),
    resumedAt: now,
  };
}

export function setDebugTime(clock, time, now) {
  const current = debugAt(clock, now);
  const parts = berlinParts(current);
  const [hour, minute] = time.split(':').map(Number);
  const target = civilTimestamp({ ...parts, hour, minute });
  let base = current + target - civilTimestamp(parts);
  // Account for an offset change if the selected time lies across a DST transition.
  base += target - civilTimestamp(berlinParts(base));
  return { ...clock, base, resumedAt: now };
}

export function setDebugSpeed(clock, speed, now) {
  return { ...clock, base: debugAt(clock, now), resumedAt: now, speed };
}

export function debugFields(clock, now) {
  const { day, hour, minute } = berlinParts(debugAt(clock, now));
  return {
    day,
    time: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
    speed: clock.speed,
  };
}
