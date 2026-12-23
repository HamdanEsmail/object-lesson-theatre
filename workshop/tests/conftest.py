import base64
import json
import os
import sys
from pathlib import Path

import cv2
import numpy as np
import pytest

HERE = Path(__file__).resolve().parents[1]
TABLE = HERE.parent / "public" / "tables" / "breakfast"
MODELS = os.environ.setdefault("MODELS", str(HERE / "models"))
sys.path.insert(0, str(HERE))


@pytest.fixture(scope="session")
def photo() -> bytes:
    return (TABLE / "photo.jpg").read_bytes()


@pytest.fixture(scope="session")
def table() -> list[dict]:
    return json.loads((TABLE / "table.json").read_text())["things"]


@pytest.fixture(scope="session")
def boxes(table) -> list[dict]:
    """The eight boxes, each edge moved by up to 3% of the box, always the same way."""
    rng = np.random.default_rng(3)
    out = []
    for t in table:
        b = t["box"]
        x, y, w, h = b["x"], b["y"], b["w"], b["h"]
        a = rng.uniform(-0.03, 0.03, 4) * [w, h, w, h]
        edges = np.clip(np.array([x, y, x + w, y + h]) + a, 0, 1)
        out.append({"id": t["id"], "box": [float(v) for v in edges]})
    return out


@pytest.fixture(scope="session")
def cutter():
    if not Path(MODELS, "vision_encoder.onnx").exists():
        pytest.skip("the models are missing: python fetch_models.py models")
    from cutter import Cutter

    return Cutter(MODELS)


@pytest.fixture(scope="session")
def done(cutter, photo, boxes) -> dict:
    return cutter.cut(photo, boxes)


@pytest.fixture()
def body(photo, boxes) -> dict:
    return {"photo": base64.b64encode(photo).decode(), "things": boxes}


def fill(outline, w=1600, h=1200) -> np.ndarray:
    m = np.zeros((h, w), np.uint8)
    cv2.fillPoly(m, [np.int32(np.round(np.array(outline).reshape(-1, 2) * [w, h]))], 1)
    return m
