import { bearingBetween } from './flightDirection.js';

const berlinYear = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Europe/Berlin',
  year: 'numeric',
});

const berlinParts = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Europe/Berlin',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

// The schedule is in December, when these Berlin dates have no clock change.
function berlinMidnight(year, day) {
  const utc = Date.UTC(year, 11, day);
  const parts = Object.fromEntries(
    berlinParts.formatToParts(utc).map(({ type, value }) => [type, value]),
  );
  const localAsUtc = Date.UTC(
    Number(parts.year), Number(parts.month) - 1, Number(parts.day),
    Number(parts.hour), Number(parts.minute), Number(parts.second),
  );
  return utc - (localAsUtc - utc);
}

const minute = 60_000;

// Approximate the scheduled segment's distance on a spherical Earth. This is
// independent of how quickly the simulation clock is played back.
function segmentSpeed(from, to) {
  const radians = Math.PI / 180;
  const lat1 = from.position[0] * radians;
  const lat2 = to.position[0] * radians;
  const latDelta = lat2 - lat1;
  const lonDelta = (to.position[1] - from.position[1]) * radians;
  const a = Math.sin(latDelta / 2) ** 2
    + Math.cos(lat1) * Math.cos(lat2) * Math.sin(lonDelta / 2) ** 2;
  const distanceKm = 2 * 6371 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return distanceKm * 3_600_000 / (to.at - from.at);
}

function makeSchedule(year) {
  const days = { 23: berlinMidnight(year, 23), 24: berlinMidnight(year, 24) };
  const at = (day, hour, minutes = 0) => days[day] + (hour * 60 + minutes) * minute;
  const points = [];
  const add = (day, hour, minutes, current, position, landmark, stopped = false) => {
    points.push({ at: at(day, hour, minutes), current, position, landmark, stopped });
  };

  add(23, 0, 0, 'München', [48.1351, 11.5820], 'germany');
  add(23, 2, 0, 'Nürnberg', [49.4521, 11.0767], 'germany');
  add(23, 4, 0, 'Stuttgart', [48.7758, 9.1829], 'germany');
  add(23, 6, 0, 'Frankfurt am Main', [50.1109, 8.6821], 'germany');
  add(23, 8, 0, 'Köln', [50.9375, 6.9603], 'germany');
  add(23, 9, 0, 'Düsseldorf', [51.2277, 6.7735], 'germany');
  add(23, 10, 30, 'Dortmund', [51.5136, 7.4653], 'germany');
  add(23, 12, 0, 'Hannover', [52.3759, 9.7320], 'germany');
  add(23, 13, 30, 'Bremen', [53.0793, 8.8017], 'germany');
  add(23, 15, 30, 'Lübeck', [53.8655, 10.6866], 'germany');
  add(23, 15, 50, 'Hamburg · Alster', [53.5682, 10.0013], 'alster');
  add(23, 16, 0, 'Hamburg · Rathaus', [53.550826, 9.992960], 'rathaus', true);
  add(23, 16, 8, 'Hamburg · Rathaus', [53.550826, 9.992960], 'rathaus');
  add(23, 16, 16, 'Hamburg · Wilhelmsburg', [53.5100, 9.9950], 'germany');
  add(23, 16, 55, 'Lüneburg', [53.2464, 10.4115], 'germany');
  add(23, 18, 0, 'Hannover', [52.3759, 9.7320], 'germany');
  add(23, 19, 0, 'Braunschweig', [52.2689, 10.5268], 'germany');
  add(23, 20, 0, 'Magdeburg', [52.1205, 11.6276], 'germany');
  add(23, 21, 0, 'Halle (Saale)', [51.4825, 11.9705], 'germany');
  add(23, 22, 0, 'Leipzig', [51.3397, 12.3731], 'germany');
  add(23, 23, 0, 'Erfurt', [50.9848, 11.0299], 'germany');
  add(24, 0, 0, 'Kassel', [51.3127, 9.4797], 'germany');
  add(24, 2, 0, 'Frankfurt am Main', [50.1109, 8.6821], 'germany');
  add(24, 4, 0, 'Stuttgart', [48.7758, 9.1829], 'germany');
  add(24, 6, 0, 'München', [48.1351, 11.5820], 'germany');
  add(24, 10, 0, 'Dresden', [51.0504, 13.7373], 'germany');
  add(24, 12, 0, 'Berlin', [52.5200, 13.4050], 'germany');
  add(24, 14, 0, 'Hannover', [52.3759, 9.7320], 'germany');
  add(24, 14, 40, 'Lüneburg', [53.2464, 10.4115], 'germany');

  const hamburg = [
    ['Hamburg · Alster', [53.5682, 10.0013], 'alster'],
    ['Hamburg · Planten un Blomen', [53.5637, 9.9835], 'park'],
    ['Hamburg · Hafen und Elbe', [53.5437, 9.9716], 'harbor'],
    ['Hamburg · Rathaus', [53.550826, 9.992960], 'rathaus'],
    ['Hamburg · Sternschanze', [53.5662, 9.9705], 'tower'],
  ];
  // Seven complete 20-minute circuits, returning to the Alster at 17:20.
  for (let elapsed = 0; elapsed < 140; elapsed += 4) {
    const [current, position, landmark] = hamburg[(elapsed / 4) % hamburg.length];
    const minutes = 15 * 60 + elapsed;
    add(24, Math.floor(minutes / 60), minutes % 60, current, position, landmark);
  }
  add(24, 17, 20, ...hamburg[0]);
  add(24, 18, 9, 'Emmerich · deutsche Grenze', [51.8393, 6.2477], 'germany');
  add(24, 18, 50, 'Calais · Ärmelkanal', [50.9513, 1.8587], 'channel');
  add(24, 19, 5, 'Dover · Großbritannien', [51.1279, 1.3134], 'britain');
  add(24, 19, 30, 'London', [51.5072, -0.1276], 'britain');
  add(24, 20, 0, 'Dublin · Irland', [53.3498, -6.2603], 'britain');
  add(24, 20, 45, 'Reykjavík · Island', [64.1466, -21.9426], 'atlantic');
  add(24, 21, 45, 'Südgrönland', [60.1432, -45.2371], 'atlantic');
  add(24, 22, 30, 'Nordatlantik', [51.5, -48.0], 'atlantic');
  add(24, 23, 0, 'St. John’s · Kanada', [47.5615, -52.7126], 'canada', true);

  for (let i = 0; i < points.length; i++) {
    const point = points[i];
    point.speedKmh = !point.stopped && points[i + 1] ? segmentSpeed(point, points[i + 1]) : 0;
  }

  const messages = [
    [23, 15, 45, 'Ankunft in Hamburg gegen 16:00 Uhr erwartet'],
    [23, 15, 57, 'Überflug der Alster'],
    [23, 16, 8, 'Für Hamburg müssen noch mehr Geschenke geholt werden, weil die Kräfte der Rentiere begrenzt sind.'],
    [23, 18, 0, 'Der Weihnachtsmann erreicht Hannover. Die Rentiere halten tapfer durch.'],
    [23, 18, 45, 'Unterwegs nach Braunschweig: Im Schlitten warten noch viele bunte Geschenke.'],
    [23, 19, 30, 'Hamburg bekommt morgen weiteren Besuch – für die übrigen Geschenke reicht die Kraft der Rentiere heute nicht.'],
    [23, 20, 0, 'Über Magdeburg funkeln die Lichter unter dem Schlitten.'],
    [23, 21, 0, 'Der Weihnachtsmann erreicht Halle an der Saale.'],
    [23, 22, 0, 'Leipzig ist erreicht. Die Reise geht durch die Nacht weiter.'],
    [24, 0, 0, 'Rudolph führt das Gespann jetzt mit seiner roten Nase durch die Nacht.'],
    [24, 6, 0, 'Guten Morgen aus München! Die Reise durch Deutschland geht weiter.'],
    [24, 9, 8, 'Rentiere hungrig. Möhren als Futter erforderlich.', true],
    [24, 12, 0, 'Der Weihnachtsmann fliegt über Berlin.'],
    [24, 14, 40, 'Von Lüneburg aus geht es bald zurück nach Hamburg.'],
    [24, 15, 0, 'Wieder in Hamburg: Über der Alster beginnt die nächste Runde.'],
    [24, 15, 8, 'Der Schlitten fliegt über den Hafen und die Fähren auf der Elbe.'],
    [24, 15, 16, 'Der alte Wasserturm in der Sternschanze ist in Sicht.'],
    [24, 18, 9, 'Auf Wiedersehen, Deutschland! Der Weihnachtsmann fliegt Richtung Großbritannien.'],
    [24, 18, 50, 'Der Schlitten überquert den Ärmelkanal.'],
    [24, 19, 5, 'Großbritannien ist erreicht.'],
    [24, 21, 45, 'Über Grönland geht es weiter Richtung Kanada.'],
    [24, 23, 0, 'Alle Geschenke werden sicher bis zum 26.12. gebracht.'],
  ].map(([day, hour, minutes, text, warning = false]) => {
    const timestamp = at(day, hour, minutes);
    return {
      at: timestamp,
      entry: {
        at: timestamp,
        time: `${String(hour).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`,
        text,
        warning,
      },
    };
  });

  return {
    points,
    messages,
    arrival: at(23, 16),
    nextArrival: berlinMidnight(year + 1, 23) + 16 * 60 * minute,
    rudolph: at(24, 0),
  };
}

let cachedYear;
let cachedSchedule;
let previousTicker;

function bearingAt(points, index, position) {
  const origin = points[index].position;
  let next = index + 1;
  while (next < points.length && points[next].position[0] === origin[0] && points[next].position[1] === origin[1]) next++;
  if (next < points.length) return bearingBetween(position, points[next].position);
  let previous = index - 1;
  while (previous > 0 && points[previous].position[0] === origin[0] && points[previous].position[1] === origin[1]) previous--;
  return bearingBetween(points[previous].position, origin);
}

/** Return the real-time state of the annual journey in Europe/Berlin. */
export function getJourney(now = new Date()) {
  const time = now.getTime();
  const year = Number(berlinYear.format(now));
  if (year !== cachedYear) {
    cachedYear = year;
    cachedSchedule = makeSchedule(year);
    previousTicker = makeSchedule(year - 1).messages.at(-1).entry;
  }
  const { points, messages, arrival, nextArrival, rudolph } = cachedSchedule;
  const arrivalAt = time <= arrival ? arrival : nextArrival;
  const start = points[0];
  const end = points[points.length - 1];
  const phase = time < start.at ? 'countdown' : time < end.at ? 'flight' : 'complete';
  const ticker = [];
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].at <= time) ticker.push(messages[i].entry);
  }
  ticker.push(previousTicker);

  if (phase === 'countdown') {
    return {
      phase, position: start.position, bearing: bearingAt(points, 0, start.position), speedKmh: 0, current: start.current, next: 'Hamburg · Rathaus',
      reindeer: 4, landmark: start.landmark, stopped: true, ticker, arrivalAt, path: [],
    };
  }

  let index = 0;
  while (index + 1 < points.length && points[index + 1].at <= time) index++;
  const currentPoint = points[index];
  const following = points[index + 1];
  let position = currentPoint.position;
  if (following && !currentPoint.stopped && time > currentPoint.at) {
    const progress = (time - currentPoint.at) / (following.at - currentPoint.at);
    position = [
      currentPoint.position[0] + (following.position[0] - currentPoint.position[0]) * progress,
      currentPoint.position[1] + (following.position[1] - currentPoint.position[1]) * progress,
    ];
  }
  let nextIndex = index + 1;
  while (nextIndex < points.length && points[nextIndex].current === currentPoint.current) nextIndex++;
  const nextPoint = points[nextIndex];
  const path = [];
  for (let i = 0; i <= index; i++) path.push(points[i].position);
  if (position !== currentPoint.position && time > currentPoint.at) path.push(position);

  return {
    phase,
    position,
    bearing: bearingAt(points, index, position),
    speedKmh: currentPoint.speedKmh,
    current: currentPoint.current,
    next: nextPoint?.current ?? 'Hamburg · Rathaus',
    reindeer: time < rudolph ? 4 : 5,
    landmark: currentPoint.landmark,
    stopped: currentPoint.stopped,
    ticker,
    arrivalAt,
    path,
  };
}
