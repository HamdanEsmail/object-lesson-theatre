"""Speaks the lines of a model play with free test voices (Kokoro 82M), so that a mix can be judged without a partner.

    KOKORO=/folder/with/kokoro.onnx/and/v/*.bin python3 testvoices.py lines.json <folder>
"""
import json
import os
import subprocess
import sys
from pathlib import Path

import numpy as np
import onnxruntime
from kokoro_onnx.tokenizer import Tokenizer
from scipy.io import wavfile

WHO = dict(velvet='bm_fable', noir='am_michael', brass='bm_george', reed='am_puck', honey='am_puck', romeo='am_fenrir', rust='bm_george', dove='bf_emma',
           silk='bf_isabella', matron='bf_isabella', crisp='bf_emma', granny='bf_emma', chirp='af_bella', squeak='am_puck', hush='af_heart')

folder, tokens = Path(os.environ['KOKORO']), Tokenizer()
model = onnxruntime.InferenceSession(folder / 'kokoro.onnx')
out = Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
clips = []
for line in json.loads(Path(sys.argv[1]).read_text()):
    ids = tokens.tokenize(tokens.phonemize(line['text'], 'en-gb' if WHO[line['part']][0] == 'b' else 'en-us'))
    style = np.fromfile(folder / 'v' / f"{WHO[line['part']]}.bin", np.float32).reshape(-1, 256)[len(ids)][None]
    x = model.run(None, {'input_ids': np.array([[0, *ids, 0]], np.int64), 'style': style, 'speed': np.array([1.0], np.float32)})[0].ravel()
    loud = np.where(np.abs(x) > .012)[0]
    x = x[max(0, loud[0] - 600):loud[-1] + 2400]
    name = f"{line['n']}-{line['beat']}"
    wavfile.write(out / f'{name}.wav', 24000, x)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', out / f'{name}.wav', '-b:a', '64k', out / f'{name}.mp3'], check=True)
    (out / f'{name}.wav').unlink()
    clips.append({'n': line['n'], 'beat': line['beat'], 'seconds': round(len(x) / 24000, 2)})
(out / 'clips.json').write_text(json.dumps(clips))
print(len(clips), 'clips,', round(sum(c['seconds'] for c in clips)), 's')
