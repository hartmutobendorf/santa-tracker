import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { getJourney } from './journey.js';

// Berlin is UTC+1 throughout the scheduled December dates.
const berlin = (year, day, hour, minute = 0, second = 0, millisecond = 0) =>
  new Date(Date.UTC(year, 11, day, hour - 1, minute, second, millisecond));
const justBefore = (date) => new Date(date.getTime() - 1);
const previousMessage = (year) => ({
  at: berlin(year - 1, 24, 23).getTime(),
  time: '23:00',
  text: 'Alle Geschenke werden sicher bis zum 26.12. gebracht.',
  warning: false,
});
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-10, `${actual} != ${expected}`);

function nearPosition(actual, expected) {
  near(actual[0], expected[0]);
  near(actual[1], expected[1]);
}

test('countdown, approach, eight-minute stop and departure have exact boundaries', () => {
  const start = berlin(2026, 23, 15, 50);
  const arrival = berlin(2026, 23, 16);
  const departure = berlin(2026, 23, 16, 8);
  const before = getJourney(justBefore(berlin(2026, 23, 0)));
  assert.equal(before.phase, 'countdown');
  assert.equal(before.arrivalAt, arrival.getTime());
  assert.deepEqual(before.ticker, [previousMessage(2026)]);
  assert.equal(before.reindeer, 4);
  const beforeApproach = getJourney(justBefore(start));
  assert.equal(beforeApproach.phase, 'flight');
  assert.equal(beforeApproach.current, 'Lübeck');
  assert.equal(beforeApproach.next, 'Hamburg · Alster');

  const approach = getJourney(start);
  assert.equal(approach.phase, 'flight');
  assert.equal(approach.landmark, 'alster');
  assert.equal(approach.next, 'Hamburg · Rathaus');
  assert.equal(approach.stopped, false);
  nearPosition(approach.position, [53.5682, 10.0013]);

  const halfway = getJourney(berlin(2026, 23, 15, 55));
  nearPosition(halfway.position, [(53.5682 + 53.550826) / 2, (10.0013 + 9.992960) / 2]);
  assert.equal(getJourney(justBefore(arrival)).stopped, false);

  const stopped = getJourney(arrival);
  assert.equal(stopped.current, 'Hamburg · Rathaus');
  assert.equal(stopped.next, 'Hamburg · Wilhelmsburg');
  assert.equal(stopped.stopped, true);
  assert.equal(stopped.arrivalAt, arrival.getTime());
  nearPosition(stopped.position, [53.550826, 9.992960]);
  nearPosition(getJourney(justBefore(departure)).position, stopped.position);
  assert.equal(getJourney(justBefore(departure)).stopped, true);
  const leaving = getJourney(departure);
  assert.equal(leaving.stopped, false);
  assert.equal(leaving.arrivalAt, berlin(2027, 23, 16).getTime());
  const after = getJourney(berlin(2026, 23, 16, 9));
  assert.ok(after.position[0] < stopped.position[0]);
  assert.ok(after.position[1] > stopped.position[1]);
});

test('scheduled speed changes at departure, stops and landing, not between ticks', () => {
  const start = berlin(2026, 23, 15, 50);
  const arrival = berlin(2026, 23, 16);
  const departure = berlin(2026, 23, 16, 8);
  const landing = berlin(2026, 24, 23);
  assert.equal(getJourney(justBefore(berlin(2026, 23, 0))).speedKmh, 0);
  assert.ok(getJourney(justBefore(start)).speedKmh > 0);
  const slow = getJourney(start).speedKmh;
  assert.ok(slow > 11 && slow < 13, `approach: ${slow} km/h`);
  assert.equal(getJourney(justBefore(arrival)).speedKmh, slow);
  assert.equal(getJourney(arrival).speedKmh, 0);
  assert.equal(getJourney(justBefore(departure)).speedKmh, 0);
  const leaving = getJourney(departure).speedKmh;
  assert.ok(leaving > 33 && leaving < 35, `departure: ${leaving} km/h`);
  assert.equal(getJourney(berlin(2026, 23, 16, 9)).speedKmh, leaving);
  const fast = getJourney(berlin(2026, 24, 20, 0)).speedKmh;
  assert.ok(fast > 1800 && fast < 2200, `Atlantic crossing: ${fast} km/h`);
  assert.ok(getJourney(justBefore(landing)).speedKmh > 0);
  assert.equal(getJourney(landing).speedKmh, 0);
  assert.equal(getJourney(berlin(2026, 25, 12)).speedKmh, 0);
});

test('all itinerary stops and scenery occur at the specified Berlin times', () => {
  const stations = [
    [23, 0, 0, 'München', 'germany'],
    [23, 2, 0, 'Nürnberg', 'germany'],
    [23, 4, 0, 'Stuttgart', 'germany'],
    [23, 6, 0, 'Frankfurt am Main', 'germany'],
    [23, 8, 0, 'Köln', 'germany'],
    [23, 9, 0, 'Düsseldorf', 'germany'],
    [23, 10, 30, 'Dortmund', 'germany'],
    [23, 12, 0, 'Hannover', 'germany'],
    [23, 13, 30, 'Bremen', 'germany'],
    [23, 15, 30, 'Lübeck', 'germany'],
    [23, 16, 16, 'Hamburg · Wilhelmsburg', 'germany'],
    [23, 16, 55, 'Lüneburg', 'germany'],
    [23, 18, 0, 'Hannover', 'germany'],
    [23, 19, 0, 'Braunschweig', 'germany'],
    [23, 20, 0, 'Magdeburg', 'germany'],
    [23, 21, 0, 'Halle (Saale)', 'germany'],
    [23, 22, 0, 'Leipzig', 'germany'],
    [23, 23, 0, 'Erfurt', 'germany'],
    [24, 0, 0, 'Nordkap', 'arctic'],
    [24, 2, 0, 'Frankfurt am Main', 'germany'],
    [24, 4, 0, 'Stuttgart', 'germany'],
    [24, 6, 0, 'München', 'germany'],
    [24, 10, 0, 'Dresden', 'germany'],
    [24, 12, 0, 'Berlin', 'germany'],
    [24, 14, 0, 'Hannover', 'germany'],
    [24, 14, 40, 'Lüneburg', 'germany'],
    [24, 18, 9, 'Emmerich · deutsche Grenze', 'germany'],
    [24, 18, 50, 'Calais · Ärmelkanal', 'channel'],
    [24, 19, 5, 'Dover · Großbritannien', 'britain'],
    [24, 19, 30, 'London', 'britain'],
    [24, 20, 0, 'Dublin · Irland', 'britain'],
    [24, 20, 45, 'Reykjavík · Island', 'atlantic'],
    [24, 21, 45, 'Südgrönland', 'atlantic'],
    [24, 22, 30, 'Nordatlantik', 'atlantic'],
    [24, 23, 0, 'St. John’s · Kanada', 'canada'],
  ];
  for (const [day, hour, minute, current, landmark] of stations) {
    const state = getJourney(berlin(2026, day, hour, minute));
    assert.equal(state.current, current);
    assert.equal(state.landmark, landmark);
  }
  const nordkap = getJourney(berlin(2026, 24, 0));
  nearPosition(nordkap.position, [71.1725, 25.7836]);
  assert.equal(nordkap.next, 'Frankfurt am Main');
  const approach = getJourney(berlin(2026, 23, 23, 30));
  assert.equal(approach.next, 'Nordkap');
  nearPosition(approach.position, [(50.9848 + 71.1725) / 2, (11.0299 + 25.7836) / 2]);
  const onward = getJourney(berlin(2026, 24, 1));
  nearPosition(onward.position, [(71.1725 + 50.1109) / 2, (25.7836 + 8.6821) / 2]);
  assert.equal(getJourney(justBefore(berlin(2026, 24, 0))).reindeer, 4);
  assert.equal(getJourney(berlin(2026, 24, 0)).reindeer, 5);
  assert.equal(getJourney(justBefore(berlin(2026, 24, 18, 9))).next, 'Emmerich · deutsche Grenze');
  assert.equal(getJourney(berlin(2026, 24, 18, 9)).next, 'Calais · Ärmelkanal');
});

test('seven Hamburg circuits return to the Alster every twenty minutes', () => {
  const start = berlin(2026, 24, 15);
  assert.equal(getJourney(justBefore(start)).current, 'Lüneburg');
  const landmarks = ['alster', 'park', 'harbor', 'rathaus', 'tower'];
  const first = getJourney(start).position;
  for (let cycle = 0; cycle < 7; cycle++) {
    for (let i = 0; i < landmarks.length; i++) {
      const state = getJourney(new Date(start.getTime() + (cycle * 20 + i * 4) * 60_000));
      assert.equal(state.landmark, landmarks[i]);
      assert.equal(state.stopped, false);
      if (i === 0) nearPosition(state.position, first);
    }
  }
  const park = getJourney(berlin(2026, 24, 15, 4)).position;
  const between = getJourney(berlin(2026, 24, 15, 2));
  nearPosition(between.position, [(first[0] + park[0]) / 2, (first[1] + park[1]) / 2]);
  nearPosition(between.path.at(-1), between.position);
  const departure = getJourney(berlin(2026, 24, 17, 20));
  nearPosition(departure.position, first);
  assert.equal(departure.next, 'Emmerich · deutsche Grenze');
});

test('ticker entries appear exactly on time, most recent first, including the warning', () => {
  const events = [
    [23, 5, 45, 'Ankunft in Hamburg gegen 16:00 Uhr erwartet'],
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
  ];
  const expected = [previousMessage(2026)];
  for (const [day, hour, minute, text, warning = false] of events) {
    const at = berlin(2026, day, hour, minute);
    assert.deepEqual(getJourney(justBefore(at)).ticker, expected);
    expected.unshift({
      at: at.getTime(),
      time: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
      text,
      warning,
    });
    assert.deepEqual(getJourney(at).ticker, expected);
  }
  const warning = getJourney(berlin(2026, 24, 9, 8)).ticker[0];
  const dresden = getJourney(berlin(2026, 24, 10));
  assert.equal(dresden.current, 'Dresden');
  assert.deepEqual(dresden.ticker[0], warning);
  assert.deepEqual(getJourney(justBefore(berlin(2026, 24, 12))).ticker[0], warning);
});

test('landing is complete, stationary in Canada, and counts down to the next year', () => {
  const landing = berlin(2026, 24, 23);
  assert.equal(getJourney(justBefore(landing)).phase, 'flight');
  const completed = getJourney(landing);
  assert.equal(completed.phase, 'complete');
  assert.equal(completed.stopped, true);
  assert.equal(completed.reindeer, 5);
  assert.equal(completed.landmark, 'canada');
  nearPosition(completed.position, [47.5615, -52.7126]);
  assert.equal(completed.ticker[0].text, 'Alle Geschenke werden sicher bis zum 26.12. gebracht.');
  assert.equal(completed.arrivalAt, berlin(2027, 23, 16).getTime());
  const followingDay = getJourney(berlin(2026, 25, 12));
  assert.equal(followingDay.phase, 'complete');
  assert.equal(followingDay.ticker[0].text, completed.ticker[0].text);
});

test('coordinates and the travelled path stay valid and continuous', () => {
  const start = berlin(2026, 23, 0).getTime();
  const end = berlin(2026, 24, 23).getTime();
  for (let time = start; time <= end; time += 17 * 60_000) {
    const state = getJourney(new Date(time));
    for (const [lat, lon] of [state.position, ...state.path]) {
      assert.ok(lat >= -90 && lat <= 90);
      assert.ok(lon >= -180 && lon <= 180);
    }
    nearPosition(state.path.at(-1), state.position);
    const next = getJourney(new Date(Math.min(time + 1000, end)));
    assert.ok(Math.hypot(next.position[0] - state.position[0], next.position[1] - state.position[1]) < 0.1);
  }
});

test('the calendar repeats across years and uses the Berlin year at New Year', () => {
  for (const year of [2024, 2025, 2026, 2028, 2030]) {
    assert.equal(getJourney(justBefore(berlin(year, 23, 0))).phase, 'countdown');
    assert.equal(getJourney(berlin(year, 23, 0)).phase, 'flight');
    assert.equal(getJourney(berlin(year, 23, 16)).arrivalAt, berlin(year, 23, 16).getTime());
    assert.equal(getJourney(berlin(year, 24, 23)).arrivalAt, berlin(year + 1, 23, 16).getTime());
    assert.equal(getJourney(berlin(year, 24, 23)).phase, 'complete');
  }
  assert.equal(getJourney(new Date('2026-12-31T22:59:59Z')).phase, 'complete');
  const newYear = getJourney(new Date('2026-12-31T23:00:00Z'));
  assert.equal(newYear.phase, 'countdown');
  assert.equal(newYear.arrivalAt, berlin(2027, 23, 16).getTime());
  assert.deepEqual(newYear.ticker, [previousMessage(2027)]);
});

test('the latest ticker survives year rollover and remains until the next message', () => {
  const previous = getJourney(berlin(2026, 24, 23)).ticker[0];
  for (const date of [berlin(2026, 25, 12), new Date('2026-12-31T23:00:00Z'), berlin(2027, 23, 0), berlin(2027, 23, 5, 44, 59, 999)]) {
    assert.deepEqual(getJourney(date).ticker[0], previous);
  }
  const forecast = getJourney(berlin(2027, 23, 5, 45)).ticker[0];
  assert.equal(forecast.text, 'Ankunft in Hamburg gegen 16:00 Uhr erwartet');
  assert.deepEqual(getJourney(berlin(2027, 23, 15, 56, 59, 999)).ticker[0], forecast);
  const alster = getJourney(berlin(2027, 23, 15, 57)).ticker[0];
  assert.equal(alster.text, 'Überflug der Alster');
  assert.deepEqual(getJourney(berlin(2027, 23, 16, 7, 59, 999)).ticker[0], alster);
  const next = getJourney(berlin(2027, 23, 16, 8)).ticker[0];
  assert.equal(next.text, 'Für Hamburg müssen noch mehr Geschenke geholt werden, weil die Kräfte der Rentiere begrenzt sind.');
  assert.deepEqual(getJourney(berlin(2027, 23, 17, 59, 59, 999)).ticker[0], next);
});

test('device timezone does not change journey state', () => {
  const moduleUrl = new URL('./journey.js', import.meta.url).href;
  const source = `import { getJourney } from ${JSON.stringify(moduleUrl)};
    console.log(JSON.stringify(getJourney(new Date('2026-12-24T08:08:00Z'))));`;
  const states = ['UTC', 'America/Los_Angeles', 'Asia/Tokyo'].map((TZ) =>
    execFileSync(process.execPath, ['--input-type=module', '-e', source], {
      encoding: 'utf8', env: { ...process.env, TZ },
    }),
  );
  assert.equal(states[0], states[1]);
  assert.equal(states[1], states[2]);
});
