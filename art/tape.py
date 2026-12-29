# Puts the recordings one after another on one short tape. Every sound in the app comes from here: nothing is
# made by the computer. Slots are a quarter of a second. A blip marks where the tape starts.
import subprocess, numpy as np, os
R, D = 44100, os.path.dirname(os.path.abspath(__file__))
def load(f):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{D}/sounds/{f}', '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True).stdout
    x = np.frombuffer(r, np.float32).copy(); p = np.abs(x).max(); return x[max(0, int(np.argmax(np.abs(x) > p * .06)) - 40):] / p
slots = [('chipLay1.ogg', 1), ('chipLay2.ogg', 1), ('chipsCollide1.ogg', 1), ('chipsCollide2.ogg', 1), ('chipsStack1.ogg', 1), ('chipsStack2.ogg', 1), ('chipsStack3.ogg', 1), ('chipsStack4.ogg', 1),
         ('cardSlide1.ogg', 1), ('cardSlide2.ogg', 1), ('cardSlide4.ogg', 1), ('cardPlace4.ogg', 1), ('cardShuffle.ogg', 4),
         ('impactWood_light_000.mp3', 1), ('impactWood_light_002.mp3', 1), ('chipsHandle5.ogg', 4), ('chipsHandle1.ogg', 3)]
n = sum(s for _, s in slots); tape = np.zeros(int(R * (.3 + n * .25 + .1)), np.float32)
tape[int(.05 * R):int(.05 * R) + 60] = .9
at = 0
for f, s in slots:
    x = load(f)[:int((s * .25 - .012) * R)] * .82; k = min(len(x), 500); x[-k:] *= np.linspace(1, 0, k)
    i = int((.25 + at * .25) * R); tape[i:i + len(x)] += x; print(at, f); at += s
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', '1', '-i', '-', '-b:a', '80k', f'{D}/tape.mp3'], input=tape.tobytes())
