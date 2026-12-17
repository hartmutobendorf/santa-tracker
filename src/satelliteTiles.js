// GIBS' BlueMarble_NextGeneration is the static August 2004 base image.
// Its CRS84 500m matrix starts at (-180, 90); zoom 7 has 160 × 80
// 512-pixel tiles, each spanning 2.25 degrees in both directions.
export const AUGUST_GLOBE_URL = 'https://assets.science.nasa.gov/dynamicimage/assets/science/esd/eo/images/bmng/bmng-base/august/world.200408.3x5400x2700.jpg?w=4096&h=2048&fit=clip';
const TILE_ROOT = 'https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/BlueMarble_NextGeneration/default/500m';
const FADE_SECONDS = 0.65;

export function satelliteTileAt([latitude, longitude], level = 7) {
  const span = 288 / 2 ** level;
  const columns = Math.ceil(360 / span);
  const rows = Math.ceil(180 / span);
  const lon = ((longitude + 180) % 360 + 360) % 360 - 180;
  const col = Math.min(columns - 1, Math.floor((lon + 180) / span));
  const row = Math.min(rows - 1, Math.max(0, Math.floor((90 - latitude) / span)));
  return satelliteTile(level, row, col);
}

export function satelliteTile(level, row, col) {
  const span = 288 / 2 ** level;
  return {
    key: `${level}/${row}/${col}`,
    level, row, col, span,
    west: -180 + col * span,
    north: 90 - row * span,
    url: `${TILE_ROOT}/${level}/${row}/${col}.jpeg`,
  };
}

// A small neighborhood around the aircraft; the global image remains behind it.
// Longitude wraps at the antimeridian and latitude never wraps over a pole.
export function selectSatelliteTiles(position, level = 7) {
  const center = satelliteTileAt(position, level);
  const columns = Math.ceil(360 / center.span);
  const rows = Math.ceil(180 / center.span);
  const result = [];
  for (let dy = -1; dy <= 1; dy++) {
    const row = center.row + dy;
    if (row < 0 || row >= rows) continue;
    for (let dx = -2; dx <= 2; dx++) {
      const col = ((center.col + dx) % columns + columns) % columns;
      result.push({ tile: satelliteTile(level, row, col), distance: dx * dx + dy * dy });
    }
  }
  result.sort((a, b) => a.distance - b.distance);
  return result.map(({ tile }) => tile);
}

// The loader and callbacks are injected to keep network/lifetime behavior
// deterministic in tests. Requests cannot be aborted by TextureLoader, so a
// response is retained only if its exact geographic tile is still wanted.
export function createSatelliteTileStore({ load, onChange, maxConcurrent = 4, maxCache = 30 }) {
  const entries = new Map();
  const pending = new Set();
  const failed = new Set();
  let wanted = new Map();
  let disposed = false;

  function prune() {
    for (const [key, entry] of entries) {
      if (entries.size <= maxCache) break;
      if (!wanted.has(key)) {
        entries.delete(key);
        entry.texture.dispose();
      }
    }
  }

  function pump() {
    if (disposed) return;
    for (const [key, tile] of wanted) {
      if (pending.size >= maxConcurrent) break;
      if (entries.has(key) || pending.has(key) || failed.has(key)) continue;
      pending.add(key);
      load(tile, (texture) => {
        pending.delete(key);
        if (disposed || !wanted.has(key)) texture.dispose();
        else {
          entries.set(key, { tile, texture, opacity: 0 });
          prune();
          onChange();
        }
        pump();
      }, () => {
        pending.delete(key);
        if (!disposed && wanted.has(key)) failed.add(key);
        pump();
      });
    }
  }

  return {
    update(tiles) {
      if (disposed) return;
      wanted = new Map(tiles.map((tile) => [tile.key, tile]));
      for (const key of failed) if (!wanted.has(key)) failed.delete(key);
      // Moving used tiles to the end makes unused entries evict oldest first.
      for (const key of wanted.keys()) {
        const entry = entries.get(key);
        if (entry) { entries.delete(key); entries.set(key, entry); }
      }
      prune();
      pump();
      onChange();
    },
    has(key) { return entries.has(key); },
    visible() { return [...entries.values()].filter((entry) => wanted.has(entry.tile.key) || entry.opacity > 0); },
    advance(delta) {
      let animating = false;
      let changed = false;
      for (const [key, entry] of entries) {
        const target = wanted.has(key) ? 1 : 0;
        const old = entry.opacity;
        entry.opacity = target ? Math.min(1, old + delta / FADE_SECONDS) : Math.max(0, old - delta / FADE_SECONDS);
        if (entry.opacity !== target) animating = true;
        if (old > 0 && entry.opacity === 0) changed = true;
      }
      if (changed) onChange();
      return animating;
    },
    dispose() {
      disposed = true;
      wanted.clear();
      for (const entry of entries.values()) entry.texture.dispose();
      entries.clear();
    },
  };
}
