#!/usr/bin/env python3
"""Genera los contornos y siluetas de «El valle en escena».

Uso:  pip install numpy pillow contourpy  &&  python3 tools/hitos.py

Lee el relieve MDT del IGN/CNIG (teselas XYZ), los núcleos de población del IGN y los trazados de OpenStreetMap.
Escribe data/hitos-relieve.json (derivado del IGN, CC BY 4.0) y data/hitos-osm.json (OpenStreetMap, ODbL).
"""
import io, json, math, os, tempfile, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
import contourpy
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
CACHE = os.path.join(tempfile.gettempdir(), 'nava3d-mdt')
ZOOM, SIZE = 14, 512 * 2**14
WEST, NORTH, EAST, SOUTH = -3.45, 43.215, -3.205, 43.04
# Cada cima se rodea con la curva de nivel indicada, elegida para que el perímetro dibuje su forma.
PEAKS = {'zalama': (-3.41574, 43.13402, 1200), 'baljerri': (-3.33369, 43.16551, 940), 'kolitza': (-3.25034, 43.20084, 800)}
CREST = (-3.34519, 43.05533), (-3.22361, 43.08912)  # De Peña Mayor a Castro Grande.
NAVA = (-3.269525, 43.1545417)
NAVA_CODE = '09410003303'  # El IGN llama «Nava» al núcleo principal de Nava de Ordunte.
RIVERS = {'ordunte': (171844429, 171844428), 'cadagua': (158054542, 902182522)}
RESERVOIR, BARS = 49166201, 56
CHANNELS = 'entrambasaguas', 'maltrana', 'nava'  # Vuelos de «Seguir el agua»; el trazado está en data/agua.geojson.


def read(url, data=None):
    request = urllib.request.Request(url, data, {'User-Agent': 'nava-ordunte-3d (tools/hitos.py)'})
    return urllib.request.urlopen(request, timeout=60).read()


def pixel(lon, lat):
    return (lon + 180) / 360 * SIZE, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * SIZE


X0, Y0 = (int(v // 512) for v in pixel(WEST, NORTH))
X1, Y1 = (int(v // 512) for v in pixel(EAST, SOUTH))
METERS = 40075016.7 * math.cos(math.radians(43.13)) / SIZE


def tile(key):
    path = os.path.join(CACHE, '%d-%d-%d.png' % (ZOOM, *key))
    if not os.path.exists(path):
        content = read('https://xyz-mdt.idee.es/1.0.0/raster-dem/%d/%d/%d.png' % (ZOOM, *key))
        with open(path, 'wb') as file:
            file.write(content)
    rgb = np.asarray(Image.open(path).convert('RGB')).astype(float)
    return key, (rgb[..., 0] * 65536 + rgb[..., 1] * 256 + rgb[..., 2]) * .1 - 10000


def terrain():
    os.makedirs(CACHE, exist_ok=True)
    grid = np.zeros(((Y1 - Y0 + 1) * 512, (X1 - X0 + 1) * 512))
    keys = [(x, y) for x in range(X0, X1 + 1) for y in range(Y0, Y1 + 1)]
    with ThreadPoolExecutor(6) as pool:
        for (x, y), values in pool.map(tile, keys):
            grid[(y - Y0) * 512:(y - Y0 + 1) * 512, (x - X0) * 512:(x - X0 + 1) * 512] = values
    return grid


def to_grid(lon, lat):
    x, y = pixel(lon, lat)
    return x - X0 * 512 - .5, y - Y0 * 512 - .5


def to_lonlat(x, y):
    x, y = x + X0 * 512 + .5, y + Y0 * 512 + .5
    return [round(float(x / SIZE * 360 - 180), 6), round(math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / SIZE)))), 6)]


def height(grid, lon, lat):
    x, y = to_grid(lon, lat)
    i, j = int(x), int(y)
    fx, fy = x - i, y - j
    top, bottom = grid[j, i] * (1 - fx) + grid[j, i + 1] * fx, grid[j + 1, i] * (1 - fx) + grid[j + 1, i + 1] * fx
    return float(top * (1 - fy) + bottom * fy)


def blur(values, size):
    kernel = np.ones(size) / size
    for axis in (0, 1):
        values = np.apply_along_axis(lambda row: np.convolve(row, kernel, 'same'), axis, values)
    return values


def inside(ring, x, y):
    result = False
    for (x1, y1), (x2, y2) in zip(ring, np.roll(ring, -1, 0)):
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            result = not result
    return result


def simplify(points, tolerance):
    """Douglas-Peucker, en píxeles de la rejilla."""
    points = np.asarray(points, float)
    keep, stack = {0, len(points) - 1}, [(0, len(points) - 1)]
    while stack:
        a, b = stack.pop()
        if b - a < 2:
            continue
        line, rest = points[b] - points[a], points[a + 1:b] - points[a]
        length = np.hypot(*line)
        gap = np.abs(line[0] * rest[:, 1] - line[1] * rest[:, 0]) / length if length else np.hypot(*rest.T)
        if gap.max() > tolerance:
            middle = a + 1 + int(gap.argmax())
            keep.add(middle)
            stack += [(a, middle), (middle, b)]
    return points[sorted(keep)]


def contour(grid, lon, lat, level, radius=3200):
    x, y = to_grid(lon, lat)
    reach = int(radius / METERS)
    left, top = max(0, int(x) - reach), max(0, int(y) - reach)
    window = blur(grid[top:int(y) + reach, left:int(x) + reach], 9)
    for ring in contourpy.contour_generator(z=window).lines(level):
        if np.allclose(ring[0], ring[-1]) and inside(ring, x - left, y - top):
            return [to_lonlat(*p) for p in simplify(ring + [left, top], 2)]
    raise SystemExit('Sin curva cerrada a %d m' % level)


def crest(grid, start, end, step=8):
    """Camino de mayor altitud entre dos cumbres, avanzando de oeste a este."""
    (ax, ay), (bx, by) = to_grid(*start), to_grid(*end)
    columns = np.linspace(ax, bx, int((bx - ax) / step)).astype(int)
    top, bottom = int(min(ay, by) - 500), int(max(ay, by) + 500)
    rows, moves = np.arange(top, bottom, 2), np.arange(-12, 13)
    score, back = np.full(len(rows), -1e12), []
    score[np.abs(rows - ay).argmin()] = 0
    for column in columns[1:]:
        options = np.stack([np.where((np.arange(len(rows)) - m >= 0) & (np.arange(len(rows)) - m < len(rows)), np.roll(score, m), -1e12) - .08 * m * m for m in moves])
        back.append(options.argmax(0))
        score = options.max(0) + grid[rows, column]
    row, path = int(np.abs(rows - by).argmin()), []
    for column, chosen in zip(columns[:0:-1], back[::-1]):
        path.append((column, rows[row]))
        row -= int(moves[chosen[row]])
    path.append((columns[0], rows[row]))
    return [to_lonlat(*p) for p in simplify(path[::-1], 2.5)]


def length(line):
    points = np.array([to_grid(*p) for p in line])
    return np.hypot(*np.diff(points, axis=0).T) * METERS


def silhouette(grid, line):
    """Altitudes a intervalos regulares a lo largo de una línea: son las barras de cada ficha."""
    distance = np.concatenate([[0], np.cumsum(length(line))])
    at = np.linspace(0, distance[-1], BARS)
    lon, lat = (np.interp(at, distance, [p[i] for p in line]) for i in (0, 1))
    return {'km': round(distance[-1] / 1000, 1), 'alturas': [round(height(grid, *p)) for p in zip(lon, lat)]}


def channel(name):
    with open(os.path.join(ROOT, 'agua.geojson'), encoding='utf-8') as file:
        parts = [f['geometry']['coordinates'] for f in json.load(file)['features'] if f['geometry']['type'] == 'LineString' and f['properties']['canal'] == name]
    return [p for part in parts for p in part]


def across(lon, lat, meters, vertical=False):
    span = meters / 2 / (111195 if vertical else 111195 * math.cos(math.radians(lat)))
    return [[lon, lat + span], [lon, lat - span]] if vertical else [[lon - span, lat], [lon + span, lat]]


def feature(name, points, **extra):
    closed = points[0] == points[-1]
    return {'type': 'Feature', 'properties': {'hito': name, 'cerrado': closed, **extra}, 'geometry': {'type': 'LineString', 'coordinates': points}}


def save(name, **content):
    with open(os.path.join(ROOT, name), 'w', encoding='utf-8') as file:
        json.dump({'type': 'FeatureCollection', **content}, file, ensure_ascii=False, separators=(',', ':'))
        file.write('\n')


def main():
    grid = terrain()
    ids = [RESERVOIR] + [way for ways in RIVERS.values() for way in ways]
    query = '[out:json];way(id:%s);out meta geom;' % ','.join(map(str, ids))
    osm = json.loads(read('https://overpass-api.de/api/interpreter', urllib.parse.urlencode({'data': query}).encode()))
    ways = {way['id']: way for way in osm['elements']}
    points = lambda way: [[p['lon'], p['lat']] for p in ways[way]['geometry']]
    versions = lambda *list_: ', '.join('way/%d v%d' % (way, ways[way]['version']) for way in list_)
    rivers = {name: [p for i, way in enumerate(list_) for p in points(way)[1 if i else 0:]] for name, list_ in RIVERS.items()}
    # Del Cadagua solo interesa el primer kilómetro y medio.
    rivers['cadagua'] = rivers['cadagua'][:int(np.searchsorted(np.cumsum(length(rivers['cadagua'])), 1500)) + 1]
    simple = lambda line: [to_lonlat(*p) for p in simplify([to_grid(*p) for p in line], 1)]
    save('hitos-osm.json', license='ODbL-1.0', attribution='© colaboradores de OpenStreetMap', timestamp=osm['osm3s']['timestamp_osm_base'], features=[
        feature('embalse', simple(points(RESERVOIR)), osm=versions(RESERVOIR)),
        *(feature(name, simple(line), osm=versions(*RIVERS[name])) for name, line in rivers.items())])

    box = '%f,%f,%f,%f' % (NAVA[0] - .01, NAVA[1] - .01, NAVA[0] + .01, NAVA[1] + .01)
    places = json.loads(read('https://api-features.ign.es/collections/nuc/items?f=json&limit=50&bbox=' + box))['features']
    village = next(place for place in places if place['properties']['codine'] == NAVA_CODE)
    shape = village['geometry']['coordinates']
    rings = [part[0] for part in shape] if village['geometry']['type'] == 'MultiPolygon' else [shape[0]]
    ring = max(rings, key=lambda r: length(r).sum())
    ridge = crest(grid, *CREST)
    features = [feature(name, contour(grid, *peak), cota=peak[2]) for name, peak in PEAKS.items()]
    features += [feature('pena', ridge), feature('nava', simple([p[:2] for p in ring]))]
    lines = {**{name: across(lon, lat, 4000) for name, (lon, lat, _) in PEAKS.items()}, **rivers, 'pena': ridge,
             'embalse': across(-3.3, 43.1505, 7000, True), 'nava': [[NAVA[0], 43.2], [NAVA[0], 43.055]],
             **{'agua-' + name: channel(name) for name in CHANNELS}}
    save('hitos-relieve.json', license='CC-BY-4.0', attribution='Obra derivada de MDT y núcleos de población CC-BY 4.0 scne.es', features=features,
         siluetas={name: silhouette(grid, line) for name, line in lines.items()})
    for name, (lon, lat, _) in PEAKS.items():
        print(name, round(height(grid, lon, lat), 1))
    for name, line in rivers.items():
        print(name, round(height(grid, *line[0]), 1), round(length(line).sum()))
    print('cresta', round(length(ridge).sum()), max(round(height(grid, *p), 1) for p in ridge), 'nava', round(height(grid, *NAVA), 1))


if __name__ == '__main__':
    main()
