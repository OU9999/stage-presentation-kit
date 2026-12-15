"""Verify observed DevDay screens and measure painted areas without modifying PNGs."""
import hashlib
import json
import math
from pathlib import Path
import runpy
import subprocess

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
HERE = ROOT / "output/devday-iterations/final"
OUT = ROOT / "output/wiki-order/preview/markdown"
flat_paints = runpy.run_path(str(ROOT / "scripts/personal-palette-frames.py"))["flat_paints"]
palette = json.loads(subprocess.check_output(
    ["node", "-p", "JSON.stringify(require('./examples/devday-markdown/devday.cjs').palette)"], cwd=ROOT))


def read(name):
    with Image.open(HERE / (name + ".png")) as im:
        rgb = np.asarray(im.convert("RGB"), dtype=np.uint32)
    return (rgb[:, :, 0] << 16) + (rgb[:, :, 1] << 8) + rgb[:, :, 2]


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def ranges(mask):
    indices = np.flatnonzero(mask)
    return [[int(x[0]), int(x[-1])] for x in np.split(indices, np.flatnonzero(np.diff(indices) > 1)+1) if len(x)]


swatches = read("swatches")
inks = {key: int(value[1:], 16) for key, value in palette.items()}
for i, value in enumerate(inks.values()):
    assert np.all(swatches[:, 64*i:64*(i+1)] == value)
assert digest(OUT / "photos/write.jpg") == digest(ROOT / "assets/photos/write.jpg")
for deck in ["visuals", "study", "launch", "limits"]:
    assert digest(OUT / (deck+".md")) == digest(ROOT / "examples/devday-markdown" / deck / "slides.md")

states = json.loads((HERE / "observed.json").read_text())
extra = json.loads((HERE / "extra.json").read_text())
assert len(set(s["key"] for s in states)) == len(states) == 124
assert len(extra["checks"]) == 13 and len(extra["charts"]) == 12
for metric in extra["charts"]:
    assert all(x >= -0.1 and y >= -0.1 and r <= 1280.1 and b <= 720.1 for _, x, y, r, b in metric["positions"])
for group in extra["fonts"].values():
    assert all(x["fonts"] and all(font["familyName"] == "Pretendard Variable" for font in x["fonts"]) for x in group)
assert [row[0] for row in extra["phases"][1]["pts"]] == ["48초", "41초", "35초"]
assert extra["phases"][1]["pts"] == extra["phases"][2]["pts"][::2]
report = {"swatches": palette, "states": {}, "inkBounds": {}}
for state in states:
    key = state["key"]
    assert not state["failures"], key
    item = {"sha256": digest(HERE / (key+".png"))}
    report["states"][key] = item
    if "-stage-" not in key:
        continue
    pixels = read(key)
    rect = state["rect"]
    assert pixels.shape == (round(rect["height"]), round(rect["width"]))
    if state["image"]:
        assert state["image"]["path"] == "./photos/write.jpg"
        b = state["image"]["placement"]
        assert abs(b["width"]/b["height"] - 1600/1067) < 0.001
        pixels[math.floor(b["top"]-rect["y"]):math.ceil(b["bottom"]-rect["y"]),
               math.floor(b["left"]-rect["x"]):math.ceil(b["right"]-rect["x"])] = 0
    paints = flat_paints(pixels, 8)
    assert set(paints).issubset(palette.values()), (key, paints)
    item["solid8"] = sorted(paints)
    item["accentPixels"] = {k: int(np.count_nonzero(pixels == inks[k])) for k in list(inks)[5:]}
    if key.endswith("-detail") or key.startswith("visuals-9-"):
        assert sum(s["name"].startswith("link-name") for s in state["sizes"]) == 3
    if key.startswith("visuals-10-"):
        assert any(s["name"] == "P" and len(s["lines"]) == 2 for s in state["sizes"])
    if key.startswith("visuals-11-"):
        assert any(s["name"] == "PRE" and s["text"].splitlines() == extra["code"]["lines"]
                   and len(s["lines"]) == 6 for s in state["sizes"])
    if state["columns"]:
        rendered = [c["height"] for c in state["columns"]]
        values = [int(c["value"][:-1]) for c in state["columns"]]
        assert all(abs(h - max(rendered)*v/max(values)) < .05 for h, v in zip(rendered, values))
        item["barHeights"] = rendered

# In this slide the left column contains only the title and note. The first
# value and the labels below the baseline are isolated from strokes and axes.
chart = read("visuals-2-stage-1280")
for role, (left, right, top, bottom) in {
    "headingAndNote": (60, 515, 200, 500), "firstValue": (570, 660, 125, 225),
    "categoryLabels": (544, 1210, 501, 590)
}.items():
    region = chart[top:bottom, left:right]
    ys = ranges(np.any(((region >> 16) & 255) >= 100, axis=1))
    report["inkBounds"][role] = [[a+top, b+top, b-a+1] for a, b in ys]
(HERE / "paints.json").write_text(json.dumps(report, indent=2, ensure_ascii=False)+"\n")
print(len(states), "screens,", sum("solid8" in it for it in report["states"].values()), "stage scans")
print(report["inkBounds"])
