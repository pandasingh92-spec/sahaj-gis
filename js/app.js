// Sahaj GIS 3D: a simple social GIS for India on a 3D globe.
// Plain script, no build step. Uses MapLibre GL JS for the globe, terrain and layers.
{
const C = window.SAHAJ_CFG;
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const localISO = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const toast = (t, ms = 3200) => { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove('on'), ms); };
const dist = (a, b) => { const r = Math.PI / 180, dLa = (b[1] - a[1]) * r, dLo = (b[0] - a[0]) * r; const s = Math.sin(dLa / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dLo / 2) ** 2; return 2 * 6371000 * Math.asin(Math.sqrt(s)); };
const fmtD = m => m == null || !isFinite(m) ? '–' : m < 1000 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(m < 10000 ? 1 : 0).replace(/\.0$/, '') + ' km';
let store = {}; try { store = JSON.parse(localStorage.getItem('sahajgis3d:v1') || '{}'); } catch (e) {}
const save = () => { try { localStorage.setItem('sahajgis3d:v1', JSON.stringify(store)); } catch (e) {} };

/* ---------------- network: direct, Mac app (curl), or blocked inside a Claude page ---------------- */
const NET = { mode: 'checking', desk: null, n: 0, running: 0, waiters: [], tmp: null };
async function fetchT(url, ms = 30000) { const c = new AbortController(); const t = setTimeout(() => c.abort(), ms); try { return await fetch(url, { signal: c.signal }); } finally { clearTimeout(t); } }
async function slot(fn) { while (NET.running >= 6) await new Promise(r => NET.waiters.push(r)); NET.running++; try { return await fn(); } finally { NET.running--; const w = NET.waiters.shift(); if (w) w(); } }
function deskGet(url, enc) {
  return slot(async () => {
    const tmp = NET.tmp + '/sahajgis-' + Date.now() + '-' + (++NET.n) + '.tmp';
    await new Promise((res, rej) => { const p = NET.desk.childProcess.spawn('curl', ['-sSfL', '--compressed', '--max-time', '45', '-A', 'SahajGIS/0.2 (personal research map)', '-o', tmp, url]); p.on('error', rej); p.on('exit', c => c === 0 ? res() : rej(new Error('download failed (' + c + ')'))); });
    try { return await NET.desk.fs.readFile(tmp, enc); } finally { NET.desk.fs.rm(tmp, { force: true }).catch(() => {}); }
  });
}
async function getJSON(url, ms = 30000) {
  if (NET.mode === 'desktop' && /^https?:/.test(url)) return JSON.parse(await deskGet(url, 'utf8'));
  if (NET.mode === 'offline' && /^https?:/.test(url)) throw new Error('offline');
  const r = await fetchT(url, ms); if (!r.ok) { const e = new Error('HTTP ' + r.status); e.status = r.status; throw e; } return r.json();
}
maplibregl.addProtocol('curl', async params => { const b64 = await deskGet(params.url.slice(7), 'base64'); const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return { data: u.buffer }; });

/* ---------------- styles ---------------- */
const GLYPHS = 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf';
const OFM = 'https://tiles.openfreemap.org/styles/liberty';
const labelLayers = () => [
  { id: 'lbl-road', type: 'line', source: 'omt', 'source-layer': 'transportation', filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary']]], paint: { 'line-color': '#fde68a', 'line-opacity': .55, 'line-width': ['interpolate', ['linear'], ['zoom'], 6, .5, 14, 2.5] } },
  { id: 'lbl-bld', type: 'fill-extrusion', source: 'omt', 'source-layer': 'building', minzoom: 14, paint: { 'fill-extrusion-color': '#e7e2d6', 'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 8], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0], 'fill-extrusion-opacity': .85 } },
  { id: 'lbl-place', type: 'symbol', source: 'omt', 'source-layer': 'place', filter: ['in', ['get', 'class'], ['literal', ['city', 'town', 'village', 'suburb', 'state']]], layout: { 'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']], 'text-font': ['Noto Sans Bold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 4, 11, 12, 15] }, paint: { 'text-color': '#ffffff', 'text-halo-color': 'rgba(0,0,0,.8)', 'text-halo-width': 1.4 } }
];
const STYLES = {
  streets: { name: 'Streets 3D', style: () => OFM },
  sat: { name: 'Satellite', style: () => ({ version: 8, glyphs: GLYPHS, sources: { sat: { type: 'raster', tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 19, attribution: 'Imagery © Esri, Maxar, Earthstar Geographics' }, omt: { type: 'vector', url: 'https://tiles.openfreemap.org/planet', attribution: '© OpenStreetMap contributors, OpenFreeMap' } }, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#0b1d2a' } }, { id: 'sat', type: 'raster', source: 'sat' }, ...labelLayers()] }) },
  topo: { name: 'Terrain', style: () => ({ version: 8, glyphs: GLYPHS, sources: { topo: { type: 'raster', tiles: ['https://a.tile.opentopomap.org/{z}/{x}/{y}.png', 'https://b.tile.opentopomap.org/{z}/{x}/{y}.png'], tileSize: 256, maxzoom: 17, attribution: '© OpenStreetMap contributors, SRTM, OpenTopoMap (CC-BY-SA)' } }, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#f2efe6' } }, { id: 'topo', type: 'raster', source: 'topo' }] }) },
  plain: { name: 'Plain', style: () => ({ version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#070b12' } }] }) }
};
let styleId = store.style || 'sat', terrainOn = store.terrain !== false, globeOn = store.globe !== false;

/* ---------------- map ---------------- */
const v0 = store.view || { c: [80.5, 22.5], z: 3.6, p: 0, b: 0 };
const map = new maplibregl.Map({
  container: 'map', style: STYLES.plain.style(), center: v0.c, zoom: v0.z, pitch: v0.p, bearing: v0.b, maxPitch: 85, attributionControl: { compact: true },
  transformRequest: url => (NET.mode === 'desktop' && /^https?:\/\//.test(url) && !url.startsWith(location.origin)) ? { url: 'curl://' + url } : undefined
});
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');
try { map.addControl(new maplibregl.FullscreenControl(), 'top-right'); map.addControl(new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: true } }), 'top-right'); } catch (e) {}
map.on('moveend', () => { const c = map.getCenter(); store.view = { c: [+c.lng.toFixed(5), +c.lat.toFixed(5)], z: +map.getZoom().toFixed(2), p: Math.round(map.getPitch()), b: Math.round(map.getBearing()) }; save(); });

const S = { on: new Set(store.on || ['nfhs', 'states']), data: {}, got: {}, busy: {}, err: {}, user: [], tool: 'info', nfhs: null, meta: [], ind: store.ind || 'sanit' };
const ALL = [...C.BUNDLED, ...C.REF, ...C.LIVE, ...C.VT, ...C.OSM, ...C.RASTERS];
const byId = id => ALL.find(l => l.id === id);
let firstSymbol;
function firstSymbolId() { const ls = map.getStyle().layers || []; const f = ls.find(l => l.type === 'symbol'); return f ? f.id : undefined; }
const hasGlyphs = () => !!(map.getStyle() && map.getStyle().glyphs) && NET.mode !== 'offline';

function setStyle(id) {
  styleId = id; store.style = id; save();
  document.querySelectorAll('#styleBar button').forEach(b => b.setAttribute('aria-pressed', b.dataset.s === id));
  try { map.setTerrain(null); } catch (e) {}
  map.setStyle(NET.mode === 'offline' ? STYLES.plain.style() : STYLES[id].style());
}
$('#styleBar').innerHTML = Object.entries(STYLES).filter(([k]) => k !== 'plain').map(([k, s]) => `<button data-s="${k}" aria-pressed="${k === styleId}">${s.name}</button>`).join('');
$('#styleBar').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setStyle(b.dataset.s); });
$('#t3d').setAttribute('aria-pressed', terrainOn); $('#tglobe').setAttribute('aria-pressed', globeOn);
$('#t3d').onclick = () => { terrainOn = !terrainOn; store.terrain = terrainOn; save(); $('#t3d').setAttribute('aria-pressed', terrainOn); applyTerrain(); if (terrainOn && map.getPitch() < 30) map.easeTo({ pitch: 60, duration: 1200 }); };
$('#tglobe').onclick = () => { globeOn = !globeOn; store.globe = globeOn; save(); $('#tglobe').setAttribute('aria-pressed', globeOn); try { map.setProjection({ type: globeOn ? 'globe' : 'mercator' }); } catch (e) {} };

function applyTerrain() {
  if (NET.mode === 'offline') return;
  if (!map.getSource('dem')) map.addSource('dem', { type: 'raster-dem', tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'], encoding: 'terrarium', tileSize: 256, maxzoom: 14, attribution: 'Elevation: Mapzen / AWS Terrain Tiles' });
  if (!map.getSource('dem2')) map.addSource('dem2', { type: 'raster-dem', tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'], encoding: 'terrarium', tileSize: 256, maxzoom: 14 });
  if (!map.getLayer('hills') && styleId !== 'topo') map.addLayer({ id: 'hills', type: 'hillshade', source: 'dem2', paint: { 'hillshade-exaggeration': .35, 'hillshade-shadow-color': '#3a2f25' } }, firstSymbol);
  try { map.setTerrain(terrainOn ? { source: 'dem', exaggeration: 1.4 } : null); } catch (e) {}
  try { map.setSky({ 'sky-color': '#7fb2e6', 'horizon-color': '#dbe8f5', 'fog-color': '#f4f7fa', 'sky-horizon-blend': .5, 'horizon-fog-blend': .6, 'fog-ground-blend': .3, 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 8, 1, 11, 0] }); } catch (e) {}
}

map.on('style.load', () => {
  firstSymbol = firstSymbolId();
  // Hide the basemap's own country borders; India's boundary is drawn from the Survey of India depiction instead.
  for (const l of map.getStyle().layers || []) if (l['source-layer'] === 'boundary') map.setLayoutProperty(l.id, 'visibility', 'none');
  try { map.setProjection({ type: globeOn ? 'globe' : 'mercator' }); } catch (e) {}
  applyTerrain();
  addOutline();
  for (const id of S.on) addToMap(id);
  addToolLayers(); S.user.forEach(drawUser); if (floodOn) addFlood();
});

/* ---------------- India outline (Survey of India depiction) ---------------- */
let OUTLINE = null;
async function addOutline() {
  if (!OUTLINE) OUTLINE = await getJSON('data/india_outline_soi.geojson').catch(() => null);
  if (!OUTLINE || map.getSource('soi')) return;
  map.addSource('soi', { type: 'geojson', data: OUTLINE, attribution: 'International boundaries: Survey of India depiction (Natural Earth India view)' });
  if (NET.mode === 'offline') map.addLayer({ id: 'soi-land', type: 'fill', source: 'soi', paint: { 'fill-color': '#16222f', 'fill-outline-color': '#2b3b4c' } }, map.getStyle().layers[1]?.id);
  map.addLayer({ id: 'soi-line', type: 'line', source: 'soi', paint: { 'line-color': NET.mode === 'offline' ? '#f59e0b' : '#9a3412', 'line-width': 1.8, 'line-dasharray': [3, 2] } });
}

/* ---------------- layer list ---------------- */
function dot(l) {
  if (l.kind === 'arcgis') return '<span class="dot gv"></span>';
  if (l.kind === 'raster' || l.kind === 'nfhs') return '<span class="dot rs"></span>';
  if (l.kind === 'outline' || (l.kind === 'vt' && !l.pt && !l.lbl)) return `<span class="dot ln" style="background:${l.col}"></span>`;
  const cls = l.geom === 'line' || l.geom === 'mix' ? 'ln' : l.geom === 'area' ? 'ar' : '';
  return `<span class="dot ${cls}" style="background:${l.col}"></span>`;
}
const TAGS = { gov: 'Govt', osm: 'OSM', sat: 'Satellite', ref: 'Ready' };
const openGroups = new Set(store.groups || ['social', 'roads']);
let srcFilter = 'all';
function renderList() {
  $('#layerList').innerHTML = C.GROUPS.map(([g, gn]) => `<details class="grp" data-g="${g}" ${openGroups.has(g) ? 'open' : ''}><summary>${esc(gn)}<span class="gc" id="gc-${g}"></span></summary>` +
    ALL.filter(l => l.t === g).map(l => `<div class="row" data-id="${l.id}">
      <input type="checkbox" class="sw-in" id="cb-${l.id}" ${S.on.has(l.id) ? 'checked' : ''} aria-label="${esc(l.name)}">
      <label for="cb-${l.id}">${dot(l)}<span class="nm">${esc(l.name)}<span class="st" id="st-${l.id}"></span></span></label>
      <span class="meta"><span class="tag ${l.s}">${TAGS[l.s]}</span>${(l.kind === 'osm' && l.geom !== 'line') || l.kind === 'refpt' ? `<button class="ib" aria-label="List places from ${esc(l.name)} in view" aria-expanded="false" data-list="${l.id}"><svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg></button>` : ''}<button class="ib" aria-label="About ${esc(l.name)}" data-more="${l.id}">i</button></span>
      <div class="more" id="more-${l.id}" hidden>${esc(l.info || '')} <br><span class="note">Source: ${esc(l.src)}${l.cov ? ' · Coverage: ' + esc(l.cov) : ''}</span></div>
      ${(l.kind === 'raster' || l.kind === 'arcgis') ? `<div class="op" id="op-${l.id}" ${S.on.has(l.id) ? '' : 'hidden'}>See-through <input type="range" min="0.1" max="1" step="0.05" value="${l.op || .8}" data-op="${l.id}" aria-label="Opacity"></div>` : ''}
      ${l.leg ? `<div class="leg" id="leg-${l.id}" ${S.on.has(l.id) ? '' : 'hidden'}>${l.leg.map(x => `<span style="--c:${x[1]}">${esc(x[0])}</span>`).join('')}</div>` : ''}
      ${l.kind === 'arcgis' ? `<div class="legimg" id="leg-${l.id}" hidden></div>` : ''}
      ${l.ref || l.kind === 'refpt' ? '' : ''}<div class="places" id="pl-${l.id}" hidden></div>
    </div>`).join('') + '</details>').join('');
  applyFilter();
}
function applyFilter() {
  const q = ($('#lf').value || '').trim().toLowerCase();
  for (const [g] of C.GROUPS) {
    const det = document.querySelector(`details.grp[data-g="${g}"]`); if (!det) continue; let shown = 0, on = 0;
    det.querySelectorAll('.row').forEach(r => { const l = byId(r.dataset.id); const ok = (!q || (l.name + ' ' + (l.info || '') + ' ' + l.src).toLowerCase().includes(q)) && (srcFilter === 'all' || (srcFilter === 'on' ? S.on.has(l.id) : l.s === srcFilter)); r.hidden = !ok; r.classList.toggle('is-on', S.on.has(l.id)); if (ok) shown++; if (S.on.has(l.id)) on++; });
    det.hidden = !shown; if (q || srcFilter !== 'all') det.open = true;
    const gc = $('#gc-' + g); gc.textContent = on ? on + ' on' : shown + (q || srcFilter !== 'all' ? ' match' : ''); gc.classList.toggle('on', !!on);
  }
  $('#onCount').textContent = S.on.size + ' on';
}
$('#lf').addEventListener('input', applyFilter);
$('#srcChips').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; srcFilter = b.dataset.s; document.querySelectorAll('#srcChips button').forEach(x => x.setAttribute('aria-pressed', x === b)); applyFilter(); });
$('#layerList').addEventListener('toggle', e => { const d = e.target; if (!d.dataset || !d.dataset.g || $('#lf').value || srcFilter !== 'all') return; d.open ? openGroups.add(d.dataset.g) : openGroups.delete(d.dataset.g); store.groups = [...openGroups]; save(); }, true);
renderList();
$('#layerList').addEventListener('click', e => { const m = e.target.closest('[data-more]'); if (m) { const d = $('#more-' + m.dataset.more); d.hidden = !d.hidden; } });
$('#layerList').addEventListener('change', e => { const t = e.target; if (t.type === 'checkbox') { const id = t.id.slice(3); t.checked ? turnOn(id) : turnOff(id); } });
$('#layerList').addEventListener('input', e => { const id = e.target.dataset.op; if (!id) return; const lid = byId(id).kind === 'arcgis' ? 'gl-' + id : 'r-' + id; if (map.getLayer(lid)) map.setPaintProperty(lid, 'raster-opacity', +e.target.value); });
function setSt(id, txt, err) { const el = $('#st-' + id); if (el) { el.textContent = txt; el.classList.toggle('err', !!err); } }
function turnOn(id) { S.on.add(id); store.on = [...S.on]; save(); applyFilter(); const op = $('#op-' + id), lg = $('#leg-' + id); if (op) op.hidden = false; if (lg && byId(id).kind !== 'arcgis') lg.hidden = false; if (map.isStyleLoaded()) addToMap(id); else map.once('idle', () => addToMap(id)); }
function turnOff(id) {
  S.on.delete(id); store.on = [...S.on]; save(); applyFilter();
  if (id === 'ref_cities') { cityMarkers.forEach(m => m.remove()); cityMarkers.length = 0; }
  const pl = $('#pl-' + id); if (pl) pl.hidden = true;
  for (const l of (map.getStyle().layers || [])) if (l.id.startsWith(prefix(id))) map.removeLayer(l.id);
  const op = $('#op-' + id), lg = $('#leg-' + id); if (op) op.hidden = true; if (lg) lg.hidden = true; setSt(id, '');
}
const prefix = id => { const l = byId(id); return (l.kind === 'osm' || l.kind === 'refpt' ? 'osm-' : l.kind === 'refgeo' ? 'ref-' : l.kind === 'arcgis' ? 'gl-' : l.kind === 'raster' ? 'r-' : l.kind === 'vt' ? 'vt-' : 'b-') + id; };
$('#clearLayers').addEventListener('click', () => { [...S.on].forEach(id => { turnOff(id); const cb = $('#cb-' + id); if (cb) cb.checked = false; }); });

function addToMap(id) {
  const l = byId(id); if (!l) return;
  if (l.kind === 'osm' || l.kind === 'refpt') return addOSM(l);
  if (l.kind === 'refgeo') return addRefGeo(l);
  if (l.kind === 'nfhs') return addNFHS();
  if (l.kind === 'outline') return addOutlineLayer(l);
  if (NET.mode === 'offline') { setSt(id, 'needs live mode', true); return; }
  if (l.kind === 'vt') return addVT(l);
  if (l.kind === 'raster') {
    if (!map.getSource('r-' + id)) map.addSource('r-' + id, { type: 'raster', tiles: l.tiles, tileSize: l.size || 256, maxzoom: l.maxz || 20, attribution: l.src });
    if (!map.getLayer('r-' + id)) map.addLayer({ id: 'r-' + id, type: 'raster', source: 'r-' + id, paint: { 'raster-opacity': l.op } }, firstSymbol);
    setSt(id, 'on');
  }
  if (l.kind === 'arcgis') {
    const sid = 'gl-' + id;
    if (!map.getSource(sid)) map.addSource(sid, { type: 'raster', tileSize: 512, attribution: l.src, tiles: [l.url + '/export?bbox={bbox-epsg-3857}&bboxSR=3857&imageSR=3857&size=512,512&format=png32&transparent=true&dpi=96&f=image'] });
    if (!map.getLayer(sid)) map.addLayer({ id: sid, type: 'raster', source: sid, paint: { 'raster-opacity': .85 } }, firstSymbol);
    S.err[sid] = 0; setSt(id, 'loading…'); arcLegend(l);
  }
}
map.on('error', e => {
  const sid = e.sourceId || (e.source && e.source.id); if (!sid) return;
  const id = sid.replace(/^(gl|r)-/, ''); if (!byId(id)) return;
  S.err[sid] = (S.err[sid] || 0) + 1; if (S.err[sid] > 3) setSt(id, 'source not answering', true);
});
map.on('sourcedata', e => { if (e.isSourceLoaded && e.sourceId && /^(gl|r)-/.test(e.sourceId) && e.tile) { const id = e.sourceId.replace(/^(gl|r)-/, ''); if (!S.err[e.sourceId]) setSt(id, 'on'); } });
async function arcLegend(l) {
  const box = $('#leg-' + l.id); if (!box || box.dataset.done) return;
  try {
    const j = await getJSON(l.url + '/legend?f=json', 20000); const items = [];
    for (const ly of j.layers || []) for (const it of ly.legend || []) if (items.length < 14 && it.imageData) items.push(`<span><img alt="" src="data:${esc(it.contentType || 'image/png')};base64,${esc(it.imageData)}">${esc(it.label || ly.layerName)}</span>`);
    box.innerHTML = items.join(''); box.hidden = !items.length || !S.on.has(l.id); box.dataset.done = 1;
  } catch (e) {}
}

/* ---------------- roads, rail and airports from OpenFreeMap vector tiles ---------------- */
function addVT(l) {
  if (!map.getSource('vtsrc')) map.addSource('vtsrc', { type: 'vector', url: 'https://tiles.openfreemap.org/planet', attribution: '© OpenStreetMap contributors, OpenFreeMap' });
  const id = 'vt-' + l.id; if (map.getLayer(id)) return;
  if (l.lbl) {
    if (!hasGlyphs()) { setSt(l.id, 'needs a labelled map', true); return; }
    map.addLayer({ id, type: 'symbol', source: 'vtsrc', 'source-layer': 'transportation_name', minzoom: 6, filter: ['all', ['has', 'ref'], ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary']]]], layout: { 'symbol-placement': 'line', 'symbol-spacing': 400, 'text-field': ['get', 'ref'], 'text-font': ['Noto Sans Bold'], 'text-size': 11, 'text-rotation-alignment': 'viewport', 'text-padding': 6 }, paint: { 'text-color': '#111827', 'text-halo-color': '#fdba74', 'text-halo-width': 3 } });
  } else if (l.pt) {
    map.addLayer({ id, type: 'circle', source: 'vtsrc', 'source-layer': 'aerodrome_label', paint: { 'circle-color': l.col, 'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 3, 10, 7], 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5 } });
    if (hasGlyphs()) map.addLayer({ id: id + '-lbl', type: 'symbol', source: 'vtsrc', 'source-layer': 'aerodrome_label', minzoom: 7, layout: { 'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']], 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-offset': [0, 1.1], 'text-anchor': 'top' }, paint: { 'text-color': '#e0f2fe', 'text-halo-color': 'rgba(0,0,0,.8)', 'text-halo-width': 1.2 } });
  } else {
    const p = { 'line-color': l.col, 'line-width': ['interpolate', ['linear'], ['zoom'], l.w[0], l.w[1], l.w[2], l.w[3]], 'line-opacity': .92 };
    if (l.dash) p['line-dasharray'] = l.dash;
    map.addLayer({ id, type: 'line', source: 'vtsrc', 'source-layer': 'transportation', minzoom: l.minz || 0, filter: ['all', l.f, ['!=', ['get', 'brunnel'], 'tunnel']], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: p }, firstSymbol);
  }
  setSt(l.id, l.minz && map.getZoom() < l.minz ? 'zoom in to see' : 'on');
}

/* ---------------- ready-made India reference layers (work offline too) ---------------- */
const cityMarkers = [];
async function addRefGeo(l) {
  if (!S.data[l.id]) { setSt(l.id, 'loading…'); S.data[l.id] = await getJSON(l.file).catch(() => null); }
  const g = S.data[l.id]; if (!g) { setSt(l.id, 'file missing', true); return; }
  const sid = 'ref-' + l.id; if (!map.getSource(sid)) map.addSource(sid, { type: 'geojson', data: g, attribution: l.src });
  if (l.pt) {
    const r = l.id === 'ref_cities' ? ['interpolate', ['linear'], ['get', 'pop_max'], 50000, 3.5, 1000000, 6, 10000000, 10] : 5;
    if (!map.getLayer(sid + '-glow')) map.addLayer({ id: sid + '-glow', type: 'circle', source: sid, paint: { 'circle-color': l.col, 'circle-opacity': .25, 'circle-blur': .7, 'circle-radius': ['*', r, 2.4] } });
    if (!map.getLayer(sid + '-pt')) map.addLayer({ id: sid + '-pt', type: 'circle', source: sid, paint: { 'circle-color': l.col, 'circle-radius': r, 'circle-stroke-color': '#0b0f14', 'circle-stroke-width': 1.5 } });
    if (hasGlyphs()) { if (!map.getLayer(sid + '-lbl')) map.addLayer({ id: sid + '-lbl', type: 'symbol', source: sid, layout: { 'text-field': l.id === 'ref_air' ? ['coalesce', ['get', 'iata_code'], ['get', 'name']] : ['get', 'name'], 'text-font': ['Noto Sans Bold'], 'text-size': l.id === 'ref_cities' ? ['interpolate', ['linear'], ['get', 'pop_max'], 50000, 10, 5000000, 14] : 11, 'text-offset': [0, 1], 'text-anchor': 'top', 'symbol-sort-key': ['-', 0, ['coalesce', ['get', 'pop_max'], 0]] }, paint: { 'text-color': '#f8fafc', 'text-halo-color': 'rgba(0,0,0,.75)', 'text-halo-width': 1.4 } }); }
    else if (l.id === 'ref_cities' && !cityMarkers.length) { g.features.filter(f => f.properties.pop_max > 900000 || /capital/i.test(f.properties.featurecla)).forEach(f => { const el = document.createElement('div'); el.className = 'city-lbl'; el.textContent = f.properties.name; cityMarkers.push(new maplibregl.Marker({ element: el, anchor: 'top', offset: [0, 6] }).setLngLat(f.geometry.coordinates).addTo(map)); }); }
  } else if (!map.getLayer(sid + '-ln')) {
    const p = { 'line-color': l.col, 'line-width': ['interpolate', ['linear'], ['zoom'], 4, l.w, 9, l.w * 2.2], 'line-opacity': .85 }; if (l.dash) p['line-dasharray'] = l.dash;
    map.addLayer({ id: sid + '-ln', type: 'line', source: sid, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: p }, firstSymbol);
  }
  setSt(l.id, (g.features || []).length + ' ready');
}

/* ---------------- bundled government data ---------------- */
async function addOutlineLayer(l) {
  if (!S.data[l.id]) { setSt(l.id, 'loading…'); S.data[l.id] = await getJSON(l.file).catch(() => null); }
  if (!S.data[l.id]) { setSt(l.id, 'file missing', true); return; }
  const sid = 'b-' + l.id;
  if (!map.getSource(sid)) map.addSource(sid, { type: 'geojson', data: S.data[l.id] });
  if (!map.getLayer(sid)) map.addLayer({ id: sid, type: 'line', source: sid, paint: { 'line-color': l.col, 'line-width': ['interpolate', ['linear'], ['zoom'], 4, l.w * .6, 10, l.w * 2], 'line-opacity': .85 } });
  if (l.id === 'districts' && hasGlyphs() && !map.getLayer(sid + '-lbl')) map.addLayer({ id: sid + '-lbl', type: 'symbol', source: sid, minzoom: 7, layout: { 'text-field': ['get', 'district'], 'text-font': ['Noto Sans Regular'], 'text-size': 12, 'text-transform': 'uppercase', 'text-letter-spacing': .05 }, paint: { 'text-color': '#7c2d12', 'text-halo-color': '#fff', 'text-halo-width': 1.5 } });
  setSt(l.id, (S.data[l.id].features || []).length + ' shapes');
}
const RAMP = ['#7f1d1d', '#dc2626', '#fb923c', '#fde68a', '#99f6e4', '#14b8a6', '#115e59'];
function breaks(key) {
  const v = S.nfhs.features.map(f => f.properties[key]).filter(x => x != null).sort((a, b) => a - b);
  if (!v.length) return [];
  const q = p => v[Math.min(v.length - 1, Math.floor(p * v.length))];
  return [1, 2, 3, 4, 5, 6].map(i => q(i / 7));
}
function indMeta(k) { return S.meta.find(m => m.key === k) || { key: k, label: k, better: 'up' }; }
function nfhsColor(key) {
  const m = indMeta(key); const b = breaks(key); const ramp = m.better === 'down' ? [...RAMP].reverse() : RAMP;
  const step = ['step', ['get', key], ramp[0]]; b.forEach((x, i) => { step.push(x, ramp[i + 1]); });
  return ['case', ['has', key], step, '#cbd5e1'];
}
async function loadNFHS() {
  if (S.nfhs) return S.nfhs;
  [S.nfhs, S.meta] = await Promise.all([getJSON('data/nfhs5_districts.geojson'), getJSON('data/nfhs5_districts.meta.json')]);
  S.nfhs.features.forEach((f, i) => { f.id = i; f.properties._i = i; });
  fillIndicatorUI(); return S.nfhs;
}
async function addNFHS() {
  setSt('nfhs', 'loading…');
  try { await loadNFHS(); } catch (e) { setSt('nfhs', 'file missing', true); return; }
  if (!map.getSource('b-nfhs')) map.addSource('b-nfhs', { type: 'geojson', data: S.nfhs, attribution: 'NFHS-5 (MoHFW/IIPS)' });
  const k = S.ind;
  if (!map.getLayer('b-nfhs-fill')) map.addLayer({ id: 'b-nfhs-fill', type: 'fill', source: 'b-nfhs', paint: { 'fill-color': nfhsColor(k), 'fill-opacity': .72 } }, firstSymbol);
  if (!map.getLayer('b-nfhs-line')) map.addLayer({ id: 'b-nfhs-line', type: 'line', source: 'b-nfhs', paint: { 'line-color': '#ffffff', 'line-width': .4, 'line-opacity': .7 } }, firstSymbol);
  if (!map.getLayer('b-nfhs-sel')) map.addLayer({ id: 'b-nfhs-sel', type: 'line', source: 'b-nfhs', filter: ['==', ['get', '_i'], -1], paint: { 'line-color': '#111827', 'line-width': 3 } });
  set3D(); setSt('nfhs', 641 + ' districts'); legend();
}
function set3D() {
  const on = $('#extrude').checked && S.on.has('nfhs'); const k = S.ind; const m = indMeta(k);
  if (map.getLayer('b-nfhs-3d')) map.removeLayer('b-nfhs-3d');
  if (!on || !map.getSource('b-nfhs')) { if (map.getLayer('b-nfhs-fill')) map.setPaintProperty('b-nfhs-fill', 'fill-opacity', .72); return; }
  const v = S.nfhs.features.map(f => f.properties[k]).filter(x => x != null); const mn = Math.min(...v), mx = Math.max(...v);
  const norm = m.better === 'down' ? ['-', mx, ['get', k]] : ['-', ['get', k], mn];
  map.addLayer({ id: 'b-nfhs-3d', type: 'fill-extrusion', source: 'b-nfhs', filter: ['has', k], paint: { 'fill-extrusion-color': nfhsColor(k), 'fill-extrusion-height': ['*', norm, 250000 / Math.max(1e-6, mx - mn)], 'fill-extrusion-opacity': .9 } });
  map.setPaintProperty('b-nfhs-fill', 'fill-opacity', .15);
  if (map.getPitch() < 40) map.easeTo({ pitch: 55, duration: 1200 });
}
$('#extrude').addEventListener('change', set3D);
function fillIndicatorUI() {
  const groups = [...new Set(S.meta.map(m => m.group))];
  $('#indSel').innerHTML = groups.map(g => `<optgroup label="${esc(g)}">${S.meta.filter(m => m.group === g).map(m => `<option value="${m.key}" ${m.key === S.ind ? 'selected' : ''}>${esc(m.label)}</option>`).join('')}</optgroup>`).join('');
  const sts = [...new Set(S.nfhs.features.map(f => f.properties.state).filter(Boolean))].sort();
  $('#stSel').innerHTML = '<option value="">All India</option>' + sts.map(s => `<option ${s === store.rankState ? 'selected' : ''}>${esc(s)}</option>`).join('');
  legend(); ranks();
}
$('#indSel').addEventListener('change', e => { S.ind = e.target.value; store.ind = S.ind; save(); if (map.getLayer('b-nfhs-fill')) map.setPaintProperty('b-nfhs-fill', 'fill-color', nfhsColor(S.ind)); set3D(); legend(); ranks(); if (!S.on.has('nfhs')) { $('#cb-nfhs').checked = true; turnOn('nfhs'); } });
$('#stSel').addEventListener('change', e => { store.rankState = e.target.value; save(); ranks(); const st = e.target.value; if (st) fitTo(S.nfhs.features.filter(f => f.properties.state === st)); });
function legend() {
  if (!S.nfhs) return; const m = indMeta(S.ind); const b = breaks(S.ind); const ramp = m.better === 'down' ? [...RAMP].reverse() : RAMP;
  $('#indLegend').innerHTML = `<div class="ramp" style="background:linear-gradient(90deg,${ramp.join(',')})"></div><div class="rampl"><span>${m.better === 'down' ? 'Low (better)' : 'Low (worse)'}: under ${b[0] ?? ''}</span><span>over ${b[5] ?? ''}: ${m.better === 'down' ? 'high (worse)' : 'high (better)'}</span></div><p class="note">Colours split districts into seven equal-sized groups. Grey: no NFHS-5 figure.</p>`;
}
function ranks() {
  if (!S.nfhs) return; const k = S.ind, m = indMeta(k), st = $('#stSel').value;
  const fs = S.nfhs.features.filter(f => f.properties[k] != null && (!st || f.properties.state === st));
  fs.sort((a, b) => m.better === 'down' ? b.properties[k] - a.properties[k] : a.properties[k] - b.properties[k]);
  const mx = Math.max(...fs.map(f => f.properties[k]), 1); const avg = fs.reduce((a, f) => a + f.properties[k], 0) / (fs.length || 1);
  const row = (f, i) => `<span>${i}</span><span><button data-i="${f.properties._i}">${esc(f.properties.district)}</button>${st ? '' : ` <span class="note">${esc(f.properties.state)}</span>`}<div class="bar"><i style="width:${(f.properties[k] / mx * 100).toFixed(1)}%"></i></div></span><b>${f.properties[k]}</b>`;
  $('#rankOut').innerHTML = `<div class="card"><h3>Needs most attention: ${esc(m.label)}</h3><p class="note">${fs.length} districts. Average ${avg.toFixed(1)}.</p><div class="rank">${fs.slice(0, 10).map((f, i) => row(f, i + 1)).join('')}</div>
   <h3>Doing best</h3><div class="rank">${fs.slice(-5).reverse().map((f, i) => row(f, fs.length - i)).join('')}</div></div>`;
}
$('#rankOut').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) showDistrict(S.nfhs.features[+b.dataset.i], true); });
function bbox(fs) { let a = [180, 90, -180, -90]; const w = c => { if (typeof c[0] === 'number') { a[0] = Math.min(a[0], c[0]); a[1] = Math.min(a[1], c[1]); a[2] = Math.max(a[2], c[0]); a[3] = Math.max(a[3], c[1]); } else c.forEach(w); }; fs.forEach(f => w(f.geometry.coordinates)); return a; }
function pad() { const wide = innerWidth > 820, p = $('#panel'); const pw = wide && !p.classList.contains('min') ? p.offsetWidth + 24 : 20; return wide ? { top: 90, bottom: 50, left: pw + 10, right: 70 } : { top: 130, bottom: innerHeight * .5, left: 20, right: 20 }; }
function fitTo(fs) { if (!fs.length) return; const b = bbox(fs); map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: pad(), pitch: 40, duration: 1800 }); }
function showDistrict(f, fly) {
  const p = f.properties; tab('districts');
  if (map.getLayer('b-nfhs-sel')) map.setFilter('b-nfhs-sel', ['==', ['get', '_i'], p._i]);
  if (fly) fitTo([f]);
  const same = S.nfhs.features.filter(x => x.properties.state === p.state);
  const rk = k => { const m = indMeta(k); const v = same.map(x => x.properties[k]).filter(x => x != null).sort((a, b) => m.better === 'down' ? a - b : b - a); return v.indexOf(p[k]) + 1 + ' of ' + v.length; };
  const rows = S.meta.map(m => { const v = p[m.key], o = p[m.key + '_4']; if (v == null) return ''; const d = o != null ? v - o : null; const good = d == null ? '' : (m.better === 'up' ? d > 0 : d < 0) ? 'good' : 'bad';
    return `<tr><td>${esc(m.label)}</td><td><b>${v}</b></td><td class="${good}">${d == null ? '–' : (d > 0 ? '+' : '') + d.toFixed(1)}</td><td>${rk(m.key)}</td></tr>`; }).join('');
  $('#distCard').innerHTML = `<div class="card"><h3>${esc(p.district)}, ${esc(p.state)}</h3><p class="note">NFHS-5 (2019-21) value, change since NFHS-4 (2015-16), and rank in the state (1 = best).</p><div class="scroll"><table><tr><th>Indicator</th><th>NFHS-5</th><th>Change</th><th>Rank</th></tr>${rows}</table></div><p class="note">Percent unless marked. Green change is an improvement.</p></div>`;
  $('#distCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/* ---------------- OpenStreetMap layers via Overpass ---------------- */
const EPS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
let opQueue = Promise.resolve();
const viewBounds = () => { const b = map.getBounds(); return [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]; };
const inside = (o, i) => o && o[0] <= i[0] && o[1] <= i[1] && o[2] >= i[2] && o[3] >= i[3];
const clusterable = l => l.geom === 'pt' || l.kind === 'refpt';
async function loadRef(l) {
  const file = l.ref || l.file; if (!file || S.data[l.id]?.ref) return !!S.data[l.id]?.ref;
  try {
    const g = await getJSON(file); const out = [];
    for (const f of g.features || []) { if (!f.geometry || f.geometry.type !== 'Point') continue; const p = f.properties || {}; const nm = p.n || p.name || p.health_facility_name || p.Name || p.NAME || p.ps_name || p.station_name || p.reservoir_name || ''; out.push({ id: p.i || '', name: String(nm), tags: p, geom: f.geometry, ll: f.geometry.coordinates, pt: true, ref: 1 }); }
    const live = (S.data[l.id] || []).filter(f => !f.ref); const ids = new Set(out.map(f => f.id));
    S.data[l.id] = out.concat(live.filter(f => !f.id || !ids.has(f.id))); S.data[l.id].ref = out.length; return true;
  } catch (e) { return false; }
}
function addOSM(l) {
  const sid = 'osm-' + l.id, cl = clusterable(l);
  if (!map.getSource(sid)) map.addSource(sid, Object.assign({ type: 'geojson', data: S.data[l.id] ? fc(l.id) : { type: 'FeatureCollection', features: [] }, attribution: l.kind === 'refpt' ? l.src : '© OpenStreetMap contributors' }, cl ? { cluster: true, clusterMaxZoom: 12, clusterRadius: 42 } : {}));
  if (cl) {
    if (!map.getLayer(sid + '-halo')) map.addLayer({ id: sid + '-halo', type: 'circle', source: sid, filter: ['has', 'point_count'], paint: { 'circle-color': l.col, 'circle-opacity': .22, 'circle-blur': .4, 'circle-radius': ['step', ['get', 'point_count'], 22, 50, 28, 500, 36, 5000, 46] } });
    if (!map.getLayer(sid + '-cl')) map.addLayer({ id: sid + '-cl', type: 'circle', source: sid, filter: ['has', 'point_count'], paint: { 'circle-color': l.col, 'circle-opacity': .9, 'circle-stroke-color': 'rgba(255,255,255,.85)', 'circle-stroke-width': 2, 'circle-radius': ['step', ['get', 'point_count'], 13, 50, 17, 500, 22, 5000, 28] } });
    if (!map.getLayer(sid + '-cn') && hasGlyphs()) map.addLayer({ id: sid + '-cn', type: 'symbol', source: sid, filter: ['has', 'point_count'], layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Bold'], 'text-size': 12, 'text-allow-overlap': true }, paint: { 'text-color': '#ffffff', 'text-halo-color': 'rgba(0,0,0,.45)', 'text-halo-width': 1 } });
  }
  const notCl = ['!', ['has', 'point_count']];
  if (!map.getLayer(sid + '-ar')) map.addLayer({ id: sid + '-ar', type: 'fill', source: sid, filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': l.col, 'fill-opacity': .3, 'fill-outline-color': l.col } }, firstSymbol);
  if (!map.getLayer(sid + '-ln')) map.addLayer({ id: sid + '-ln', type: 'line', source: sid, filter: ['==', ['geometry-type'], 'LineString'], paint: { 'line-color': l.col, 'line-width': l.geom === 'line' || l.geom === 'mix' ? 3 : 1.2 } });
  if (!map.getLayer(sid + '-glow')) map.addLayer({ id: sid + '-glow', type: 'circle', source: sid, filter: ['all', ['==', ['geometry-type'], 'Point'], notCl], paint: { 'circle-color': l.col, 'circle-opacity': .3, 'circle-blur': .6, 'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 9, 12, 13, 17, 20] } });
  if (!map.getLayer(sid + '-pt')) map.addLayer({ id: sid + '-pt', type: 'circle', source: sid, filter: ['all', ['==', ['geometry-type'], 'Point'], notCl], paint: { 'circle-color': l.col, 'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 4.5, 10, 6.5, 14, 8, 18, 11], 'circle-stroke-color': ['case', ['boolean', ['get', '_phc'], false], '#ff7a45', '#ffffff'], 'circle-stroke-width': ['case', ['boolean', ['get', '_phc'], false], 3, 2] } });
  if ((l.ref || l.file) && !S.data[l.id]?.ref) { setSt(l.id, 'loading…'); loadRef(l).then(ok => { const src = map.getSource(sid); if (src && S.data[l.id]) src.setData(fc(l.id)); if (!ok && l.kind === 'refpt') setSt(l.id, 'not downloaded yet', true); else refresh(l.id); }); return; }
  refresh(l.id);
}
function refresh(id) {
  const l = byId(id); if (!l || !['osm', 'refpt'].includes(l.kind) || !S.on.has(id)) return;
  const ready = S.data[id]?.ref;
  if (l.kind === 'refpt' || NET.mode === 'offline' || NET.mode === 'checking' || map.getZoom() < l.minz) { count(id); if (!ready && l.kind === 'osm') setSt(id, NET.mode === 'offline' ? 'needs live mode' : NET.mode === 'checking' ? 'starting…' : 'zoom in to load', NET.mode === 'offline'); return; }
  const vb = viewBounds(); if (inside(S.got[id], vb)) { count(id); return; }
  const w = vb[2] - vb[0], h = vb[3] - vb[1]; const fb = [vb[0] - w * .25, vb[1] - h * .25, vb[2] + w * .25, vb[3] + h * .25];
  const token = (S.busy[id] = (S.busy[id] || 0) + 1); if (!ready) setSt(id, 'loading…');
  opQueue = opQueue.then(() => loadOSM(l, fb, token)).catch(() => {});
}
async function loadOSM(l, b, token) {
  if (S.busy[l.id] !== token || !S.on.has(l.id)) return;
  const bb = `(${b[1].toFixed(5)},${b[0].toFixed(5)},${b[3].toFixed(5)},${b[2].toFixed(5)})`;
  const q = `[out:json][timeout:60];(${l.q.split(';').map(c => c + bb + ';').join('')});${l.geom === 'pt' ? 'out center tags 4000;' : 'out geom tags 4000;'}`;
  let js = null;
  for (let i = 0; i < EPS.length * 2 && !js; i++) {
    try { js = await getJSON(EPS[i % EPS.length] + '?data=' + encodeURIComponent(q), 70000); }
    catch (e) { if (e.status === 429 || e.status === 504) { setSt(l.id, 'server busy, retrying…'); await sleep(4000 + i * 3000); } }
  }
  if (S.busy[l.id] !== token) return;
  if (!js) { if (!S.data[l.id]?.ref) setSt(l.id, 'could not load, move map to retry', true); return; }
  const live = parse(js.elements || [], l); const old = S.data[l.id] || []; const keep = old.filter(f => f.ref); const ids = new Set(keep.map(f => f.id));
  const merged = keep.concat(old.filter(f => !f.ref && !ids.has(f.id)), live.filter(f => !ids.has(f.id))); const seen = new Set();
  S.data[l.id] = merged.filter(f => { const k = f.id; if (!k || f.ref) return true; if (seen.has(k)) return false; seen.add(k); return true; }); S.data[l.id].ref = keep.length; S.got[l.id] = b; S.data[l.id].capped = (js.elements || []).length >= 4000;
  const src = map.getSource('osm-' + l.id); if (src) src.setData(fc(l.id)); count(l.id);
}
const isPHC = n => /\b(phc|chc|uphc|primary health|community health|प्राथमिक स्वास्थ्य|सामुदायिक स्वास्थ्य)/i.test(n);
function parse(els, l) {
  const out = [];
  for (const e of els) {
    const t = e.tags || {}; const f = { id: e.type + '/' + e.id, name: t.name || t['name:en'] || t['name:hi'] || '', tags: t };
    if (e.type === 'node') { f.geom = { type: 'Point', coordinates: [e.lon, e.lat] }; }
    else if (l.geom === 'pt' && e.center) { f.geom = { type: 'Point', coordinates: [e.center.lon, e.center.lat] }; }
    else if (e.type === 'way' && e.geometry) { const c = e.geometry.map(p => [p.lon, p.lat]); const closed = c.length > 3 && c[0][0] === c[c.length - 1][0] && c[0][1] === c[c.length - 1][1]; f.geom = closed && l.geom !== 'line' ? { type: 'Polygon', coordinates: [c] } : { type: 'LineString', coordinates: c }; }
    else if (e.type === 'relation' && e.members) { const rings = e.members.filter(m => m.geometry && m.role !== 'inner').map(m => m.geometry.map(p => [p.lon, p.lat])); if (!rings.length) continue; f.geom = l.geom === 'line' ? { type: 'MultiLineString', coordinates: rings } : { type: 'Polygon', coordinates: rings }; }
    else if (e.center) f.geom = { type: 'Point', coordinates: [e.center.lon, e.center.lat] };
    else continue;
    f.ll = centroid(f.geom); f.pt = f.geom.type === 'Point' || f.geom.type === 'Polygon'; out.push(f);
  }
  return out;
}
function centroid(g) { let a = 0, b = 0, n = 0; const w = c => { if (typeof c[0] === 'number') { a += c[0]; b += c[1]; n++; } else c.forEach(w); }; w(g.coordinates); return n ? [a / n, b / n] : null; }
function fc(id) { return { type: 'FeatureCollection', features: (S.data[id] || []).map((f, i) => ({ type: 'Feature', id: i, geometry: f.geom, properties: { _i: i, _l: id, name: f.name, _phc: id === 'phc' && isPHC(f.name) } })) }; }
const inView = id => { const vb = viewBounds(); return (S.data[id] || []).filter(f => f.ll && f.ll[0] >= vb[0] && f.ll[0] <= vb[2] && f.ll[1] >= vb[1] && f.ll[1] <= vb[3]); };
function count(id) { if (!S.data[id]) return; const n = inView(id).length; setSt(id, n.toLocaleString('en-IN') + ' in view' + (S.data[id]?.capped ? '+' : '')); updatePlaces(id); }
let mvT; map.on('moveend', () => { clearTimeout(mvT); mvT = setTimeout(() => { for (const id of S.on) if (['osm', 'refpt'].includes(byId(id)?.kind)) refresh(id); }, 500); });

/* ---------------- browse places in view ---------------- */
function updatePlaces(id) {
  const box = $('#pl-' + id); if (!box || box.hidden) return;
  const c = map.getCenter(); const cc = [c.lng, c.lat];
  const arr = inView(id).filter(f => f.pt).map(f => ({ f, d: dist(cc, f.ll) })).sort((a, b) => a.d - b.d).slice(0, 40);
  box.innerHTML = arr.length ? arr.map(({ f, d }) => `<button type="button" data-l="${id}" data-k="${S.data[id].indexOf(f)}"><span>${esc(f.name || '(no name)')}</span><small>${fmtD(d)}</small></button>`).join('') : '<p class="note">Nothing in view. Zoom out or move the map.</p>';
}
$('#layerList').addEventListener('click', e => {
  const lb = e.target.closest('[data-list]'); if (lb) { const box = $('#pl-' + lb.dataset.list); box.hidden = !box.hidden; lb.setAttribute('aria-expanded', !box.hidden); updatePlaces(lb.dataset.list); return; }
  const pb = e.target.closest('.places button'); if (pb) { const l = byId(pb.dataset.l), f = S.data[pb.dataset.l][+pb.dataset.k]; focusPlace(f, l); }
});
let selMarker = null;
function select(ll) { if (!selMarker) { const el = document.createElement('div'); el.className = 'sel-ring'; selMarker = new maplibregl.Marker({ element: el }); } selMarker.setLngLat(ll).addTo(map); }
function focusPlace(f, l) {
  map.flyTo({ center: f.ll, zoom: Math.max(map.getZoom(), 16), pitch: Math.max(map.getPitch(), 45), duration: 2200, essential: true, padding: pad() });
  map.once('moveend', () => { select(f.ll); new maplibregl.Popup({ maxWidth: '300px', offset: 14 }).setLngLat(f.ll).setHTML(osmPopup(f, l)).addTo(map); });
}
const TAGW = { operator: 'Run by', 'operator:type': 'Type of owner', wheelchair: 'Wheelchair access', fee: 'Fee', opening_hours: 'Opening hours', 'isced:level': 'School level', beds: 'Beds', healthcare: 'Health care type', emergency: 'Emergency', ref: 'Code', gauge: 'Gauge (mm)', electrified: 'Electrified', substance: 'Carries', location: 'Above/below ground', voltage: 'Voltage', 'building:levels': 'Floors', species: 'Species', genus: 'Genus', leaf_type: 'Leaf type', leaf_cycle: 'Evergreen or deciduous', intermittent: 'Dries up seasonally', water: 'Water type', 'addr:postcode': 'PIN code', network: 'Network', 'name:hi': 'Hindi name' };
function osmPopup(f, l) {
  const rows = Object.entries(TAGW).filter(([k]) => f.tags[k]).map(([k, w]) => `<tr><td class="pop-k">${esc(w)}</td><td>${esc(f.tags[k])}</td></tr>`).join('');
  const extra = l.kind === 'refpt' ? Object.entries(f.tags).filter(([k, v]) => v != null && v !== '' && !/^(objectid|fid|globalid|shape|oid)$/i.test(k) && typeof v !== 'object').slice(0, 8).map(([k, v]) => `<tr><td class="pop-k">${esc(k.replace(/_/g, ' '))}</td><td>${esc(v)}</td></tr>`).join('') : '';
  const link = /^(node|way|relation)\//.test(f.id) ? `<a href="https://www.openstreetmap.org/${esc(f.id)}" target="_blank" rel="noopener">See or fix this on OpenStreetMap</a>` : `<span class="pop-k">Source: ${esc(l.src)}</span>`;
  return `<b>${esc(f.name || l.name)}</b><br><span class="pop-k">${esc(l.name)}</span>${rows || extra ? `<table>${rows}${extra}</table>` : ''}<div class="pop-src">${link}</div>`;
}

/* ---------------- search, places and tour ---------------- */
$('#places').innerHTML = C.PLACES.map((p, i) => `<button class="chip" data-i="${i}">${esc(p[0])}</button>`).join('');
const flyPlace = (p, d = 4000) => map.flyTo({ center: [p[1], p[2]], zoom: p[3], pitch: p[4], bearing: p[5], duration: d, essential: true });
$('#places').addEventListener('click', e => { const b = e.target.closest('button'); if (b) flyPlace(C.PLACES[+b.dataset.i]); });
let touring = false;
$('#tourBtn').addEventListener('click', async () => {
  if (touring) { touring = false; return; }
  touring = true; $('#tourBtn').textContent = 'Stop the tour';
  if (!terrainOn) $('#t3d').click();
  for (const p of C.PLACES) { if (!touring) break; toast(p[0]); flyPlace(p, 7000); await new Promise(r => map.once('moveend', r)); for (let i = 0; i < 30 && touring; i++) { map.setBearing(map.getBearing() + .6); await sleep(80); } }
  touring = false; $('#tourBtn').textContent = 'Take a tour of India';
});
let searchShape = null;
$('#searchForm').addEventListener('submit', async e => {
  e.preventDefault(); const q = $('#q').value.trim(); if (!q) return; const box = $('#results');
  box.hidden = false;
  if (NET.mode === 'offline') {
    const ql = q.toLowerCase(); if (!S.data.ref_cities) S.data.ref_cities = await getJSON('data/ref/india_cities.geojson').catch(() => null);
    const cities = (S.data.ref_cities?.features || []).filter(f => String(f.properties.name).toLowerCase().includes(ql)).slice(0, 4).map(f => ({ city: f }));
    const dists = S.nfhs ? S.nfhs.features.filter(f => (f.properties.district + ' ' + f.properties.state).toLowerCase().includes(ql)).slice(0, 6).map(f => ({ local: f })) : [];
    S.results = [...cities, ...dists];
    box.innerHTML = S.results.length ? S.results.map((x, i) => x.city ? `<button type="button" data-i="${i}">${esc(x.city.properties.name)}<small>${esc(x.city.properties.adm1name || '')} · city</small></button>` : `<button type="button" data-i="${i}">${esc(x.local.properties.district)}<small>${esc(x.local.properties.state)} · district</small></button>`).join('') : '<p style="padding:10px 14px">Offline here, search covers cities and district names.</p>'; return;
  }
  box.innerHTML = '<p style="padding:10px 14px">Searching…</p>';
  try {
    const r = await getJSON('https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=in&limit=7&polygon_geojson=1&polygon_threshold=0.0005&accept-language=en&q=' + encodeURIComponent(q), 20000);
    if (!r.length) { box.innerHTML = '<p style="padding:10px 14px">No place found. Try adding the district or state.</p>'; return; }
    S.results = r; box.innerHTML = r.map((x, i) => { const p = String(x.display_name).split(','); return `<button type="button" data-i="${i}">${esc(p[0])}<small>${esc(p.slice(1, 4).join(',').trim())} · ${esc(String(x.type).replace(/_/g, ' '))}</small></button>`; }).join('');
  } catch (err) { box.innerHTML = '<p style="padding:10px 14px">Search did not respond. Try again in a moment.</p>'; }
});
$('#results').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const x = S.results[+b.dataset.i]; $('#results').hidden = true;
  if (x.local) { showDistrict(x.local, true); return; }
  if (x.city) { const c = x.city.geometry.coordinates; map.flyTo({ center: c, zoom: 10, duration: 2200, essential: true, padding: pad() }); map.once('moveend', () => select(c)); return; }
  const shape = x.geojson && /Polygon/.test(x.geojson.type) ? { type: 'Feature', geometry: x.geojson, properties: {} } : null;
  searchShape = shape; drawSearch();
  if (shape) fitTo([shape]); else { const bb = x.boundingbox.map(Number); map.fitBounds([[bb[2], bb[0]], [bb[3], bb[1]]], { maxZoom: 16, pitch: 50, duration: 2500, padding: pad() }); }
  toast(String(x.display_name).split(',')[0] + (shape ? ': boundary drawn in orange' : ''));
});
function drawSearch() { const s = map.getSource('search'); if (s) s.setData(searchShape || { type: 'FeatureCollection', features: [] }); }
document.addEventListener('click', e => { if (!e.target.closest('#searchForm')) $('#results').hidden = true; });

/* ---------------- keyboard flying ---------------- */
const keys = new Set();
addEventListener('keydown', e => { if (e.target.closest('input,select,textarea')) return; const k = e.key.toLowerCase(); if ('wasdqerfzx'.includes(k) && k.length === 1) { keys.add(k); e.preventDefault(); if (keys.size === 1) requestAnimationFrame(fly); } });
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());
function fly() {
  if (!keys.size) return; const st = 6;
  const dx = (keys.has('d') ? st : 0) - (keys.has('a') ? st : 0), dy = (keys.has('s') ? st : 0) - (keys.has('w') ? st : 0);
  if (dx || dy) map.panBy([dx, dy], { duration: 0 });
  if (keys.has('q')) map.setBearing(map.getBearing() - 1.2); if (keys.has('e')) map.setBearing(map.getBearing() + 1.2);
  if (keys.has('r')) map.setPitch(Math.min(85, map.getPitch() + .8)); if (keys.has('f')) map.setPitch(Math.max(0, map.getPitch() - .8));
  if (keys.has('z')) map.setZoom(map.getZoom() + .03); if (keys.has('x')) map.setZoom(map.getZoom() - .03);
  requestAnimationFrame(fly);
}

/* ---------------- tabs ---------------- */
function tab(name) { document.querySelectorAll('#rail button[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === name)); document.querySelectorAll('.tab').forEach(t => t.hidden = t.id !== 'tab-' + name); setMin(false); }
function setMin(m) { $('#panel').classList.toggle('min', m); $('#collapse').setAttribute('aria-expanded', !m); $('#collapse').setAttribute('aria-label', m ? 'Show the side panel' : 'Hide the side panel'); store.min = m; save(); }
$('#rail').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'collapse') setMin(!$('#panel').classList.contains('min')); else tab(b.dataset.tab); });
if (store.min) setMin(true);
const hudLL = $('#hudLL'), hudZ = $('#hudZ');
map.on('mousemove', e => { hudLL.textContent = `${e.lngLat.lat.toFixed(4)}° N  ${e.lngLat.lng.toFixed(4)}° E`; });
const hudView = () => { hudZ.textContent = `zoom ${map.getZoom().toFixed(1)} · tilt ${Math.round(map.getPitch())}° · heading ${Math.round((map.getBearing() + 360) % 360)}°`; };
map.on('move', hudView); hudView();

/* ---------------- tools ---------------- */
const EMPTY = { type: 'FeatureCollection', features: [] };
let toolFC = EMPTY, measurePts = [], radiusM = 1000, floodBase = null, floodRise = 3, floodOn = false;
function addToolLayers() {
  if (!map.getSource('tool')) map.addSource('tool', { type: 'geojson', data: toolFC });
  if (!map.getSource('search')) map.addSource('search', { type: 'geojson', data: searchShape || EMPTY });
  if (!map.getLayer('search-line')) map.addLayer({ id: 'search-line', type: 'line', source: 'search', paint: { 'line-color': '#f97316', 'line-width': 3 } });
  if (!map.getLayer('tool-fill')) map.addLayer({ id: 'tool-fill', type: 'fill', source: 'tool', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': '#0f766e', 'fill-opacity': .12 } });
  if (!map.getLayer('tool-line')) map.addLayer({ id: 'tool-line', type: 'line', source: 'tool', filter: ['!=', ['geometry-type'], 'Point'], paint: { 'line-color': '#9a3412', 'line-width': 3, 'line-dasharray': [2, 1] } });
  if (!map.getLayer('tool-pt')) map.addLayer({ id: 'tool-pt', type: 'circle', source: 'tool', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-radius': 7, 'circle-color': '#ffffff', 'circle-stroke-color': '#9a3412', 'circle-stroke-width': 3 } });
}
function setTool(fs) { toolFC = { type: 'FeatureCollection', features: fs }; const s = map.getSource('tool'); if (s) s.setData(toolFC); }
const P = c => ({ type: 'Feature', geometry: { type: 'Point', coordinates: c }, properties: {} });
function circle(c, m) { const pts = []; for (let i = 0; i <= 64; i++) { const a = i / 64 * 2 * Math.PI; pts.push([c[0] + m / (111320 * Math.cos(c[1] * Math.PI / 180)) * Math.cos(a), c[1] + m / 110540 * Math.sin(a)]); } return { type: 'Feature', geometry: { type: 'Polygon', coordinates: [pts] }, properties: {} }; }
function pickTool(t) {
  S.tool = t; document.querySelectorAll('#toolBtns button').forEach(b => b.setAttribute('aria-pressed', b.dataset.tool === t)); setTool([]); measurePts = [];
  const o = $('#toolOpts');
  if (t === 'radius') o.innerHTML = `<div class="btns"><label>Radius <select id="rad">${[250, 500, 1000, 2000, 5000].map(v => `<option value="${v}" ${v === radiusM ? 'selected' : ''}>${fmtD(v)}</option>`).join('')}</select></label></div>`;
  else if (t === 'measure') o.innerHTML = '<div class="btns"><button class="btn alt sm" id="mclear">Start a new line</button></div>';
  else if (t === 'flood') o.innerHTML = `<div class="card"><p>1. Click on the river (or any spot) to set today's water level there.<br>2. Raise the water with the slider. Land lower than that level turns blue.</p><label>Water rises by <b id="riseV">${floodRise} m</b><input type="range" id="rise" min="0" max="20" step="0.5" value="${floodRise}" style="width:100%;accent-color:#2563eb"></label><p class="note">A simple "bathtub" check on a 30 m elevation model. It ignores embankments, drains and how water flows, and heights can be a few metres off. Compare with the India-WRIS flood layer and "How often it was water".</p></div>`;
  else o.innerHTML = '';
  $('#out').innerHTML = `<div class="card"><p class="lead">${{ info: "Click anywhere on the map to see what's there.", radius: 'Click a spot to see what lies around it. Switch on the layers you want counted first.', measure: 'Click points along a road or river.', flood: 'Click a spot on the river to set the starting water level.' }[t]}</p></div>`;
  if (t === 'flood') { floodOn = true; addFlood(); } else { floodOn = false; if (map.getLayer('flood')) map.removeLayer('flood'); }
}
$('#toolBtns').addEventListener('click', e => { const b = e.target.closest('button'); if (b) pickTool(b.dataset.tool); });
$('#toolOpts').addEventListener('change', e => { if (e.target.id === 'rad') radiusM = +e.target.value; });
$('#toolOpts').addEventListener('click', e => { if (e.target.id === 'mclear') { setTool([]); measurePts = []; } });
$('#toolOpts').addEventListener('input', e => { if (e.target.id === 'rise') { floodRise = +e.target.value; $('#riseV').textContent = floodRise + ' m'; updateFlood(); floodSummary(); } });

const CLICKABLE = () => (map.getStyle().layers || []).map(l => l.id).filter(id => /^osm-.*-(pt|ln|ar|cl)$/.test(id) || /^ref-.*-pt$/.test(id) || id === 'b-nfhs-fill' || id === 'b-nfhs-3d' || /^user-/.test(id));
const TOL = 10;
const hitsAt = p => map.queryRenderedFeatures([[p.x - TOL, p.y - TOL], [p.x + TOL, p.y + TOL]], { layers: CLICKABLE() });
map.on('click', e => {
  const ll = [e.lngLat.lng, e.lngLat.lat];
  const all = hitsAt(e.point); const hits = all.filter(h => !/-(ar|ln)$/.test(h.layer.id) || map.queryRenderedFeatures(e.point, { layers: [h.layer.id] }).length);
  const clHit = hits.find(h => h.layer.id.endsWith('-cl'));
  if (clHit && S.tool === 'info') { const src = map.getSource(clHit.layer.source); Promise.resolve(src.getClusterExpansionZoom(clHit.properties.cluster_id)).then(z => map.easeTo({ center: clHit.geometry.coordinates, zoom: Math.min(z + .5, 17), duration: 900 })).catch(() => map.easeTo({ center: clHit.geometry.coordinates, zoom: map.getZoom() + 2 })); return; }
  const ptHits = hits.filter(h => h.layer.id.endsWith('-pt') && h.layer.id.startsWith('osm-'));
  const osmHit = ptHits.sort((a, b) => dist(ll, a.geometry.coordinates) - dist(ll, b.geometry.coordinates))[0] || hits.find(h => h.layer.id.startsWith('osm-') && !h.layer.id.endsWith('-cl'));
  if (osmHit && S.tool === 'info') { const id = osmHit.properties._l, f = S.data[id][osmHit.properties._i]; const at = f.pt && f.geom.type === 'Point' ? f.geom.coordinates : ll; select(at); new maplibregl.Popup({ maxWidth: '300px', offset: 14 }).setLngLat(at).setHTML(osmPopup(f, byId(id))).addTo(map); return; }
  const refHit = hits.find(h => h.layer.id.startsWith('ref-'));
  if (refHit && S.tool === 'info') { const p = refHit.properties; select(refHit.geometry.coordinates); new maplibregl.Popup({ maxWidth: '300px', offset: 14 }).setLngLat(refHit.geometry.coordinates).setHTML(`<b>${esc(p.name || '')}</b><br><span class="pop-k">${esc(p.adm1name || (p.iata_code ? 'Airport ' + p.iata_code : ''))}${p.pop_max ? ' · population about ' + Number(p.pop_max).toLocaleString('en-IN') : ''}</span>`).addTo(map); return; }
  const userHit = hits.find(h => h.layer.id.startsWith('user-'));
  if (userHit && S.tool === 'info') { const p = userHit.properties; new maplibregl.Popup({ maxWidth: '300px' }).setLngLat(e.lngLat).setHTML(`<b>${esc(p.name || 'Your data')}</b><table>${Object.entries(p).filter(([k]) => !k.startsWith('_')).slice(0, 10).map(([k, v]) => `<tr><td class="pop-k">${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>`).addTo(map); return; }
  const dHit = hits.find(h => h.layer.id.startsWith('b-nfhs'));
  if (S.tool === 'info') { whatsHere(ll, e); if (dHit) showDistrictInline(dHit.properties._i); }
  else if (S.tool === 'radius') radius(ll);
  else if (S.tool === 'measure') measure(ll);
  else if (S.tool === 'flood') setFloodBase(ll, e);
  if (S.tool !== 'info' || !dHit) tab('tools');
});
for (const ev of ['mouseenter', 'mouseleave']) map.on(ev, () => {});
map.on('mousemove', e => { const n = hitsAt(e.point).filter(h => !/-(ar|ln)$/.test(h.layer.id) || h.layer.id.startsWith('user-')).length || map.queryRenderedFeatures(e.point, { layers: CLICKABLE() }).length; map.getCanvas().style.cursor = n ? 'pointer' : ''; });
function showDistrictInline(i) { if (S.nfhs) showDistrict(S.nfhs.features[i], false); }

function pip(pt, rings) { let c = false; for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) c = !c; } return c; }
function districtAt(ll) { if (!S.nfhs) return null; return S.nfhs.features.find(f => { const g = f.geometry; const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates; return polys.some(p => pip(ll, p)); }); }
function pointLayers() { return [...C.OSM, ...C.REF].filter(l => (l.kind === 'osm' || l.kind === 'refpt') && S.on.has(l.id) && S.data[l.id] && S.data[l.id].length && l.geom !== 'line'); }
function nearest(ll, arr) { let best = null, bd = Infinity; for (const f of arr) { if (!f.pt || !f.ll) continue; const d = dist(ll, f.ll); if (d < bd) { bd = d; best = f; } } return best ? { f: best, d: bd } : null; }
function nearestTable(ll) {
  const ls = pointLayers(); if (!ls.length) return '<p class="note">Switch on layers such as Schools or Health centres to see the nearest one from here.</p>';
  return '<table><tr><th>Nearest</th><th>Distance</th><th>Name</th></tr>' + ls.map(l => { const n = nearest(ll, S.data[l.id]); return `<tr><td>${esc(l.name)}</td><td>${n ? fmtD(n.d) : '–'}</td><td>${esc(n?.f.name || '(no name)')}</td></tr>`; }).join('') + '</table><p class="note">Straight-line distance, among places loaded on the map.</p>';
}
const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
const SOIL = { Vertisols: 'black cotton soil: heavy clay that swells when wet and cracks when dry', Fluvisols: 'young alluvial soil laid down by rivers', Cambisols: 'young, moderately developed soil', Luvisols: 'fertile soil with clay washed into the lower layer', Lixisols: 'weathered red soil with low nutrient holding', Acrisols: 'old, acidic red and yellow soil', Ferralsols: 'deeply weathered laterite-type soil', Plinthosols: 'laterite-forming soil that hardens when exposed', Arenosols: 'sandy soil', Calcisols: 'lime-rich soil of dry regions', Leptosols: 'thin, stony soil over rock', Regosols: 'thin, little-developed soil', Gleysols: 'waterlogged soil', Solonetz: 'sodic (alkaline, usar) soil', Solonchaks: 'salty soil', Phaeozems: 'dark, fertile grassland soil', Kastanozems: 'dry grassland soil', Nitisols: 'deep, fertile red clay soil', Planosols: 'soil that keeps water standing', Cryosols: 'frozen soil' };
async function whatsHere(ll, e) {
  setTool([P(ll)]); const live = NET.mode !== 'offline'; const d = districtAt(ll);
  const gov = C.LIVE.filter(l => S.on.has(l.id));
  $('#out').innerHTML = `<div class="card"><h3 id="wh-name">${d ? esc(d.properties.district + ' district, ' + d.properties.state) : 'This spot'}</h3><p class="note">${ll[1].toFixed(5)}, ${ll[0].toFixed(5)}</p>
   <dl class="kv"><dt>Height above sea</dt><dd id="wh-elev">${live ? '…' : 'needs live mode'}</dd><dt>Wind now</dt><dd id="wh-wind">${live ? '…' : '–'}</dd><dt>Strongest wind, 7 days</dt><dd id="wh-wmax">${live ? '…' : '–'}</dd><dt>Rain, 7 days</dt><dd id="wh-rain">${live ? '…' : '–'}</dd><dt>Soil (most likely)</dt><dd id="wh-soil">${live ? '…' : '–'}</dd></dl></div>
   ${d ? `<div class="card"><h3>District at a glance (NFHS-5)</h3><dl class="kv">${['sanit', 'fuel', 'wlit', 'cmar', 'stunt', 'insur'].map(k => `<dt>${esc(indMeta(k).label)}</dt><dd>${d.properties[k] ?? '–'}${d.properties[k] != null && k !== 'oop' ? '%' : ''}</dd>`).join('')}</dl><div class="btns"><button class="btn alt sm" id="openDist" data-i="${d.properties._i}">Full district card</button></div></div>` : ''}
   ${gov.length ? `<div class="card"><h3>Government layers here</h3><div id="wh-gov"><p class="note">Asking ${gov.length} service${gov.length > 1 ? 's' : ''}…</p></div></div>` : ''}
   <div class="card"><h3>Nearest services</h3>${nearestTable(ll)}</div>
   <div class="card"><h3>River flow nearby</h3><div id="wh-river">${live ? '<p class="note">Checking…</p>' : '<p class="note">Needs live mode.</p>'}</div></div>`;
  if (gov.length && live) identify(ll, gov);
  if (!live) return;
  const [lo, la] = ll.map(v => v.toFixed(4));
  getJSON(`https://api.open-meteo.com/v1/elevation?latitude=${la}&longitude=${lo}`).then(r => { $('#wh-elev').textContent = Math.round(r.elevation[0]) + ' m'; }).catch(() => { const h = map.queryTerrainElevation && map.queryTerrainElevation(ll); $('#wh-elev').textContent = h != null ? Math.round(h / 1.4) + ' m (from terrain)' : 'not available'; });
  getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${la}&longitude=${lo}&current=wind_speed_10m,wind_direction_10m,wind_gusts_10m&daily=wind_speed_10m_max,precipitation_sum&timezone=Asia%2FKolkata&forecast_days=7`).then(r => {
    const c = r.current; $('#wh-wind').textContent = `${Math.round(c.wind_speed_10m)} km/h from the ${COMPASS[Math.round(c.wind_direction_10m / 45) % 8]} (gusts ${Math.round(c.wind_gusts_10m)} km/h)`;
    const mx = Math.max(...r.daily.wind_speed_10m_max), i = r.daily.wind_speed_10m_max.indexOf(mx);
    $('#wh-wmax').textContent = `${Math.round(mx)} km/h on ${new Date(r.daily.time[i] + 'T12:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}`;
    const rain = r.daily.precipitation_sum.reduce((a, b) => a + (b || 0), 0); $('#wh-rain').textContent = rain < .5 ? 'none expected' : Math.round(rain) + ' mm in total';
  }).catch(() => { $('#wh-wind').textContent = 'not available'; });
  getJSON(`https://rest.isric.org/soilgrids/v2.0/classification/query?lon=${lo}&lat=${la}&number_classes=1`, 25000).then(r => { const n = r.wrb_class_name; if (!n) { $('#wh-soil').textContent = 'no estimate here'; return; } const k = Object.keys(SOIL).find(s => s.toLowerCase().startsWith(String(n).toLowerCase().slice(0, 6))); $('#wh-soil').innerHTML = `<b>${esc(n)}</b>${k ? ': ' + esc(SOIL[k]) : ''}`; }).catch(() => { $('#wh-soil').textContent = 'soil service did not respond'; });
  getJSON(`https://flood-api.open-meteo.com/v1/flood?latitude=${la}&longitude=${lo}&daily=river_discharge&past_days=92&forecast_days=30`).then(r => {
    const t = r.daily.time, q = r.daily.river_discharge.map(v => v == null ? null : +v);
    if (!q.some(v => v > .5)) { $('#wh-river').innerHTML = '<p class="note">No large river in this model\'s 5 km grid cell. Click closer to a big river.</p>'; return; }
    const ti = Math.max(0, t.indexOf(localISO())); const past = q.slice(0, ti + 1).filter(v => v != null), fut = q.slice(ti + 1).filter(v => v != null);
    const avg = past.reduce((a, b) => a + b, 0) / past.length, now = q[ti], fmax = fut.length ? Math.max(...fut) : null, pct = Math.round((now / avg - 1) * 100);
    $('#wh-river').innerHTML = `<p><span class="big">${Math.round(now).toLocaleString('en-IN')}</span> m³ of water a second, today</p><p>${pct >= 0 ? `<span class="bad">${pct}% above</span>` : `<span class="good">${-pct}% below</span>`} its 3-month average.${fmax != null ? ` Forecast peak in 30 days: ${Math.round(fmax).toLocaleString('en-IN')} m³/s.` : ''}</p>${spark(q, ti)}<p class="note">GloFAS global flood model, about 5 km grid. Big rivers only.</p>`;
  }).catch(() => { $('#wh-river').innerHTML = '<p class="note">River flow service did not respond.</p>'; });
}
$('#out').addEventListener('click', e => { const b = e.target.closest('#openDist'); if (b) showDistrict(S.nfhs.features[+b.dataset.i], false); });
async function identify(ll, gov) {
  const b = map.getBounds(), c = map.getCanvas(); const out = [];
  await Promise.all(gov.map(async l => {
    try {
      const u = `${l.url}/identify?geometry=${ll[0]},${ll[1]}&geometryType=esriGeometryPoint&sr=4326&layers=visible&tolerance=8&mapExtent=${b.getWest()},${b.getSouth()},${b.getEast()},${b.getNorth()}&imageDisplay=${c.clientWidth},${c.clientHeight},96&returnGeometry=false&f=json`;
      const j = await getJSON(u, 20000);
      for (const r of (j.results || []).slice(0, 3)) {
        const at = Object.entries(r.attributes || {}).filter(([k, v]) => !/^(objectid|fid|shape|globalid|shape_.*|st_area.*|st_length.*|oid)$/i.test(k.replace(/\s/g, '')) && v !== null && v !== '' && v !== 'Null').slice(0, 8);
        out.push(`<p><b>${esc(l.name)}</b>: ${esc(r.layerName)}</p><dl class="kv">${at.map(([k, v]) => `<dt>${esc(k.replace(/_/g, ' '))}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`);
      }
    } catch (e) { out.push(`<p class="note">${esc(l.name)}: the service did not answer.</p>`); }
  }));
  const box = $('#wh-gov'); if (box) box.innerHTML = out.join('') || '<p class="note">No government record at this exact spot. Zoom in and click right on a shape or point.</p>';
}
function spark(q, ti) {
  const W = 320, H = 70, v = q.map(x => x ?? 0), mx = Math.max(...v) || 1;
  const pts = (a, o) => a.map((y, i) => `${((i + o) / (v.length - 1) * W).toFixed(1)},${(H - 4 - y / mx * (H - 10)).toFixed(1)}`).join(' ');
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="River flow over time"><polyline fill="none" stroke="#9ca3af" stroke-width="2" points="${pts(v.slice(0, ti + 1), 0)}"/><polyline fill="none" stroke="#2563eb" stroke-width="2.5" points="${pts(v.slice(ti), ti)}"/><line x1="${(ti / (v.length - 1) * W).toFixed(1)}" x2="${(ti / (v.length - 1) * W).toFixed(1)}" y1="0" y2="${H}" stroke="#9a3412" stroke-dasharray="3 3"/></svg>`;
}
function radius(ll) {
  setTool([circle(ll, radiusM), P(ll)]);
  const ls = pointLayers(); const users = S.user.map(u => ({ name: u.name, arr: u.feats }));
  if (!ls.length && !users.length) { $('#out').innerHTML = '<div class="card"><p>Switch on some point layers first (Layers tab), wait for them to load, then click again.</p></div>'; return; }
  const rows = ls.map(l => { const ins = S.data[l.id].filter(f => f.pt && dist(ll, f.ll) <= radiusM); return { n: l.name, c: ins.length, names: ins.slice(0, 4).map(f => f.name).filter(Boolean) }; }).concat(users.map(u => ({ n: u.name + ' (your data)', c: u.arr.filter(f => dist(ll, f.ll) <= radiusM).length, names: [] })));
  const gaps = rows.filter(r => r.c === 0).map(r => r.n);
  $('#out').innerHTML = `<div class="card"><h3>Within ${fmtD(radiusM)} of this spot</h3>${gaps.length ? `<p>Nothing mapped inside this circle for: ${esc(gaps.join('; '))}.</p>` : '<p>Every layer you switched on has at least one place inside this circle.</p>'}<div class="scroll"><table><tr><th>Layer</th><th>Count</th><th>Examples</th></tr>${rows.map(r => `<tr><td>${esc(r.n)}</td><td>${r.c === 0 ? '<span class="bad">none</span>' : '<b>' + r.c + '</b>'}</td><td>${esc(r.names.join(', '))}</td></tr>`).join('')}</table></div><p class="note">A 1 km straight line is usually 1.3 to 1.5 km on foot. "None" can also mean not yet mapped.</p></div>`;
}
function measure(ll) {
  measurePts.push(ll); let d = 0; for (let i = 1; i < measurePts.length; i++) d += dist(measurePts[i - 1], measurePts[i]);
  setTool([...(measurePts.length > 1 ? [{ type: 'Feature', geometry: { type: 'LineString', coordinates: measurePts }, properties: {} }] : []), ...measurePts.map(P)]);
  $('#out').innerHTML = `<div class="card"><h3>Distance</h3><p class="big">${fmtD(d)}</p><p class="note">${measurePts.length} points. Keep clicking to extend the line.</p></div>`;
}

/* ---------------- flood what-if, drawn from terrain tiles in the browser ---------------- */
const elevCache = new Map();
async function elevTile(z, x, y) {
  const k = z + '/' + x + '/' + y; if (elevCache.has(k)) return elevCache.get(k);
  const p = (async () => {
    const url = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;
    let blob; if (NET.mode === 'desktop') { const b64 = await deskGet(url, 'base64'); blob = await (await fetch('data:image/png;base64,' + b64)).blob(); } else blob = await (await fetchT(url, 30000)).blob();
    const bmp = await createImageBitmap(blob); const cv = new OffscreenCanvas(256, 256); const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(bmp, 0, 0);
    const d = cx.getImageData(0, 0, 256, 256).data; const a = new Float32Array(65536); for (let i = 0; i < 65536; i++) a[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768; return a;
  })();
  elevCache.set(k, p); if (elevCache.size > 400) elevCache.delete(elevCache.keys().next().value); p.catch(() => elevCache.delete(k)); return p;
}
maplibregl.addProtocol('flood', async params => {
  const m = params.url.match(/flood:\/\/(\d+)\/(\d+)\/(\d+)\?t=([-\d.]+)/); const [z, x, y, thr] = [+m[1], +m[2], +m[3], +m[4]];
  const zz = Math.min(z, 14), f = 2 ** (z - zz); const a = await elevTile(zz, Math.floor(x / f), Math.floor(y / f)); const ox = x % f, oy = y % f;
  const cv = new OffscreenCanvas(256, 256); const cx = cv.getContext('2d'); const im = cx.createImageData(256, 256); const d = im.data;
  for (let py = 0; py < 256; py++) for (let px = 0; px < 256; px++) { const e = a[Math.floor((oy * 256 + py) / f) * 256 + Math.floor((ox * 256 + px) / f)]; if (e <= thr) { const i = (py * 256 + px) * 4, deep = Math.min(1, (thr - e) / 6); d[i] = 30; d[i + 1] = 100 - deep * 40; d[i + 2] = 235; d[i + 3] = 110 + deep * 110; } }
  cx.putImageData(im, 0, 0); return { data: await (await cv.convertToBlob({ type: 'image/png' })).arrayBuffer() };
});
const floodURL = () => `flood://{z}/{x}/{y}?t=${floodBase == null ? -99999 : (floodBase + floodRise).toFixed(1)}`;
function addFlood() { if (NET.mode === 'offline') return; if (!map.getSource('flood')) map.addSource('flood', { type: 'raster', tiles: [floodURL()], tileSize: 256, maxzoom: 16, attribution: 'Flood what-if: AWS Terrain Tiles' }); if (!map.getLayer('flood')) map.addLayer({ id: 'flood', type: 'raster', source: 'flood', paint: { 'raster-opacity': .85, 'raster-fade-duration': 0 } }, firstSymbol); }
function updateFlood() { const s = map.getSource('flood'); if (s && s.setTiles) s.setTiles([floodURL()]); }
async function elevAt(ll) { const z = Math.min(14, Math.max(10, Math.round(map.getZoom()))); const n = 2 ** z; const x = (ll[0] + 180) / 360 * n, s = Math.sin(ll[1] * Math.PI / 180), y = (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n; const a = await elevTile(z, Math.floor(x), Math.floor(y)); return a[Math.floor((y % 1) * 256) * 256 + Math.floor((x % 1) * 256)]; }
async function setFloodBase(ll) {
  setTool([P(ll)]); if (NET.mode === 'offline') { $('#out').innerHTML = '<div class="card"><p>The flood what-if needs live mode.</p></div>'; return; }
  $('#out').innerHTML = '<div class="card"><p>Reading ground height…</p></div>';
  try { floodBase = Math.round(await elevAt(ll) * 10) / 10; addFlood(); updateFlood(); floodSummary(); } catch (e) { $('#out').innerHTML = '<div class="card"><p>Could not read the ground height here. Try again or zoom in.</p></div>'; }
}
function floodSummary() { if (floodBase == null) return; $('#out').innerHTML = `<div class="card"><h3>Flood what-if</h3><dl class="kv"><dt>Ground at your spot</dt><dd>${floodBase} m above sea level</dd><dt>Water level tested</dt><dd><b>${(floodBase + floodRise).toFixed(1)} m</b> (+${floodRise} m)</dd></dl><p>Blue areas are lower than this level; darker is deeper. Land behind an embankment may stay dry.</p></div>`; }

/* ---------------- your own data ---------------- */
const UCOL = ['#e11d48', '#7c3aed', '#0891b2', '#65a30d', '#ea580c'];
function parseCSV(t) {
  const rows = []; let r = [], f = '', q = false;
  for (let i = 0; i < t.length; i++) { const ch = t[i]; if (q) { if (ch === '"' && t[i + 1] === '"') { f += '"'; i++; } else if (ch === '"') q = false; else f += ch; } else if (ch === '"') q = true; else if (ch === ',') { r.push(f); f = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; r.push(f); rows.push(r); r = []; f = ''; } else f += ch; }
  if (f || r.length) { r.push(f); rows.push(r); }
  const h = rows.shift().map(s => s.trim().toLowerCase());
  const li = h.findIndex(s => /^(lat|latitude|y)$/.test(s)), oi = h.findIndex(s => /^(lon|lng|long|longitude|x)$/.test(s)), ni = h.findIndex(s => /name|title|slum|ward|village/.test(s));
  if (li < 0 || oi < 0) throw new Error('I could not find latitude and longitude columns. Name them "lat" and "lon".');
  return rows.filter(x => x.length > 1 && x[li] !== '' && isFinite(+x[li]) && isFinite(+x[oi])).map(x => ({ type: 'Feature', properties: Object.assign(Object.fromEntries(h.map((k, i) => [k, x[i]])), { name: ni >= 0 ? x[ni] : '' }), geometry: { type: 'Point', coordinates: [+x[oi], +x[li]] } }));
}
function parseKML(t) {
  const doc = new DOMParser().parseFromString(t, 'text/xml'); const out = []; const nums = s => s.trim().split(/\s+/).map(p => p.split(',').map(Number)).filter(p => p.length >= 2 && isFinite(p[0]));
  doc.querySelectorAll('Placemark').forEach(pm => { const name = pm.querySelector('name')?.textContent || '';
    pm.querySelectorAll('Point coordinates').forEach(c => { const p = nums(c.textContent)[0]; if (p) out.push({ type: 'Feature', properties: { name }, geometry: { type: 'Point', coordinates: p.slice(0, 2) } }); });
    pm.querySelectorAll('LineString coordinates').forEach(c => out.push({ type: 'Feature', properties: { name }, geometry: { type: 'LineString', coordinates: nums(c.textContent).map(p => p.slice(0, 2)) } }));
    pm.querySelectorAll('Polygon').forEach(pg => { const o = pg.querySelector('outerBoundaryIs coordinates'); if (o) out.push({ type: 'Feature', properties: { name }, geometry: { type: 'Polygon', coordinates: [nums(o.textContent).map(p => p.slice(0, 2))] } }); }); });
  return out;
}
$('#fileIn').addEventListener('change', async e => {
  const file = e.target.files[0]; if (!file) return; e.target.value = '';
  try { const t = await file.text(); let feats;
    if (/\.kml$/i.test(file.name)) feats = parseKML(t); else if (/\.(csv|txt)$/i.test(file.name)) feats = parseCSV(t);
    else { const g = JSON.parse(t); feats = g.type === 'FeatureCollection' ? g.features : g.type === 'Feature' ? [g] : [{ type: 'Feature', properties: {}, geometry: g }]; }
    feats = feats.filter(f => f && f.geometry && f.geometry.coordinates); if (!feats.length) throw new Error('No map features were found in this file.');
    addUser(file.name.replace(/\.[^.]+$/, ''), feats, true);
  } catch (err) { toast(err.message || 'Could not read that file', 5000); }
});
function addUser(name, feats, fit) {
  const u = { name, col: UCOL[S.user.length % UCOL.length], key: 'user-' + Date.now() + '-' + S.user.length };
  u.gj = { type: 'FeatureCollection', features: feats.map((f, i) => ({ type: 'Feature', geometry: f.geometry, properties: Object.assign({}, f.properties, { name: String((f.properties || {}).name || (f.properties || {}).Name || ('Item ' + (i + 1))) }) })) };
  u.feats = u.gj.features.map(f => ({ name: f.properties.name, ll: centroid(f.geometry), pt: true })).filter(x => x.ll);
  S.user.push(u); drawUser(u); renderUsers(); if (fit) fitTo(u.gj.features);
  try { store.user = S.user.map(x => ({ name: x.name, gj: x.gj })); localStorage.setItem('sahajgis3d:v1', JSON.stringify(store)); } catch (e) { delete store.user; }
  toast(`Added ${u.feats.length} items from ${name}`);
}
function drawUser(u) {
  if (!map.isStyleLoaded() && !map.getStyle()) return; if (map.getSource(u.key)) return;
  map.addSource(u.key, { type: 'geojson', data: u.gj });
  map.addLayer({ id: u.key + '-ar', type: 'fill', source: u.key, filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': u.col, 'fill-opacity': .3 } });
  map.addLayer({ id: u.key + '-ln', type: 'line', source: u.key, filter: ['!=', ['geometry-type'], 'Point'], paint: { 'line-color': u.col, 'line-width': 2 } });
  map.addLayer({ id: u.key + '-pt', type: 'circle', source: u.key, filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-color': u.col, 'circle-radius': 7, 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5 } });
}
function renderUsers() { $('#userList').innerHTML = S.user.map((u, i) => `<li><span><span class="sw" style="display:inline-block;background:${u.col}"></span> ${esc(u.name)} <span class="note">(${u.feats.length})</span></span><button class="btn alt sm" data-rm="${i}">Remove</button></li>`).join(''); }
$('#userList').addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (!b) return; const u = S.user.splice(+b.dataset.rm, 1)[0]; for (const s of ['-ar', '-ln', '-pt']) if (map.getLayer(u.key + s)) map.removeLayer(u.key + s); if (map.getSource(u.key)) map.removeSource(u.key); renderUsers(); store.user = S.user.map(x => ({ name: x.name, gj: x.gj })); save(); });
$('#runAccess').addEventListener('click', () => {
  const out = $('#accessOut'), thr = +$('#thr').value;
  if (!S.user.length) { out.innerHTML = '<p>Add a file first.</p>'; return; }
  const ls = pointLayers().filter(l => l.g === 'ppl' || ['bus', 'station', 'metro'].includes(l.id));
  if (!ls.length) { out.innerHTML = '<p>Switch on at least one service layer (Schools, Health centres) on the Layers tab and wait until it shows "in view".</p>'; return; }
  const items = S.user.flatMap(u => u.feats.map(f => ({ src: u.name, ...f })));
  const res = items.map(it => ({ it, n: ls.map(l => nearest(it.ll, S.data[l.id])) }));
  S.accessCSV = [['place', 'source', 'lat', 'lon', ...ls.flatMap(l => [l.name + ' nearest (m)', l.name + ' name'])]].concat(res.map(r => [r.it.name, r.it.src, r.it.ll[1].toFixed(5), r.it.ll[0].toFixed(5), ...r.n.flatMap(n => [n ? Math.round(n.d) : '', n?.f.name || ''])]));
  const far = ls.map((l, j) => ({ l, k: res.filter(r => !r.n[j] || r.n[j].d > thr).length }));
  out.innerHTML = `<div class="card"><h3>${items.length} places checked</h3>${far.map(x => `<p><b class="${x.k ? 'bad' : 'good'}">${x.k} of ${items.length}</b> are farther than ${fmtD(thr)} from the nearest: ${esc(x.l.name)}</p>`).join('')}
   <div class="scroll"><table><tr><th>Place</th>${ls.map(l => `<th>${esc(l.name)}</th>`).join('')}</tr>${res.slice(0, 300).map(r => `<tr><td>${esc(r.it.name)}</td>${r.n.map(n => `<td class="${!n || n.d > thr ? 'bad' : ''}">${n ? fmtD(n.d) : 'none loaded'}</td>`).join('')}</tr>`).join('')}</table></div>
   <div class="btns"><button class="btn sm" id="saveCSV">Save table (CSV)</button><button class="btn alt sm" id="copyCSV">Copy table</button></div><p class="note">Only services loaded on the map are counted. Straight-line distances.</p></div>`;
});
const csvText = () => S.accessCSV.map(r => r.map(v => /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : v).join(',')).join('\n');
$('#accessOut').addEventListener('click', async e => { if (e.target.id === 'saveCSV') saveFile('access-check.csv', csvText(), 'text/csv'); if (e.target.id === 'copyCSV') { try { await navigator.clipboard.writeText(csvText()); toast('Table copied.'); } catch (err) { toast('Copy was blocked here. Use Save instead.'); } } });
let DL = null;
async function saveFile(name, text, type) {
  if (DL) { name = name.replace(/\.geojson$/, '.json'); try { await DL.save({ filename: name, data: text }); toast('Saved ' + name); } catch (e) { if (e.code !== 'declined') toast('Could not save here.'); } return; }
  try { const u = URL.createObjectURL(new Blob([text], { type })); const a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); toast('Saved ' + name); } catch (e) { toast('Saving is blocked in this view.'); }
}
$('#exportBtn').addEventListener('click', () => {
  const vb = viewBounds(); const feats = [];
  for (const l of [...C.OSM, ...C.REF.filter(r => r.kind === "refpt")]) if (S.on.has(l.id) && S.data[l.id]) for (const f of S.data[l.id]) if (f.ll && f.ll[0] >= vb[0] && f.ll[0] <= vb[2] && f.ll[1] >= vb[1] && f.ll[1] <= vb[3]) feats.push({ type: 'Feature', geometry: f.geom, properties: Object.assign({ layer: l.name, osm_id: f.id }, f.tags) });
  if (!feats.length) { toast('Nothing from OpenStreetMap loaded in view yet.'); return; }
  saveFile('sahaj-gis-' + localISO() + '.geojson', JSON.stringify({ type: 'FeatureCollection', features: feats }), 'application/geo+json');
});

/* ---------------- start-up ---------------- */
pickTool('info');
(store.user || []).forEach(u => { try { addUser(u.name, u.gj.features, false); } catch (e) {} });
window.SAHAJ = { NET, map, setStyle, styleId: () => styleId, fetchT, setDL: d => { DL = d; }, reload: () => { renderList(); setStyle(styleId); }, seed: ids => { if (store.seeded) return; ids.forEach(id => S.on.add(id)); store.on = [...S.on]; store.seeded = 1; save(); } };
loadNFHS().catch(() => {});
}
