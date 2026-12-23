"""Contact sheets of a run of tools/try-eyes.mjs: names and outlines, the actors on a dark ground, the emptied table.

python sheets.py <folder of the run> <folder for the sheets>
"""

import json
import sys
from pathlib import Path

import cv2
import numpy as np

W, ROWS = 560, 4
DARK = (48, 30, 36)


def label(pic, text, at, colour):
    x, y = max(2, min(int(at[0]), pic.shape[1] - 8 * len(text))), max(12, int(at[1]))
    cv2.putText(pic, text, (x, y), 0, 0.42, (0, 0, 0), 3, cv2.LINE_AA)
    cv2.putText(pic, text, (x, y), 0, 0.42, colour, 1, cv2.LINE_AA)


def row(folder: Path, r: dict) -> np.ndarray | None:
    photo = cv2.imread(str(folder / f"{r['id']}.jpg"))
    if photo is None:
        return None
    h = round(photo.shape[0] * W / photo.shape[1])
    photo = cv2.resize(photo, (W, h), interpolation=cv2.INTER_AREA)
    lines, dark, empty = photo.copy(), np.full_like(photo, DARK), np.full_like(photo, DARK)
    seen = {t["id"]: t for t in r.get("look", {}).get("seen", {}).get("things", [])}
    names = []
    for c in r.get("cut", {}).get("things", []):
        p = np.int32(np.array(c["outline"]).reshape(-1, 2) * [W, h])
        good = c["quality"] >= 0.5
        if good:
            m = np.zeros((h, W), np.uint8)
            cv2.fillPoly(m, [p], 255, cv2.LINE_AA)
            a = m[:, :, None] / 255
            dark = (photo * a + dark * (1 - a)).astype(np.uint8)
        colour = (255, 255, 255) if good else (90, 90, 255)
        cv2.polylines(lines, [p], True, colour, 2 if good else 1, cv2.LINE_AA)
        t = seen[c["id"]]
        b = t["box"]
        cv2.rectangle(lines, (int(b["x"] * W), int(b["y"] * h)), (int((b["x"] + b["w"]) * W), int((b["y"] + b["h"]) * h)), (0, 220, 255), 1)
        names.append((f"{t['name']} {c['quality']:.2f}" + (f" up{t['up']}" if t["up"] else ""), p.mean(0) - [35, 0], colour))
    for n in names:
        label(lines, *n)
    e = cv2.imread(str(folder / f"{r['id']}-empty.jpg"))
    if e is not None:
        empty = cv2.resize(e, (W, h), interpolation=cv2.INTER_AREA)
    label(lines, f"{r['id']} {r.get('problem', '')[:60]}", (4, 14), (0, 255, 255))
    return np.hstack([lines, dark, empty])


if __name__ == "__main__":
    src, dst = Path(sys.argv[1]), Path(sys.argv[2])
    dst.mkdir(parents=True, exist_ok=True)
    rows = [x for r in json.loads((src / "eyes.json").read_text())["results"] if (x := row(src, r)) is not None]
    for i in range(0, len(rows), ROWS):
        cv2.imwrite(str(dst / f"eyes-{i // ROWS + 1}.jpg"), np.vstack(rows[i:i + ROWS]), [cv2.IMWRITE_JPEG_QUALITY, 80])
