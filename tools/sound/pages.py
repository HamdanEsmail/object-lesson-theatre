"""Two pages for ears, each one file with everything inside.

    python3 pages.py casting <folder with clips.json> <folder with the wave files of dress.mjs> <out.html>
    python3 pages.py sounds <out.html> [title=film.mp3 ...]
"""
import base64
import json
import re
import subprocess
import sys
import tempfile
from html import escape
from pathlib import Path

import numpy as np
from scipy.io import wavfile

from loudness import lufs

ROOT = Path(__file__).resolve().parents[2]

# The library's own words, shortened.
LIBRARY = {
    'gregorio': ('Gregorio', 'American, deep, warm'), 'irwin': ('Irwin', 'American, older, deep'), 'antonioluis': ('Antonio Luis', 'Mexican, deep, calm'),
    'montgomery': ('Montgomery', 'American, older, raspy'), 'hipolito': ('Hipolito', 'American, older, slow'), 'kliment': ('Kliment', 'Russian, dark'),
    'hoyt': ('Hoyt', 'British, older, theatrical'), 'horstpeter': ('Horst-Peter', 'German, warm, energetic'), 'ernest': ('Ernest', 'American, high, fast'),
    'arno': ('Arno', 'American, older, nasal'), 'gunther': ('Günther', 'German, quick'), 'peter': ('Peter', 'American, smooth'), 'leonce': ('Léonce', 'French, older, warm'),
    'mauritz': ('Mauritz', 'Swedish, lively'), 'brayden': ('Brayden', 'Irish, young'), 'joseadrian': ('José Adrián', 'Central American, young, soft'),
    'arvid': ('Arvid', 'American, older, creaky'), 'selena': ('Selena', 'American, young, warm'), 'giada': ('Giada', 'Italian, lively'), 'kendra': ('Kendra', 'American, young, low'),
    'malvina': ('Malvina', 'Mexican, brisk'), 'nancy': ('Nancy', 'British, crisp'), 'darla': ('Darla', 'American, warm, rich'), 'charlotte': ('Charlotte', 'American, older, storyteller'),
    'lawanda': ('Lawanda', 'high, breathy'), 'wallace': ('Wallace', 'high, breathy'),
}
PARTS = {
    'velvet': ('The narrator', 'deep, warm, slow', 'gregorio', 'Deep and even. The speech recogniser understood every word.'),
    'noir': ('The detective', 'low, dry, tired', 'montgomery', 'Raspy and older, like somebody who has not slept since Tuesday.'),
    'brass': ('The big one', 'booming, sure of himself', 'hoyt', 'A voice for the stage, says the library, and it goes up and down a lot when he boasts.'),
    'reed': ('The nervous one', 'thin, talks fast', 'ernest', 'By far the highest of the three.'),
    'honey': ('The charmer', 'too friendly', 'leonce', 'His voice jumps the highest when he is accused. His French “slip” sounds like “sleep”; if that is too much, take Peter.'),
    'romeo': ('The lover', 'passionate, sighs', 'brayden', 'Young, and the quickest of the three.'),
    'rust': ('The old one', 'creaky, has seen everything', 'arvid', 'Calm at the door, and nearly an octave higher at the confession.'),
    'dove': ('The tender one', 'soft, close to tears', 'selena', 'Her voice moves the most in “Enzo, no!”, and no word gets lost.'),
    'silk': ('The dangerous one', 'low, elegant', 'kendra', 'Almost flat when she is calm, and that is what makes her dangerous.'),
    'matron': ('The boss of the house', 'loud, warm heart', 'malvina', 'Quick and firm. Darla reads the big line almost flat.'),
    'crisp': ('The expert', 'sharp, exact', 'nancy', 'British and exact. Every word was understood.'),
    'granny': ('The old lady', 'sly and kind', 'charlotte', 'A storyteller, says the library, with a lot of melody.'),
    'chirp': ('The cheerful one', 'bright, quick', 'lawanda', 'The highest voice that stays clear. Giada goes higher, and words get lost.'),
    'squeak': ('The tiny one', 'small and funny', 'wallace', 'Breathy already, and the costume makes him tiny.'),
    'hush': ('The quiet one', 'says little', 'irwin', 'Slow and very low. Hipolito’s words were misheard more often.'),
}
FONTS = [('Shrikhand', 400, 'shrikhand'), ('Lilita One', 400, 'lilita-one'), ('Baloo 2', 600, 'baloo-2-latin-600-normal'), ('Baloo 2', 800, 'baloo-2-latin-800-normal')]

b64 = lambda path: base64.b64encode(Path(path).read_bytes()).decode()


def style():
    faces = ''.join(f'@font-face{{font-family:"{f}";font-weight:{w};src:url(data:font/woff2;base64,{b64(ROOT / "src/app/fonts" / (n + ".woff2"))}) format("woff2")}}' for f, w, n in FONTS)
    return faces + '''
*{box-sizing:border-box;margin:0;padding:0}
html{background:#2a0715;-webkit-text-size-adjust:100%}
body{min-height:100vh;padding:26px 18px 120px;color:#fff3e2;font:600 17px/1.4 "Baloo 2",system-ui,sans-serif;background:radial-gradient(130% 760px at 50% 0,#8a1d42 0,#4c0e28 58%,#2a0715 100%) #2a0715}
main{max-width:980px;margin:0 auto}
.logo{font:400 23px/1 Shrikhand,Georgia,serif;color:#ffd9e4}
h1{margin:22px 0 10px;font:400 clamp(38px,8vw,64px)/1 Shrikhand,Georgia,serif;color:#ffd23f;text-shadow:0 4px 0 #43102a}
h2{margin:38px 0 12px;font:400 28px/1.1 "Lilita One",system-ui,sans-serif}
p{max-width:62ch}
button{font:inherit;color:inherit;border:0;cursor:pointer}
:focus-visible{outline:4px solid #7fe3f0;outline-offset:3px}
.grid{display:grid;gap:18px;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));margin-top:20px}
.card{display:flex;flex-direction:column;gap:10px;padding:18px;border-radius:16px;background:#fffaf0;color:#43102a;box-shadow:0 14px 30px rgba(20,0,10,.4)}
.card h3{font:400 23px/1.05 "Lilita One",system-ui,sans-serif}
.card h3 small{display:block;margin-top:4px;font:600 15px/1.2 "Baloo 2",system-ui,sans-serif;color:#80475c}
.play{position:relative;display:flex;align-items:center;gap:12px;width:100%;min-height:58px;padding:8px 12px;border-radius:13px;background:#f4e3cd;text-align:left}
.play:hover{background:#efd7b8}
.play::before{content:"";flex:none;width:34px;height:34px;border-radius:50%;background:#43102a;clip-path:circle(50%)}
.play::after{content:"";position:absolute;left:25px;border:8px solid transparent;border-left:12px solid #ffd23f;border-right:0}
.play.on{background:#ffd23f}
.play.on::after{left:23px;width:13px;height:13px;border:0;background:#ffd23f}
.play b{display:block;font:400 18px/1.1 "Lilita One",system-ui,sans-serif}
.play span{display:block;font-size:14.5px;line-height:1.2}
'''


def loud(path, level=-16.0):
    """The same loudness for all, so that nobody wins by shouting."""
    rate, x = wavfile.read(path)
    x = x / 32768
    x = x * min(10 ** ((level - lufs(x, rate)) / 20), .98 / (np.abs(x).max() + 1e-9) * 1.4)
    x = np.tanh(x * .8) / .8 if np.abs(x).max() > .98 else x
    with tempfile.TemporaryDirectory() as folder:
        wavfile.write(f'{folder}/a.wav', rate, np.clip(x, -1, 1).astype(np.float32))
        subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{folder}/a.wav', '-b:a', '48k', '-map_metadata', '-1', f'{folder}/a.mp3'], check=True)
        return b64(f'{folder}/a.mp3')


def casting(clips, waves, out):
    parts = json.loads((Path(__file__).parent / 'casting.json').read_text())['parts']
    sounds, cards = {}, []
    for part, (title, what, pick, why) in PARTS.items():
        rows = []
        for voice in sorted((v[4:] for v in parts[part]['try']), key=lambda v: v != pick):
            for how in ('calm', 'loud'):
                for look in ('plain', 'dressed'):
                    sounds[f'{part}-{voice}-{how}-{look}'] = loud(Path(waves) / f'{part}-{voice}-{how}-{look}.wav')
            name, about = LIBRARY[voice]
            rows.append(f'<div class="row"><button class="play" data-part="{part}" data-voice="{voice}"><div><b>{name}</b><span>{about}</span></div></button>'
                        f'<button class="take" data-part="{part}" data-voice="{voice}" aria-pressed="{str(voice == pick).lower()}" aria-label="Take {name} for {title.lower()}">✓</button>'
                        + ('<i class="mine">Claude’s pick</i>' if voice == pick else '') + '</div>')
        cards.append(f'<section class="card" id="{part}"><h3>{title}<small>{what}</small></h3><p class="line" aria-live="polite">“{escape(parts[part]["calm"])}”<br>“{escape(parts[part]["loud"])}”</p>{"".join(rows)}<p class="why">{escape(why)}</p></section>')
    css = '''
.look{display:flex;gap:6px;width:fit-content;margin-top:20px;padding:6px;border-radius:18px;background:#43102a}
.look button{min-height:48px;padding:6px 20px;border-radius:13px;background:none;font:400 18px/1 "Lilita One",system-ui,sans-serif}
.look [aria-pressed=true]{background:#ffd23f;color:#43102a}
.line{font-size:15.5px;line-height:1.3;color:#6d3a4e}.line b{color:#8f1747;font-weight:800}
.row{position:relative;display:grid;grid-template-columns:1fr 48px;gap:8px}
.take{border-radius:13px;background:#f4e3cd;color:#c9a98f;font:800 24px/1 "Baloo 2",system-ui,sans-serif}
.take[aria-pressed=true]{background:#0f5c66;color:#fff}
.mine{position:absolute;top:-9px;right:66px;padding:4px 9px 2px;border-radius:7px;background:#8f1747;color:#fff;font:400 13px/1.2 "Lilita One",system-ui,sans-serif;rotate:2deg}
.why{margin-top:auto;font-size:15px;line-height:1.3}
.foot{position:fixed;inset:auto 0 0;display:flex;align-items:center;justify-content:center;gap:16px;padding:12px 18px calc(12px + env(safe-area-inset-bottom));background:#2a0715;box-shadow:0 -10px 30px rgba(20,0,10,.6)}
.foot button{min-height:52px;padding:6px 24px;border-radius:15px;background:#ffd23f;color:#43102a;font:400 20px/1 "Lilita One",system-ui,sans-serif}
'''
    js = '''
const S=%s,L=%s;let look="dressed",now=null;const say=new Audio();
const phone=()=>{if(navigator.audioSession)navigator.audioSession.type="playback"};
const lines=(p,on)=>document.querySelector("#"+p+" .line").innerHTML=["calm","loud"].map(h=>{const e=document.createElement(h===on?"b":"span");e.textContent="\\u201c"+L[p][h]+"\\u201d";return e.outerHTML}).join("<br>");
const stop=()=>{say.pause();if(now){now.classList.remove("on");lines(now.dataset.part)}now=null};
const run=(b,h)=>{lines(b.dataset.part,h);say.src="data:audio/mpeg;base64,"+S[[b.dataset.part,b.dataset.voice,h,look].join("-")];say.play();say.onended=()=>h==="calm"?setTimeout(()=>now===b&&run(b,"loud"),350):stop()};
document.querySelectorAll(".play").forEach(b=>b.onclick=()=>{phone();const again=now===b;stop();if(again)return;now=b;b.classList.add("on");run(b,"calm")});
document.querySelectorAll(".look button").forEach(b=>b.onclick=()=>{look=b.dataset.look;document.querySelectorAll(".look button").forEach(x=>x.setAttribute("aria-pressed",x===b));const p=now;if(p){stop();p.click()}});
document.querySelectorAll(".take").forEach(b=>b.onclick=()=>document.querySelectorAll('.take[data-part="'+b.dataset.part+'"]').forEach(x=>x.setAttribute("aria-pressed",x===b)));
document.querySelector(".foot button").onclick=async e=>{const t="My voices: "+[...document.querySelectorAll(".take[aria-pressed=true]")].map(b=>b.dataset.part+" = "+b.dataset.voice).join(", ");try{await navigator.clipboard.writeText(t);e.target.textContent="Copied. Paste it in the chat"}catch{prompt("Copy this:",t)}};
''' % (json.dumps(sounds), json.dumps({p: {h: parts[p][h] for h in ('calm', 'loud')} for p in PARTS}))
    Path(out).write_text(f'''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Object Lesson: the casting</title><style>{style()}{css}</style>
<body><main><div class="logo">Object Lesson</div><h1>The casting</h1>
<p>Fifteen parts, three voices each. A tap plays one calm line and one with far too much feeling. Tick the voice you want for each part. Claude’s picks are ticked already. Claude cannot hear them: the picks come from the library’s descriptions and from measurements, so trust your ears.</p>
<div class="look" role="group" aria-label="How the voices sound"><button data-look="dressed" aria-pressed="true">In costume</button><button data-look="plain" aria-pressed="false">Plain</button></div>
<p style="margin-top:10px">Plain is how the voice arrives. In costume, its melody swings wider, and small things get small heads.</p>
<div class="grid">{"".join(cards)}</div></main><div class="foot"><button>Copy my voices</button></div><script>{js}</script></body></html>''')


TUNES = {
    'morning': ('The table wakes up', 'A clarinet stretches, a bassoon would rather sleep on.'), 'soap-theme': ('Soap opera: title', 'A tango with violins and a bandoneon.'),
    'soap-love': ('Soap opera: love', 'A waltz with guitar, harp and a sobbing violin.'), 'soap-tension': ('Soap opera: trouble', 'An organ, creeping strings, three stabs.'),
    'noir-theme': ('Detective: title', 'Walking bass, brushes, a trumpet with a mute.'), 'noir-office': ('Detective: the office', 'Half past two at night. A tired saxophone.'),
    'noir-tension': ('Detective: the chase', 'Bongos and a bass that cannot sit still.'), 'inside': ('Inside: how it works', 'A celesta and a little machine of marimba.'),
    'gentle': ('Serious questions', 'A piano and a cello, without the joke.'), 'finale': ('The last bow', 'The whole band. The tuba is happiest.'),
}


def sounds(out, films):
    names = (ROOT / 'src/sound/names.ts').read_text().split('NOISES = [')[1].split(']')[0]
    groups = [(g.split('\n')[0].strip(), re.findall(r"'([a-z-]+)'", g)) for g in names.split('//')[1:]]
    code = (ROOT / 'src/sound/catalogue.ts').read_text()
    rounds = dict((n, float(s)) for n, s in re.findall(r"'([a-z-]+)': ([\d.]+),", code))
    places = {n: [float(a), float(d)] for n, a, d in re.findall(r"'([a-z-]+)': \[([\d.]+), ([\d.]+)\]", code)}
    before, mark = (float(re.search(f'{k} = ([\\d.]+)', code)[1]) for k in ('BEFORE', 'MARK'))
    files = {n: b64(ROOT / 'public/sound' / f'{n}.mp3') for n in [*TUNES, 'noises']}
    cards = ''.join(f'<button class="play tune" data-tune="{n}"><div><b>{t}</b><span>{d}</span></div></button>' for n, (t, d) in TUNES.items())
    chips = ''.join(f'<h3>{g[0].upper() + g[1:]}</h3><div class="chips">' + ''.join(f'<button data-noise="{n}">{n.replace("-", " ")}</button>' for n in ns) + '</div>' for g, ns in groups)
    tapes = ''.join(f'<div class="card"><h3>{escape(t.split("|")[0])}<small>{escape(t.split("|")[-1])}</small></h3><audio controls preload="none" src="data:audio/mpeg;base64,{b64(f)}"></audio></div>' for t, f in films)
    css = '''
.tunes{display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr))}
.tune{color:#43102a;background:#fffaf0;box-shadow:0 10px 22px rgba(20,0,10,.35)}
h2+p{margin-bottom:14px}
main>h3{margin:18px 0 8px;font:400 19px/1 "Lilita One",system-ui,sans-serif;color:#ffd9e4}
.chips{display:flex;flex-wrap:wrap;gap:8px}
.chips button{min-height:46px;padding:6px 16px;border-radius:12px;background:#fffaf0;color:#43102a;font-weight:800}
.chips button:active,.chips .on{background:#ffd23f}
audio{width:100%}
'''
    js = '''
const F=%s,R=%s,P=%s,B=%s,M=%s;let C,playing=null,shift=0;const bufs={};
const raw=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer;
const get=async n=>{if(navigator.audioSession)navigator.audioSession.type="playback";C??=new AudioContext();C.resume();if(!bufs[n]){bufs[n]=await C.decodeAudioData(raw(F[n]));if(n==="noises"){const x=bufs[n].getChannelData(0),e=Math.round(C.sampleRate*(M+.15));let t=0;for(let i=0;i<e;i++)t=Math.max(t,Math.abs(x[i]));shift=x.findIndex(v=>Math.abs(v)>t*.5)/C.sampleRate-M}}return bufs[n]};
const stop=()=>{playing?.s.stop();playing?.b.classList.remove("on");playing=null};
document.querySelectorAll("[data-tune]").forEach(b=>b.onclick=async()=>{const again=playing?.b===b;stop();if(again)return;const n=b.dataset.tune,s=(await get(n),C.createBufferSource());s.buffer=bufs[n];s.loop=true;s.loopStart=B;s.loopEnd=B+R[n];s.connect(C.destination);s.start(0,B);b.classList.add("on");playing={s,b}});
document.querySelectorAll("[data-noise]").forEach(b=>b.onclick=async()=>{await get("noises");const s=C.createBufferSource(),[a,d]=P[b.dataset.noise];s.buffer=bufs.noises;s.connect(C.destination);s.start(0,a+shift,d);b.classList.add("on");s.onended=()=>b.classList.remove("on")});
document.querySelectorAll("audio").forEach(a=>a.onplay=()=>{stop();document.querySelectorAll("audio").forEach(x=>x!==a&&x.pause())});
''' % (json.dumps(files), json.dumps(rounds), json.dumps(places), before, mark)
    Path(out).write_text(f'''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Object Lesson: the sound</title><style>{style()}{css}</style>
<body><main><div class="logo">Object Lesson</div><h1>The sound</h1>
<p>All music and all noises were made for this app. One little melody of six notes returns in every tune, each time in another costume.</p>
<h2>Whole films, only to listen</h2><p>Recorded from the app’s own sound desk: voices, music and noises as the stage asks for them.</p><div class="grid">{tapes}</div>
<h2>Ten tunes</h2><p>Each one goes round and round. Tap again to stop.</p><div class="tunes">{cards}</div>
<h2>{sum(len(ns) for _, ns in groups)} noises</h2>{chips}</main><script>{js}</script></body></html>''')


if __name__ == '__main__':
    if sys.argv[1] == 'casting':
        casting(*sys.argv[2:5])
    else:
        sounds(sys.argv[2], [a.rsplit('=', 1) for a in sys.argv[3:]])
