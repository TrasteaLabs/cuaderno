"""Escribe src/content/who-girls.json y who-boys.json desde las tablas DIARIAS de la OMS (028).

Uso: python -X utf8 scripts/who/build_daily.py <carpeta con los .txt de anthro> src/content

Las tablas son las del programa oficial de la OMS (paquete `anthro`): una fila por día, de 0 a 1826 (60 meses), con L, M y S.
https://github.com/WorldHealthOrganization/anthro/tree/master/data-raw/growthstandards

De los 1.827 días se guardan solo los que hacen falta para que, uniendo dos filas con una recta, ningún día se separe
más de TOL puntos de percentil de la tabla diaria (en todo el rango de -3 a +3 DE). El salto de los 24 meses (día 730,
longitud tumbada; día 731, talla de pie) se guarda tal cual: son dos filas seguidas. Ningún número escrito a mano.
"""
import json
import math
import sys

TOL = 0.05
Z = (-3, -2.5, -1.880794, -1.036433, -0.5, 0, 0.5, 1.036433, 1.880794, 2.5, 3)
LAST = 1826
FILES = {'weight': 'weianthro', 'length': 'lenanthro', 'head': 'hcanthro', 'bmi': 'bmianthro'}
SEXES = {'girls': ('2', 'niñas', '2026-12-22'), 'boys': ('1', 'niños', '2026-12-22')}
URL = 'https://www.who.int/tools/child-growth-standards/standards'


def phi(z):
    return 50 * (1 + math.erf(z / math.sqrt(2)))


def value(lms, z):
    l, m, s = lms
    return m * math.exp(s * z) if abs(l) < 1e-9 else m * (1 + l * s * z) ** (1 / l)


def score(lms, v):
    l, m, s = lms
    return math.log(v / m) / s if abs(l) < 1e-9 else ((v / m) ** l - 1) / (l * s)


def worst(days, a, b):
    """El peor error, en puntos de percentil, de los días entre a y b unidos por una recta."""
    out = 0
    for d in range(a + 1, b):
        k = (d - a) / (b - a)
        line = tuple(x + (y - x) * k for x, y in zip(days[a], days[b]))
        for z in Z:
            out = max(out, abs(phi(score(line, value(days[d], z))) - phi(z)))
            if out > TOL:
                return out
    return out


def knots(days):
    out, a = [0], 0
    while a < LAST:
        # Se alarga el tramo mientras la recta valga, sin cruzar nunca el salto de los 24 meses.
        end = 730 if a < 730 else 731 if a == 730 else LAST
        b = a + 1
        step = 64
        while step:
            if b + step <= end and worst(days, a, b + step) <= TOL:
                b += step
            else:
                step //= 2
        out.append(b)
        a = b
    return out


def num(x):
    return int(x) if x == int(x) else x


def main(src, dst):
    for name, (sex, who, retrieved) in SEXES.items():
        data = {
            'source': {'title': f'OMS · Patrones de crecimiento infantil (2006), {who}', 'url': URL, 'retrievedAt': retrieved},
            'note': 'Filas [día, L, M, S] de las tablas diarias de la OMS (scripts/who/build_daily.py). Longitud tumbada hasta el día 730; talla de pie desde el 731.',
        }
        for ind, file in FILES.items():
            with open(f'{src}/{file}.txt', encoding='utf8') as f:
                rows = [line.split() for line in f][1:]
            days = {int(r[1]): tuple(map(float, r[2:5])) for r in rows if r[0] == sex}
            assert sorted(days) == list(range(LAST + 1)), (ind, len(days))
            ks = knots(days)
            data[ind] = [[d, *map(num, days[d])] for d in ks]
            print(name, ind, len(ks), 'filas')
        with open(f'{dst}/who-{name}.json', 'w', encoding='utf8', newline='') as f:
            f.write(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n')


main(*sys.argv[1:3])
