const storageKey = 'woof:sounds';
const musicKey = 'woof:ambiance';
const AudioEngine = window.AudioContext || window.webkitAudioContext;
const cues = {
  launch: [[57,0,.33,.041],[64,.105,.36,.033],[69,.22,.52,.028]],
  pause: [[60,0,.11,.016],[55,.058,.14,.013]],
  photo: [[69,0,.14,.022],[73,.043,.20,.026]],
  saved: [[60,0,.22,.034],[67,.088,.32,.029]],
  badge: [[57,0,.30,.029],[64,.085,.33,.024],[69,.175,.42,.023]],
};
const touchRates={select:1,open:1.13,step:.85};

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
  const track=musicBuffer || (musicLoading ??= fetch('ambiance.mp3?v=22').then(response=>{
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
    gain.gain.linearRampToValueAtTime(.85,at+.32);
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
  if (!event.target.closest('[data-action="music"]')) startMusic(true);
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
    const length=Math.ceil(rate*.051);
    touchBuffer=active.createBuffer(1,length,rate);
    const samples=touchBuffer.getChannelData(0);
    let previous=0;
    for(let i=0;i<length;i++) {
      const t=i/rate;
      previous=.83*previous+.17*(2*Math.random()-1);
      const air=previous*Math.exp(-t*145);
      const wood=Math.sin(2*Math.PI*(170*t+1.25*(1-Math.exp(-t*115))));
      const edge=Math.min(1,t/.003,(length-1-i)/(rate*.007));
      samples[i]=Math.max(0,edge)*(.051*wood*Math.exp(-t*100)+.016*air);
    }
  }
  const source=active.createBufferSource();
  source.buffer=touchBuffer;
  source.playbackRate.value=touchRates[name]*[1,.965,1.04][touchIndex++%3];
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
export const motionAllowed = () => !reducedMotion.matches;

export function reveal(element, {delay = 0, distance = 6} = {}) {
  if (!element || !motionAllowed()) return;
  element.animate?.(
    [{opacity: .72, translate: '0 ' + distance + 'px'}, {opacity: 1, translate: 'none'}],
    {duration: 245, delay, easing: 'cubic-bezier(.22,.72,.25,1)', fill: 'backwards'},
  );
}
