"""Render WOOF's original ambient loop. Requires NumPy and ffmpeg."""

from pathlib import Path
import subprocess
import numpy as np


RATE = 44_100
BAR = 8
CHORDS = [
    (50, 57, 62, 66, 69, 76), (47, 54, 57, 62, 69, 76),
    (43, 55, 59, 62, 69, 78), (45, 52, 57, 62, 64, 76),
]
MELODY = [
    ((1.6, 62), (2.75, 69), (4.1, 76)), ((3.05, 66), (5.8, 69)),
    ((2.5, 74), (5.45, 69)), ((2.55, 76), (5.8, 69)),
]
length = round(RATE * BAR * len(CHORDS))
mix = np.zeros((length, 2))


def tone(note, at, duration, level, pan, mallet=False):
    freq = 440 * 2 ** ((note - 69) / 12)
    time = np.arange(round(duration * RATE)) / RATE
    phase = 2 * np.pi * freq * time
    if mallet:
        envelope = (1 - np.exp(-time * 72)) ** 2 * np.exp(-time * 1.65)
        wave = np.sin(phase) + .13 * np.sin(2.01 * phase) * np.exp(-time * 6)
        wave += .037 * np.sin(3.017 * phase) * np.exp(-time * 14)
    else:
        edge = np.minimum(np.minimum(time / 2.5, (duration - time) / 3.1), 1)
        envelope = .5 - .5 * np.cos(np.pi * edge)
        wave = np.sin(phase + .22*np.sin(2 * np.pi * .16 * time)) + .06 * np.sin(2 * phase)
    envelope *= np.minimum((duration - time) / .025, 1)
    samples = level * wave * envelope
    for delay, gain, spread in ((0, 1, pan), (.286, .16, -pan), (.47, .08, pan)):
        frames = (round((at + delay) * RATE) + np.arange(time.size)) % length
        mix[frames] += samples[:, None] * gain * np.sqrt([(1 - spread) / 2, (1 + spread) / 2])


for bar, (chord, melody) in enumerate(zip(CHORDS, MELODY)):
    for voice, pitch in enumerate(chord):
        tone(pitch, bar * BAR + voice * .08, BAR + 2.7, .011 if voice else .022, (voice - 2.5) * .20)
    for index, (offset, pitch) in enumerate(melody):
        tone(pitch, bar * BAR + offset, 3.25, .020, .28 * (-1)**index, mallet=True)

target = Path(__file__).resolve().parents[1] / "dist" / "ambiance.mp3"
pcm = (mix * (.14 / np.max(np.abs(mix))) * 32767).astype("<i2")
subprocess.run(
    ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "s16le", "-ar", str(RATE),
     "-ac", "2", "-i", "-", "-codec:a", "libmp3lame", "-q:a", "7", str(target)],
    input=pcm.tobytes(), check=True,
)
