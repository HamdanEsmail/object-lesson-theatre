# The workshop

Gets a photo and boxes around things, gives back scissors outlines and the emptied table. No graphics card, no key.

- `POST /cut` with `{photo: <base64 JPEG, at most 6 MB>, things: [{id, box: [x0, y0, x1, y1], up?}]}`, 1 to 12 things, boxes in
  fractions of the photo. Answer: `{things: [{id, outline, box, colour, quality, inside?}], empty: <base64 JPEG>, row: <base64 JPEG>, ms}`.
  `row` shows everybody who may act side by side, alone and turned upright by `up` degrees, with the place in the list as number.
  A request that cannot be used gets status 400 and `{error: "One sentence."}`.
- `GET /health` answers when the models are loaded and warm.

**Quality.** From 0.5 on a thing may act. 0 means that another box had the same thing. Things that lie on each other are
never both above 0.5: a plate with an apple on it steps back for the apple, a label steps back for its bottle. `inside`
names the thing below.

**How it works** (`cutter.py`). SAM 2.1 tiny looks at the photo once and is asked four times about each box: as it is,
smaller, larger, and with a hint at its middle. The mask that fits the box best wins; how far the four agree is part of
the quality. `snip` then cuts along it like scissors. For the empty table the things are painted over together with their
shadows: LaMa paints a small picture, which gets colours and lines right, and a large one, which adds the grain.

| Model | From | Licence |
|---|---|---|
| SAM 2.1 hiera tiny | Meta, ONNX by onnx-community | Apache 2.0 |
| LaMa (January 2025) | Samsung Research, ONNX by OpenCV | Apache 2.0 |

```sh
python -m venv .venv && .venv/bin/pip install -r requirements.txt pytest httpx
.venv/bin/python fetch_models.py models
.venv/bin/python -m pytest tests
MODELS=models .venv/bin/uvicorn app:app
```
