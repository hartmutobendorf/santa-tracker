import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Camera, Map as MapIcon, Info, Settings2, Clock3 } from 'lucide-react';
import { SCENE_CREDITS } from './sceneCredits.js';
import { HAMBURG_AERIAL_SOURCES } from './hamburgAerial.js';
import { getJourney } from './journey.js';
import { createDebugClock, debugAt, setDebugDay, setDebugTime, setDebugSpeed, debugFields } from './previewClock.js';

const CameraScene = lazy(() => import('./CameraScene.jsx'));
const JourneyMap = lazy(() => import('./JourneyMap.jsx'));

const dateFormatter = new Intl.DateTimeFormat('de-DE', {
  timeZone: 'Europe/Berlin', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit',
});
const debugFormatter = new Intl.DateTimeFormat('de-DE', {
  timeZone: 'Europe/Berlin', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  hour: '2-digit', minute: '2-digit', second: '2-digit', timeZoneName: 'short',
});
const tickerDateFormatter = new Intl.DateTimeFormat('de-DE', {
  timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', year: 'numeric',
});

function useClock() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    const refresh = () => setNow(Date.now());
    document.addEventListener('visibilitychange', refresh);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', refresh); };
  }, []);
  return [now, setNow];
}

function Countdown({ until, now }) {
  const seconds = Math.max(0, Math.floor((until - now) / 1000));
  const parts = [
    [Math.floor(seconds / 86400), 'Tage'],
    [Math.floor(seconds / 3600) % 24, 'Std.'],
    [Math.floor(seconds / 60) % 60, 'Min.'],
    [seconds % 60, 'Sek.'],
  ];
  return <div className="countdown" aria-label={`${parts.map(([number, label]) => `${number} ${label}`).join(', ')} bis zur Ankunft in Hamburg`}>
    {parts.map(([number, label]) => <div className="countdown__unit" key={label}><strong>{String(number).padStart(2, '0')}</strong><span>{label}</span></div>)}
  </div>;
}

function PlaceStrip({ journey }) {
  return <section className="place-strip" aria-label="Route">
    <div className="place-item"><span className="eyebrow">AKTUELLER ORT</span><strong>{journey.current}</strong></div>
    <div className="place-item"><span className="eyebrow">NÄCHSTER ORT</span><strong>{journey.next}</strong></div>
  </section>;
}

function Ticker({ entry, now }) {
  const date = tickerDateFormatter.format(entry.at);
  const when = date === tickerDateFormatter.format(now) ? '' : `${date} · `;
  return <section className="update-card" aria-label="Reiseticker" aria-live={entry.warning ? 'assertive' : 'polite'}>
    <p>{entry.warning && <><AlertTriangle className="ticker-warning" size={14} aria-hidden="true" /><span className="visually-hidden">Warnung: </span></>}<time className="ticker-time" dateTime={new Date(entry.at).toISOString()}>{when}{entry.time} Uhr</time>{' '}{entry.text}</p>
  </section>;
}

function JourneyUpdate({ journey, now }) {
  const entry = journey.ticker[0];
  if (journey.phase === 'complete') return <section className="update-card update-card--complete" aria-label="Reise abgeschlossen">
    <div><span className="update-label">REISE ABGESCHLOSSEN</span><p className="completion-message">{entry.text}</p><span className="update-detail">Der Weihnachtsmann ist in Kanada gelandet.</span></div>
  </section>;
  return <>
    {journey.phase === 'countdown' && <section className="update-card countdown-card" aria-label="Countdown">
      <div><span className="update-label">DIE VORFREUDE STEIGT</span><h2>Bis zur Ankunft in Hamburg</h2><span className="update-detail">23. Dezember · 16:00 Uhr</span></div><Countdown until={journey.arrivalAt} now={now} />
    </section>}
    <Ticker entry={entry} now={now} />
  </>;
}

function Credits({ onClose }) {
  return <section className="info-view" aria-labelledby="info-title">
    <div className="info-heading"><div><span className="section-kicker">GUT ZU WISSEN</span><h1 id="info-title">Über diese Reise</h1></div><button className="done-button" onClick={onClose}>Fertig</button></div>
    <p className="info-intro">Die Kamera zeigt eine Animation. Drehe sie mit einem Finger; verschiebe oder zoome mit zwei Fingern. Alle Zeiten gelten für Deutschland. Die Karte benötigt eine Internetverbindung.</p>
    <h2 className="info-label">BILD- UND MODELLNACHWEISE</h2>
    <ul className="credit-list">{SCENE_CREDITS.map((credit) => <li key={credit.url}><a href={credit.url} target="_blank" rel="noreferrer">{credit.name}</a><span>{credit.licenseUrl ? <a href={credit.licenseUrl} target="_blank" rel="noreferrer">{credit.license}</a> : credit.license}</span></li>)}</ul>
    <p className="map-credit">Kartendaten © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap-Mitwirkende</a></p>
  </section>;
}

function DebugView({ clock, now, onChange, onShowInfo, aerialSeason, onAerialSeasonChange }) {
  const fields = debugFields(clock, now);
  const choose = (setter, value) => onChange(setter, value);
  return <section className="debug-view" aria-labelledby="debug-title">
    <div className="screen-heading"><div><span className="section-kicker">NUR FÜR DIE VORSCHAU</span><h1 id="debug-title">Debug-Zeit</h1></div><span className="debug-badge">AKTIV</span></div>
    <p className="debug-intro">Wähle einen Zeitpunkt und begleite die Reise in deinem Tempo.</p>
    <div className="debug-group"><span className="control-label" id="day-label">Dezember</span><div className="segmented" role="group" aria-labelledby="day-label">{[23, 24].map((day) => <button key={day} className={fields.day === day ? 'selected' : ''} aria-pressed={fields.day === day} onClick={() => choose(setDebugDay, day)}>{day}. Dezember</button>)}</div></div>
    <div className="debug-group"><label className="control-label" htmlFor="debug-time">Uhrzeit</label><div className="time-control"><Clock3 size={19} /><input id="debug-time" type="time" value={fields.time} onChange={(event) => { if (event.target.value) choose(setDebugTime, event.target.value); }} /><span>Uhr</span></div></div>
    <div className="debug-group"><span className="control-label" id="speed-label">Geschwindigkeit</span><div className="segmented" role="group" aria-labelledby="speed-label">{[1, 2, 10, 20].map((speed) => <button key={speed} className={fields.speed === speed ? 'selected' : ''} aria-pressed={fields.speed === speed} onClick={() => choose(setDebugSpeed, speed)}>{speed}×</button>)}</div></div>
    <div className="debug-group"><span className="control-label" id="imagery-label">Luft- und Satellitenbilder</span><div className="segmented" role="group" aria-labelledby="imagery-label">{[['winter', 'Winter'], ['summer', 'Sommer']].map(([season, label]) => <button key={season} className={aerialSeason === season ? 'selected' : ''} aria-pressed={aerialSeason === season} onClick={() => onAerialSeasonChange(season)}>{label}</button>)}</div></div>
    <div className="debug-status"><span className="status-dot" /><div><strong>Simulierte Zeit läuft</strong><span>{debugFormatter.format(debugAt(clock, now))}</span><small>Zeitzone: Europe/Berlin · {fields.speed}×</small></div></div>
    <p className="debug-note">Die Zeit läuft auch weiter, wenn du zu Kamera oder Karte wechselst.</p>
    <div className="debug-links"><button onClick={onShowInfo}><Info size={18} /> Über diese Reise und Bildnachweise</button><div><span>Hamburger Luftbilder</span><a href={HAMBURG_AERIAL_SOURCES[aerialSeason].url} target="_blank" rel="noreferrer">Metadaten</a><a href={HAMBURG_AERIAL_SOURCES[aerialSeason].licenseUrl} target="_blank" rel="noreferrer">Lizenz</a></div></div>
  </section>;
}

export default function App() {
  const [now, setNow] = useClock();
  const [debugClock, setDebugClock] = useState(() => new URLSearchParams(window.location.search).get('debug') === '1' ? createDebugClock(Date.now()) : null);
  const [screen, setScreen] = useState('camera');
  const [showInfo, setShowInfo] = useState(false);
  const [aerialSeason, setAerialSeason] = useState(() => new URLSearchParams(window.location.search).get('summer') === '1' ? 'summer' : 'winter');
  const debug = debugClock !== null;
  const displayNow = debug ? debugAt(debugClock, now) : now;
  const journey = useMemo(() => getJourney(new Date(displayNow)), [displayNow]);
  const complete = journey.phase === 'complete';
  const changeClock = (setter, value) => {
    const at = Date.now();
    setDebugClock((clock) => setter(clock, value, at));
    setNow(at);
  };
  const selectScreen = (next) => { setShowInfo(false); setScreen(next); };
  return <div className="app-shell">
    {!showInfo && screen !== 'debug' && <header className="topbar"><div className="track-heading glass"><span className="status-dot" /><div><h1>{screen === 'camera' ? 'Live-Kamera' : 'Reisekarte'}</h1><p>{debug ? 'Simulation' : complete ? 'Angekommen' : journey.phase === 'countdown' ? 'Bald geht’s los' : 'Live'} · {dateFormatter.format(displayNow)}</p></div></div></header>}
    <main className={`main ${showInfo || screen === 'debug' ? 'main--panel' : ''}`}>
      {showInfo ? <Credits onClose={() => setShowInfo(false)} /> : screen === 'debug' ? <DebugView clock={debugClock} now={now} onChange={changeClock} onShowInfo={() => setShowInfo(true)} aerialSeason={aerialSeason} onAerialSeasonChange={setAerialSeason} /> : <>
        <section className="viewer" aria-label={screen === 'camera' ? 'Animierte Live-Kamera' : 'Reisekarte'}>
          {screen === 'camera' ? <div className="scene-frame"><Suspense fallback={<div className="scene-loading">Die Kamera wird vorbereitet …</div>}><CameraScene phase={journey.phase} reindeer={journey.reindeer} landmark={journey.landmark} stopped={journey.stopped} position={journey.position} bearing={journey.bearing} aerialSeason={aerialSeason} /></Suspense></div> : <Suspense fallback={<div className="map-frame scene-loading">Die Karte wird geladen …</div>}><JourneyMap journey={journey} /></Suspense>}
        </section>
        <div className="journey-overlay glass"><PlaceStrip journey={journey} /><JourneyUpdate journey={journey} now={displayNow} /></div>
      </>}
    </main>
    <nav className="tab-bar glass" aria-label="Ansichten"><button onClick={() => selectScreen('camera')} className={!showInfo && screen === 'camera' ? 'active' : ''} aria-current={!showInfo && screen === 'camera' ? 'page' : undefined}><Camera size={22} strokeWidth={1.8} /><span>Kamera</span></button><button onClick={() => selectScreen('map')} className={!showInfo && screen === 'map' ? 'active' : ''} aria-current={!showInfo && screen === 'map' ? 'page' : undefined}><MapIcon size={22} strokeWidth={1.8} /><span>Karte</span></button>{debug && <button onClick={() => selectScreen('debug')} className={!showInfo && screen === 'debug' ? 'active' : ''} aria-current={!showInfo && screen === 'debug' ? 'page' : undefined}><Settings2 size={22} strokeWidth={1.8} /><span>Debug</span></button>}</nav>
  </div>;
}
