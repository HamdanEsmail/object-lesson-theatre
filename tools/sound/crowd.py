"""The audience: nine synthetic voices (Kokoro 82M, Apache 2.0, https://huggingface.co/hexgrad/Kokoro-82M) in many sizes.

    KOKORO=/folder/with/kokoro.onnx/and/v/*.bin python3 crowd.py     writes crowd/*.wav, which noises.py reads
"""
import os
from pathlib import Path

import numpy as np
from scipy.io import wavfile

HERE = Path(__file__).parent / 'crowd'
VOICES = 'af_bella af_heart am_fenrir am_michael am_puck bf_emma bf_isabella bm_fable bm_george'.split()
WORDS = {
    'gasp': (['Oh!', 'Oh!', 'Ah!', 'Huh!'], 1.25, .05),
    'laugh': (['Ha ha ha ha ha!', 'Ha! Ha ha ha!', 'Hee hee hee hee!', 'Ho ho ho ho!'], 1.2, .32),
    'aww': (['Awwww.', 'Aww.', 'Ohhhh.'], .72, .16),
}


def main():
    import onnxruntime
    from kokoro_onnx.tokenizer import Tokenizer
    folder = Path(os.environ['KOKORO'])
    model, tokens, dice = onnxruntime.InferenceSession(folder / 'kokoro.onnx'), Tokenizer(), np.random.default_rng(3)

    def say(text, voice, speed, size):
        ids = tokens.tokenize(tokens.phonemize(text, 'en-us'))
        style = np.fromfile(folder / 'v' / f'{voice}.bin', np.float32).reshape(-1, 256)[len(ids)][None]
        x = model.run(None, {'input_ids': np.array([[0, *ids, 0]], np.int64), 'style': style, 'speed': np.array([speed / size], np.float32)})[0].ravel()
        loud = np.where(np.abs(x) > .02)[0]
        x = x[max(0, loud[0] - 200):loud[-1] + 1200]
        return np.interp(np.arange(0, len(x) - 1, size), np.arange(len(x)), x)  # larger or smaller people

    HERE.mkdir(exist_ok=True)
    for name, (texts, speed, spread) in WORDS.items():
        out = np.zeros(24000 * 4)
        for i in range(27):
            x = say(texts[i % len(texts)], VOICES[i % 9], speed * dice.uniform(.9, 1.1), dice.uniform(.86, 1.22))
            at = int(abs(dice.normal(0, spread)) * 24000)
            x = x[:len(out) - at] / (np.sqrt(np.mean(x ** 2)) + 1e-9)
            out[at:at + len(x)] += x * dice.uniform(.35, 1)
        out *= .8 / np.abs(out).max()
        wavfile.write(HERE / f'{name}.wav', 24000, (out * 32767).astype(np.int16))
        print(name)


if __name__ == '__main__':
    main()
