import cv2
import numpy as np
import pytest
from conftest import fill

from cutter import Cut, cores, crosses, cut_off, line_of, line_up, snip


def iou(a, b):
    return float((a & b).sum() / (a | b).sum())


def test_breakfast_outlines(done, table):
    got = [iou(fill(c.outline), fill(t["outline"])) for c, t in zip(done["things"], table)]
    print([round(v, 3) for v in got])
    assert [c.id for c in done["things"]] == [t["id"] for t in table]
    assert sum(v >= 0.85 for v in got) >= 7, got


def test_outline_shape(done):
    for c in done["things"]:
        p = np.array(c.outline).reshape(-1, 2)
        assert 24 <= len(p) <= 240
        assert p.min() >= 0 and p.max() <= 1
        q = np.float32(p * [1600, 1200])
        assert cv2.contourArea(q, True) > 0, "clockwise"
        assert not crosses(q)
        m = fill(c.outline)
        assert cv2.connectedComponents(m)[0] == 2, "one piece"
        assert abs(m.sum() - cv2.contourArea(q)) < 0.05 * m.sum()
        assert abs(c.box["x"] - p[:, 0].min()) < 1e-3 and abs(c.box["y"] + c.box["h"] - p[:, 1].max()) < 1e-3
        assert len(c.colour) == 7 and c.colour[0] == "#"


def test_breakfast_quality(done):
    assert sum(c.quality >= 0.5 for c in done["things"]) >= 7


def test_empty_keeps_the_rest(done, photo):
    was = cv2.imdecode(np.frombuffer(photo, np.uint8), 1).astype(int)
    now = cv2.imdecode(np.frombuffer(done["empty"], np.uint8), 1).astype(int)
    assert was.shape == now.shape
    h, w = was.shape[:2]
    things = np.max([fill(c.outline, w, h) for c in done["things"]], 0)
    # Shadows go with the things, so the rest starts a good step away from them.
    rest = cv2.dilate(things, np.ones((161, 161), np.uint8)) == 0
    assert rest.mean() > 0.05
    assert np.abs(was - now)[rest].mean() < 3
    assert np.abs(was - now)[things > 0].mean() > 15


def test_overlapping_twins(cutter, photo, boxes):
    x0, y0, x1, y1 = boxes[0]["box"]
    twin = {"id": "twin", "box": [x0 + 0.004, y0, x1, y1 - 0.004]}
    q = sorted(c.quality for c in cutter.cut(photo, [boxes[0], twin])["things"])
    assert q[0] == 0 and q[1] > 0.6


@pytest.mark.parametrize("bare", [[0.02, 0.85, 0.2, 0.98], [0.05, 0.68, 0.2, 0.8]])
def test_box_on_nothing(cutter, photo, bare):
    assert cutter.cut(photo, [{"id": "t1", "box": bare}])["things"][0].quality < 0.4


def test_the_smallest_box(cutter, photo):
    c = cutter.cut(photo, [{"id": "t1", "box": [0.5, 0.5, 0.5001, 0.5001]}])["things"][0]
    assert 24 <= len(c.outline) / 2 <= 240 and c.quality < 0.4


def test_line_of_a_tiny_square_has_enough_points():
    m = np.zeros((100, 100), np.uint8)
    m[40:60, 40:60] = 1
    p = line_of(m)
    assert 24 <= len(p) <= 240 and not crosses(p)


def test_snip_keeps_one_piece_and_the_border():
    m = np.zeros((400, 400), np.uint8)
    m[0:200, 0:200] = 1  # goes on beyond the photo
    m[80:90, 80:90] = 0
    m[350:380, 350:380] = 1
    s, whole = snip(m)
    assert s[0, 0] == 1 and s[85, 85] == 1 and s[365, 365] == 0
    assert 0.9 < whole < 1


def test_crosses():
    assert crosses(np.array([[0, 0], [10, 10], [10, 0], [0, 10]], float))
    assert not crosses(np.array([[0, 0], [10, 0], [10, 10], [0, 10]], float))


def test_cores_can_be_told(monkeypatch):
    monkeypatch.setenv("CORES", "4")
    assert cores() == 4
    monkeypatch.delenv("CORES")
    assert cores() >= 1


def test_cut_off():
    assert cut_off(np.array([[0, 0], [50, 0], [50, 50], [0, 50]], float), 100, 100) == 0.5
    assert cut_off(np.array([[10, 10], [50, 10], [50, 50], [10, 50]], float), 100, 100) == 0


@pytest.mark.parametrize("shape", [(100, 1600), (1600, 100), (64, 64), (3000, 4000)])
def test_odd_photos(cutter, photo, shape):
    p = cv2.resize(cv2.imdecode(np.frombuffer(photo, np.uint8), 1), shape[::-1])
    r = cutter.cut(cv2.imencode(".jpg", p)[1].tobytes(), [{"id": "t1", "box": [0.3, 0.5, 0.65, 0.78]}, {"id": "t2", "box": [0, 0, 1, 1]}])
    assert cv2.imdecode(np.frombuffer(r["empty"], np.uint8), 1).shape[:2] == shape
    for c in r["things"]:
        assert 24 <= len(c.outline) / 2 <= 240 and 0 <= min(c.outline) and max(c.outline) <= 1 and 0 <= c.quality <= 1


def test_a_grey_photo(cutter, photo):
    p = cv2.imdecode(np.frombuffer(photo, np.uint8), cv2.IMREAD_GRAYSCALE)
    assert cutter.cut(cv2.imencode(".jpg", p)[1].tobytes(), [{"id": "t1", "box": [0.3, 0.5, 0.65, 0.78]}])["things"][0].quality > 0.5


def test_the_actors_stand_alone_and_upright():
    photo = np.full((300, 400, 3), 40, np.uint8)
    photo[100:120, 50:250] = (0, 0, 255)  # a red stick that lies flat, its top on the right
    photo[100:120, 230:250] = (0, 255, 0)
    mask = np.zeros((300, 400), np.uint8)
    mask[100:120, 50:250] = 1
    lying = Cut(id="t1", outline=[], box={}, colour="", quality=0.2)
    stick = Cut(id="t2", outline=[], box={}, colour="", quality=0.9)
    row = cv2.imdecode(np.frombuffer(line_up(photo, [mask, mask], [lying, stick], [0, 270]), np.uint8), 1)
    assert row.shape == (240, 960, 3)
    top, foot, beside = row[30, 120], row[200, 120], row[120, 200]
    assert top[1] > 200 > top[2] and foot[2] > 200 > foot[1]  # green above, red below
    assert abs(int(beside[0]) - 72) < 12
