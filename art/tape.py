# Cuts the recordings into single knocks, clicks and slides, and puts them one after another on one tape. Every sound in the
# app comes from here: nothing is made by the computer. cuts.json says where each one is. There are many of each, because
# nothing at a real table ever sounds the same twice. A blip marks where the tape starts.
import subprocess, numpy as np, os, json
R, D = 44100, os.path.dirname(os.path.abspath(__file__))
def load(f):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{D}/sounds/{f}.mp3', '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True).stdout
    return np.frombuffer(r, np.float32).copy()
def cut(f, at=None, long=.24):
    x = load(f)
    if at is None: at = int(np.argmax(np.abs(x) > np.abs(x).max() * .06)) / R
    x = x[max(0, int((at - .001) * R)):][:int(long * R)]
    e = np.sqrt(np.convolve(x ** 2, np.ones(441) / 441, 'same')); x = x * min(.26 / e.max(), .88 / np.abs(x).max()) # as loud as each other to the ear
    end = np.nonzero(e > e.max() * .012)[0][-1] + 200; x = x[:end]
    k = min(len(x), 700); x[-k:] *= np.linspace(1, 0, k); x[:20] *= np.linspace(0, 1, 20); return x
G = {
 # one chip against another: every separate click there is, the ones inside the longer recordings too
 'chip': [(f'chip-lay-{i}',) for i in (1, 2, 3)] + [(f'chips-collide-{i}',) for i in (1, 2, 3, 4)] + [(f'chips-stack-{i}',) for i in range(1, 7)] + [('chips-handle-1', .01, .055), ('chips-handle-1', .07), ('chips-handle-2', .328), ('chips-handle-3',), ('chips-handle-4',), ('chips-handle-5', .508), ('chips-handle-5', .738), ('chips-handle-6', .008, .19), ('chips-handle-6', .218, .055), ('chips-handle-6', .28)],
 # the cloth and the table giving a little under whatever lands on it
 'thud': [(f'impactSoft_medium_00{i}', None, .16) for i in range(5)],
 'card': [(f'card-slide-{i}', None, .3) for i in range(1, 9)] + [(f'card-place-{i}', None, .3) for i in range(1, 5)],
 'shove': [(f'card-shove-{i}', None, .4) for i in range(1, 5)],
 'riffle': [('card-shuffle', .42, .95), ('card-shuffle', 1.29, .9), ('card-fan-2', .49, .6), ('card-fan-1', .12, .55)],
 'knock': [(f'impactWood_{w}_00{i}', None, .22) for w in ('light', 'medium') for i in range(5)],
}
at, tape, cuts = .3, [np.zeros(int(R * .3), np.float32)], {}
tape[0][int(.05 * R):int(.05 * R) + 60] = .9
for g, l in G.items():
    cuts[g] = []
    for c in l:
        x = cut(*c); cuts[g].append([round(at, 3), round(len(x) / R, 3)]); pad = np.zeros(int(.03 * R), np.float32); tape += [x.astype(np.float32), pad]; at += (len(x) + len(pad)) / R
tape = np.concatenate(tape + [np.zeros(int(.1 * R), np.float32)])
json.dump(cuts, open(f'{D}/cuts.json', 'w')); print({g: len(l) for g, l in cuts.items()}, f'{len(tape) / R:.1f} s')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', '1', '-i', '-', '-b:a', '72k', f'{D}/tape.mp3'], input=tape.tobytes())
