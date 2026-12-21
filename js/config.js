// Sahaj GIS layer catalogue. Each entry says where the data comes from, who publishes it and how it loads.
// kinds: 'osm' (OpenStreetMap via Overpass, loads for the area on screen), 'arcgis' (live Government of India map service),
// 'raster' (tile service), 'bundled' (downloaded, cleaned and stored in this repository's data folder).
window.SAHAJ_CFG = (() => {
  const WRIS = 'https://arc.indiawris.gov.in/server/rest/services/NWIC/';
  const LA = 'https://livingatlas.esri.in/server/rest/services/';
  const MOJS = 'India-WRIS, Ministry of Jal Shakti (CWC / NRSC)';
  const LAS = 'Esri India Living Atlas, republishing Government of India data';

  // Themes the layer list is sorted into. Every layer also carries a source type: gov, osm or sat (satellite and models).
  const GROUPS = [
    ['social', 'People & social services'],
    ['roads', 'Roads & transport'],
    ['infra', 'Infrastructure & energy'],
    ['water', 'Rivers, water & flooding'],
    ['land', 'Land, green & soil'],
    ['hazard', 'Hazards & climate'],
    ['admin', 'Boundaries & administration']
  ];
  const THEME = {
    toilet_acc: 'social', toilet: 'social', school: 'social', college: 'social', hospital: 'social', phc: 'social', anganwadi: 'social', water: 'social', govt: 'social', slum: 'social',
    bus: 'roads', rail: 'roads', station: 'roads', metro: 'roads', pipeline: 'infra', power: 'infra', park: 'land', forest: 'land', tree: 'land', river: 'water', stream: 'water', waterbody: 'water',
    wris_flood: 'water', wris_waterbody: 'water', wris_reservoir: 'water', wris_gw: 'water', wris_gwr: 'water', wris_drought: 'hazard', wris_wetland: 'water', wris_tree: 'land', wris_lulc: 'land', wris_quake: 'hazard', wris_glacial: 'hazard', wris_tribal: 'admin',
    la_seismic: 'hazard', la_imd: 'hazard', la_hgj: 'social', la_school: 'social', la_hosp: 'social', la_police: 'social', la_smart: 'admin', la_basin: 'water', la_agro: 'land', la_ramsar: 'water', la_power: 'infra', la_rural: 'social',
    la_toll: 'roads', la_fuel: 'roads', la_rto: 'roads', la_ilr: 'water', la_mines: 'infra', la_cement: 'infra', la_solar: 'infra', la_wind: 'infra',
    landcover: 'land', soil: 'land', gsw: 'water', gswchange: 'water', nfhs: 'social', districts: 'admin', states: 'admin'
  };
  const OSM = [
    ['toilet_acc', 'ppl', 'Accessible toilets', '#0f766e', 'pt', 12, 'nwr["amenity"="toilets"]["wheelchair"~"yes|designated|limited"]', 'Thin'],
    ['toilet', 'ppl', 'Public toilets (all)', '#14b8a6', 'pt', 12, 'nwr["amenity"="toilets"]', 'Patchy'],
    ['school', 'ppl', 'Schools', '#2563eb', 'pt', 12, 'nwr["amenity"="school"]', 'Patchy'],
    ['college', 'ppl', 'Colleges & universities', '#7c3aed', 'pt', 11, 'nwr["amenity"~"^(college|university)$"]', 'Fair'],
    ['hospital', 'ppl', 'Hospitals', '#dc2626', 'pt', 11, 'nwr["amenity"="hospital"]', 'Fair'],
    ['phc', 'ppl', 'Health centres, PHCs & clinics', '#f97316', 'pt', 12, 'nwr["amenity"~"^(clinic|doctors)$"];nwr["healthcare"~"^(centre|clinic)$"]', 'Patchy'],
    ['anganwadi', 'ppl', 'Anganwadis & childcare', '#db2777', 'pt', 13, 'nwr["amenity"~"^(kindergarten|childcare)$"];nwr["name"~"anganwadi|आंगनवाड़ी|आंगनबाड़ी",i]', 'Thin'],
    ['water', 'ppl', 'Drinking water points', '#0284c7', 'pt', 13, 'nwr["amenity"="drinking_water"];nwr["man_made"="water_tap"];nwr["man_made"="water_well"]', 'Thin'],
    ['govt', 'ppl', 'Govt offices, post offices, banks & police', '#475569', 'pt', 12, 'nwr["office"="government"];nwr["amenity"~"^(post_office|bank|townhall|courthouse|police)$"]', 'Fair'],
    ['slum', 'ppl', 'Mapped slums & informal settlements', '#a16207', 'area', 12, 'nwr["residential"~"slum|informal"];nwr["informal"="yes"];nwr["landuse"="residential"]["name"~"slum|jhuggi|झुग्गी",i];nwr["place"]["name"~"slum|jhuggi|झुग्गी",i]', 'Very thin'],
    ['bus', 'trn', 'Bus stops & bus stations', '#16a34a', 'pt', 13, 'nwr["highway"="bus_stop"];nwr["amenity"="bus_station"]', 'Patchy'],
    ['station', 'trn', 'Railway stations', '#18181b', 'pt', 10, 'nwr["railway"~"^(station|halt)$"]["station"!~"subway|light_rail|monorail"]', 'Good'],
    ['metro', 'trn', 'Metro & light rail', '#c026d3', 'mix', 10, 'way["railway"~"^(subway|light_rail|monorail)$"];nwr["station"~"^(subway|light_rail|monorail)$"]', 'Good'],
    ['pipeline', 'inf', 'Pipelines (water, gas, oil)', '#b45309', 'line', 8, 'way["man_made"="pipeline"]', 'Thin'],
    ['power', 'inf', 'Power lines', '#ca8a04', 'line', 9, 'way["power"~"^(line|minor_line)$"]', 'Fair'],
    ['park', 'grn', 'Parks & gardens', '#22c55e', 'area', 12, 'nwr["leisure"~"^(park|garden)$"]', 'Fair'],
    ['forest', 'grn', 'Forests & woods (OSM)', '#166534', 'area', 10, 'nwr["landuse"="forest"];nwr["natural"="wood"]', 'Fair'],
    ['tree', 'grn', 'Mapped trees', '#4d7c0f', 'pt', 15, 'node["natural"="tree"]', 'Thin'],
    ['river', 'wat', 'Rivers & canals', '#1d4ed8', 'line', 9, 'way["waterway"~"^(river|canal)$"]', 'Good'],
    ['stream', 'wat', 'Streams & drains (nalas)', '#60a5fa', 'line', 13, 'way["waterway"~"^(stream|drain|ditch)$"]', 'Patchy'],
    ['waterbody', 'wat', 'Lakes, ponds & river beds', '#3b82f6', 'area', 11, 'nwr["natural"="water"]', 'Fair']
  ].map(([id, g, name, col, geom, minz, q, cov]) => ({ id, g, name, col, geom, minz, q, cov, kind: 'osm', src: 'OpenStreetMap contributors (ODbL), via Overpass API' }));
  // Layers with a ready-made copy in data/ref (built by pipeline/build_reference.py): shown at once, at every zoom.
  const READY = { hospital: 'India', college: 'India', station: 'India', school: 'Uttar Pradesh', phc: 'Uttar Pradesh', toilet: 'Uttar Pradesh', toilet_acc: 'Uttar Pradesh', anganwadi: 'Uttar Pradesh', water: 'Uttar Pradesh', govt: 'Uttar Pradesh', bus: 'Uttar Pradesh' };
  for (const l of OSM) if (READY[l.id]) { l.ref = 'data/ref/osm_' + l.id + '.geojson'; l.scope = READY[l.id]; }

  // Live Government of India map services (ArcGIS REST). They draw as images; click the map to read the records under the cursor.
  const LIVE = [
    ['wris_flood', WRIS + 'Flood/MapServer', 'Flood-affected and flood-prone areas', MOJS, 'Flood layers compiled by India-WRIS from CWC and NRSC flood mapping.'],
    ['wris_waterbody', WRIS + 'District_Waterbody_Atlas_2024_v1/MapServer', 'Water bodies atlas 2024 (ponds, tanks, lakes)', MOJS, 'District water body atlas mapped from satellite images, 2024 version.'],
    ['wris_reservoir', WRIS + 'Reservoir_Points/MapServer', 'Reservoirs and dams', MOJS, 'Reservoirs monitored by CWC. Click one for its details.'],
    ['wris_gw', WRIS + 'GroundwaterLevel_Stations/MapServer', 'Groundwater level monitoring wells', MOJS + ' / CGWB', 'Wells where the Central Ground Water Board measures water levels.'],
    ['wris_gwr', WRIS + 'GWR2020_CGWB/MapServer', 'Groundwater stress by block (2020)', 'CGWB, via India-WRIS', 'Blocks marked safe, semi-critical, critical or over-exploited for groundwater.'],
    ['wris_drought', WRIS + 'Drought_Block/MapServer', 'Drought-prone blocks', MOJS, 'Blocks classed by drought proneness.'],
    ['wris_wetland', WRIS + 'SAC_Wetlands/MapServer', 'Wetlands (ISRO SAC atlas)', 'ISRO Space Applications Centre, via India-WRIS', 'National wetland atlas mapped from satellite images.'],
    ['wris_tree', WRIS + 'TreeCover/MapServer', 'Tree cover', MOJS, 'Tree cover layer published on India-WRIS.'],
    ['wris_lulc', WRIS + 'LULC_2005_2018/MapServer', 'Land use / land cover 2005 to 2018 (NRSC)', 'NRSC (ISRO), via India-WRIS', 'Decadal land use maps from ISRO: farmland, forest, built-up, water and more.'],
    ['wris_quake', WRIS + 'Earthquake/MapServer', 'Earthquakes recorded', MOJS, 'Past earthquake epicentres.'],
    ['wris_glacial', WRIS + 'Glacial_Lakes/MapServer', 'Glacial lakes (Himalaya)', MOJS, 'Glacial lakes that can burst and flood valleys below.'],
    ['wris_tribal', WRIS + 'Tribal_Sub_Plan_Area_MoRD/MapServer', 'Tribal Sub-Plan areas', 'Ministry of Rural Development, via India-WRIS', 'Areas notified under the Tribal Sub-Plan.'],
    ['la_seismic', LA + 'Seismic_Zones/MapServer', 'Earthquake zones (II to V)', LAS + ' (BIS seismic zoning)', 'Seismic hazard zones used in building codes.'],
    ['la_imd', LA + 'India/IMD_Hazard_Atlas/MapServer', 'Climate hazard atlas (IMD)', LAS + ' (India Meteorological Department)', 'Districts exposed to heat waves, cold waves, floods, droughts, cyclones and lightning.'],
    ['la_hgj', LA + 'India/Har_Ghar_Jal_FHTC_Coverage_2021_23/MapServer', 'Tap water to homes, Har Ghar Jal (2021-23)', LAS + ' (Jal Jeevan Mission)', 'Share of rural homes with a functional tap connection, by district.'],
    ['la_school', LA + 'Schools_level_category_primary_AWC/MapServer', 'Schools and anganwadis (government list)', LAS + ' (school and anganwadi records)', 'Schools by level and anganwadi centres. Zoom in to see points.'],
    ['la_hosp', LA + 'LivingAtlas/IND_Hospital_Directory/MapServer', 'Hospital directory (National Health Portal)', LAS + ' (MoHFW National Health Portal)', 'Government and private health facilities with type and address.'],
    ['la_police', LA + 'Police_Station_Location/MapServer', 'Police stations', LAS, 'Police station locations.'],
    ['la_smart', LA + 'India/IN_SmartCity_Bnd/MapServer', 'Smart Cities Mission areas', LAS + ' (MoHUA)', 'The 100 Smart Cities and their area-based development zones.'],
    ['la_basin', LA + 'India_River_Basin/MapServer', 'River basins', LAS + ' (CWC basins)', 'Major river basins of India.'],
    ['la_agro', LA + 'MapAgro_Climatic_Regions/MapServer', 'Agro-climatic regions', LAS + ' (Planning Commission zones)', 'The 15 agro-climatic regions used in farm planning.'],
    ['la_ramsar', LA + 'India/RAMSAR_Wetland_Sites_Area/MapServer', 'Ramsar wetlands', LAS + ' (MoEFCC)', 'Wetlands of international importance.'],
    ['la_power', LA + 'India/Power_Plants/MapServer', 'Power plants', LAS + ' (CEA)', 'Thermal, hydro and nuclear power plants.'],
    ['la_rural', LA + 'India/DT_Rural_Population_2021_23/MapServer', 'Rural population by district (2021-23)', LAS, 'Rural population estimates by district.'],
    ['la_toll', LA + 'India_Toll/MapServer', 'Toll plazas on national highways', LAS + ' (NHAI)', 'Toll plazas with names and locations.'],
    ['la_fuel', LA + 'Oil_Industry_Fuel_Infrastructure_Retail_Outlets/MapServer', 'Fuel retail outlets', LAS + ' (oil companies, MoPNG)', 'Petrol pumps and fuel infrastructure.'],
    ['la_rto', LA + 'RTO_Location_India/MapServer', 'RTO offices', LAS + ' (MoRTH)', 'Regional transport offices.'],
    ['la_ilr', LA + 'Inter_basin_Transfer_Link/MapServer', 'River interlinking links (proposed)', LAS + ' (National Water Development Agency)', 'Planned inter-basin water transfer links.'],
    ['la_mines', LA + 'Mines/MapServer', 'Mines', LAS + ' (Ministry of Mines / IBM)', 'Mine locations.'],
    ['la_cement', LA + 'Cement_Plants_in_India_2024/MapServer', 'Cement plants (2024)', LAS, 'Cement plant locations.'],
    ['la_solar', LA + 'India/Solar_Power_Project_India/MapServer', 'Solar power projects', LAS + ' (MNRE)', 'Solar parks and projects.'],
    ['la_wind', LA + 'India/Wind_Turbine_Location/MapServer', 'Wind turbines', LAS + ' (MNRE)', 'Wind turbine locations.']
  ].map(([id, url, name, src, info]) => ({ id, g: 'govlive', name, url, src, info, kind: 'arcgis', cov: 'Live from the publisher' }));

  const VT = [
    { id: 'vt_exp', name: 'Expressways', col: '#f43f5e', w: [5, 1.6, 12, 5], f: ['==', ['get', 'class'], 'motorway'], info: 'Access-controlled expressways such as the Yamuna, Purvanchal and Mumbai-Pune expressways.' },
    { id: 'vt_nh', name: 'National highways', col: '#fb923c', w: [5, 1.2, 12, 4], f: ['==', ['get', 'class'], 'trunk'], info: 'National highways and other trunk roads. Turn on "Highway numbers" to read NH codes.' },
    { id: 'vt_sh', name: 'State highways & main roads', col: '#facc15', w: [6, .8, 12, 3], f: ['==', ['get', 'class'], 'primary'], info: 'State highways and other main roads.' },
    { id: 'vt_mdr', name: 'District roads', col: '#a3e635', w: [8, .6, 14, 2.5], f: ['==', ['get', 'class'], 'secondary'], info: 'Major district roads and other secondary roads.', minz: 7 },
    { id: 'vt_local', name: 'Local streets', col: '#cbd5e1', w: [11, .4, 16, 2], f: ['in', ['get', 'class'], ['literal', ['tertiary', 'minor']]], info: 'Smaller roads and streets. Shown from city zoom.', minz: 11 },
    { id: 'vt_rail', name: 'Railway lines', col: '#e2e8f0', w: [5, .8, 12, 2.5], f: ['==', ['get', 'class'], 'rail'], dash: [3, 2], info: 'Indian Railways tracks at every zoom.' },
    { id: 'vt_ref', name: 'Highway numbers (NH, SH)', col: '#fb923c', lbl: true, info: 'Road numbers such as NH 48 and SH 22 written along the road.' },
    { id: 'vt_air', name: 'Airports', col: '#38bdf8', pt: true, info: 'Airports and airstrips.' }
  ].map(l => Object.assign({ g: 'roads', kind: 'vt', src: 'OpenStreetMap contributors via OpenFreeMap vector tiles', cov: 'Good' }, l));

  const RASTERS = [
    { id: 'landcover', g: 'grn', name: 'Land cover 10 m (ESA WorldCover 2021)', kind: 'raster', tiles: ['https://services.terrascope.be/wms/v2?service=WMS&request=GetMap&version=1.3.0&layers=WORLDCOVER_2021_MAP&styles=&format=image/png&transparent=true&crs=EPSG:3857&width=512&height=512&bbox={bbox-epsg-3857}'], size: 512, op: .7, src: 'ESA WorldCover (CC BY 4.0)', info: 'What covers every 10 m square: trees dark green, crops pink, built-up red, water blue.', leg: [['Trees', '#006400'], ['Shrubs', '#ffbb22'], ['Grass', '#ffff4c'], ['Crops', '#f096ff'], ['Built-up', '#fa0000'], ['Bare', '#b4b4b4'], ['Water', '#0064c8'], ['Wetland', '#0096a0'], ['Mangroves', '#00cf75']] },
    { id: 'soil', g: 'grn', name: 'Soil type (SoilGrids, 250 m)', kind: 'raster', tiles: ['https://maps.isric.org/mapserv?map=/map/wrb.map&service=WMS&request=GetMap&version=1.3.0&layers=MostProbable&styles=&format=image/png&transparent=true&crs=EPSG:3857&width=512&height=512&bbox={bbox-epsg-3857}'], size: 512, op: .6, src: 'ISRIC SoilGrids (CC BY 4.0)', info: 'Most likely soil group, from a global model. Click "What\'s here?" for its name in plain words.' },
    { id: 'gsw', g: 'wat', name: 'How often it was water (1984-2021)', kind: 'raster', tiles: ['https://storage.googleapis.com/global-surface-water/tiles2021/occurrence/{z}/{x}/{y}.png'], maxz: 13, op: .85, src: 'EC JRC / Google Global Surface Water', info: 'Pink: under water only sometimes (floods, shifting channels). Blue: almost always water.', leg: [['Sometimes', '#ffbbbb'], ['Often', '#8a6cf0'], ['Always', '#0000ff']] },
    { id: 'gswchange', g: 'wat', name: 'Water gained or lost since the 1980s', kind: 'raster', tiles: ['https://storage.googleapis.com/global-surface-water/tiles2021/change/{z}/{x}/{y}.png'], maxz: 13, op: .85, src: 'EC JRC / Google Global Surface Water', info: 'Green: more water now (new reservoirs, a river that moved in). Red: less water now.', leg: [['Less water', '#ff0000'], ['No change', '#000000'], ['More water', '#00ff00']] }
  ];

  const BUNDLED = [
    { id: 'nfhs', g: 'gov', name: 'NFHS-5 district health & living (2019-21)', kind: 'nfhs', file: 'data/nfhs5_districts.geojson', meta: 'data/nfhs5_districts.meta.json', src: 'National Family Health Survey 5, MoHFW / IIPS. District factsheets, compiled by SaiSiddhardhaKalla/NFHS; Census 2011 district shapes', info: 'Pick an indicator below the layer list. Districts are coloured from worst (dark red) to best (dark teal). Click a district for its full card with the change since NFHS-4 (2015-16).' },
    { id: 'districts', g: 'gov', name: 'District boundaries (2023)', kind: 'outline', file: 'data/districts_2023.geojson', col: '#7c2d12', w: .8, src: 'District shapes with LGD codes, compiled by datta07/INDIAN-SHAPEFILES', info: 'The 820 districts as of 2023, including districts created after the Census.' },
    { id: 'states', g: 'gov', name: 'State and UT boundaries', kind: 'outline', file: 'data/states.geojson', col: '#111827', w: 1.6, src: 'State shapes with LGD codes, compiled by datta07/INDIAN-SHAPEFILES', info: 'States and Union Territories, following the Survey of India depiction.' }
  ];

  // Ready-made India reference layers, stored in this repository, that work even offline.
  const REF = [
    { id: 'ref_cities', t: 'admin', name: 'Cities and state capitals', kind: 'refgeo', file: 'data/ref/india_cities.geojson', col: '#f8fafc', pt: true, src: 'Natural Earth (public domain)', info: 'Over 200 Indian cities and capitals, sized by population.' },
    { id: 'ref_roads', t: 'roads', name: 'Main road network (all India, simplified)', kind: 'refgeo', file: 'data/ref/india_roads.geojson', col: '#fb923c', w: 1.4, src: 'Natural Earth (public domain)', info: 'A light, all-India sketch of the main roads. For detail use the Expressways and National highways layers.' },
    { id: 'ref_rail', t: 'roads', name: 'Railway network (all India, simplified)', kind: 'refgeo', file: 'data/ref/india_rail.geojson', col: '#cbd5e1', w: 1, dash: [2, 1.5], src: 'Natural Earth (public domain)', info: 'A light, all-India sketch of the railway network.' },
    { id: 'ref_rivers', t: 'water', name: 'Major rivers (all India)', kind: 'refgeo', file: 'data/ref/india_rivers.geojson', col: '#38bdf8', w: 1.6, src: 'Natural Earth (public domain)', info: 'The main rivers of India.' },
    { id: 'ref_air', t: 'roads', name: 'Major airports (all India)', kind: 'refgeo', file: 'data/ref/india_airports.geojson', col: '#7dd3fc', pt: true, src: 'Natural Earth (public domain)', info: 'Major airports with their codes.' },
    { id: 'gov_hosp_pts', t: 'social', name: 'Government hospital directory (ready-made)', kind: 'refpt', file: 'data/gov_hospitals.geojson', col: '#ef4444', src: 'MoHFW National Health Portal, via Esri India Living Atlas', info: 'A downloaded copy of the hospital directory, so every hospital shows as a point you can click and measure distances to.' },
    { id: 'gov_police_pts', t: 'social', name: 'Police stations (ready-made)', kind: 'refpt', file: 'data/gov_police.geojson', col: '#64748b', src: 'Esri India Living Atlas', info: 'A downloaded copy of police station locations.' },
    { id: 'gov_res_pts', t: 'water', name: 'Reservoirs (ready-made)', kind: 'refpt', file: 'data/gov_reservoirs.geojson', col: '#0ea5e9', src: 'CWC, via India-WRIS', info: 'A downloaded copy of reservoir points.' },
    { id: 'gov_gw_pts', t: 'water', name: 'Groundwater monitoring wells (ready-made)', kind: 'refpt', file: 'data/gov_gw_wells.geojson', col: '#14b8a6', src: 'CGWB, via India-WRIS', info: 'A downloaded copy of groundwater monitoring wells.' }
  ];

  const PLACES = [
    ['Noida', 77.33, 28.57, 13, 55, 0], ['Dharavi, Mumbai', 72.853, 19.041, 15.5, 60, 20], ['Old Delhi', 77.229, 28.651, 15, 60, -20], ['Varanasi ghats', 83.009, 25.307, 14.5, 62, 70],
    ['Lucknow', 80.95, 26.85, 12.5, 45, 0], ['Bengaluru', 77.594, 12.972, 13, 50, 0], ['Kosi river, Bihar', 86.93, 26.15, 10.5, 50, 0], ['Majuli, Brahmaputra', 94.17, 26.95, 10.8, 55, 30],
    ['Yamuna floodplain, Delhi', 77.26, 28.62, 13, 55, 0], ['Kedarnath valley', 79.066, 30.735, 12.5, 72, 200], ['Bulandshahr', 77.85, 28.405, 12.5, 45, 0]
  ];

  // Fill in theme (t) and source type (s) for every layer.
  for (const l of [...OSM, ...LIVE, ...RASTERS, ...BUNDLED, ...VT, ...REF]) {
    l.t = l.t || THEME[l.id] || l.g || 'social';
    l.s = l.kind === 'osm' || l.kind === 'vt' ? 'osm' : l.kind === 'raster' || l.kind === 'refgeo' ? 'sat' : 'gov';
    if (l.kind === 'refgeo') l.s = 'ref';
  }
  for (const l of VT) l.t = 'roads';
  return { GROUPS, OSM, LIVE, RASTERS, BUNDLED, VT, REF, PLACES };
})();
