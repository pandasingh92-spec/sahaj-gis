"""Build ready-made reference layers from OpenStreetMap, so the map shows places at once without waiting
for live queries: India-wide for big facilities, Uttar Pradesh for everyday services.

Run from the repository root:  python pipeline/build_reference.py
Writes data/ref/osm_<layer>.geojson (points with a short name and OSM id) and data/ref/index.json.

The country and the state are fetched in small boxes, one Overpass query per box, because one query for all
of India or all of Uttar Pradesh is too heavy for the public servers. A box that still fails is skipped and
noted in index.json, so the rest of the data is kept.
"""
import datetime as dt
import json
import re
import time
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'data' / 'ref'
OUT.mkdir(parents=True, exist_ok=True)
EPS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter']
UA = {'User-Agent': 'SahajGIS-reference-builder/0.4 (open research map of India)'}
KEEP = ['operator', 'operator:type', 'wheelchair', 'healthcare', 'isced:level', 'ref', 'amenity', 'office', 'railway', 'station', 'addr:district', 'name:hi', 'highway', 'man_made']

ANG = re.compile('anganwadi|आंगनवाड़ी|आंगनबाड़ी', re.I)
# layer id (matches js/config.js) -> test on OSM tags
TESTS = {
    'hospital': lambda t: t.get('amenity') == 'hospital',
    'college': lambda t: t.get('amenity') in ('college', 'university'),
    'station': lambda t: t.get('railway') in ('station', 'halt') and not re.search('subway|light_rail|monorail', t.get('station', '')),
    'school': lambda t: t.get('amenity') == 'school',
    'phc': lambda t: t.get('amenity') in ('clinic', 'doctors') or t.get('healthcare') in ('centre', 'clinic'),
    'toilet': lambda t: t.get('amenity') == 'toilets',
    'toilet_acc': lambda t: t.get('amenity') == 'toilets' and t.get('wheelchair') in ('yes', 'designated', 'limited'),
    'anganwadi': lambda t: t.get('amenity') in ('kindergarten', 'childcare') or bool(ANG.search(t.get('name', ''))),
    'water': lambda t: t.get('amenity') == 'drinking_water' or t.get('man_made') in ('water_tap', 'water_well'),
    'govt': lambda t: t.get('office') == 'government' or t.get('amenity') in ('post_office', 'bank', 'townhall', 'courthouse', 'police'),
    'bus': lambda t: t.get('highway') == 'bus_stop' or t.get('amenity') == 'bus_station',
}
SCOPES = {
    'India': {
        'layers': ['hospital', 'college', 'station'],
        'filters': ['nwr["amenity"~"^(hospital|college|university)$"]', 'nwr["railway"~"^(station|halt)$"]'],
        'bbox': (68.0, 6.5, 97.5, 37.1), 'step': 4.0,
    },
    'Uttar Pradesh': {
        'layers': ['school', 'phc', 'toilet', 'toilet_acc', 'anganwadi', 'water', 'govt', 'bus'],
        'filters': ['nwr["amenity"~"^(school|clinic|doctors|toilets|kindergarten|childcare|drinking_water|post_office|bank|townhall|courthouse|police|bus_station)$"]',
                    'nwr["healthcare"~"^(centre|clinic)$"]', 'nwr["man_made"~"^(water_tap|water_well)$"]', 'nwr["office"="government"]',
                    'node["highway"="bus_stop"]', 'nwr["name"~"anganwadi|आंगनवाड़ी|आंगनबाड़ी",i]'],
        'bbox': (77.0, 23.8, 84.7, 30.5), 'step': 1.3,
    },
}


def load_shape(scope):
    if scope == 'India':
        g = json.loads((ROOT / 'data' / 'india_outline_soi.geojson').read_text())['features'][0]['geometry']
    else:
        g = next(f['geometry'] for f in json.loads((ROOT / 'data' / 'states.geojson').read_text())['features'] if f['properties']['name'] == scope)
    polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
    return [p[0] for p in polys]  # outer rings


def inside(pt, rings):
    x, y = pt
    for ring in rings:
        c = False
        for i in range(len(ring)):
            x1, y1 = ring[i - 1]
            x2, y2 = ring[i]
            if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
                c = not c
        if c:
            return True
    return False


def box_touches(b, rings):
    w, s, e, n = b
    for ring in rings:
        xs = [p[0] for p in ring]
        ys = [p[1] for p in ring]
        if min(xs) <= e and max(xs) >= w and min(ys) <= n and max(ys) >= s:
            return True
    return False


def overpass(q, tries=4):
    for attempt in range(tries):
        ep = EPS[attempt % len(EPS)]
        try:
            r = requests.post(ep, data={'data': q}, headers=UA, timeout=400)
            if r.status_code == 200:
                return r.json()
            print('     ', ep, r.status_code)
        except Exception as e:
            print('     ', ep, type(e).__name__)
        time.sleep(15 * (attempt + 1))
    return None


def main():
    index = json.loads((OUT / 'index.json').read_text()) if (OUT / 'index.json').exists() else {}
    for scope, cfg in SCOPES.items():
        rings = load_shape(scope)
        w0, s0, e0, n0 = cfg['bbox']
        st = cfg['step']
        boxes = []
        y = s0
        while y < n0:
            x = w0
            while x < e0:
                b = (round(x, 3), round(y, 3), round(min(x + st, e0), 3), round(min(y + st, n0), 3))
                if box_touches(b, rings):
                    boxes.append(b)
                x += st
            y += st
        out = {lid: {} for lid in cfg['layers']}
        failed = 0
        for k, (w, s, e, n) in enumerate(boxes, 1):
            body = ''.join(f'{f}({s},{w},{n},{e});' for f in cfg['filters'])
            q = f'[out:json][timeout:300][maxsize:536870912];({body});out center tags;'
            js = overpass(q)
            if js is None:
                failed += 1
                print(f'  {scope} box {k}/{len(boxes)} skipped')
                continue
            got = 0
            for el in js.get('elements', []):
                lat, lon = (el.get('lat'), el.get('lon')) if el['type'] == 'node' else (el.get('center', {}).get('lat'), el.get('center', {}).get('lon'))
                if lat is None or not inside((lon, lat), rings):
                    continue
                t = el.get('tags', {})
                key = f"{el['type']}/{el['id']}"
                for lid in cfg['layers']:
                    if TESTS[lid](t) and key not in out[lid]:
                        props = {'n': t.get('name') or t.get('name:en') or t.get('name:hi') or '', 'i': key}
                        props.update({kk: t[kk] for kk in KEEP if kk in t})
                        out[lid][key] = {'type': 'Feature', 'geometry': {'type': 'Point', 'coordinates': [round(lon, 5), round(lat, 5)]}, 'properties': props}
                        got += 1
            print(f'  {scope} box {k}/{len(boxes)}: {got}')
            time.sleep(4)
        for lid, feats in out.items():
            if not feats and lid in index:
                print('  keeping old', lid)
                continue
            (OUT / f'osm_{lid}.geojson').write_text(json.dumps({'type': 'FeatureCollection', 'features': list(feats.values())}, separators=(',', ':'), ensure_ascii=False))
            index[lid] = {'scope': scope, 'count': len(feats), 'date': dt.date.today().isoformat(), 'source': 'OpenStreetMap contributors (ODbL)', 'boxes_skipped': failed}
            print(lid, len(feats))
    (OUT / 'index.json').write_text(json.dumps(index, indent=1))


if __name__ == '__main__':
    main()
