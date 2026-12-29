"""Build regional Excel editions from the public continental workbook. Run from repo root with lxml and openpyxl."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from lxml import etree as ET
import openpyxl
import re

hosts = {
    'North': 'Algeria|Egypt|Laayoune–Dakhla|Libya|Morocco|Sudan|Tunisia',
    'West': 'Benin|Burkina Faso|Cabo Verde|Côte d’Ivoire|Ghana|Guinea|Guinea-Bissau|Liberia|Mali|Mauritania|Niger|Nigeria|Senegal|Sierra Leone|The Gambia|Togo',
    'Central': 'Cameroon|Central African Republic|Chad|DR Congo|Equatorial Guinea|Gabon|Republic of the Congo',
    'East': 'Burundi|Djibouti|Ethiopia|Kenya|Rwanda|Somalia|South Sudan|Tanzania|Uganda',
    'Southern': 'Angola|Botswana|Lesotho|Malawi|Mozambique|Namibia|South Africa|Zambia|Zimbabwe'
}
country = {c:r for r,line in hosts.items() for c in line.split('|')}
prefix = 'dist/downloads/African_Trade_Corridors_'
src = prefix+'Africa.xlsx'
def read(path):
    w = openpyxl.load_workbook(path,read_only=True)
    assert w.sheetnames == ['Projects','Amounts','Sources']
    data = [list(s.iter_rows(min_row=7,values_only=True)) for s in w]
    w.close()
    return data

rows = read(src)
regions = {r[9]:set(r[10].replace('East & Horn','East').splitlines()) |
           {country[c] for c in r[2].split(' / ')} for r in rows[0]}
assert len(regions)==len(rows[0])==895 and all(x and x<=hosts.keys() for x in regions.values())
rid = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id'
def number(ref):
    return int(ref[1:])
def xml(root):
    return ET.tostring(root, encoding='utf-8',xml_declaration=True)

for region in hosts:
    dst = prefix+region+'_Africa.xlsx'
    selected = [{i:r for i,r in enumerate(sheet,7) if region in regions[r[k]]}
                for sheet,k in zip(rows,[9,9,5])]
    maps = [{old:new for new,old in enumerate(group,7)} for group in selected]
    counts = list(map(len,selected))
    source_ids = [r[5] for r in selected[2].values()]
    links = []
    with ZipFile(src) as z:
        files = {path:z.read(path) for path in z.namelist()}
    for n,m in enumerate(maps,1):
        path = f'xl/worksheets/sheet{n}.xml'
        rel = f'xl/worksheets/_rels/sheet{n}.xml.rels'
        sheet = ET.fromstring(files[path])
        data = sheet.find('{*}sheetData')
        end = len(m)+6
        for row in list(data):
            i = int(row.get('r'))
            if i<7: continue
            if i not in m:
                data.remove(row)
                continue
            row.set('r',str(m[i]))
            for c in row:
                c.set('r',c.get('r')[0]+str(m[i]))
        if n==1:
            sheet.find('.//{*}c[@r="B2"]/{*}v').text = region+' Africa · Trade corridors, 2016–2026'
            sheet.find('.//{*}c[@r="D3"]//{*}t').text = 'By corridor or host country · Regions overlap. Use Atlas ID to remove duplicates.'
        b = sheet.find('.//{*}c[@r="B5"]')
        col = 'C' if n==3 else 'J'
        b.find('{*}f').text = f'SUBTOTAL(3,{col}7:{col}{end})'
        if b.find('{*}v') is not None: b.find('{*}v').text=str(len(m))
        if n==3:
            sheet.find('{*}autoFilter').set('ref',f'B6:G{end}')
        else:
            table = f'xl/tables/table{n}.xml'
            t = ET.fromstring(files[table])
            for obj in [t,t.find('{*}autoFilter')]:
                obj.set('ref',obj.get('ref')[:4]+str(end))
            files[table] = xml(t)
        rels = ET.fromstring(files[rel])
        targets = {x.get('Id'):x.get('Target') for x in rels}
        used = set()
        hl = sheet.find('{*}hyperlinks')
        for h in list(hl):
            i = number(h.get('ref'))
            if i>=7:
                if i not in m:
                    hl.remove(h)
                    continue
                h.set('ref',h.get('ref')[0]+str(m[i]))
                if h.get('location'):
                    assert n==1
                    h.set('location',re.sub(r'\d+',lambda a:str(maps[2][int(a[0])]),h.get('location')))
                    lo,hi = map(int,re.findall(r'\d+',h.get('location')))
                    assert set(source_ids[lo-7:hi-6])=={selected[0][i][9]}
            if h.get(rid):
                used.add(h.get(rid))
                links.append((n,h.get('ref'),targets[h.get(rid)]))
        for x in list(rels):
            if x.get('Id') not in used and x.get('Type').endswith('/hyperlink'): rels.remove(x)
        files[path],files[rel] = xml(sheet),xml(rels)
    with ZipFile(dst,'w',ZIP_DEFLATED) as out:
        for path,content in files.items(): out.writestr(path,content)
    assert read(dst)==[list(g.values()) for g in selected]
    with ZipFile(dst) as z: assert z.testzip() is None
    w = openpyxl.load_workbook(dst)
    for n,cell,url in links: assert w.worksheets[n-1][cell].hyperlink.target==url
    for s,k,last in zip(w,counts,'MOG'):
        ref = next(iter(s.tables.values())).ref if s.tables else s.auto_filter.ref
        assert ref==f'B6:{last}{k+6}',ref
    w.close()
    print(region,counts,len(links),flush=True)
