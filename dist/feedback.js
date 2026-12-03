import {renderCue} from './sound-cues.js?v=35';

const storageKey = 'woof:sounds';
const musicKey = 'woof:ambiance';
const volumeKey = 'woof:sounds-volume';
const defaultVolume = 70;
const AudioEngine = window.AudioContext || window.webkitAudioContext;
const accents = new Set(['launch','badge']);
const taps = new Set(['select','open','step']);
const musicLevel = .46;
const musicUnderCue = .24;

function readPreference(key) {
  try { return localStorage.getItem(key); }
  catch { return null; }
}
function writePreference(key, value) {
  try { localStorage.setItem(key,value); } catch {}
}
function normalizeVolume(value) {
  const number=Number(value??defaultVolume);
  return Number.isFinite(number)?Math.max(0,Math.min(100,Math.round(number))):defaultVolume;
}

export const soundAvailable = Boolean(AudioEngine);
let enabled = soundAvailable && readPreference(storageKey)==='on';
let musicOn = soundAvailable && readPreference(musicKey)==='on';
let volume = normalizeVolume(readPreference(volumeKey));
let context, resume, cueBus, activeCue, launchPlayed=false;
let lastCueTime=-Infinity, lastCueName, cueGeneration=0;
const cueBuffers=new Map();
let musicBuffer, musicLoading, musicSource, musicGain, musicStart=0, musicOffset=0;
export const soundsEnabled = () => enabled;
export const musicEnabled = () => musicOn;
export const soundsVolume = () => volume;

function mixMusic(at, voice) {
  if(!musicGain) return;
  const gain=musicGain.gain;
  gain.cancelScheduledValues(at);
  const ducking=voice?.priority>0 && voice.until>at;
  gain.setTargetAtTime(ducking?musicUnderCue:musicLevel,at,.095);
  if(ducking) gain.setTargetAtTime(musicLevel,voice.until,.14);
}

function startMusic(gesture=false) {
  if(!musicOn||document.hidden) return;
  primeSound(gesture);
  const active=context;
  if(!active||musicSource) return;
  const track=musicBuffer || (musicLoading ??= fetch('ambiance.mp3?v=35').then(response=>{
    if(!response.ok) throw new Error('Musique indisponible');
    return response.arrayBuffer();
  }).then(data=>active.decodeAudioData(data)).then(buffer=>{
    musicBuffer=buffer;
    return buffer;
  }).finally(()=>{musicLoading=undefined;}));
  Promise.all([track,resume]).then(([buffer])=>{
    if(!musicOn||musicSource||document.hidden||context!==active||active.state!=='running') return;
    const source=active.createBufferSource(), gain=active.createGain();
    const at=active.currentTime;
    source.buffer=buffer;
    source.loop=true;
    gain.gain.setValueAtTime(0,at);
    source.connect(gain);
    gain.connect(active.destination);
    source.onended=()=>{source.disconnect();gain.disconnect();};
    source.start(at,musicOffset);
    musicSource=source;
    musicGain=gain;
    musicStart=at;
    mixMusic(at,activeCue);
  }).catch(()=>{});
}

function pauseMusic() {
  if(!musicSource) return;
  const at=context.currentTime;
  musicOffset=(musicOffset+Math.max(0,at-musicStart))%musicSource.buffer.duration;
  musicGain.gain.cancelScheduledValues(at);
  musicGain.gain.setTargetAtTime(0,at,.02);
  musicSource.stop(at+.09);
  musicSource=musicGain=undefined;
}

export function setMusicEnabled(value) {
  musicOn = soundAvailable && value;
  writePreference(musicKey,musicOn?'on':'off');
  if(musicOn) startMusic(true);
  else pauseMusic();
}

function primeSound(gesture=false, preview=false) {
  if((!enabled&&!musicOn&&!preview)||document.hidden) return;
  try {
    if(!context) {
      context=new AudioEngine();
      cueBus=context.createGain();
      cueBus.gain.value=volume/100;
      cueBus.connect(context.destination);
    }
    if(context.state!=='running'&&(!resume||gesture)) {
      const pending=context.resume().catch(()=>{}).finally(()=>{
        if(resume===pending) resume=undefined;
      });
      resume=pending;
    }
  } catch {
    // Audio is optional when unavailable or blocked by the browser.
  }
}

function stopCue() {
  if(!activeCue) return;
  const at=context.currentTime;
  const {source,gain}=activeCue;
  activeCue=undefined;
  gain.gain.cancelScheduledValues(at);
  gain.gain.setTargetAtTime(0,at,.004);
  source.stop(at+.018);
  mixMusic(at);
}

document.addEventListener('click', event=>{
  if(!event.isTrusted||!event.target.closest('button, input[type="file"]')) return;
  if(event.target.closest('[data-action="music"], [data-action="sounds"], [data-sound-preview]')) return;
  primeSound(true);
  startMusic();
}, {capture:true});
function leaveAudio() {
  cueGeneration++;
  stopCue();
  pauseMusic();
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden) leaveAudio();
  else startMusic();
});
window.addEventListener('pagehide',leaveAudio);
window.addEventListener('pageshow', event=>{if(event.persisted) startMusic();});

export function setSoundsEnabled(value) {
  enabled=soundAvailable&&value;
  writePreference(storageKey,enabled?'on':'off');
  if(enabled) {
    primeSound(true);
    startMusic();
    playCue('select');
  } else {
    cueGeneration++;
    stopCue();
    lastCueTime=-Infinity;
  }
}

export function setSoundsVolume(value) {
  volume=normalizeVolume(value);
  writePreference(volumeKey,String(volume));
  if(cueBus) cueBus.gain.setTargetAtTime(volume/100,context.currentTime,.02);
}

export function playLaunchCue(gesture=false) {
  if(!enabled||launchPlayed||(!gesture&&navigator.getAutoplayPolicy?.('audiocontext')==='disallowed')) return;
  primeSound(gesture);
  playCue('launch');
}

function bufferFor(active,name) {
  if(cueBuffers.has(name)) return cueBuffers.get(name);
  const channels=renderCue(name,active.sampleRate);
  if(!channels) return;
  const buffer=active.createBuffer(channels.length,channels[0].length,active.sampleRate);
  channels.forEach((samples,index)=>buffer.getChannelData(index).set(samples));
  cueBuffers.set(name,buffer);
  return buffer;
}

export function playCue(name,preview=false) {
  if(preview&&soundAvailable) {
    primeSound(true,true);
    startMusic();
  }
  if((!enabled&&!preview)||!volume||!context||document.hidden) return;
  const active=context;
  const generation=cueGeneration;
  const requested=performance.now();
  const priority=accents.has(name)?2:taps.has(name)?0:1;
  const play=()=>{
    if((!enabled&&!preview)||!volume||document.hidden||generation!==cueGeneration||active!==context||active.state!=='running'||
      performance.now()-requested>450||(!preview&&name==='launch'&&launchPlayed)) return;
    const at=active.currentTime;
    if(!preview&&((name===lastCueName&&requested-lastCueTime<105)||(!priority&&requested-lastCueTime<90)||
      (activeCue?.priority>priority&&activeCue.until>at))) return;
    const buffer=bufferFor(active,name);
    if(!buffer) return;
    if(!preview&&name==='launch') launchPlayed=true;
    lastCueTime=requested;
    lastCueName=name;
    stopCue();
    const source=active.createBufferSource(), gain=active.createGain();
    source.buffer=buffer;
    source.connect(gain);
    gain.connect(cueBus);
    const voice={source,gain,priority,until:at+.007+buffer.duration};
    source.onended=()=>{
      source.disconnect();
      gain.disconnect();
      if(activeCue===voice) activeCue=undefined;
    };
    activeCue=voice;
    source.start(at+.007);
    if(priority) mixMusic(at,voice);
  };
  if(resume) resume.then(play).catch(()=>{});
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
