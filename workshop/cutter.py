"""Photo and boxes in, scissors outlines and the emptied table out. Everything on the processor.

SAM 2.1 (tiny) looks at the photo once and answers every box; LaMa paints over the places the things leave behind.
"""

from __future__ import annotations

import math
import os
import time
from dataclasses import dataclass, field

# A small file can unpack into a huge picture. OpenCV reads this once, when it is loaded.
os.environ.setdefault("OPENCV_IO_MAX_IMAGE_PIXELS", str(50_000_000))

import cv2
import numpy as np
import onnxruntime as ort

LOOK = 1024  # SAM sees the photo as a square of this size
GRID = 256  # and answers with masks of this size
PAINT = 512  # LaMa's fixed square
PAPER = 1600  # the scissors work at this length of the longer side, whatever the photo has
CLEAN = 0.5  # from this quality on a thing may act
CELL, ACROSS, STAGE = 240, 4, (72, 46, 52)  # the line-up: so large is one actor, so many stand side by side, on this blue

MEAN = np.array([0.485, 0.456, 0.406], np.float32)
STD = np.array([0.229, 0.224, 0.225], np.float32)


class BadPhoto(ValueError):
    """The photo cannot be used. The text may be shown to the visitor."""


@dataclass
class Cut:
    id: str
    outline: list[float]
    box: dict[str, float]
    colour: str
    quality: float
    inside: str | None = None  # it lies on or in this other thing, whose cut-out shows it too
    why: dict[str, float] = field(default_factory=dict)  # the parts of the quality, for tuning


def cores() -> int:
    """How many cores are ours. In a sandbox the system shows all 96 of the machine, and 96 threads on 4 cores crawl."""
    if os.environ.get("CORES", "").isdigit():
        return max(1, int(os.environ["CORES"]))
    n = len(os.sched_getaffinity(0))
    try:
        quota, period = open("/sys/fs/cgroup/cpu.max").read().split()
        return max(1, min(n, round(int(quota) / int(period))))
    except (OSError, ValueError):
        return n


def ramp(v: float, low: float, high: float) -> float:
    return float(np.clip((v - low) / (high - low), 0, 1))


def disc(r: int) -> np.ndarray:
    return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))


def decode(data: bytes) -> np.ndarray:
    try:
        photo = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)  # also turns it as its EXIF tag says
    except cv2.error:
        photo = None
    if photo is None:
        raise BadPhoto("This is not a photo that can be opened.")
    if min(photo.shape[:2]) < 64:
        raise BadPhoto("This photo is too small.")
    return photo


# ---------------------------------------------------------------- the scissors


def snip(mask: np.ndarray) -> tuple[np.ndarray, float]:
    """Cut along the mask like a person with scissors: one piece, no holes, no frayed edge, a hair of table around it.

    Returns the smooth mask and the share of the thing that is in this one piece.
    """
    size = max(8.0, float(np.sqrt(mask.sum())))
    close, soft = max(1, round(size * 0.04)), max(0.8, size * 0.015)
    pad = close * 2 + 8
    # At the border of the photo the thing goes on; empty ground there would round its corners off.
    m = cv2.copyMakeBorder(mask, pad, pad, pad, pad, cv2.BORDER_REPLICATE)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, disc(close))
    # Threads thinner than a scissors cut: cables, reflections, the crack between two plates.
    thin = max(1, round(size * 0.012))
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, disc(thin)) if m.sum() else m
    n, label, stat, _ = cv2.connectedComponentsWithStats(m)
    if n < 2:
        return np.zeros_like(mask), 0.0
    big = 1 + int(stat[1:, 4].argmax())
    whole = float(stat[big, 4] / stat[1:, 4].sum())
    line, _ = cv2.findContours((label == big).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    m = np.zeros_like(m)
    cv2.drawContours(m, line, -1, 1, -1)
    f = cv2.GaussianBlur(m.astype(np.float32), (0, 0), soft)
    f = cv2.GaussianBlur((f > 0.5).astype(np.float32), (0, 0), soft)
    m = (f > 0.38).astype(np.uint8)
    return m[pad:-pad, pad:-pad], whole


def crosses(p: np.ndarray) -> bool:
    """Whether a closed line of points crosses itself."""
    a, b = p, np.roll(p, -1, 0)
    d = b - a

    def side(o, v, q):
        return v[:, None, 0] * (q[None, :, 1] - o[:, None, 1]) - v[:, None, 1] * (q[None, :, 0] - o[:, None, 0])

    s, e = side(a, d, a), side(a, d, b)
    hit = (s * e < 0) & ((s * e < 0).T)
    return bool(hit.any())


def line_of(mask: np.ndarray) -> np.ndarray | None:
    """The border of a smooth mask as 24 to 240 points, clockwise, in pixels."""
    # A frame of empty pixels, so that things at the border of the photo are closed there as well.
    m = cv2.copyMakeBorder(mask, 1, 1, 1, 1, cv2.BORDER_CONSTANT, value=0)
    lines, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    if not lines:
        return None
    raw = max(lines, key=cv2.contourArea)
    if cv2.contourArea(raw) < 30:
        return None
    eps = max(0.8, float(np.sqrt(cv2.contourArea(raw))) * 0.004)
    p = None
    for _ in range(12):
        p = cv2.approxPolyDP(raw, eps, True)[:, 0].astype(np.float64)
        if len(p) <= 240 and not crosses(p):
            break
        eps = eps * 1.4 if len(p) > 240 else eps * 0.7
    if len(p) > 240 or len(p) < 3 or crosses(p):
        p = cv2.convexHull(raw)[:, 0].astype(np.float64)
        p = p[:: max(1, int(np.ceil(len(p) / 240)))]
    while len(p) < 24:  # halve the longest side: the shape stays, the count is met
        gap = np.linalg.norm(np.roll(p, -1, 0) - p, axis=1)
        i = int(gap.argmax())
        p = np.insert(p, i + 1, (p[i] + p[(i + 1) % len(p)]) / 2, 0)
    if cv2.contourArea(p.astype(np.float32), True) < 0:
        p = p[::-1]
    return p - 0.5  # one pixel of frame, half a pixel to its middle


def cut_off(p: np.ndarray, w: int, h: int) -> float:
    """The share of the line that runs along the border of the photo, where the thing really goes on."""
    q = np.roll(p, -1, 0)
    long = np.linalg.norm(q - p, axis=1)
    on = np.zeros(len(p), bool)
    for axis, end in ((0, w), (1, h)):
        on |= (p[:, axis] < 2) & (q[:, axis] < 2)
        on |= (p[:, axis] > end - 3) & (q[:, axis] > end - 3)
    return float(long[on].sum() / max(1e-6, long.sum()))


# ---------------------------------------------------------------- the cutter


class Cutter:
    def __init__(self, models: str, threads: int | None = None):
        ort.set_default_logger_severity(3)
        self.cores = threads or cores()
        o = ort.SessionOptions()
        o.intra_op_num_threads = self.cores
        o.add_session_config_entry("session.force_spinning_stop", "1")  # three models share the cores, one after another
        cv2.setNumThreads(self.cores)

        def load(name: str) -> ort.InferenceSession:
            return ort.InferenceSession(os.path.join(models, name), o, providers=["CPUExecutionProvider"])

        self.eye = load("vision_encoder.onnx")
        self.hand = load("prompt_encoder_mask_decoder.onnx")
        self.brush = load("inpainting_lama_2025jan.onnx")
        self.models = ["sam2.1-hiera-tiny", "lama"]

    def warm(self) -> None:
        """The first run is slow because memory is laid out. Better now than with a visitor waiting."""
        grey = np.full((96, 128, 3), 128, np.uint8)
        self.ask(self.look(grey), np.array([[0.2, 0.2, 0.8, 0.8]] * 8, np.float32))
        self.paint(np.full((PAINT, PAINT, 3), 128, np.uint8), np.eye(PAINT, dtype=np.uint8))

    def cut(self, data: bytes, things: list[dict]) -> dict:
        """things: [{id, box: [x0, y0, x1, y1], up: degrees clockwise until it stands}], the box in fractions of the photo."""
        ms, t0 = {}, time.perf_counter()

        def lap(name: str, since: float) -> float:
            now = time.perf_counter()
            ms[name] = round((now - since) * 1000)
            return now

        photo = decode(data)
        t = lap("decode", t0)
        seen = self.look(photo)
        t = lap("look", t)
        boxes = np.array([a["box"] for a in things], np.float32)
        masks, cuts = self.outlines(photo, seen, boxes, [a["id"] for a in things])
        t = lap("cut", t)
        empty = self.clear(photo, [m for m, c in zip(masks, cuts) if c.quality >= 0.4])
        jpeg = cv2.imencode(".jpg", empty, [cv2.IMWRITE_JPEG_QUALITY, 88])[1].tobytes()
        t = lap("empty", t)
        row = line_up(photo, masks, cuts, [a.get("up", 0) for a in things])
        lap("row", t)
        lap("total", t0)
        return {"things": cuts, "empty": jpeg, "row": row, "ms": ms}

    def look(self, photo: np.ndarray) -> list[np.ndarray]:
        how = cv2.INTER_AREA if max(photo.shape[:2]) > LOOK else cv2.INTER_CUBIC
        x = cv2.resize(photo, (LOOK, LOOK), interpolation=how)[:, :, ::-1].astype(np.float32) / 255
        return self.eye.run(None, {"pixel_values": ((x - MEAN) / STD).transpose(2, 0, 1)[None]})

    def ask(self, seen: list[np.ndarray], boxes: np.ndarray, middle: bool = False) -> tuple[np.ndarray, np.ndarray]:
        """Three masks for each box: how sure SAM is, and its raw answer (over 0 is inside)."""
        k = len(boxes)
        points = (boxes[:, :2] + boxes[:, 2:]) / 2 * LOOK if middle else np.zeros((k, 2), np.float32)
        out = self.hand.run(["iou_scores", "pred_masks"], {
            "input_points": points.reshape(k, 1, 1, 2).astype(np.float32),
            "input_labels": np.full((k, 1, 1), 1 if middle else -10, np.int64),  # -10: no point here
            "input_boxes": (boxes * LOOK).reshape(k, 1, 4).astype(np.float32),
            **{f"image_embeddings.{i}": np.repeat(e, k, 0) for i, e in enumerate(seen)},
        })
        return out[0][:, 0], out[1][:, 0]

    def outlines(self, photo, seen, boxes, ids) -> tuple[list[np.ndarray], list[Cut]]:
        # Boxes named by Claude are a little off. Each is asked three times: as it is, smaller, larger.
        size = np.tile(boxes[:, 2:] - boxes[:, :2], 2) * np.array([-1, -1, 1, 1], np.float32)
        tries = [self.ask(seen, np.clip(boxes + size * g, 0, 1)) for g in (0, -0.04, 0.05)]
        # The middle of the box as a hint: the bowl with its fruit, not the bowl without.
        tries.append(self.ask(seen, boxes, middle=True))
        picks, notes = [], []
        for i, box in enumerate(boxes):
            best = [self.best(sure[i], raw[i], box) for sure, raw in tries]
            top = max(range(len(tries)), key=lambda j: best[j][0])
            score, raw, note = best[top]
            m = raw > 0
            same = [float((m & (o[1] > 0)).sum() / max(1, (m | (o[1] > 0)).sum())) for j, o in enumerate(best) if j != top]
            picks.append(raw)
            same = float(np.mean(sorted(same)[1:]))  # one of them may have seen something else in the box
            if top == len(tries) - 1:  # the hint is there to get a different answer, so a firm one will do
                same = max(same, 0.9 * note["firm"])
            notes.append({**note, "same": same})

        h, w = photo.shape[:2]
        f = PAPER / max(h, w)
        W, H = round(w * f), round(h * f)
        masks, cuts = [], []
        small = cv2.resize(photo, (W, H), interpolation=cv2.INTER_AREA if f < 1 else cv2.INTER_LINEAR)
        lab = cv2.cvtColor(small, cv2.COLOR_BGR2LAB).astype(np.float32)
        # Where two things claim the same place, the surer one gets it, unless one lies on the other.
        flat = [p > 0 for p in picks]
        for i in range(len(picks)):
            for j in range(i):
                both = flat[i] & flat[j]
                less = min(flat[i].sum(), flat[j].sum())
                if both.any() and both.sum() < 0.6 * less:
                    mine = picks[i] > picks[j]
                    picks[i] = np.where(both & ~mine, -1, picks[i])
                    picks[j] = np.where(both & mine, -1, picks[j])
        for i, raw in enumerate(picks):
            big = (cv2.resize(raw, (W, H), interpolation=cv2.INTER_CUBIC) > 0).astype(np.uint8)
            m, whole = snip(big)
            line = line_of(m)
            masks.append(m)
            if line is None:
                x0, y0, x1, y1 = (float(v) for v in boxes[i])
                line = np.array([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) * [W, H]
                note = {}
                quality, colour = 0.0, "#808080"
                while len(line) < 24:
                    line = np.stack([line, (line + np.roll(line, -1, 0)) / 2], 1).reshape(-1, 2)
            else:
                note = {**notes[i], "whole": whole, "edge": self.edge(lab, m), "off": cut_off(line, W, H)}
                quality = self.quality(note)
                core = cv2.erode(m, disc(3))
                b, g, r = cv2.mean(small, core if core.any() else m)[:3]
                colour = f"#{round(r):02x}{round(g):02x}{round(b):02x}"
            p = np.clip(line / [W, H], 0, 1)
            (x0, y0), (x1, y1) = p.min(0), p.max(0)
            cuts.append(Cut(
                id=ids[i], outline=[round(float(v), 4) for v in p.reshape(-1)],
                box={"x": round(float(x0), 4), "y": round(float(y0), 4), "w": round(float(x1 - x0), 4), "h": round(float(y1 - y0), 4)},
                colour=colour, quality=quality, why=note,
            ))
        self.pairs(masks, cuts)
        return masks, cuts

    @staticmethod
    def best(sure: np.ndarray, raw: np.ndarray, box: np.ndarray) -> tuple[float, np.ndarray, dict]:
        """The one of three masks that fits the box best."""
        x0, y0, x1, y1 = (box * GRID).tolist()
        found = (-1.0, raw[0], {"sure": 0.0, "firm": 0.0, "fit": 0.0, "spill": 1.0, "full": 0.0})
        for s, m in zip(sure, raw):
            on = m > 0
            n = int(on.sum())
            if n < 12:
                continue
            firm = float((m > 1).sum() / max(1, (m > -1).sum()))  # does it stay the same when one is stricter
            xs, ys = np.where(on.any(0))[0], np.where(on.any(1))[0]
            a0, b0, a1, b1 = xs[0], ys[0], xs[-1] + 1, ys[-1] + 1
            both = max(0, min(x1, a1) - max(x0, a0)) * max(0, min(y1, b1) - max(y0, b0))
            fit = both / ((x1 - x0) * (y1 - y0) + (a1 - a0) * (b1 - b0) - both)
            yy, xx = max(0, int(y0) - 3), max(0, int(x0) - 3)
            spill = 1 - float(on[yy:int(y1) + 4, xx:int(x1) + 4].sum()) / n
            line, _ = cv2.findContours(on.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
            full = n / max(1.0, cv2.contourArea(cv2.convexHull(np.concatenate(line))))
            score = float(s) * firm**0.5 * (0.35 + 0.65 * fit) * (1 - spill) * (0.6 + 0.4 * min(1, full))
            if score > found[0]:
                found = (score, m, {"sure": float(s), "firm": firm, "fit": float(fit), "spill": spill, "full": float(min(1, full))})
        return found

    @staticmethod
    def edge(lab: np.ndarray, m: np.ndarray) -> float:
        """How different the thing looks from the ground right next to it, in steps of the Lab colour space."""
        r = max(3, round(float(np.sqrt(m.sum())) * 0.03))
        ys, xs = np.where(m)
        a, b, c, d = max(0, ys.min() - 3 * r), ys.max() + 3 * r, max(0, xs.min() - 3 * r), xs.max() + 3 * r
        m, lab = m[a:b, c:d], lab[a:b, c:d]
        inner, outer = m - cv2.erode(m, disc(r)), cv2.dilate(m, disc(2 * r)) - cv2.dilate(m, disc(r))
        # Compared piece by piece along the edge, because a thing may be darker than the table on one side only.
        k = (8 * r + 1, 8 * r + 1)
        near = []
        for ring in (inner, outer):
            w = cv2.blur(ring.astype(np.float32), k)
            near.append((cv2.blur(lab * ring[:, :, None], k) / np.maximum(w, 1e-4)[:, :, None], w))
        on = (cv2.dilate(m, disc(1)) > cv2.erode(m, disc(1))) & (near[0][1] > 0.01) & (near[1][1] > 0.01)
        if not on.any():
            return 0.0
        return float(np.linalg.norm(near[0][0] - near[1][0], axis=2)[on].mean())

    @staticmethod
    def quality(n: dict) -> float:
        parts = [
            ramp(n["sure"], 0.6, 0.88), ramp(n["firm"], 0.6, 0.88), ramp(n["fit"], 0.45, 0.82),
            ramp(n["same"], 0.5, 0.92), ramp(n["whole"], 0.5, 0.95), ramp(n["edge"], 3, 14), ramp(1 - n["spill"], 0.6, 0.95),
            ramp(n["full"], 0.1, 0.5),
        ]
        # One bad sign is enough to spoil a cut, so they are multiplied, softened so that eight small doubts do not add up.
        return round(float(np.prod(np.maximum(parts, 0.02)) ** 0.6) * (1 - 0.8 * n["off"]), 3)

    @staticmethod
    def pairs(masks: list[np.ndarray], cuts: list[Cut]) -> None:
        """Nothing may be on stage twice: not as two boxes on one thing, not as a cup and the cup on its saucer."""
        area = [float(m.sum()) for m in masks]
        on: dict[int, list[int]] = {}
        for i in range(len(cuts)):
            for j in range(i):
                if not cuts[i].quality or not cuts[j].quality:
                    continue
                both = float((masks[i] & masks[j]).sum())
                lo, hi = (i, j) if area[i] < area[j] else (j, i)
                if both / (area[i] + area[j] - both) > 0.7:
                    worse = i if cuts[i].quality <= cuts[j].quality else j
                    cuts[worse].quality = 0.0
                elif both > 0.7 * area[lo]:
                    on.setdefault(hi, []).append(lo)
        for hi, los in on.items():
            los = [lo for lo in los if cuts[lo].quality >= CLEAN]
            for lo in los:
                cuts[lo].inside = cuts[hi].id
            if not los or cuts[hi].quality < CLEAN:
                continue
            if sum(area[lo] for lo in los) > 0.08 * area[hi]:
                cuts[hi].quality = min(cuts[hi].quality, 0.45)  # a plate full of things: the things act
            else:
                for lo in los:
                    cuts[lo].quality = min(cuts[lo].quality, 0.45)  # a label or a button: the whole acts

    # ---------------------------------------------------------------- the emptied table

    def clear(self, photo: np.ndarray, masks: list[np.ndarray]) -> np.ndarray:
        h, w = photo.shape[:2]
        if not masks:
            return photo.copy()
        hole = cv2.resize(gaps(photo, masks), (w, h), interpolation=cv2.INTER_LINEAR)
        whole = cv2.resize(photo, (PAINT, PAINT), interpolation=cv2.INTER_AREA if max(h, w) > PAINT else cv2.INTER_CUBIC)
        gap = (cv2.resize(hole, (PAINT, PAINT), interpolation=cv2.INTER_AREA) > 0.02).astype(np.uint8)
        # LaMa turns the middle of wide gaps into grey mud. On a picture half as large the same gap is half as wide,
        # and it gets colours and lines right; the large picture then only adds the grain.
        n = PAINT // 2
        few = self.paint(cv2.resize(whole, (n, n), interpolation=cv2.INTER_AREA), cv2.dilate(gap, disc(1))[::2, ::2])
        few = cv2.resize(few, (PAINT, PAINT), interpolation=cv2.INTER_CUBIC)
        fine = self.paint(whole, gap)
        fine = np.where(gap[:, :, None] > 0, fine, whole).astype(np.float32)
        y = few + 0.8 * (fine - cv2.GaussianBlur(fine, (0, 0), 3))
        y = cv2.resize(y, (w, h), interpolation=cv2.INTER_CUBIC)
        soft = cv2.GaussianBlur(hole, (0, 0), max(1.0, max(h, w) / 400))[:, :, None]
        return np.clip(y * soft + photo * (1 - soft), 0, 255).astype(np.uint8)

    def paint(self, picture: np.ndarray, gap: np.ndarray) -> np.ndarray:
        """LaMa on a square picture of at most 512; a smaller one is surrounded by its own mirror image."""
        n = len(picture)
        a = (PAINT - n) // 2
        b = PAINT - n - a
        x, m = (cv2.copyMakeBorder(v, a, b, a, b, cv2.BORDER_REFLECT_101) for v in (picture, gap))
        y = self.brush.run(None, {  # this LaMa was exported for blue, green, red
            "image": x.astype(np.float32).transpose(2, 0, 1)[None] / 255,
            "mask": m.astype(np.float32)[None, None],
        })[0][0].transpose(1, 2, 0)
        return y[a:a + n, a:a + n].astype(np.float32)


def line_up(photo: np.ndarray, masks: list[np.ndarray], cuts: list[Cut], ups: list[float]) -> bytes:
    """The actors as the audience will see them: alone, upright, with a paper rim on a dark ground. The number is the place in the list."""
    h, w = photo.shape[:2]
    actors = [i for i, c in enumerate(cuts) if c.quality >= CLEAN]
    page = np.full((max(1, math.ceil(len(actors) / ACROSS)) * CELL, ACROSS * CELL, 3), STAGE, np.uint8)
    for at, i in enumerate(actors):
        m = cv2.resize(masks[i], (w, h), interpolation=cv2.INTER_NEAREST)
        a = math.radians(ups[i])
        turn = np.array([[math.cos(a), -math.sin(a)], [math.sin(a), math.cos(a)]])  # y points down, so this is clockwise
        p = cv2.findNonZero(m).reshape(-1, 2) @ turn.T
        low, high = p.min(0), p.max(0)
        k = CELL * 0.8 / max(1.0, float((high - low).max()))
        move = np.hstack([turn * k, (CELL / 2 - (low + high) / 2 * k).reshape(2, 1)])
        how = cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC
        alone = cv2.warpAffine(photo, move, (CELL, CELL), flags=how, borderMode=cv2.BORDER_REPLICATE)
        inside = cv2.warpAffine(m * 255, move, (CELL, CELL), flags=cv2.INTER_LINEAR) > 127
        cell = page[at // ACROSS * CELL:, at % ACROSS * CELL:][:CELL, :CELL]
        cell[cv2.dilate(inside.astype(np.uint8), disc(4)) > 0] = 255
        cell[inside] = alone[inside]
        cv2.putText(cell, str(i + 1), (8, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (90, 220, 255), 2, cv2.LINE_AA)
    return cv2.imencode(".jpg", page, [cv2.IMWRITE_JPEG_QUALITY, 85])[1].tobytes()


def gaps(photo: np.ndarray, masks: list[np.ndarray]) -> np.ndarray:
    """What has to be painted over: the things, a margin, and their shadows, 0 to 1, at half the size of the masks."""
    h, w = (max(1, v // 2) for v in masks[0].shape)
    masks = [cv2.resize(m, (w, h), interpolation=cv2.INTER_NEAREST) for m in masks]
    lab = cv2.cvtColor(cv2.resize(photo, (w, h), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2LAB).astype(np.float32)
    lab = cv2.GaussianBlur(lab, (0, 0), 1.5)
    things = np.max(masks, 0)
    hole = np.zeros((h, w), np.uint8)
    for m in masks:
        if not m.any():
            continue
        size = float(np.sqrt(m.sum()))
        far = max(10, round(size * 0.3))
        x, y, a, b = cv2.boundingRect(m)
        x0, y0, x1, y1 = max(0, x - 2 * far), max(0, y - 2 * far), min(w, x + a + 2 * far), min(h, y + b + 2 * far)
        near, col, other = m[y0:y1, x0:x1], lab[y0:y1, x0:x1], things[y0:y1, x0:x1]
        away = cv2.distanceTransform(1 - near, cv2.DIST_L2, 5)
        grown = (away <= max(6, w / 120, size * 0.04)).astype(np.uint8)
        ground = (away > far * 0.6) & (away < far * 1.6) & (other == 0)
        if ground.sum() > 50:
            tone = np.median(col[ground], 0)
            step = col - tone
            # A shadow is the table, only darker: less light, black only right under the thing, nearly the same colour.
            dark = (step[:, :, 0] < -14) & ((col[:, :, 0] > 0.4 * tone[0]) | (away < far * 0.45))
            dark &= (np.hypot(step[:, :, 1], step[:, :, 2]) < 26) & (away < far) & (other == 0)
            dark = cv2.morphologyEx(dark.astype(np.uint8), cv2.MORPH_OPEN, disc(2))
            ring = (away < far) & (away > 0)
            if dark.sum() < 0.5 * ring.sum():
                n, label = cv2.connectedComponents(np.maximum(dark, grown))
                grown = np.isin(label, np.unique(label[near > 0])).astype(np.uint8) & np.maximum(dark, grown)
                grown = cv2.dilate(grown, disc(3))
        hole[y0:y1, x0:x1] |= grown
    return hole.astype(np.float32)
