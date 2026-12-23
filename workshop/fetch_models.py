"""Download the models named in models.json into a folder and check that they are exactly the ones we tested.

python fetch_models.py <folder>
"""

import hashlib
import json
import sys
import time
import urllib.request
from pathlib import Path


def right(path: Path, model: dict) -> bool:
    if not path.exists() or path.stat().st_size != model["bytes"]:
        return False
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest() == model["sha256"]


def fetch(model: dict, folder: Path) -> None:
    path = folder / model["name"]
    for again in range(4):
        if right(path, model):
            print("ready", model["name"], flush=True)
            return
        if again:
            time.sleep(2**again)
        part = path.with_name(path.name + ".part")
        try:
            with urllib.request.urlopen(model["url"], timeout=60) as src, part.open("wb") as dst:
                while block := src.read(1 << 20):
                    dst.write(block)
            part.replace(path)
        except OSError as e:
            print("again:", model["name"], type(e).__name__, flush=True)
    sys.exit(f"{model['name']} did not arrive, or it is not the file that was tested")


if __name__ == "__main__":
    folder = Path(sys.argv[1])
    folder.mkdir(parents=True, exist_ok=True)
    for m in json.loads(Path(__file__).with_name("models.json").read_text()):
        fetch(m, folder)
