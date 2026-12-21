"""Join NFHS-5 district factsheet indicators (MoHFW / IIPS, 2019-21) to Census 2011 district shapes.

Inputs (downloaded by fetch step): nfhs_india.csv, ssk_districts.geojson (simplified first with mapshaper).
Output: data/nfhs5_districts.geojson with one property per indicator (NFHS-5 value and NFHS-4 value).
"""
import json, re, sys
import pandas as pd

csv, shp, out = sys.argv[1], sys.argv[2], sys.argv[3]
IND = [  # key, regex on indicator text, short label, better ('up' or 'down'), group
 ('sanit', r'improved sanitation', 'Households with improved toilets', 'up', 'Living conditions'),
 ('water', r'improved drinking', 'Improved drinking water', 'up', 'Living conditions'),
 ('fuel', r'clean fuel for cooking', 'Clean cooking fuel', 'up', 'Living conditions'),
 ('elec', r'with electricity', 'Electricity at home', 'up', 'Living conditions'),
 ('insur', r'health insurance', 'Covered by health insurance', 'up', 'Living conditions'),
 ('birthreg', r'birth was registered', 'Births registered', 'up', 'Living conditions'),
 ('fschool', r'Female population age 6 years and above who ever attended school', 'Girls and women who ever attended school', 'up', 'Women and girls'),
 ('wlit', r'Women who are literate', 'Women who can read', 'up', 'Women and girls'),
 ('w10', r'10 or more years of schooling', 'Women with 10+ years of school', 'up', 'Women and girls'),
 ('cmar', r'married before age 18', 'Married before 18 (women 20-24)', 'down', 'Women and girls'),
 ('teen', r'15-19 years who were already mothers', 'Teenage mothers or pregnant (15-19)', 'down', 'Women and girls'),
 ('mens', r'hygienic methods of protection', 'Hygienic period protection (15-24)', 'up', 'Women and girls'),
 ('srb', r'Sex ratio at birth', 'Sex ratio at birth (girls per 1,000 boys)', 'up', 'Women and girls'),
 ('inst', r'^Institutional births \(%\)|^Institutional births$|Institutional births \(', 'Births in a hospital or clinic', 'up', 'Health care'),
 ('anc4', r'at least 4 antenatal', 'Mothers with 4+ pregnancy check-ups', 'up', 'Health care'),
 ('vacc', r'fully vaccinated based on information from either', 'Children fully vaccinated', 'up', 'Health care'),
 ('oop', r'out-of-pocket expenditure per delivery', 'Out-of-pocket cost of a delivery in a public hospital (Rs)', 'down', 'Health care'),
 ('stunt', r'stunted', 'Children stunted (too short for age)', 'down', 'Nutrition'),
 ('waste', r'who are wasted', 'Children wasted (too thin for height)', 'down', 'Nutrition'),
 ('uw', r'underweight', 'Children underweight', 'down', 'Nutrition'),
 ('anc', r'6-59 months who are anaemic', 'Children with anaemia', 'down', 'Nutrition'),
 ('anw', r'All women age 15-49 years who are anaemic', 'Women with anaemia (15-49)', 'down', 'Nutrition'),
]
d = pd.read_csv(csv, low_memory=False)
d['NFHS 5'] = pd.to_numeric(d['NFHS 5'], errors='coerce'); d['NFHS 4'] = pd.to_numeric(d['NFHS 4'], errors='coerce')
rows = {}
meta = []
for key, rx, label, better, grp in IND:
    m = d[d['Indicator'].str.contains(rx, case=False, regex=True, na=False)]
    if key == 'inst':
        m = d[d['Indicator'].str.strip().str.match(r'Institutional births \(%\)$|Institutional births$', na=False)]
    names = m['Indicator'].unique()
    if len(names) != 1:
        print('WARN', key, list(names)[:4]); m = m[m['Indicator'] == names[0]] if len(names) else m
    meta.append({'key': key, 'label': label, 'better': better, 'group': grp, 'source_text': str(names[0]) if len(names) else ''})
    for _, r in m.iterrows():
        k = r['DISTRICT']; rows.setdefault(k, {})
        if pd.notna(r['NFHS 5']): rows[k][key] = round(float(r['NFHS 5']), 1)
        if pd.notna(r['NFHS 4']) and r['NFHS 4'] != 0: rows[k][key + '_4'] = round(float(r['NFHS 4']), 1)
g = json.load(open(shp))
hit = 0
for f in g['features']:
    p = f['properties']; k = p.get('DISTRICT')
    f['properties'] = {'district': p.get('Dist_name') or k, 'state': p.get('ST_NM'), 'census2011': p.get('censuscode')}
    if k in rows: f['properties'].update(rows[k]); hit += 1
print('districts with data', hit, 'of', len(g['features']))
json.dump(g, open(out, 'w'), separators=(',', ':'))
json.dump(meta, open(out.replace('.geojson', '.meta.json'), 'w'), indent=1)
