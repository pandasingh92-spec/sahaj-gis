# Sahaj GIS

A simple, socially inclusive 3D GIS for India, in the spirit of Google Earth but built for social research and urban planning.

Fly over a 3D globe with real terrain and buildings, switch on Government of India data and open map layers, and run simple analyses without coding.

## What it shows

**Government of India data, downloaded and cleaned (in `data/`)**
- NFHS-5 (2019-21) district indicators for 641 districts: toilets, clean cooking fuel, women's literacy, child marriage, stunting, anaemia, insurance and more, with the change since NFHS-4. Colour or raise districts in 3D, rank them within a state, open a district card.
- District boundaries (820 districts, 2023) and state boundaries with LGD codes.
- India's outline in the Survey of India depiction.

**Government of India live map services (loaded from the publisher each time)**
- India-WRIS, Ministry of Jal Shakti: flood areas, water body atlas 2024, reservoirs, groundwater wells and stress, drought-prone blocks, wetlands, tree cover, NRSC land use 2005-2018, earthquakes, glacial lakes, Tribal Sub-Plan areas.
- Esri India Living Atlas (republishing government data): earthquake zones, IMD climate hazard atlas, Har Ghar Jal tap coverage, schools and anganwadis, hospital directory, police stations, Smart City areas, river basins, agro-climatic regions, Ramsar wetlands, power plants, rural population.

**Roads and transport (live map tiles from OpenStreetMap via OpenFreeMap)**
- Expressways, national highways, state highways, district roads, local streets, railway lines, highway numbers (NH, SH) and airports, at every zoom.
- From government services: toll plazas (NHAI), fuel outlets, RTO offices, river interlinking links, mines, cement plants, solar projects and wind turbines.

**Open data (live)**
- OpenStreetMap: schools, health centres, toilets (accessible ones flagged), anganwadis, water points, offices, bus stops, rail, metro, pipelines, power lines, parks, forests, trees, rivers, drains, water bodies.
- ESA WorldCover land cover, ISRIC SoilGrids soil type, JRC surface water history, Open-Meteo wind and GloFAS river flow.

**Tools:** place search, "What's here?" (height, wind, soil, river flow, district figures, government records at that spot), walk radius, measure, flood what-if, and an access check for your own list of slums or sites (GeoJSON, KML or CSV).

## Run it

It is a plain website with no build step. Open `index.html` through any web server, for example:

```
python3 -m http.server 8000
```

then visit http://localhost:8000. Once GitHub Pages is switched on, the same site is online at https://pandasingh92-spec.github.io/sahaj-gis/.

## Refresh the government data

```
pip install -r pipeline/requirements.txt
python pipeline/fetch_gov_data.py
```

The "Refresh government data" GitHub Action runs this on the 1st of every month and commits new files. To include data.gov.in datasets (such as real-time air quality), add a free data.gov.in API key as a repository secret named `DATA_GOV_IN_KEY`, and list resources in `pipeline/datagovin.json`.

## Honest notes

- Live government services are run by their publishers and can be slow or offline.
- OpenStreetMap is drawn by volunteers: a blank area may mean "not mapped", not "not there".
- NFHS-5 district values are survey estimates. Model layers (soil, flood what-if, river flow) are estimates too.
- This is not an official Survey of India map. International boundaries follow the Survey of India depiction; the background map's own country borders are hidden.

## Credits

Government of India (MoHFW/IIPS, Ministry of Jal Shakti, CWC, CGWB, NRSC/ISRO, IMD, MoHUA and others), Esri India Living Atlas, OpenStreetMap contributors, OpenFreeMap, Esri World Imagery, AWS/Mapzen Terrain Tiles, ESA WorldCover, ISRIC SoilGrids, EC JRC Global Surface Water, Open-Meteo, Natural Earth, datta07/INDIAN-SHAPEFILES, SaiSiddhardhaKalla/NFHS, MapLibre GL JS.
