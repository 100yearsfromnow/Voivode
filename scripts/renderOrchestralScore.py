"""Render VOIVODE's original chamber score with CC0 VSCO2 CE recordings.
Source: https://github.com/sgossner/VSCO-2-CE/tree/1.1.0
No synthesis, copyrighted tracks, or paid downloads. Python/scipy + ffmpeg.
"""
import concurrent.futures as cf
import functools
import math
import pathlib
import re
import subprocess
import tempfile
import urllib.parse
import urllib.request
import numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly, fftconvolve
from scipy.ndimage import gaussian_filter1d

RATE=32000
BPM=68
BEAT=60/BPM
BARS=32
ROOT="https://raw.githubusercontent.com/sgossner/VSCO-2-CE/1.1.0/"
OUT=pathlib.Path("public/audio/score")
OUT.mkdir(parents=True,exist_ok=True)
CACHE=pathlib.Path(tempfile.mkdtemp(prefix="voivode-score-"))
RNG=np.random.default_rng(1462)
SPECS={"cello":"CelloEnsSusVib.sfz","violin":"ViolinEnsSusVib.sfz","horn":"FHornSus.sfz","flute":"FluteSusNV.sfz"}
# Original 32-bar harmonic arc. Lower voice, inner voices, upper voice.
CHORDS=[
[38,50,53,57],[38,50,53,57],[34,46,53,58],[36,48,55,60],
[38,50,57,62],[41,53,57,60],[39,51,55,58],[33,45,49,55],
[38,50,53,57],[38,50,53,60],[31,43,50,58],[34,46,53,58],
[36,48,55,60],[39,51,55,63],[33,45,49,57],[33,45,49,55],
[38,50,53,57],[41,53,57,60],[34,46,53,62],[31,43,50,58],
[39,51,55,58],[36,48,55,60],[37,49,55,64],[33,45,49,55],
[38,50,57,65],[36,48,55,64],[34,46,53,62],[39,51,58,67],
[31,43,50,58],[33,45,49,64],[38,50,53,57],[38,50,53,57]]
# Long phrases, pauses and restrained modal ornamentation; no rigid arpeggio loop.
PHRASES={
0:[(1,57,2.6)],1:[(0,65,2.8)],2:[(.2,64,1.1),(1.6,62,2.1)],3:[(.1,60,3.2)],
4:[(1,62,1.6),(2.8,65,1)],5:[(0,69,3.1)],6:[(.1,67,1.3),(1.7,63,2)],7:[(0,61,3.7)],
9:[(.3,62,2.6)],10:[(.1,58,1.9),(2.3,60,1.1)],11:[(0,65,3.2)],
12:[(1,64,1.8),(3,67,.8)],13:[(0,70,2.8)],14:[(.3,69,1.5),(2,64,1.6)],15:[(0,61,3.6)],
16:[(1,62,2.6)],17:[(0,69,3.4)],18:[(.1,70,2),(2.3,69,1.3)],19:[(0,65,3.5)],
20:[(.5,63,1.4),(2.1,67,1.6)],21:[(0,72,3)],22:[(0,71,1.2),(1.4,67,2.2)],23:[(0,64,3.6)],
24:[(0,74,3.6)],25:[(.2,72,2.3),(2.7,69,1)],26:[(0,70,3.5)],27:[(0,67,3.6)],
28:[(.3,65,1.3),(1.9,62,1.8)],29:[(0,61,3.4)],30:[(0,62,3.8)]}

def fetch(path):
    target=CACHE/(str(abs(hash(path)))+"_"+pathlib.PurePosixPath(path).name)
    if not target.exists():
        url=ROOT+urllib.parse.quote(path,safe="/")
        for attempt in range(3):
            try:
                with urllib.request.urlopen(url, timeout=60) as res: data=res.read()
                target.write_bytes(data);break
            except Exception:
                if attempt==2: raise
    return target

def regions(sfz):
    data=fetch(sfz).read_text(encoding="utf-8-sig",errors="replace")
    prefix=re.search(r"default_path=([^\r\n]+)",data).group(1).strip().replace("\\","/")
    result=[]
    for reg in data.split("<region>")[1:]:
        def value(name,default=None):
            m=re.search(r"\b"+name+r"=([^\r\n]+)",reg)
            return m.group(1).strip() if m else default
        sample=value("sample"); root=value("pitch_keycenter")
        if sample and root and root.isdigit():
            result.append((int(root),int(value("lovel","0")),int(value("hivel","127")),prefix+sample.replace("\\","/")))
    assert result, sfz
    return result

BANK={name:regions(sfz) for name,sfz in SPECS.items()}
PERC="Percussion/Timpani/Timpani2_Hit_v3_rr1_Sum.wav"
BELL="Miscellania Raw/Misc 2/NepaleseBells/fx1_short_r01_main.wav"

def pick(voice,pitch,velocity):
    if voice=="drum":return pitch,PERC
    if voice=="bell":return pitch,BELL
    candidates=[r for r in BANK[voice] if r[1]<=velocity<=r[2]] or BANK[voice]
    root,_,_,path=min(candidates,key=lambda r:abs(r[0]-pitch))
    return root,path

@functools.lru_cache(maxsize=96)
def sample(path):
    sr,x=wavfile.read(fetch(path))
    if x.dtype.kind in "iu": x=x.astype(np.float32)/max(abs(np.iinfo(x.dtype).min),np.iinfo(x.dtype).max)
    else:x=x.astype(np.float32)
    if x.ndim>1:x=x.mean(axis=1)
    divisor=math.gcd(sr,RATE);x=resample_poly(x,RATE//divisor,sr//divisor).astype(np.float32)
    peak=np.max(np.abs(x))
    if peak<1e-6:raise RuntimeError("Silent sample "+path)
    # Retain recorded attack and tone, trim only leading recording silence.
    first=np.argmax(np.abs(x)>peak*.007)
    x=x[max(0,first-int(.025*RATE)):]
    return x/max(peak,.001)

def events(style):
    notes=[]
    def n(voice,bar,offset,pitch,dur,vol,vel=52,pan=0):
        notes.append((voice,(bar*4+offset)*BEAT,pitch,dur*BEAT,vol,vel,pan))
    for i,ch in enumerate(CHORDS):
        part=i//8
        swell=[.66,.82,1,.74][part]
        if style=="court":swell*=.82
        if style=="dragon":swell*=1.1
        # Basses sustain across alternate bar lines, interior countermelody moves slowly.
        n("cello",i,0,ch[0],3.9,.23*swell,48,-.18)
        n("cello",i,.05,ch[1],3.82,.12*swell,48,.26)
        n("violin",i,.15,ch[2],3.78,.095*swell,48,-.36)
        n("violin",i,.24,ch[3],3.7,.085*swell,48,.32)
        if i%2==1 and style!="court":
            n("horn",i,1.1,ch[1],2.65,.14*swell,54,.13)
        if style=="dragon":
            n("horn",i,0,ch[0]+12,3.6,.20*swell,72,.18)
            if i%2==0:n("cello",i,2.3,ch[0]+7,1.3,.15*swell,72,-.3)
        if style in ("royal","dragon") and (i%4==0 or (style=="dragon" and i%2==0)):
            n("drum",i,0,38,2.2,.23*swell,70,0)
            if part>=2:n("drum",i,2.55,38,1.5,.12*swell,70,0)
        if i in (0,8,16,24):n("bell",i,0,57,3.8,.065,50,.24)
        for at,pitch,duration in PHRASES.get(i,[]):
            if style=="court" and i%4 in (1,2):continue
            voice="cello" if style in ("dragon","elegy") or i<8 else "flute" if i<24 else "violin"
            p=pitch-12 if voice=="cello" else pitch
            n(voice,i,at,p,duration,.28*swell if voice=="cello" else .20*swell,55 if i<24 else 76,-.08)
            if style in ("royal","dragon") and i>=24:
                n("horn",i,at+.05,pitch-12,max(.1,duration-.08),.14*swell,66,.14)
    return notes

def render(style):
    total=int(BARS*4*BEAT*RATE)
    mix=np.zeros((total,2),np.float32)
    for voice,at,pitch,dur,volume,vel,pan in events(style):
        root,path=pick(voice,pitch,vel)
        source=sample(path)
        ratio=2**((pitch-root)/12)
        count=min(int(dur*RATE),int(len(source)/ratio))
        if count<8:continue
        x=np.interp(np.arange(count)*ratio,np.arange(len(source)),source).astype(np.float32)
        t=np.arange(count)/RATE
        attack=.035 if voice in ("drum","bell") else .13
        release=min(.45,dur*.30)
        env=np.minimum(1,t/attack)*np.minimum(1,(count/RATE-t)/max(.04,release))
        # Human dynamics; no oscillator replacement.
        env*=.88+.12*np.sin(np.pi*np.minimum(1,t/max(dur,.01)))
        x*=env.astype(np.float32)*volume
        index=int((at+float(RNG.uniform(0,.018)))*RATE)
        size=min(len(x),total-index)
        if size<=0:continue
        mix[index:index+size,0]+=x[:size]*math.sqrt((1-pan)/2)
        mix[index:index+size,1]+=x[:size]*math.sqrt((1+pan)/2)
    # Small stone hall, separate stereo reflections and a quiet diffuse tail.
    for c in range(2):
        impulse=np.zeros(int(RATE*1.8),np.float32);impulse[0]=1
        for delay,amp in [(0.049,.14),(0.087,.11),(0.151,.07),(0.227,.05)]:
            impulse[int((delay+c*.012)*RATE)]+=amp
        t=np.arange(len(impulse))/RATE
        impulse+=RNG.normal(0,.0028,len(impulse)).astype(np.float32)*np.exp(-t*3)
        mix[:,c]=fftconvolve(mix[:,c],impulse)[:total]
    edge=int(RATE*0.85)
    mix[:edge]*=np.linspace(0,1,edge)[:,None];mix[-edge:]*=np.linspace(1,0,edge)[:,None]
    peak=float(np.max(np.abs(mix))); assert peak>0.02
    mix*=.83/peak
    wav=CACHE/(style+".wav")
    wavfile.write(wav,RATE,(mix*32767).astype(np.int16))
    dest=OUT/(style+".mp3")
    subprocess.run(["ffmpeg","-hide_banner","-loglevel","error","-y","-i",str(wav),"-codec:a","libmp3lame","-b:a","112k",str(dest)],check=True)
    print(style,round(total/RATE,2),dest.stat().st_size,flush=True)

allpaths={pick(voice,pitch,vel)[1] for style in ("royal","court","dragon","elegy") for voice,at,pitch,dur,volume,vel,pan in events(style)}
with cf.ThreadPoolExecutor(max_workers=6) as executor:list(executor.map(fetch,sorted(allpaths)))
for style in ("royal","court","dragon","elegy"):render(style)
