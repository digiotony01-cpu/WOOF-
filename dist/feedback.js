const storageKey = 'woof:sounds';
const AudioEngine = window.AudioContext || window.webkitAudioContext;
const cues = {
  launch: [[392, 0, .29, .033, 'triangle'], [493.88, .105, .34, .029, 'sine'], [587.33, .24, .43, .027, 'sine']],
  select: [[440, 0, .105, .025, 'sine']],
  open: [[392, 0, .12, .027, 'sine'], [523.25, .048, .13, .021, 'sine']],
  step: [[293.66, 0, .075, .031, 'triangle']],
  pause: [[392, 0, .12, .025, 'sine'], [329.63, .058, .13, .019, 'sine']],
  photo: [[523.25, 0, .095, .025, 'triangle'], [659.25, .048, .16, .019, 'sine']],
  saved: [[349.23, 0, .16, .034, 'sine'], [523.25, .078, .22, .027, 'sine']],
  badge: [[349.23, 0, .16, .038, 'triangle'], [440, .075, .18, .03, 'sine'], [587.33, .15, .27, .025, 'sine']],
};

function readPreference() {
  try { return localStorage.getItem(storageKey) === 'on'; }
  catch { return false; }
}

export const soundAvailable = Boolean(AudioEngine);
let enabled = soundAvailable && readPreference();
let context, resume, lastCue = -Infinity, launchPlayed = false;
export const soundsEnabled = () => enabled;

function primeSound(gesture = false) {
  if (!enabled || document.hidden) return;
  try {
    context ??= new AudioEngine();
    if (context.state !== 'running' && (!resume || gesture)) {
      const active = context;
      const pending = active.resume().catch(() => {}).finally(() => {
        if (resume === pending) resume = undefined;
      });
      resume = pending;
    }
  } catch {
    // Audio is optional, including when the browser blocks it.
  }
}

document.addEventListener('click', event => {
  if (event.isTrusted && event.target.closest('button, input[type="file"]')) primeSound(true);
}, {capture: true});

export function setSoundsEnabled(value) {
  enabled = soundAvailable && value;
  try { localStorage.setItem(storageKey, enabled ? 'on' : 'off'); } catch {}
  if (enabled) {
    primeSound(true);
    playCue('saved');
  } else if (context) {
    context.close().catch(() => {});
    context = resume = undefined;
    lastCue = -Infinity;
  }
}

export function playLaunchCue(gesture = false) {
  if (!enabled || launchPlayed ||
      (!gesture && navigator.getAutoplayPolicy?.('audiocontext') === 'disallowed')) return;
  primeSound();
  playCue('launch');
}

export function playCue(name) {
  if (!enabled || !context || document.hidden) return;
  const active = context;
  const requested = performance.now();
  const play = () => {
    if (document.hidden || active !== context || active.state !== 'running' ||
        performance.now() - requested > 450 || requested - lastCue < 95 ||
        (name === 'launch' && launchPlayed)) return;
    if (name === 'launch') launchPlayed = true;
    lastCue = requested;
    const start = active.currentTime + .012;
    for (const [frequency, offset, duration, volume, type] of cues[name]) {
      const oscillator = active.createOscillator();
      const envelope = active.createGain();
      const onset = start + offset;
      oscillator.type = type;
      oscillator.frequency.value = frequency;
      envelope.gain.setValueAtTime(.0001, onset);
      envelope.gain.exponentialRampToValueAtTime(volume, onset + .016);
      envelope.gain.exponentialRampToValueAtTime(.0001, onset + duration);
      oscillator.connect(envelope);
      envelope.connect(active.destination);
      oscillator.start(onset);
      oscillator.stop(onset + duration + .01);
      oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
    }
  };
  if (resume) resume.then(play).catch(() => {});
  else play();
}

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
export const motionAllowed = () => !reducedMotion.matches;

export function reveal(element, {delay = 0, distance = 6} = {}) {
  if (!element || !motionAllowed()) return;
  element.animate?.(
    [{opacity: .72, translate: '0 ' + distance + 'px'}, {opacity: 1, translate: 'none'}],
    {duration: 245, delay, easing: 'cubic-bezier(.22,.72,.25,1)', fill: 'backwards'},
  );
}
