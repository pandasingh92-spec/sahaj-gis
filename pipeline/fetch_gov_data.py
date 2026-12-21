"""Download, clean and store the Government of India data that Sahaj GIS shows.

Run from the repository root:
    pip install -r pipeline/requirements.txt
    python pipeline/fetch_gov_data.py

What it does
1. NFHS-5 district factsheets (MoHFW / IIPS, 2019-21) joined to Census 2011 district shapes.
2. District (2023) and state boundaries with LGD codes.
3. Snapshots of point layers from live government map services (India-WRIS, Esri India Living Atlas),
   so the app can measure distances to them and still works when a service is down.
4. Optional: data.gov.in resources, when a free API key is set in the DATA_GOV_IN_KEY environment variable.
5. Writes data/catalog.json with the source, licence note and download date of every file.

Shapes are simplified with mapshaper (npx mapshaper), so Node.js must be installed.
"""
import datetime as dt
import json
import os
import subprocess
import sys
import time
from pathlib import Path

import pandas as pd
import requests

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data'
RAW = ROOT / 'pipeline' / 'raw'
DATA.mkdir(exist_ok=True)
RAW.mkdir(exist_ok=True)
UA = {'User-Agent': 'SahajGIS-data-pipeline/0.2 (open research map of India)'}
TODAY = dt.date.today().isoformat()
catalog = json.loads((DATA / 'catalog.json').read_text()) if (DATA / 'catalog.json').exists() else {}


def get(url, path=None, **kw):
    for attempt in range(4):
        try:
            r = requests.get(url, headers=UA, timeout=180, **kw)
            r.raise_for_status()
            if path:
                Path(path).write_bytes(r.content)
            return r
        except Exception as e:  # network hiccups on government servers are common
            print('  retry', attempt + 1, url, e)
            time.sleep(5 * (attempt + 1))
    raise RuntimeError('could not download ' + url)


def simplify(src, dst, pct, fields=None, rename=None):
    cmd = ['npx', '--yes', 'mapshaper@0.6', str(src), '-simplify', f'{pct}%', 'keep-shapes']
    if fields:
        cmd += ['-filter-fields', ','.join(fields)]
    if rename:
        cmd += ['-rename-fields', ','.join(f'{b}={a}' for a, b in rename.items())]
    cmd += ['-o', 'precision=0.0001', 'format=geojson', str(dst)]
    subprocess.run(cmd, check=True)


def note(key, **meta):
    catalog[key] = dict(meta, downloaded=TODAY)


# 1-2. Boundaries and NFHS-5 ------------------------------------------------------------
def boundaries_and_nfhs():
    base = 'https://raw.githubusercontent.com/datta07/INDIAN-SHAPEFILES/master/INDIA/'
    get(base + 'INDIA_DISTRICTS.geojson', RAW / 'districts.geojson')
    get(base + 'INDIA_STATES.geojson', RAW / 'states.geojson')
    simplify(RAW / 'districts.geojson', DATA / 'districts_2023.geojson', 3, ['district', 'state', 'dist_code'])
    simplify(RAW / 'states.geojson', DATA / 'states.geojson', 5, ['STNAME_SH', 'State_LGD'], {'STNAME_SH': 'name', 'State_LGD': 'lgd'})
    note('districts_2023.geojson', title='District boundaries (2023)', source='datta07/INDIAN-SHAPEFILES (LGD codes)', licence='MIT (repository)')
    note('states.geojson', title='State and UT boundaries', source='datta07/INDIAN-SHAPEFILES (LGD codes)', licence='MIT (repository)')

    nb = 'https://raw.githubusercontent.com/SaiSiddhardhaKalla/NFHS/main/'
    get(nb + 'India.csv', RAW / 'nfhs_india.csv')
    get(nb + 'Districts.geojson', RAW / 'nfhs_districts.geojson')
    simplify(RAW / 'nfhs_districts.geojson', RAW / 'nfhs_s.geojson', 4)
    subprocess.run([sys.executable, str(ROOT / 'pipeline' / 'build_nfhs.py'), str(RAW / 'nfhs_india.csv'), str(RAW / 'nfhs_s.geojson'), str(DATA / 'nfhs5_districts.geojson')], check=True)
    note('nfhs5_districts.geojson', title='NFHS-5 district indicators (2019-21)', source='MoHFW / IIPS district factsheets, compiled by SaiSiddhardhaKalla/NFHS', licence='Government data; check rchiips.org terms')


# 3. Point layers from live government services ------------------------------------------
ARCGIS_POINTS = {
    # file name: (service URL, title, publisher)
    'gov_hospitals.geojson': ('https://livingatlas.esri.in/server/rest/services/LivingAtlas/IND_Hospital_Directory/MapServer', 'Hospital directory (National Health Portal)', 'MoHFW, via Esri India Living Atlas'),
    'gov_police.geojson': ('https://livingatlas.esri.in/server/rest/services/Police_Station_Location/MapServer', 'Police stations', 'Esri India Living Atlas'),
    'gov_reservoirs.geojson': ('https://arc.indiawris.gov.in/server/rest/services/NWIC/Reservoir_Points/MapServer', 'Reservoirs', 'CWC / India-WRIS'),
    'gov_gw_wells.geojson': ('https://arc.indiawris.gov.in/server/rest/services/NWIC/GroundwaterLevel_Stations/MapServer', 'Groundwater monitoring wells', 'CGWB / India-WRIS'),
}


def arcgis_points():
    for name, (url, title, pub) in ARCGIS_POINTS.items():
        try:
            info = get(url + '?f=json').json()
            lid = next((l['id'] for l in info.get('layers', []) if not l.get('subLayerIds')), 0)
            feats, offset = [], 0
            while True:
                q = get(f'{url}/{lid}/query', params={'where': '1=1', 'outFields': '*', 'outSR': 4326, 'f': 'geojson', 'resultOffset': offset, 'resultRecordCount': 2000}).json()
                batch = q.get('features', [])
                feats += batch
                if len(batch) < 2000 or not q.get('exceededTransferLimit', len(batch) == 2000):
                    break
                offset += len(batch)
            (DATA / name).write_text(json.dumps({'type': 'FeatureCollection', 'features': feats}, separators=(',', ':')))
            note(name, title=title, source=pub, service=url, records=len(feats), licence='Publisher terms; Government of India open data')
            print('  ', name, len(feats))
        except Exception as e:
            print('  skipped', name, e)


# 4. data.gov.in (needs a free API key) ---------------------------------------------------
DATAGOVIN = json.loads((ROOT / 'pipeline' / 'datagovin.json').read_text())


def datagovin():
    key = os.environ.get('DATA_GOV_IN_KEY')
    if not key:
        print('  DATA_GOV_IN_KEY not set: skipping data.gov.in resources')
        return
    for item in DATAGOVIN:
        rows, offset = [], 0
        while True:
            j = get(f"https://api.data.gov.in/resource/{item['resource_id']}", params={'api-key': key, 'format': 'json', 'limit': 1000, 'offset': offset}).json()
            rec = j.get('records', [])
            rows += rec
            if len(rec) < 1000:
                break
            offset += 1000
        df = pd.DataFrame(rows)
        out = DATA / item['file']
        lat, lon = item.get('lat'), item.get('lon')
        if lat and lon and lat in df and lon in df:
            df[lat] = pd.to_numeric(df[lat], errors='coerce'); df[lon] = pd.to_numeric(df[lon], errors='coerce')
            df = df.dropna(subset=[lat, lon])
            df = df[(df[lat].between(6, 38)) & (df[lon].between(68, 98))]
            feats = [{'type': 'Feature', 'geometry': {'type': 'Point', 'coordinates': [r[lon], r[lat]]}, 'properties': {k: v for k, v in r.items() if k not in (lat, lon)}} for r in df.to_dict('records')]
            out.write_text(json.dumps({'type': 'FeatureCollection', 'features': feats}, separators=(',', ':'), default=str))
        else:
            df.to_csv(out, index=False)
        note(item['file'], title=item['title'], source='data.gov.in, ' + item['publisher'], records=len(df), licence='Government Open Data Licence - India')


if __name__ == '__main__':
    steps = sys.argv[1:] or ['boundaries', 'arcgis', 'datagovin']
    if 'boundaries' in steps:
        print('Boundaries and NFHS-5'); boundaries_and_nfhs()
    if 'arcgis' in steps:
        print('Government map service snapshots'); arcgis_points()
    if 'datagovin' in steps:
        print('data.gov.in'); datagovin()
    (DATA / 'catalog.json').write_text(json.dumps(catalog, indent=1, ensure_ascii=False))
    print('Done. Catalog has', len(catalog), 'files.')
