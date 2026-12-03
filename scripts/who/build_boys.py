import json, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from xl import rows
D, ANTHRO, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
def lms(fname):
    rs = rows(os.path.join(D, fname)); head = rs[0]
    out = []
    for r in rs[1:]:
        if not r or r[0] in (None, ''): continue
        out.append([int(float(r[0])), float(r[1]), float(r[2]), float(r[3])])
    return head, rs, out
FILES = {
 'weight': (['wfa_boys_0-to-5-years_zscores.xlsx'], 'wfa_boys_0-to-13-weeks_zscores.xlsx', ['tab_wfa_boys_p_0_5.xlsx'], 'tab_wfa_boys_p_0_13.xlsx'),
 'length': (['lhfa_boys_0-to-2-years_zscores.xlsx', 'lhfa_boys_2-to-5-years_zscores.xlsx'], 'lhfa_boys_0-to-13-weeks_zscores.xlsx', ['tab_lhfa_boys_p_0_2.xlsx', 'tab_lhfa_boys_p_2_5.xlsx'], 'tab_lhfa_boys_p_0_13.xlsx'),
 'head': (['hcfa-boys-0-5-zscores.xlsx'], 'hcfa-boys-0-13-zscores.xlsx', ['tab_hcfa_boys_p_0_5.xlsx'], 'tab_hcfa_boys_p_0_13.xlsx'),
 # La de z de 0 a 2 años da 404 en la web de la OMS: las LMS salen de la de percentiles (son las mismas, se comprueba con 2-5).
 'bmi': (['tab_bmi_boys_p_0_2.xlsx', 'bmi_boys_2-to-5-years_zscores.xlsx'], 'bmi_boys_0-to-13-weeks_zscores.xlsx', ['tab_bmi_boys_p_0_2.xlsx', 'tab_bmi_boys_p_2_5.xlsx'], 'tab_bmi_boys_p_0_13.xlsx'),
}
Z = {'SD3neg': -3, 'SD2neg': -2, 'SD1neg': -1, 'SD0': 0, 'SD1': 1, 'SD2': 2, 'SD3': 3}
from statistics import NormalDist
N = NormalDist()
PZ = {}
for k in ['P01','P1','P3','P5','P10','P15','P25','P50','P75','P85','P90','P95','P97','P99','P999']:
    p = {'P01': 0.1, 'P999': 99.9}.get(k, None) or float(k[1:])
    PZ[k] = N.inv_cdf(p / 100)
def val(L, M, S, z): return M * math.exp(S * z) if abs(L) < 1e-9 else M * (1 + L * S * z) ** (1 / L)
checked = bad = 0
def verify(fname):
    global checked, bad
    head, rs, _ = lms(fname)
    for r in rs[1:]:
        if not r or r[0] in (None, ''): continue
        L, M, S = float(r[1]), float(r[2]), float(r[3])
        for i, h in enumerate(head):
            z = Z.get(h, PZ.get(h))
            if z is None or i >= len(r) or r[i] in (None, ''): continue
            checked += 1
            if abs(val(L, M, S, z) - float(r[i])) > 0.05 + 1e-9: bad += 1; print('  fuera:', fname, r[0], h, r[i], val(L, M, S, z))
out = {}
for ind, (mfiles, wfile, pm, pw) in FILES.items():
    months = []
    for i, f in enumerate(mfiles):
        _, _, rr = lms(f)
        # Longitud e IMC: tumbada hasta 23 meses (tabla 0-2) y de pie desde 24 (tabla 2-5).
        months += [x for x in rr if (len(mfiles) == 1) or (i == 0 and x[0] <= 23) or (i == 1 and x[0] >= 24)]
    _, _, weeks = lms(wfile)
    assert [m[0] for m in months] == list(range(61)), (ind, [m[0] for m in months])
    assert [w[0] for w in weeks] == list(range(14)), ind
    out[ind] = {'months': months, 'weeks': weeks}
    for f in set(mfiles + [wfile] + pm + [pw]): verify(f)
    # Mismas LMS en z y en percentiles.
    for zf, pf in zip(mfiles, pm):
        if zf == pf: continue
        a = {x[0]: x[1:] for x in lms(zf)[2]}; b = {x[0]: x[1:] for x in lms(pf)[2]}
        diff = [k for k in a if k in b and a[k] != b[k]]
        print(ind, zf, 'vs', pf, 'diferencias LMS:', len(diff))
    a = {x[0]: x[1:] for x in lms(wfile)[2]}; b = {x[0]: x[1:] for x in lms(pw)[2]}
    print(ind, 'semanas z vs p, diferencias:', sum(1 for k in a if a[k] != b.get(k)))
print('valores publicados recalculados:', checked, 'fuera de ±0,05:', bad)
# Fuente independiente: el paquete anthro de la OMS (sexo 1 = niño), diario.
AN = {'weight': 'weianthro.txt', 'length': 'lenanthro.txt', 'head': 'hcanthro.txt', 'bmi': 'bmianthro.txt'}
for ind, fn in AN.items():
    daily = {}
    for line in open(os.path.join(ANTHRO, fn), encoding='utf-8').read().splitlines()[1:]:
        p = line.split('\t')
        if p[0] == '1': daily[int(p[1])] = [float(x) for x in p[2:5]]
    wmax = max(abs(daily[7 * w][1] - M) / M for w, L, M, S in out[ind]['weeks'])
    mmax = 0
    for m, L, M, S in out[ind]['months']:
        d = m * 30.4375; d0 = int(math.floor(d)); f = d - d0
        if m == 24 and ind in ('length', 'bmi'): d0, f = 731, 0  # el día 731 ya es de pie
        Md = daily[d0][1] + (daily.get(d0 + 1, daily[d0])[1] - daily[d0][1]) * f
        mmax = max(mmax, abs(Md - M) / M)
    print(ind, 'anthro: error relativo máx. de M semanal', f'{wmax:.2e}', 'mensual', f'{mmax:.2e}')
data = {
  'source': {'title': 'OMS · Patrones de crecimiento infantil (2006), niños', 'url': 'https://www.who.int/tools/child-growth-standards/standards', 'retrievedAt': '2026-11-29'},
  'note': 'Filas [mes|semana, L, M, S]. Longitud tumbada hasta 23 meses, talla de pie desde 24.',
  **out,
}
with open(OUT, 'w', encoding='utf-8', newline='\n') as fh: fh.write(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n')
