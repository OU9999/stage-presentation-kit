"""Check screenshots of authored Stage graphics for uniform paint and bright surfaces."""
import argparse
import hashlib
import io
import json
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image, ImageCms


ROOT = Path(__file__).resolve().parents[1]


def changes_in_windows(changes, height, width):
    sums = np.pad(changes, ((1, 0), (1, 0))).cumsum(0, dtype=np.int64).cumsum(1)
    return sums[height:, width:] - sums[:-height, width:] - sums[height:, :-width] + sums[:-height, :-width]


def flat_paints(pixels, side):
    if min(pixels.shape) < side:
        return {}
    horizontal = changes_in_windows(pixels[:, 1:] != pixels[:, :-1], side, side - 1)
    vertical = changes_in_windows(pixels[1:, :] != pixels[:-1, :], side - 1, side)
    ys, xs = np.nonzero((horizontal == 0) & (vertical == 0))
    if not len(xs):
        return {}
    colors, indexes = np.unique(pixels[ys, xs], return_index=True)
    return {f'#{color:06x}': [int(xs[i]), int(ys[i])] for color, i in zip(colors, indexes)}


def long_ink_line(mask):
    # A divider painted with body ink can be one pixel tall and escape every square probe.
    for axis, rows in [('horizontal', mask), ('vertical', mask.T)]:
        limit = max(160, round(rows.shape[1] * 0.35))
        for cross, row in enumerate(rows):
            if np.count_nonzero(row) < limit:
                continue
            edges = np.flatnonzero(np.diff(np.pad(row, 1).astype(np.int8)))
            spans = edges[1::2] - edges[::2]
            if spans.size and spans.max() >= limit:
                i = np.argmax(spans)
                return dict(axis=axis, cross=cross, start=int(edges[i * 2]), length=int(spans[i]))
    return None


def reference_paints(path, palette):
    # The browser encodes CSS sRGB in the display profile before quantizing to PNG.
    with Image.open(path) as image:
        profile = image.info.get('icc_profile')
        if image.format != 'PNG' or not profile or image.size != (len(palette) * 64, 64):
            raise ValueError('Use a profiled PNG of one 64×64 CSS swatch per role, in palette order.')
        rgb = image.convert('RGB')
    swatches = Image.new('RGB', (len(palette), 1))
    swatches.putdata([tuple(bytes.fromhex(value[1:])) for value in palette.values()])
    predicted = ImageCms.profileToProfile(swatches, ImageCms.createProfile('sRGB'),
                                          ImageCms.ImageCmsProfile(io.BytesIO(profile)))
    observed = {}
    for i, role in enumerate(palette):
        square = rgb.crop((i * 64, 0, (i + 1) * 64, 64))
        paint = square.getpixel((32, 32))
        if any(low != high for low, high in square.getextrema()):
            raise ValueError(f'{role}: calibration swatch is not a solid color')
        # Skia and LittleCMS can round a transformed channel to adjacent integers.
        if max(abs(a - b) for a, b in zip(paint, predicted.getpixel((i, 0)))) > 1:
            raise ValueError(f'{role}: swatch does not encode its declared sRGB role')
        observed[role] = '#%02x%02x%02x' % paint
    if len(set(observed.values())) != len(palette):
        raise ValueError('The display profile merges distinct roles.')
    return profile, observed


def inspect(path, palette, reference=None):
    with Image.open(path) as image:
        if image.format != 'PNG':
            raise ValueError(f'{path} must be a PNG screenshot')
        profile = image.info.get('icc_profile')
        if reference:
            if profile != reference[0]:
                raise ValueError(f'{path}: screenshot and reference display profiles differ')
            palette = reference[1]
        rgb = np.asarray(image.convert('RGB'), dtype=np.uint32)
    pixels = (rgb[:, :, 0] << 16) | (rgb[:, :, 1] << 8) | rgb[:, :, 2]
    colors = set(palette.values())
    surfaces = {palette[role] for role in ('canvas', 'panel', 'rule')}
    # Allow glyph antialiasing and thin strokes. A solid square has no glyph edge in it.
    large = max(32, round(min(pixels.shape) / 20))
    bad_paint = {c: xy for c, xy in flat_paints(pixels, 8).items() if c not in colors}
    bad_surface = {c: xy for c, xy in flat_paints(pixels, large).items() if c not in surfaces}
    divider = long_ink_line(pixels == int(palette['ink'][1:], 16))
    return dict(path=str(path), sha256=hashlib.sha256(path.read_bytes()).hexdigest(),
                size=[pixels.shape[1], pixels.shape[0]], surfaceSquare=large,
                unlistedPaint=bad_paint, nonSurfaceFill=bad_surface,
                bodyInkDivider=divider, passed=not bad_paint and not bad_surface and divider is None)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('screens', nargs='+', type=Path)
    cli.add_argument('--output', type=Path)
    cli.add_argument('--palette-reference', type=Path,
                     help='PNG of the seven known CSS roles rendered by the same profiled browser')
    options = cli.parse_args()
    palette = json.loads(subprocess.check_output(
        ['node', '-p', "JSON.stringify(require('./lib/personal-palette.cjs').PERSONAL_PALETTE)"],
        cwd=ROOT, text=True))
    reference = reference_paints(options.palette_reference, palette) if options.palette_reference else None
    results = [inspect(p, palette, reference) for p in options.screens]
    report = dict(palette=palette, frames=results, passed=all(row['passed'] for row in results))
    if reference:
        report['reference'] = dict(path=str(options.palette_reference),
                                   sha256=hashlib.sha256(options.palette_reference.read_bytes()).hexdigest(),
                                   profileSha256=hashlib.sha256(reference[0]).hexdigest(), encodedPalette=reference[1])
    result = json.dumps(report, indent=2, ensure_ascii=False) + '\n'
    if options.output:
        options.output.write_text(result)
    else:
        print(result, end='')
    return 0 if report['passed'] else 1


if __name__ == '__main__':
    raise SystemExit(main())
