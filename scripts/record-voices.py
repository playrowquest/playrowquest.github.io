"""Records the coach's lines with Kokoro-82M (Apache 2.0), a natural open voice model that runs offline.

  node scripts/list-lines.mjs > lines.json
  python scripts/record-voices.py lines.json kokoro-v1.0.onnx voices-v1.0.bin public/voice

Needs: pip install kokoro-onnx soundfile, and ffmpeg. Existing recordings are kept; unused ones are removed.
"""
import json, pathlib, subprocess, sys, tempfile
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

VOICES = {'heart': ('af_heart', 0.94), 'michael': ('am_michael', 0.94)}
lines, model, voices, out = json.load(open(sys.argv[1], encoding='utf8')), sys.argv[2], sys.argv[3], pathlib.Path(sys.argv[4])
kokoro = Kokoro(model, voices)
for name, (voice, speed) in VOICES.items():
    folder = out / name
    folder.mkdir(parents=True, exist_ok=True)
    wanted = {f"{l['id']}.mp3" for l in lines}
    for f in folder.glob('*.mp3'):
        if f.name not in wanted: f.unlink()
    for l in lines:
        target = folder / f"{l['id']}.mp3"
        if target.exists(): continue
        audio, rate = kokoro.create(l['text'], voice=voice, speed=speed, lang='en-us')
        audio = np.concatenate([np.zeros(int(rate * .04)), audio, np.zeros(int(rate * .12))]).astype('float32')
        with tempfile.TemporaryDirectory() as d:
            wav = pathlib.Path(d) / 'a.wav'
            sf.write(wav, audio, rate)
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-af', 'highpass=f=70,loudnorm=I=-17:TP=-1.5:LRA=7', '-ar', '24000', '-ac', '1', '-b:a', '56k', '-map_metadata', '-1', target], check=True)
    print(name, len(list(folder.glob('*.mp3'))), 'lines', sum(f.stat().st_size for f in folder.glob('*.mp3')) // 1024, 'KB', flush=True)
