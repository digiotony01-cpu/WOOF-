"""Render WOOF's original ambient loop. Requires NumPy and ffmpeg."""

from pathlib import Path
import subprocess
import numpy as np


RATE = 44_100
BAR = 4.5
CHORDS = [
    (41, 53, 57, 60, 67), (45, 52, 55, 60, 64),
    (38, 50, 53, 57, 64), (43, 50, 55, 59, 64),
    (41, 53, 57, 62, 67), (45, 52, 55, 60, 67),
    (38, 50, 53, 57, 64), (36, 48, 55, 60, 62),
]
MELODY = [
    ((.6, 69), (2.1, 72), (3.4, 67)), ((.9, 64), (2.6, 67)),
    ((.8, 65), (2.3, 69), (3.5, 74)), ((1.2, 71), (3.0, 67)),
    ((.6, 72), (1.9, 69), (3.5, 67)), ((1.05, 64), (2.8, 67)),
    ((.8, 65), (2.4, 69)), ((.9, 67), (2.6, 62)),
]
length = round(RATE * BAR * len(CHORDS))
mix = np.zeros((length, 2))


def tone(note, at, duration, level, pan, mallet=False):
    freq = 440 * 2 ** ((note - 69) / 12)
    time = np.arange(round(duration * RATE)) / RATE
    phase = 2 * np.pi * freq * time
    if mallet:
        envelope = (1 - np.exp(-time * 95)) * np.exp(-time * 2.7)
        wave = np.sin(phase) + .21 * np.sin(2.01 * phase) * np.exp(-time * 9)
        wave += .065 * np.sin(3.017 * phase) * np.exp(-time * 30)
    else:
        envelope = np.minimum(time / .85, 1) * np.minimum((duration - time) / 1.6, 1)
        wave = np.sin(phase + .16*np.sin(2 * np.pi * .19 * time)) + .07 * np.sin(2 * phase)
    envelope *= np.minimum((duration - time) / .025, 1)
    samples = level * wave * envelope
    for delay, gain, spread in ((0, 1, pan), (.245, .11, -pan), (.427, .065, pan)):
        frames = (round((at + delay) * RATE) + np.arange(time.size)) % length
        mix[frames] += samples[:, None] * gain * np.sqrt([(1 - spread) / 2, (1 + spread) / 2])


for bar, (chord, melody) in enumerate(zip(CHORDS, MELODY)):
    for voice, pitch in enumerate(chord):
        tone(pitch, bar * BAR + voice * .047, BAR + 1.05, .017 if voice else .024, (voice - 2) * .22)
    for index, (offset, pitch) in enumerate(melody):
        tone(pitch, bar * BAR + offset, 2.3, .035, .23 * (-1)**index, mallet=True)

target = Path(__file__).resolve().parents[1] / "dist" / "ambiance.mp3"
pcm = (mix * (.19 / np.max(np.abs(mix))) * 32767).astype("<i2")
subprocess.run(
    ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "s16le", "-ar", str(RATE),
     "-ac", "2", "-i", "-", "-codec:a", "libmp3lame", "-q:a", "7", str(target)],
    input=pcm.tobytes(), check=True,
)
