"""Original Saecula tones, dedicated to CC0-1.0. No sampled or third-party audio."""
import math, wave, struct
from pathlib import Path
out=Path(__file__).resolve().parents[1]/'public/audio';out.mkdir(parents=True,exist_ok=True)
rate=22050

def write(name,seconds,signal):
 with wave.open(str(out/name),'wb') as f:
  f.setnchannels(1);f.setsampwidth(2);f.setframerate(rate)
  f.writeframes(b''.join(struct.pack('<h',round(max(-1,min(1,signal(i/rate)))*32767)) for i in range(round(seconds*rate))))
# A sparse original suspended chord with integer-cycle frequencies for a seamless 40s loop.
notes=[110,164.825,220,261.625,329.625]
def atmosphere(t):
 value=0
 for j,hz in enumerate(notes):
  hz=round(hz*40)/40
  swell=.45+.35*math.sin(2*math.pi*t/40+j*.8)
  value+=math.sin(2*math.pi*hz*t)*swell/(j+2)
 return value*.16
write('map-room.wav',40,atmosphere)
write('paper-click.wav',.11,lambda t:math.sin(2*math.pi*(420-150*t)*t)*math.exp(-55*t)*.20)
write('council-bell.wav',.8,lambda t:(math.sin(2*math.pi*660*t)+.3*math.sin(2*math.pi*1320*t))*math.exp(-7*t)*min(1,t*150)*.18)
print('Generated 3 original CC0 WAV files')
