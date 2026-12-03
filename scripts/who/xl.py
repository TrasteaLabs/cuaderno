import zipfile, re, sys, xml.etree.ElementTree as ET
NS = {'m': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
def rows(path):
    z = zipfile.ZipFile(path)
    ss = []
    if 'xl/sharedStrings.xml' in z.namelist():
        for si in ET.fromstring(z.read('xl/sharedStrings.xml')).findall('m:si', NS):
            ss.append(''.join(t.text or '' for t in si.iter('{%s}t' % NS['m'])))
    sheet = sorted(n for n in z.namelist() if n.startswith('xl/worksheets/sheet'))[0]
    out = []
    for r in ET.fromstring(z.read(sheet)).iter('{%s}row' % NS['m']):
        vals = []
        for c in r.findall('m:c', NS):
            v = c.find('m:v', NS)
            t = c.get('t')
            if v is None:
                isel = c.find('m:is', NS)
                vals.append(''.join(x.text or '' for x in isel.iter('{%s}t' % NS['m'])) if isel is not None else None)
            elif t == 's': vals.append(ss[int(v.text)])
            else: vals.append(v.text)
        out.append(vals)
    return out
if __name__ == '__main__':
    for r in rows(sys.argv[1])[:int(sys.argv[2]) if len(sys.argv) > 2 else 4]: print(r)
