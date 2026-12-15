"""Read-only pixel analysis of local, unscaled video-frame PNGs. Run from the repo root."""
from pathlib import Path
import hashlib
import json
from functools import lru_cache
from PIL import Image
import numpy as np

DIR = Path('output/devday-tone')
VIDEOS = {'a': 'b7l_Dhe1h8M', 'c': 'XkKdbPhIvbY', 'k': 'Fls_onRviPM'}
results = {'videos': VIDEOS, 'frames': {}, 'color': {}, 'type': {}, 'gallery': {}}


@lru_cache(maxsize=2)
def frame(key):
    stem = DIR / (VIDEOS[key[0]] + '-' + key[1:])
    info = json.loads(stem.with_suffix('.json').read_text())
    assert info['video'] == VIDEOS[key[0]] and info['author'] == 'OpenAI'
    assert abs(info['time'] - int(key[1:])) < .1 and info['readyState'] >= 2
    path = stem.with_suffix('.png')
    pixels = np.asarray(Image.open(path).convert('RGB'))
    assert pixels.shape[:2] == (info['height'], info['width'])
    results['frames'][key] = {**info, 'sha256': hashlib.sha256(path.read_bytes()).hexdigest()}
    return pixels


def cut(key, width, box):
    a = frame(key)
    x, y, right, bottom = [round(a.shape[1] * n / width) for n in box]
    return a[y:bottom, x:right].astype(np.int16), [x, y, right, bottom]


def sample(label, key, width, box, kind='chroma'):
    rgb, rect = cut(key, width, box)
    # Remove edges, then select saturated pixels or neutral light/dark pixels.
    area = np.lib.stride_tricks.sliding_window_view(rgb, (3, 3), axis=(0, 1))
    smooth = (np.ptp(area, axis=(3, 4)) <= 22).all(axis=2)
    middle = rgb[1:-1, 1:-1]
    keep = {'chroma': np.ptp(middle, axis=2) > 65,
            'light': middle.min(axis=2) > 200,
            'dark': middle.max(axis=2) < 70}[kind]
    points = middle[smooth & keep]
    assert len(points) >= 20, (key, label, len(points))
    color = np.rint(np.median(points, axis=0)).astype(int)
    results['color'][label] = dict(frame=key, xyxy=rect, filter=kind, count=len(points),
                                    hex='#%02X%02X%02X' % tuple(color))


for code in ('a', 'c'):
    sample(code+'Blue', code+'1', 640, (288, 148, 352, 212))
    sample(code+'Orange', code+'4', 640, (60, 80, 575, 284))
    sample(code+'Green', code+'7', 640, (273, 166, 377, 198))
    sample(code+'Purple', code+'7', 640, (393, 166, 463, 198))
    sample(code+'White', code+'7', 640, (162, 166, 265, 198), 'light')
    sample(code+'Black', code+'7', 640, (50, 50, 110, 110), 'dark')

for name, x in [('Blue', 162), ('Green', 323), ('White', 483), ('Orange', 642), ('Purple', 804)]:
    sample('icon'+name, 'k1380', 960, (x-24, 243, x+24, 291), 'light' if name=='White' else 'chroma')
sample('nameSide', 'k1455', 960, (365, 190, 715, 266))
sample('nameFront', 'k1470', 768, (165, 175, 608, 237))
sample('bar', 'k1550', 960, (689, 350, 750, 365))
sample('otherBar', 'k1550', 960, (475, 323, 535, 356), 'dark')
sample('blueSection', 'a413', 768, (366, 108, 437, 180))
sample('purpleSection', 'a640', 768, (378, 184, 425, 233))
sample('orangeText', 'c1200', 768, (187, 220, 419, 281))
for name, x in [('blue', 294), ('orange', 454), ('purple', 613)]:
    sample('time'+name, 'c125', 768, (x-6, 195, x+6, 207))


def height(label, key, box, threshold, screen):
    rgb, rect = cut(key, 960, box)
    # The count threshold rejects isolated stars, noise and compression artifacts.
    y, = np.where(np.count_nonzero(rgb.min(axis=2) >= threshold, axis=1) >= 6)
    h = int(y[-1] - y[0] + 1)
    results['type'][label] = dict(frame=key, xyxy=rect, threshold=threshold, height=h,
                                  top=int(y[0]+rect[1]), screenHeight=screen,
                                  percent=round(100 * h / screen, 2))


height('display', 'k1260', (284, 184, 683, 273), 200, 710)
height('subtitle', 'k1260', (318, 303, 650, 331), 195, 710)
height('meta', 'k1260', (358, 335, 610, 358), 89, 710)
height('heading', 'k1550', (63, 193, 290, 233), 198, 710)
height('qualifier', 'k1550', (63, 275, 207, 300), 160, 710)
height('value', 'k1550', (489, 266, 522, 282), 175, 710)
height('category', 'k1550', (479, 386, 532, 403), 175, 710)
for n in range(1, 13):
    path = Path('research/devday-visuals-20261215/frames') / f'{n:02}.png'
    rgb = np.asarray(Image.open(path).convert('RGB'))
    results['gallery'][str(n)] = {color: int(np.all(rgb == val, axis=2).sum())
                                   for color, val in [('orange', [255, 122, 61]), ('blue', [36, 168, 255])]}
    if n == 2:
        for name, box, channel, threshold in [
                ('ourHeading', (80, 300, 435, 375), 1, 198),
                ('ourQualifier', (80, 382, 352, 421), 1, 125),
                ('ourValue', (550, 195, 621, 235), 0, 175),
                ('ourCategory', (550, 496, 621, 539), 1, 175)]:
            x, y, right, bottom = box
            rows, = np.where(np.count_nonzero(rgb[y:bottom, x:right, channel] >= threshold, axis=1) >= 6)
            h = int(rows[-1] - rows[0] + 1)
            results['type'][name] = dict(frame='02.png', xyxy=box, channel=channel, threshold=threshold,
                                         height=h, top=int(y + rows[0]), screenHeight=len(rgb),
                                         percent=round(100 * h / len(rgb), 2))
print(json.dumps(results, ensure_ascii=False, indent=2))
