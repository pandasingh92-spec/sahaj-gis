"""Build ready-made reference layers from OpenStreetMap, so the map shows places at once without waiting
for live queries: India-wide for big facilities, Uttar Pradesh for everyday services.

Run from the repository root:  python pipeline/build_reference.py
Writes data/ref/osm_<layer>.geojson (points with a short name and OSM id) and data/ref/index.json.
"""
import datetime as dt
import json
import time
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'data' / 'ref'
OUT.mkdir(parents=True, exist_ok=True)
EPS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter']
UA = {'User-Agent': 'SahajGIS-reference-builder/0.3 (open research map of India)'}
AREAS = {'India': 'area["ISO3166-1"="IN"][admin_level=2]->.a;', 'Uttar Pradesh': 'area["ISO3166-2"="IN-UP"][admin_level=4]->.a;'}
KEEP = ['operator', 'operator:type', 'wheelchair', 'healthcare', 'isced:level', 'ref', 'amenity', 'office', 'railway', 'station', 'addr:district', 'name:hi']

# layer id (matches js/config.js), scope, Overpass filters
LAYERS = [
    ('hospital', 'India', ['nwr["amenity"="hospital"]']),
    ('college', 'India', ['nwr["amenity"~"^(college|university)$"]']),
    ('station', 'India', ['nwr["railway"~"^(station|halt)$"]["station"!~"subway|light_rail|monorail"]']),
    ('metro', 'India', ['nwr["station"~"^(subway|light_rail|monorail)$"]']),
    ('school', 'Uttar Pradesh', ['nwr["amenity"="school"]']),
    ('phc', 'Uttar Pradesh', ['nwr["amenity"~"^(clinic|doctors)$"]', 'nwr["healthcare"~"^(centre|clinic)$"]']),
    ('toilet', 'Uttar Pradesh', ['nwr["amenity"="toilets"]']),
    ('toilet_acc', 'Uttar Pradesh', ['nwr["amenity"="toilets"]["wheelchair"~"yes|designated|limited"]']),
    ('anganwadi', 'Uttar Pradesh', ['nwr["amenity"~"^(kindergarten|childcare)$"]', 'nwr["name"~"anganwadi|आंगनवाड़ी|आंगनबाड़ी",i]']),
    ('water', 'Uttar Pradesh', ['nwr["amenity"="drinking_water"]', 'nwr["man_made"="water_tap"]', 'nwr["man_made"="water_well"]']),
    ('govt', 'Uttar Pradesh', ['nwr["office"="government"]', 'nwr["amenity"~"^(post_office|bank|townhall|courthouse|police)$"]']),
    ('bus', 'Uttar Pradesh', ['nwr["highway"="bus_stop"]', 'nwr["amenity"="bus_station"]']),
]


def overpass(q):
    for attempt in range(6):
        ep = EPS[attempt % len(EPS)]
        try:
            r = requests.post(ep, data={'data': q}, headers=UA, timeout=900)
            if r.status_code == 200:
                return r.json()
            print('   ', ep, r.status_code)
        except Exception as e:
            print('   ', ep, e)
        time.sleep(20 * (attempt + 1))
    raise RuntimeError('Overpass did not answer')


def main():
    index = {}
    for lid, scope, filters in LAYERS:
        body = ''.join(f + '(area.a);' for f in filters)
        q = f'[out:json][timeout:600][maxsize:1073741824];{AREAS[scope]}({body});out center tags;'
        print(lid, scope)
        js = overpass(q)
        feats, seen = [], set()
        for e in js.get('elements', []):
            lat, lon = (e.get('lat'), e.get('lon')) if e['type'] == 'node' else (e.get('center', {}).get('lat'), e.get('center', {}).get('lon'))
            key = f"{e['type']}/{e['id']}"
            if lat is None or key in seen:
                continue
            seen.add(key)
            t = e.get('tags', {})
            props = {'n': t.get('name') or t.get('name:en') or t.get('name:hi') or '', 'i': key}
            props.update({k: t[k] for k in KEEP if k in t})
            feats.append({'type': 'Feature', 'geometry': {'type': 'Point', 'coordinates': [round(lon, 5), round(lat, 5)]}, 'properties': props})
        (OUT / f'osm_{lid}.geojson').write_text(json.dumps({'type': 'FeatureCollection', 'features': feats}, separators=(',', ':'), ensure_ascii=False))
        index[lid] = {'scope': scope, 'count': len(feats), 'date': dt.date.today().isoformat(), 'source': 'OpenStreetMap contributors (ODbL)'}
        print('   ', len(feats))
        time.sleep(10)
    old = json.loads((OUT / 'index.json').read_text()) if (OUT / 'index.json').exists() else {}
    old.update(index)
    (OUT / 'index.json').write_text(json.dumps(old, indent=1))


if __name__ == '__main__':
    main()
