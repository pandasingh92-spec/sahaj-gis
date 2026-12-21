// Sahaj GIS layer catalogue. Each entry says where the data comes from, who publishes it and how it loads.
// kinds: 'osm' (OpenStreetMap via Overpass, loads for the area on screen), 'arcgis' (live Government of India map service),
// 'raster' (tile service), 'bundled' (downloaded, cleaned and stored in this repository's data folder).
window.SAHAJ_CFG = (() => {
  const WRIS = 'https://arc.indiawris.gov.in/server/rest/services/NWIC/';
  const LA = 'https://livingatlas.esri.in/server/rest/services/';
  const MOJS = 'India-WRIS, Ministry of Jal Shakti (CWC / NRSC)';
  const LAS = 'Esri India Living Atlas, republishing Government of India data';

  const GROUPS = [
    ['gov', 'Government of India: social indicators (downloaded)'],
    ['govlive', 'Government of India: live map services'],
    ['ppl', 'People & services (OpenStreetMap, live)'],
    ['trn', 'Transport & connectivity (OpenStreetMap, live)'],
    ['inf', 'Infrastructure & buildings (OpenStreetMap, live)'],
    ['grn', 'Green, land & soil'],
    ['wat', 'Rivers, water & flooding']
  ];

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
    ['rail', 'trn', 'Railway lines', '#3f3f46', 'line', 9, 'way["railway"="rail"]', 'Good'],
    ['station', 'trn', 'Railway stations', '#18181b', 'pt', 10, 'nwr["railway"~"^(station|halt)$"]["station"!~"subway|light_rail|monorail"]', 'Good'],
    ['metro', 'trn', 'Metro & light rail', '#c026d3', 'mix', 10, 'way["railway"~"^(subway|light_rail|monorail)$"];nwr["station"~"^(subway|light_rail|monorail)$"]', 'Good'],
    ['pipeline', 'inf', 'Pipelines (water, gas, oil)', '#b45309', 'line', 10, 'way["man_made"="pipeline"]', 'Thin'],
    ['power', 'inf', 'Power lines', '#ca8a04', 'line', 10, 'way["power"~"^(line|minor_line)$"]', 'Fair'],
    ['park', 'grn', 'Parks & gardens', '#22c55e', 'area', 12, 'nwr["leisure"~"^(park|garden)$"]', 'Fair'],
    ['forest', 'grn', 'Forests & woods (OSM)', '#166534', 'area', 10, 'nwr["landuse"="forest"];nwr["natural"="wood"]', 'Fair'],
    ['tree', 'grn', 'Mapped trees', '#4d7c0f', 'pt', 15, 'node["natural"="tree"]', 'Thin'],
    ['river', 'wat', 'Rivers & canals', '#1d4ed8', 'line', 9, 'way["waterway"~"^(river|canal)$"]', 'Good'],
    ['stream', 'wat', 'Streams & drains (nalas)', '#60a5fa', 'line', 13, 'way["waterway"~"^(stream|drain|ditch)$"]', 'Patchy'],
    ['waterbody', 'wat', 'Lakes, ponds & river beds', '#3b82f6', 'area', 11, 'nwr["natural"="water"]', 'Fair']
  ].map(([id, g, name, col, geom, minz, q, cov]) => ({ id, g, name, col, geom, minz, q, cov, kind: 'osm', src: 'OpenStreetMap contributors (ODbL), via Overpass API' }));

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
    ['la_rural', LA + 'India/DT_Rural_Population_2021_23/MapServer', 'Rural population by district (2021-23)', LAS, 'Rural population estimates by district.']
  ].map(([id, url, name, src, info]) => ({ id, g: 'govlive', name, url, src, info, kind: 'arcgis', cov: 'Live from the publisher' }));

  const RASTERS = [
    { id: 'landcover', g: 'grn', name: 'Land cover 10 m (ESA WorldCover 2021)', kind: 'raster', tiles: ['https://services.terrascope.be/wms/v2?service=WMS&request=GetMap&version=1.3.0&layers=WORLDCOVER_2021_MAP&styles=&format=image/png&transparent=true&crs=EPSG:3857&width=512&height=512&bbox={bbox-epsg-3857}'], size: 512, op: .7, src: 'ESA WorldCover (CC BY 4.0)', info: 'What covers every 10 m square: trees dark green, crops pink, built-up red, water blue.', leg: [['Trees', '#006400'], ['Shrubs', '#ffbb22'], ['Grass', '#ffff4c'], ['Crops', '#f096ff'], ['Built-up', '#fa0000'], ['Bare', '#b4b4b4'], ['Water', '#0064c8'], ['Wetland', '#0096a0'], ['Mangroves', '#00cf75']] },
    { id: 'soil', g: 'grn', name: 'Soil type (SoilGrids, 250 m)', kind: 'raster', tiles: ['https://maps.isric.org/mapserv?map=/map/wrb.map&service=WMS&request=GetMap&version=1.3.0&layers=MostProbable&styles=&format=image/png&transparent=true&crs=EPSG:3857&width=512&height=512&bbox={bbox-epsg-3857}'], size: 512, op: .6, src: 'ISRIC SoilGrids (CC BY 4.0)', info: 'Most likely soil group, from a global model. Click "What\'s here?" for its name in plain words.' },
    { id: 'gsw', g: 'wat', name: 'How often it was water (1984-2021)', kind: 'raster', tiles: ['https://storage.googleapis.com/global-surface-water/tiles2021/occurrence/{z}/{x}/{y}.png'], maxz: 13, op: .85, src: 'EC JRC / Google Global Surface Water', info: 'Pink: under water only sometimes (floods, shifting channels). Blue: almost always water.', leg: [['Sometimes', '#ffbbbb'], ['Often', '#8a6cf0'], ['Always', '#0000ff']] },
    { id: 'gswchange', g: 'wat', name: 'Water gained or lost since the 1980s', kind: 'raster', tiles: ['https://storage.googleapis.com/global-surface-water/tiles2021/change/{z}/{x}/{y}.png'], maxz: 13, op: .85, src: 'EC JRC / Google Global Surface Water', info: 'Green: more water now (new reservoirs, a river that moved in). Red: less water now.', leg: [['Less water', '#ff0000'], ['No change', '#000000'], ['More water', '#00ff00']] }
  ];

  const BUNDLED = [
    { id: 'nfhs', g: 'gov', name: 'District health, gender and living conditions (NFHS-5, 2019-21)', kind: 'nfhs', file: 'data/nfhs5_districts.geojson', meta: 'data/nfhs5_districts.meta.json', src: 'National Family Health Survey 5, MoHFW / IIPS. District factsheets, compiled by SaiSiddhardhaKalla/NFHS; Census 2011 district shapes', info: 'Pick an indicator below the layer list. Districts are coloured from worst (dark red) to best (dark teal). Click a district for its full card with the change since NFHS-4 (2015-16).' },
    { id: 'districts', g: 'gov', name: 'District boundaries (2023)', kind: 'outline', file: 'data/districts_2023.geojson', col: '#7c2d12', w: .8, src: 'District shapes with LGD codes, compiled by datta07/INDIAN-SHAPEFILES', info: 'The 820 districts as of 2023, including districts created after the Census.' },
    { id: 'states', g: 'gov', name: 'State and UT boundaries', kind: 'outline', file: 'data/states.geojson', col: '#111827', w: 1.6, src: 'State shapes with LGD codes, compiled by datta07/INDIAN-SHAPEFILES', info: 'States and Union Territories, following the Survey of India depiction.' }
  ];

  const PLACES = [
    ['Noida', 77.33, 28.57, 13, 55, 0], ['Dharavi, Mumbai', 72.853, 19.041, 15.5, 60, 20], ['Old Delhi', 77.229, 28.651, 15, 60, -20], ['Varanasi ghats', 83.009, 25.307, 14.5, 62, 70],
    ['Lucknow', 80.95, 26.85, 12.5, 45, 0], ['Bengaluru', 77.594, 12.972, 13, 50, 0], ['Kosi river, Bihar', 86.93, 26.15, 10.5, 50, 0], ['Majuli, Brahmaputra', 94.17, 26.95, 10.8, 55, 30],
    ['Yamuna floodplain, Delhi', 77.26, 28.62, 13, 55, 0], ['Kedarnath valley', 79.066, 30.735, 12.5, 72, 200], ['Bulandshahr', 77.85, 28.405, 12.5, 45, 0]
  ];

  return { GROUPS, OSM, LIVE, RASTERS, BUNDLED, PLACES };
})();
