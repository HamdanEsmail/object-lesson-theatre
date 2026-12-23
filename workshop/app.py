"""The door of the workshop: POST /cut and GET /health."""

from __future__ import annotations

import base64
import binascii
import json
import math
import os
import threading
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse

from cutter import BadPhoto, Cutter

MOST_THINGS = 12
MOST_BYTES = 6_000_000
MOST_BODY = MOST_BYTES * 4 // 3 + 20_000  # base64 and the boxes

shop: dict[str, Cutter] = {}
one_at_a_time = threading.Lock()  # one cut uses all cores; two at once would both be late


@asynccontextmanager
async def open_shop(_: FastAPI):
    shop["cutter"] = Cutter(os.environ.get("MODELS", "/models"))
    shop["cutter"].warm()
    yield


app = FastAPI(lifespan=open_shop, docs_url=None, redoc_url=None, openapi_url=None)


@app.get("/health")
def health() -> dict:
    c = shop["cutter"]
    return {"ok": True, "cores": c.cores, "models": c.models}


@app.post("/cut")
async def cut(request: Request) -> JSONResponse:
    try:
        photo, things = read(await body_of(request))
        done = await run_in_threadpool(work, photo, things)
    except BadPhoto as e:
        return JSONResponse({"error": str(e)}, 400)
    return JSONResponse({
        "things": [
            {"id": c.id, "outline": c.outline, "box": c.box, "colour": c.colour, "quality": c.quality,
             **({"inside": c.inside} if c.inside else {})}
            for c in done["things"]
        ],
        "empty": base64.b64encode(done["empty"]).decode(),
        "row": base64.b64encode(done["row"]).decode(),
        "ms": done["ms"],
    })


def work(photo: bytes, things: list[dict]) -> dict:
    with one_at_a_time:
        return shop["cutter"].cut(photo, things)


async def body_of(request: Request) -> object:
    data = bytearray()
    async for part in request.stream():
        data += part
        if len(data) > MOST_BODY:
            raise BadPhoto("This photo is larger than 6 MB.")
    try:
        return json.loads(data)
    except (ValueError, RecursionError):
        raise BadPhoto("The request is not JSON.") from None


def read(body: object) -> tuple[bytes, list[dict]]:
    if not isinstance(body, dict) or not isinstance(body.get("photo"), str):
        raise BadPhoto("There is no photo in the request.")
    try:
        photo = base64.b64decode(body["photo"], validate=True)
    except (binascii.Error, ValueError):
        raise BadPhoto("The photo is not valid base64.") from None
    if len(photo) > MOST_BYTES:
        raise BadPhoto("This photo is larger than 6 MB.")
    if photo[:3] != b"\xff\xd8\xff":
        raise BadPhoto("The photo is not a JPEG.")
    things = body.get("things")
    if not isinstance(things, list) or not things:
        raise BadPhoto("There are no things to cut out.")
    if len(things) > MOST_THINGS:
        raise BadPhoto(f"At most {MOST_THINGS} things can be cut out at once.")
    seen: list[dict] = []
    for t in things:
        name, box = (t.get("id"), t.get("box")) if isinstance(t, dict) else (None, None)
        if not isinstance(name, str) or not 0 < len(name) <= 40 or any(name == s["id"] for s in seen):
            raise BadPhoto("Every thing needs an id of its own.")
        if not (isinstance(box, list) and len(box) == 4 and all(type(v) in (int, float) and math.isfinite(v) for v in box)):
            raise BadPhoto("A box has to be four numbers.")
        x0, y0, x1, y1 = box
        if not (0 <= x0 < x1 <= 1 and 0 <= y0 < y1 <= 1):
            raise BadPhoto("A box lies outside of the photo.")
        up = t.get("up", 0)
        if not (type(up) in (int, float) and math.isfinite(up)):
            raise BadPhoto("How far a thing has to be turned is a number.")
        seen.append({"id": name, "box": [x0, y0, x1, y1], "up": up % 360})
    return photo, seen
