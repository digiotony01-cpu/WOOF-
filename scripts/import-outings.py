"""Publish simplified public walking traces, grouped by the departure's one-degree cell."""

from argparse import ArgumentParser
from collections import defaultdict
import json
from math import asin, cos, floor, hypot, radians, sin, sqrt
from pathlib import Path
import re


def distance(a, b):
    lon1, lat1 = map(radians, a)
    lon2, lat2 = map(radians, b)
    h = sin((lat2-lat1)/2)**2 + cos(lat1)*cos(lat2)*sin((lon2-lon1)/2)**2
    return 12_742 * asin(sqrt(min(1, h)))


def continuous(geometry):
    shape = geometry.get('coordinates') or []
    if geometry['type'] == 'LineString':
        return shape
    if geometry['type'] != 'MultiLineString' or not shape:
        return []
    parts = [line for line in shape if len(line) > 1]
    if not parts:
        return []
    line = parts.pop(0).copy()
    while parts:
        for index, part in enumerate(parts):
            if line[-1] == part[0]:
                line.extend(part[1:])
            elif line[-1] == part[-1]:
                line.extend(part[-2::-1])
            elif line[0] == part[-1]:
                line = part[:-1] + line
            elif line[0] == part[0]:
                line = part[:0:-1] + line
            else:
                continue
            parts.pop(index)
            break
        else:
            return []
    return line


def simplify(track, tolerance=6.0):
    scale = 111_195 * cos(radians(track[0][1]))
    xy = [(lon*scale, lat*111_195) for lon, lat in track]
    indices = {0, len(track)-1}
    stack = [(0, len(track)-1)]
    while stack:
        first, last = stack.pop()
        x1, y1 = xy[first]
        dx, dy = xy[last][0]-x1, xy[last][1]-y1
        length_squared = dx*dx + dy*dy
        peak, idx = tolerance, None
        for index in range(first+1, last):
            vx, vy = xy[index][0]-x1, xy[index][1]-y1
            u = max(0, min(1, (vx*dx+vy*dy)/length_squared)) if length_squared else 0
            offset = hypot(vx-u*dx, vy-u*dy)
            if offset > peak:
                peak, idx = offset, index
        if idx is not None:
            indices.add(idx)
            stack.extend(((first, idx), (idx, last)))
    return [track[index] for index in sorted(indices)]


def encode(points):
    prior = [0, 0]
    letters = []
    for lon, lat in points:
        for index, value in enumerate((lat, lon)):
            current = round(value*100_000)
            delta = current-prior[index]
            prior[index] = current
            number = (delta << 1) ^ (delta >> 31)
            while number >= 32:
                letters.append(chr((number & 31) + 95))
                number >>= 5
            letters.append(chr(number + 63))
    return ''.join(letters)


def minutes(value):
    match = re.fullmatch(r'(?:(\d+)\s*h\s*)?(\d+)?\s*(?:min)?', (value or '').strip(), re.I)
    return 60*int(match[1] or 0)+int(match[2] or 0) if match else 0


def parse(data, swiss=False):
    for feature in data['features']:
        tags = feature['properties']
        if not swiss and (
            tags.get('network') in {'iwn', 'nwn'}
            or tags.get('foot') in {'no', 'private'}
            or tags.get('sac_scale') not in {None, '', 'hiking'}
            or tags.get('complete') == 'no'
        ):
            continue
        name = ' '.join((tags.get('NOM_ITINERAIRE' if swiss else 'name') or '').split())
        if not name or not feature.get('geometry'):
            continue
        track = continuous(feature['geometry'])
        if len(track) < 2:
            continue
        length = sum(distance(a, b) for a, b in zip(track, track[1:]))
        if not .25 <= length <= (24 if swiss else 16):
            continue
        line = simplify(track)
        lon, lat = track[0]
        cell = f'{floor(lat)}_{floor(lon)}'
        identifier = tags['OBJECTID' if swiss else 'osm_id']
        kind = 'ch' if swiss else 'fr'
        duration = minutes(tags.get('DUREE')) if swiss else 0
        if not swiss and tags.get('type') not in {None, '', 'route', 'superroute'}:
            continue
        yield cell, [
            f'{kind}-{identifier}', name[:155], round(lat*100_000)/100_000, round(lon*100_000)/100_000,
            round(length, 3), int(distance(track[0],track[-1]) <= .022), duration, encode(line),
        ]


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('france', type=Path)
    parser.add_argument('geneva', type=Path)
    parser.add_argument('destination', type=Path)
    args = parser.parse_args()
    args.destination.mkdir(parents=True, exist_ok=True)
    by_cell = defaultdict(dict)
    france = json.loads(args.france.read_text())
    date = france['timeStamp'][:10]
    for key, row in parse(france):
        by_cell[key].setdefault(row[0], row)
    del france
    for key, row in parse(json.loads(args.geneva.read_text()), swiss=True):
        by_cell[key].setdefault(row[0], row)
    for cell, rows in sorted(by_cell.items()):
        (args.destination / f'{cell}.json').write_text(json.dumps(list(rows.values()), ensure_ascii=False, separators=(',', ':'))+'\n')
    all_rows = [row for rows in by_cell.values() for row in rows.values()]
    index = {'cells': sorted(by_cell), 'date': date, 'counts': {
        kind:sum(row[0].startswith(kind+'-') for row in all_rows) for kind in ('fr', 'ch')
    }}
    (args.destination / 'index.json').write_text(json.dumps(index, ensure_ascii=False, separators=(',', ':'))+'\n')
    print(index['counts'], len(by_cell), 'cells')


if __name__ == '__main__':
    main()
