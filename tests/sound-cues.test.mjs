import assert from 'node:assert/strict';
import test from 'node:test';
import {renderCue} from '../dist/sound-cues.js';

const names=['launch','start','ready','resume','pause','saved','badge','photo','select','open','step'];

test('cues have bounded level and smooth boundaries at common sample rates',()=>{
  for(const sampleRate of [44_100,48_000]) {
    for(const name of names) {
      for(const channel of renderCue(name,sampleRate)) {
        assert.ok(channel.length/sampleRate<=.85,name);
        assert.equal(Math.abs(channel[0]),0);
        assert.equal(Math.abs(channel.at(-1)),0);
        let peak=0, step=0;
        for(let i=1;i<channel.length;i++) {
          peak=Math.max(peak,Math.abs(channel[i]));
          step=Math.max(step,Math.abs(channel[i]-channel[i-1]));
        }
        assert.ok(peak>.02&&peak<.13,name);
        assert.ok(step<.018,name);
      }
    }
  }
  assert.deepEqual(renderCue('select',48_000),renderCue('select',48_000));
  assert.equal(renderCue('toString',48_000),undefined);
});

test('the opening motif articulates D, A and E in order',()=>{
  const rate=48_000;
  const [left]=renderCue('launch',rate);
  const frequencies=[293.665,440,659.255];
  const strength=(frequency,from,to)=>{
    let sine=0, cosine=0;
    for(let i=Math.round(from*rate);i<to*rate;i++) {
      const angle=2*Math.PI*frequency*i/rate;
      const window=Math.sin(Math.PI*(i/rate-from)/(to-from))**2;
      sine+=left[i]*Math.sin(angle)*window;
      cosine+=left[i]*Math.cos(angle)*window;
    }
    return Math.hypot(sine,cosine);
  };
  for(const [index,[from,to]] of [[.024,.083],[.129,.194],[.255,.32]].entries()) {
    const power=frequencies.map(freq=>strength(freq,from,to));
    assert.equal(power.indexOf(Math.max(...power)),index);
  }
});

test('previews respect volume, launch plays once, and background audio pauses and resumes',async()=>{
  const document=Object.assign(new EventTarget(),{hidden:false});
  const window=new EventTarget(), stored=new Map();
  const sources=[], gains=[];
  let time=0;
  class TestAudio {
    sampleRate=48_000;
    state='running';
    destination={};
    get currentTime(){return time/1000;}
    createBuffer(channels,length,rate){
      const samples=Array.from({length:channels},()=>new Float32Array(length));
      return {duration:length/rate,getChannelData:index=>samples[index]};
    }
    createBufferSource(){
      const source={connect(){},disconnect(){},start(at,offset){this.played={at,offset};},
        stop(at){this.stopped=at;this.onended?.();}};
      sources.push(source);
      return source;
    }
    createGain(){
      const gain={value:1,setTargetAtTime(value){this.value=value;},setValueAtTime(value){this.value=value;},
        cancelScheduledValues(){}};
      gains.push(gain);
      return {gain,connect(){},disconnect(){}};
    }
    async decodeAudioData(){return {duration:32};}
  }
  window.AudioContext=TestAudio;
  Object.assign(globalThis,{document,window,matchMedia:()=>({matches:false}),performance:{now:()=>time},
    localStorage:{getItem:key=>stored.get(key)??null,setItem:(key,value)=>stored.set(key,value)},
    fetch:async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(4)})});
  const {playCue,playLaunchCue,setSoundsEnabled,setSoundsVolume,setMusicEnabled,soundsEnabled}=await import('../dist/feedback.js');
  playCue('select');
  assert.equal(sources.length,0);
  playCue('launch',true);
  assert.equal(soundsEnabled(),false);
  assert.equal(sources.length,1);
  assert.equal(gains[0].value,.7);
  setSoundsVolume(35);
  assert.equal(gains[0].value,.35);
  assert.equal(stored.get('woof:sounds-volume'),'35');
  time=800;
  setSoundsEnabled(true);
  time=950;
  playLaunchCue(true);
  const launch=sources.at(-1);
  assert.equal(launch.buffer.duration,.68);
  time=1950;
  playLaunchCue(true);
  assert.equal(sources.at(-1),launch);
  playCue('badge');
  const badge=sources.at(-1);
  time=2110;
  playCue('select');
  assert.equal(sources.at(-1),badge);
  setSoundsEnabled(false);
  assert.ok(badge.stopped>2.11);
  setMusicEnabled(true);
  await new Promise(resolve=>setImmediate(resolve));
  const ambient=sources.at(-1);
  assert.equal(ambient.loop,true);
  time=5210;
  document.hidden=true;
  document.dispatchEvent(new Event('visibilitychange'));
  assert.ok(ambient.stopped>5.21);
  document.hidden=false;
  document.dispatchEvent(new Event('visibilitychange'));
  await new Promise(resolve=>setImmediate(resolve));
  const resumed=sources.at(-1);
  assert.notEqual(resumed,ambient);
  assert.ok(Math.abs(resumed.played.offset-3.1)<1e-8);
});
