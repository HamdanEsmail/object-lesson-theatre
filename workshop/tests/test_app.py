import base64

import pytest
from fastapi.testclient import TestClient


@pytest.fixture(scope="module")
def web(cutter):
    import app

    with TestClient(app.app) as client:
        yield client


def test_health(web):
    r = web.get("/health")
    assert r.status_code == 200
    assert r.json()["ok"] is True and r.json()["cores"] >= 1 and len(r.json()["models"]) == 2


def test_cut(web, body):
    r = web.post("/cut", json={**body, "things": body["things"][:3]})
    assert r.status_code == 200
    d = r.json()
    assert [t["id"] for t in d["things"]] == ["t1", "t2", "t3"]
    assert {"id", "outline", "box", "colour", "quality"} <= set(d["things"][0])
    assert set(d["ms"]) == {"decode", "look", "cut", "empty", "row", "total"}
    assert all(base64.b64decode(d[p])[:2] == b"\xff\xd8" for p in ("empty", "row"))


BAD = {
    "no jpeg": lambda b: {**b, "photo": base64.b64encode(b"hello, this is no photo at all").decode()},
    "broken jpeg": lambda b: {**b, "photo": base64.b64encode(b"\xff\xd8\xff" + b"0" * 500).decode()},
    "no base64": lambda b: {**b, "photo": "%%%"},
    "no photo": lambda b: {"things": b["things"]},
    "box outside": lambda b: {**b, "things": [{"id": "t1", "box": [0.5, 0.5, 1.2, 0.9]}]},
    "box turned around": lambda b: {**b, "things": [{"id": "t1", "box": [0.5, 0.5, 0.4, 0.9]}]},
    "box of words": lambda b: {**b, "things": [{"id": "t1", "box": ["a", 0, 1, 1]}]},
    "box not a number": lambda b: {**b, "things": [{"id": "t1", "box": [None, 0, 1, 1]}]},
    "no things": lambda b: {**b, "things": []},
    "13 things": lambda b: {**b, "things": [{"id": f"t{i}", "box": [0, 0, 0.5, 0.5]} for i in range(13)]},
    "same name twice": lambda b: {**b, "things": [{"id": "t1", "box": [0, 0, 0.5, 0.5]}] * 2},
    "over 6 MB": lambda b: {**b, "photo": base64.b64encode(b"\xff\xd8\xff" + b"0" * 6_300_000).decode()},
    "no object": lambda b: [1, 2],
}


@pytest.mark.parametrize("name", BAD)
def test_bad_requests(web, body, name):
    r = web.post("/cut", json=BAD[name](body))
    assert r.status_code == 400
    say = r.json()["error"]
    assert say.endswith(".") and say.count(".") == 1 and "Traceback" not in say


def test_not_even_json(web):
    assert web.post("/cut", content=b"{{{").status_code == 400
