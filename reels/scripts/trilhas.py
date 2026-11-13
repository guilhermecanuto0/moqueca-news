"""Trilhas de fundo originais do moqueca.news, sintetizadas do zero (sem amostras de terceiros).
Gera loops perfeitos em WAV: reels/template/assets/music/<nome>.wav
Os reels usam só "plantao". Uso: python3 reels/scripts/trilhas.py [plantao|manchete|giro ...]
"""
import sys
import wave
from pathlib import Path

import numpy as np

SR = 44100
RNG = np.random.default_rng(7)
OUT = Path(__file__).resolve().parent.parent / "template" / "assets" / "music"

NOTE = {n: i for i, n in enumerate("C C# D D# E F F# G G# A A# B".split())}


def hz(name: str) -> float:
    """'A4' -> 440, 'D#3' etc."""
    n, o = name[:-1], int(name[-1])
    return 440.0 * 2 ** ((NOTE[n] + 12 * (o + 1) - 69) / 12)


def env(n, a=0.005, r=0.2, sus=0.0):
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4))
    return e * (sus + (1 - sus) * np.exp(-t / r))


def lowpass(x, cutoff):
    a = np.exp(-2 * np.pi * cutoff / SR)
    y = np.empty_like(x)
    acc = 0.0
    # filtro de 1 polo (vetorizado em blocos seria mais rápido; os sinais são curtos)
    for i, v in enumerate(x):
        acc = (1 - a) * v + a * acc
        y[i] = acc
    return y


# ---------------------------------------------------------------- instrumentos
def pluck(f, dur, bright=6, r=0.25):
    n = int(dur * SR)
    t = np.arange(n) / SR
    s = sum(np.sin(2 * np.pi * f * k * t) / k ** 1.3 * np.exp(-t * k * bright / 4) for k in range(1, 7))
    return s * env(n, 0.003, r)


def mallet(f, dur):
    n = int(dur * SR)
    t = np.arange(n) / SR
    s = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * f * 4 * t) * np.exp(-t * 30)
    return s * env(n, 0.002, 0.35)


def pad(freqs, dur, a=0.6):
    n = int(dur * SR)
    t = np.arange(n) / SR
    s = np.zeros(n)
    for f in freqs:
        for det in (-0.12, 0.0, 0.13):
            ff = f * 2 ** (det / 12)
            s += np.sin(2 * np.pi * ff * t) + 0.25 * np.sin(2 * np.pi * 2 * ff * t) + 0.08 * np.sin(2 * np.pi * 3 * ff * t)
    e = np.minimum(1, t / a) * np.minimum(1, (dur - t) / 0.3)
    return s * e / (len(freqs) * 3)


def bass(f, dur, r=0.35):
    n = int(dur * SR)
    t = np.arange(n) / SR
    s = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * 2 * f * t)
    return s * env(n, 0.004, r, 0.15) * np.minimum(1, (dur - t) / 0.03)


def kick(dur=0.35):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 45 + 90 * np.exp(-t * 28)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9)


def boom(dur=1.4):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 50 + 40 * np.exp(-t * 6)
    tone = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 2.6)
    noise = lowpass(RNG.standard_normal(n) * np.exp(-t * 8), 900) * 0.6
    return tone + noise


def tick(dur=0.05, tone=3800):
    n = int(dur * SR)
    t = np.arange(n) / SR
    click = np.sin(2 * np.pi * tone * t) * np.exp(-t * 160)
    hiss = np.diff(RNG.standard_normal(n + 1)) * np.exp(-t * 220) * 0.25
    return click + hiss


def shaker(dur=0.09):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = lowpass(np.diff(RNG.standard_normal(n + 1)), 7000)
    return x * np.minimum(1, t / 0.015) * np.exp(-t * 45) * 0.5


# ---------------------------------------------------------------- mixagem em loop
class Loop:
    def __init__(self, bpm, bars):
        self.beat = 60 / bpm
        self.n = int(round(bars * 4 * self.beat * SR))
        self.buf = np.zeros(self.n)

    def add(self, sig, beat_pos, gain=1.0):
        i = int(round(beat_pos * self.beat * SR)) % self.n
        end = i + len(sig)
        if end <= self.n:
            self.buf[i:end] += sig * gain
        else:  # dá a volta: o loop emenda sem corte
            k = self.n - i
            self.buf[i:] += sig[:k] * gain
            self.buf[: len(sig) - k] += sig[k:] * gain

    def reverb(self, mix=0.18, decay=1.6):
        n = int(decay * SR)
        t = np.arange(n) / SR
        ir = RNG.standard_normal(n) * np.exp(-t * 6.9 / decay)
        ir = lowpass(ir, 5000)
        ir /= np.sqrt(np.sum(ir ** 2))
        full = np.zeros(self.n)
        full[: min(n, self.n)] = ir[: self.n]
        wet = np.real(np.fft.ifft(np.fft.fft(self.buf) * np.fft.fft(full)))  # convolução circular = loop perfeito
        self.buf = self.buf * (1 - mix) + wet * mix * 3

    def finish(self, peak_db=-3.0):
        x = np.tanh(self.buf / np.max(np.abs(self.buf)) * 1.2)
        return x / np.max(np.abs(x)) * 10 ** (peak_db / 20)


def chord(names):
    return [hz(n) for n in names]


# ---------------------------------------------------------------- 1. Plantão (tenso, urgente)
def plantao():
    L = Loop(bpm=118, bars=8)
    prog = [("D", ["D3", "F3", "A3"]), ("A#", ["A#2", "D3", "F3"]), ("G", ["G2", "A#2", "D3"]), ("A", ["A2", "C#3", "E3"])]
    for bar in range(8):
        root, notes = prog[(bar // 2) % 4]
        b0 = bar * 4
        if bar % 2 == 0:
            L.add(pad(chord(notes), 8 * L.beat), b0, 0.33)
        # pulso de 16 avos na nota base (assinatura de "plantão")
        for s in range(16):
            acc = 1.0 if s % 4 == 0 else 0.55
            L.add(pluck(hz(root + "4"), 0.16, bright=9, r=0.06), b0 + s / 4, 0.17 * acc)
        # baixo nos tempos 1 e 3, com antecipação
        for p in (0, 1.75, 2, 3.5):
            L.add(bass(hz(root + "1") if root in "AG" or root == "A#" else hz(root + "2"), 0.45 * L.beat * 2), b0 + p, 0.5)
        L.add(kick(), b0, 0.7)
        L.add(kick(), b0 + 2, 0.55)
        for q in range(8):  # tique de relógio
            L.add(tick(tone=4200 if q % 2 == 0 else 3300), b0 + q / 2, 0.22 if q % 2 == 0 else 0.13)
        if bar in (0, 4):
            L.add(boom(), b0, 0.6)
    L.reverb(0.16, 1.4)
    return L.finish()


# ---------------------------------------------------------------- 2. Manchete (neutro, telejornal)
def manchete():
    L = Loop(bpm=100, bars=8)
    prog = [["A2", "C3", "E3", "A3"], ["F2", "A2", "C3", "F3"], ["C3", "E3", "G3", "C4"], ["G2", "B2", "D3", "G3"]]
    arp_order = [0, 2, 3, 1, 2, 3, 2, 1]
    for bar in range(8):
        notes = prog[bar % 4]
        b0 = bar * 4
        L.add(pad(chord([n[:-1] + str(int(n[-1]) + 1) for n in notes[:3]]), 4 * L.beat), b0, 0.3)
        for s in range(8):  # arpejo em colcheias
            n = notes[arp_order[s]]
            L.add(pluck(hz(n[:-1] + str(int(n[-1]) + 2)), 0.5, bright=5, r=0.22), b0 + s / 2, 0.16)
        L.add(bass(hz(notes[0][:-1] + "2"), 1.6 * L.beat, r=0.6), b0, 0.5)
        L.add(bass(hz(notes[0][:-1] + "2"), 0.9 * L.beat, r=0.4), b0 + 2.5, 0.35)
        L.add(kick(), b0, 0.55)
        L.add(kick(), b0 + 2.5, 0.35)
        for q in range(4):
            L.add(tick(tone=3000), b0 + q + 0.5, 0.12)
        if bar == 0:
            L.add(boom(1.8), b0, 0.4)
    L.reverb(0.24, 2.0)
    return L.finish()


# ---------------------------------------------------------------- 3. Giro (leve, para cultura e esportes)
def giro():
    L = Loop(bpm=112, bars=8)
    prog = [["F3", "A3", "C4"], ["C3", "E3", "G3"], ["D3", "F3", "A3"], ["A#2", "D3", "F3"]]
    motif = [(0, 2), (0.75, 1), (1.5, 2), (2, 0), (2.75, 1), (3.25, 2), (3.5, 1)]
    for bar in range(8):
        notes = prog[bar % 4]
        b0 = bar * 4
        L.add(pad(chord(notes), 4 * L.beat, a=0.3), b0, 0.2)
        for pos, idx in motif:  # marimba sincopada
            n = notes[idx]
            L.add(mallet(hz(n[:-1] + str(int(n[-1]) + 2)), 0.6), b0 + pos, 0.22)
        L.add(bass(hz(notes[0][:-1] + "2"), 0.8 * L.beat, r=0.3), b0, 0.5)
        L.add(bass(hz(notes[0][:-1] + "2"), 0.5 * L.beat, r=0.2), b0 + 1.5, 0.35)
        L.add(bass(hz(notes[1][:-1] + "2"), 0.8 * L.beat, r=0.3), b0 + 2, 0.4)
        L.add(kick(), b0, 0.5)
        L.add(kick(), b0 + 2, 0.4)
        for s in range(8):
            L.add(shaker(), b0 + s / 2, 0.09 if s % 2 else 0.05)
    L.reverb(0.2, 1.6)
    return L.finish()


def save(name, x):
    OUT.mkdir(parents=True, exist_ok=True)
    pcm = (np.clip(x, -1, 1) * 32767).astype("<i2")
    stereo = np.repeat(pcm[:, None], 2, axis=1)
    with wave.open(str(OUT / f"{name}.wav"), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(stereo.tobytes())
    print(f"{name}: {len(x) / SR:.1f}s")


if __name__ == "__main__":
    todas = {"plantao": plantao, "manchete": manchete, "giro": giro}
    for name in sys.argv[1:] or ["plantao"]:
        save(name, todas[name]())
