// Start-up: work out whether this copy can reach the map servers, then fill the Learn and Sources tabs.
{
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const A = window.SAHAJ, C = window.SAHAJ_CFG;

const LESSONS = [
  ['Finding layers', `<p>Layers are sorted into themes: people and social services, roads and transport, infrastructure, water, land, hazards and boundaries. Type in the filter box (for example "highway" or "flood"), or tap <b>Government</b> to see only official Government of India data. <b>On now</b> shows what is switched on.</p>`],
  ['Moving around the 3D map', `<ul><li><b>Drag</b> to move. <b>Scroll</b> or pinch to zoom.</li><li><b>Right-drag</b> (or Ctrl + drag, or two fingers on a phone) to tilt and turn, like Google Earth.</li><li>Keyboard flying: <b>W A S D</b> to glide, <b>Q E</b> to turn, <b>R F</b> to tilt, <b>Z X</b> to zoom.</li><li>The compass button (top right) puts north back up. "Take a tour of India" flies you through sample places.</li></ul>`],
  ['What is GIS, in one minute', `<p>A GIS is a map where every dot, line and shape carries information you can count and compare. Instead of only looking, you ask questions: <i>Which districts of UP have the most child marriage? How many schools are within 1 km of this slum? Which villages sit lower than the river?</i></p>`],
  ['Try it: which districts need the most attention?', `<ol><li>Open the <b>Districts</b> tab.</li><li>Pick an indicator, for example "Married before 18".</li><li>Set "Rank districts in" to your state. The worst ten are listed; click one to fly there and read its full card.</li><li>Tick "Raise districts in 3D" and tilt the map: the tallest districts have the biggest problem.</li></ol><p>The figures come from the Government of India's National Family Health Survey 5 (2019-21).</p>`],
  ['Try it: read a government map at any spot', `<ol><li>On the Layers tab, open "Government of India: live map services" and switch on, say, <b>Earthquake zones</b> and <b>Tap water to homes, Har Ghar Jal</b>.</li><li>Choose <b>What's here?</b> on the Analyse tab and click the map.</li><li>The "Government layers here" card shows what each service holds at that spot.</li></ol>`],
  ['Try it: how far is the nearest health centre?', `<ol><li>Fly to your city.</li><li>Switch on <b>Hospitals</b> and <b>Health centres, PHCs & clinics</b>, plus the government <b>Hospital directory</b>.</li><li>Click a neighbourhood with <b>What's here?</b> and read "Nearest services".</li><li>For many places at once (every slum in a ward), use <b>My data</b> and the access check.</li></ol>`],
  ['Try it: will this area flood?', `<ol><li>Fly to "Kosi river, Bihar".</li><li>Switch on the India-WRIS <b>Flood-affected and flood-prone areas</b> and "How often it was water".</li><li>Choose <b>Flood what-if</b>, click on the river and raise the slider.</li><li>Places that turn blue and also show in the government flood layer are the most exposed.</li></ol>`],
  ['Read the map honestly', `<ul><li><b>Blank is not zero.</b> OpenStreetMap is drawn by volunteers; check the satellite view or the government layer.</li><li>Check each layer's source and year in the Sources tab before you quote it.</li><li>NFHS-5 district values are survey estimates; small districts have wide margins.</li><li>Model layers (soil, flood what-if, river flow) are estimates. Say "the model suggests".</li></ul>`],
  ['Take your work to QGIS later', `<p>Save shown data (GeoJSON) or the access-check table (CSV). In QGIS, drag the file onto the map. The repository's <code>data</code> folder has the cleaned district files too.</p>`]
];
$('#tab-learn').innerHTML = `<h2>Learn GIS by doing</h2><p class="lead">Short lessons, each with a real question to try. No coding.</p>` + LESSONS.map((l, i) => `<details class="lesson" ${i === 0 ? 'open' : ''}><summary>${l[0]}</summary>${l[1]}</details>`).join('');

const NEXT = [
  ['Census 2011 village and ward population', 'So the tool can say "one PHC per X people". Census tables are open but large; they will be downloaded by the data pipeline.'],
  ['data.gov.in datasets', 'Live air quality (CPCB), the geocoded health centre directory and pincodes. These need a free data.gov.in API key in your name.'],
  ['Bhuvan (ISRO) layers', 'Bhuvan map services block other websites from showing their maps, so they need to be downloaded through the pipeline where the licence allows.'],
  ['Slum boundaries', 'No open national map exists. City sources (municipal slum surveys, Odisha Jaga Mission, PMAY lists) can be added city by city.'],
  ['Official school list (UDISE+) and Health Facility Registry', 'Not open as map feeds yet; the government schools and hospital layers above are the best open stand-ins.'],
  ['Better building outlines', 'Google Open Buildings covers almost every building in India.'],
  ['Real walking distance', 'Route along actual roads instead of straight lines.']
];
function sources() {
  const row = l => `<tr><td>${esc(l.name)}</td><td>${esc(l.src)}</td><td>${l.kind === 'bundled' || l.kind === 'nfhs' || l.kind === 'outline' ? 'Downloaded, in this app' : l.kind === 'arcgis' ? 'Live government service' : l.kind === 'vt' ? 'Live map tiles' : 'Live'}</td></tr>`;
  $('#tab-sources').innerHTML = `<h2>Where the data comes from</h2><p class="lead">Government of India data first, then open global data. Check coverage before you quote a number.</p>
   ${C.GROUPS.map(([g, gn]) => `<h3>${esc(gn)}</h3><div class="scroll"><table class="stack"><thead><tr><th>Layer</th><th>Source</th><th>How it loads</th></tr></thead><tbody>${[...C.BUNDLED, ...C.REF, ...C.LIVE, ...C.VT, ...C.OSM, ...C.RASTERS].filter(l => l.t === g).map(row).join('')}</tbody></table></div>`).join('')}
   <h3>Background maps</h3><p class="note">Satellite: Esri World Imagery. Streets 3D and labels: OpenFreeMap (OpenStreetMap data). Terrain: OpenTopoMap and AWS Terrain Tiles. Weather, wind and river flow: Open-Meteo (GloFAS). India's boundary: Survey of India depiction; the basemap's own country borders are hidden.</p>
   <h3>Coming next</h3><ul>${NEXT.map(n => `<li><b>${esc(n[0])}.</b> ${esc(n[1])}</li>`).join('')}</ul>
   <p class="note">Live government services are run by their publishers and can be slow or offline. A layer that says "source not answering" is usually down at the source.</p>`;
}
sources();

const pill = $('#pill'); const setPill = (t, cls) => { pill.querySelector('span').textContent = t; pill.className = cls || ''; };
function banner(html) { const b = $('#banner'); b.innerHTML = html; b.hidden = !html; }
function goLive(mode) { A.NET.mode = mode; setPill(mode === 'desktop' ? 'Mac app · live' : 'Live data', 'live'); banner(''); A.reload(); }
async function start() {
  try { const r = await A.fetchT('https://api.open-meteo.com/v1/elevation?latitude=28.61&longitude=77.21', 8000); if (r.ok) { goLive('direct'); return; } } catch (e) {}
  A.NET.mode = 'offline'; setPill('Offline view', 'off'); A.seed(['ref_cities', 'ref_rivers', 'ref_rail', 'ref_roads', 'ref_air', 'states', 'nfhs', 'hospital', 'school', 'phc']); A.reload();
  const use = window.claude && window.claude.use; const wait = p => Promise.race([p.catch(() => null), new Promise(r => setTimeout(() => r(null), 9000))]);
  const desk = use ? await wait(window.claude.use('desktop')) : null; const dl = use ? await wait(window.claude.use('downloads')) : null;
  if (dl) A.setDL(dl);
  if (desk && desk.fs && desk.childProcess) {
    A.NET.desk = desk;
    const st = await desk.permissions.state('full-access').catch(() => 'unavailable');
    if (st === 'granted') { try { A.NET.tmp = await desk.os.tmpdir(); goLive('desktop'); return; } catch (e) {} }
    banner(`<h2>Turn on live map data</h2><p>Claude's app windows block outside map servers, so this Mac app downloads map tiles and data with your Mac's built-in download tool (curl), into temporary files it deletes straight away. Claude will ask you once to allow it.</p><div class="btns"><button class="btn" id="allowLive">Allow live map data</button></div><p class="note" id="allowNote"></p>`);
    $('#allowLive').onclick = async () => { try { const r = await desk.permissions.request(['full-access']); if (r['full-access'] === 'granted') { A.NET.tmp = await desk.os.tmpdir(); goLive('desktop'); } else $('#allowNote').textContent = 'Live data stays off. The government district data still works.'; } catch (e) { $('#allowNote').textContent = 'Claude did not allow it here. The website version works in any browser.'; } };
    return;
  }
  banner(`<h2>Live maps don't load in this view</h2><p>Satellite images, terrain and live layers are blocked here (Claude pages block outside map servers). Everything ready-made still works: cities, roads, railways, rivers, airports, district data for all of India, and hospitals, colleges and stations for India plus schools, PHCs, toilets, anganwadis and bus stops for Uttar Pradesh. Look for the <b>Ready</b> tag in Layers.</p><p>For the full 3D map, use the website version, or open this page in the Claude desktop app on your Mac and install it as an app.</p><div class="btns"><button class="btn alt" id="hideB">Use the ready-made data here</button></div>`);
  $('#hideB').onclick = () => banner('');
}
start();
}
