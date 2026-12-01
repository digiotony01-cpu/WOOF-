const storageKey = 'woof:sounds';
const musicKey = 'woof:ambiance';
const AudioEngine = window.AudioContext || window.webkitAudioContext;
const cues = {
  launch: [[55,0,.24,.036],[62,.085,.29,.03],[67,.17,.42,.025]],
  start: [[60,0,.16,.03],[67,.08,.23,.026]],
  pause: [[60,0,.1,.017],[57,.052,.13,.014]],
  photo: [[72,0,.12,.021],[76,.038,.18,.018]],
  saved: [[65,0,.18,.033],[72,.106,.29,.026]],
  badge: [[60,0,.22,.031],[64,.073,.22,.027],[67,.147,.26,.025],[72,.245,.37,.02]],
};
const touchRates={select:1,open:1.16,step:.88};

function readPreference(key) {
  try { return localStorage.getItem(key) === 'on'; }
  catch { return false; }
}

export const soundAvailable = Boolean(AudioEngine);
let enabled = soundAvailable && readPreference(storageKey);
let musicOn = soundAvailable && readPreference(musicKey);
let context, resume, lastCue = -Infinity, launchPlayed = false;
let musicBuffer, musicLoading, musicSource, musicGain, musicStart=0, musicOffset=0;
let touchBuffer, touchIndex=0, lastBadge=-Infinity;
export const soundsEnabled = () => enabled;
export const musicEnabled = () => musicOn;

function startMusic(gesture=false) {
  if (!musicOn || document.hidden) return;
  primeSound(gesture);
  const active=context;
  if (!active || musicSource) return;
  const track=musicBuffer || (musicLoading ??= fetch('ambiance.mp3?v=26').then(response=>{
    if(!response.ok) throw new Error('Musique indisponible');
    return response.arrayBuffer();
  }).then(data=>active.decodeAudioData(data)).then(buffer=>{
    musicBuffer=buffer;
    return buffer;
  }).finally(()=>{musicLoading=undefined;}));
  Promise.all([track,resume]).then(([buffer])=>{
    if (!musicOn || musicSource || document.hidden || context!==active || active.state!=='running') return;
    const source=active.createBufferSource(), gain=active.createGain();
    const at=active.currentTime;
    source.buffer=buffer;
    source.loop=true;
    gain.gain.setValueAtTime(0,at);
    gain.gain.linearRampToValueAtTime(.76,at+.4);
    source.connect(gain);
    gain.connect(active.destination);
    source.onended=()=>{source.disconnect();gain.disconnect();};
    source.start(at,musicOffset);
    musicSource=source;
    musicGain=gain;
    musicStart=at;
  }).catch(()=>{});
}

function pauseMusic() {
  if (!musicSource) return;
  const at=context.currentTime;
  musicOffset=(musicOffset+at-musicStart)%musicSource.buffer.duration;
  musicGain.gain.cancelScheduledValues(at);
  musicGain.gain.setTargetAtTime(0,at,.02);
  musicSource.stop(at+.09);
  musicSource=musicGain=undefined;
}

export function setMusicEnabled(value) {
  musicOn = soundAvailable && value;
  try { localStorage.setItem(musicKey, musicOn?'on':'off'); } catch {}
  if (musicOn) startMusic(true);
  else pauseMusic();
}

function primeSound(gesture = false, preview = false) {
  if ((!enabled && !musicOn && !preview) || document.hidden) return;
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
  if (!event.isTrusted || !event.target.closest('button, input[type="file"]')) return;
  primeSound(true);
  if (!event.target.closest('[data-action="music"]')) startMusic();
}, {capture: true});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseMusic();
  else startMusic();
});

export function setSoundsEnabled(value) {
  enabled = soundAvailable && value;
  try { localStorage.setItem(storageKey, enabled ? 'on' : 'off'); } catch {}
  if (enabled) {
    primeSound(true);
    playCue('saved');
  } else {
    lastCue = -Infinity;
  }
}

export function playLaunchCue(gesture = false) {
  if (!enabled || launchPlayed ||
      (!gesture && navigator.getAutoplayPolicy?.('audiocontext') === 'disallowed')) return;
  primeSound();
  playCue('launch');
}

function playTouch(active,at,name) {
  if (!touchBuffer) {
    const rate=active.sampleRate;
    const length=Math.ceil(rate*.047);
    touchBuffer=active.createBuffer(1,length,rate);
    const samples=touchBuffer.getChannelData(0);
    let previous=0;
    for(let i=0;i<length;i++) {
      const t=i/rate;
      previous=.83*previous+.17*(2*Math.random()-1);
      const air=previous*Math.exp(-t*190);
      const pluck=Math.sin(2*Math.PI*(225*t+.42*(1-Math.exp(-t*100))));
      const edge=Math.min(1,t/.0035,(length-1-i)/(rate*.008));
      samples[i]=Math.max(0,edge)*(.047*pluck*Math.exp(-t*106)+.009*air);
    }
  }
  const source=active.createBufferSource();
  source.buffer=touchBuffer;
  source.playbackRate.value=touchRates[name]*[1,.982,1.025][touchIndex++%3];
  source.connect(active.destination);
  source.onended=()=>source.disconnect();
  source.start(at);
}

export function playCue(name, preview = false) {
  if (preview && soundAvailable) primeSound(true,true);
  const touch=Object.hasOwn(touchRates,name);
  if ((!enabled&&!preview) || !context || document.hidden || (!touch&&!Object.hasOwn(cues,name))) return;
  const active = context;
  const requested = performance.now();
  const play = () => {
    if ((!enabled&&!preview) || document.hidden || active !== context || active.state !== 'running' ||
        performance.now() - requested > 450 || (name==='badge'?requested-lastBadge<380:requested-lastCue<85) ||
        (name === 'launch' && launchPlayed)) return;
    if (name === 'launch') launchPlayed = true;
    if (name === 'badge') lastBadge=requested;
    lastCue = requested;
    const start = active.currentTime + .012;
    if(touch) {playTouch(active,start,name);return;}
    for (const [note, offset, duration, volume] of cues[name]) {
      const frequency = 440 * 2 ** ((note-69)/12);
      const onset = start + offset;
      for (const [ratio,level,decay] of [[1,1,duration],[2.013,.16,duration*.49],[3.046,.058,duration*.26]]) {
        const oscillator = active.createOscillator();
        const envelope = active.createGain();
        oscillator.frequency.value = frequency * ratio;
        envelope.gain.setValueAtTime(.0001,onset);
        envelope.gain.exponentialRampToValueAtTime(volume*level,onset+.009);
        envelope.gain.exponentialRampToValueAtTime(.0001,onset+decay);
        oscillator.connect(envelope);
        envelope.connect(active.destination);
        oscillator.start(onset);
        oscillator.stop(onset+decay+.01);
        oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
      }
    }
  };
  if (resume) resume.then(play).catch(() => {});
  else play();
}

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const reveals=new WeakMap();
export const motionAllowed = () => !reducedMotion.matches;

export function reveal(element, {delay = 0, distance = 6} = {}) {
  if (!element || !motionAllowed()) return;
  reveals.get(element)?.cancel();
  const animation=element.animate?.(
    [{opacity:.82,translate:'0 '+distance+'px'},{opacity:1,translate:'none'}],
    {duration:220,delay,easing:'cubic-bezier(.22,.72,.25,1)',fill:'backwards'},
  );
  if(animation) reveals.set(element,animation);
}
