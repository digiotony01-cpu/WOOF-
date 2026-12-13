export function releaseReloadUrl(href,now=Date.now()) {
  const url=new URL(href);
  url.searchParams.set('woof-reload',now.toString(36));
  return url.href;
}

export async function publishedRelease() {
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),6000);
  try {
    const options={cache:'no-store',signal:controller.signal};
    const versionResult=await fetch(releaseReloadUrl(new URL('/release.json',location.href)),options);
    if(versionResult.ok) {
      const release=await versionResult.json();
      if(/^\d+\.\d+\.\d+$/.test(release.version??'')&&/^[a-f0-9]{16}$/.test(release.build??'')) return release;
      throw new Error('Version illisible.');
    }
    if(versionResult.status!==404) throw new Error('Version indisponible.');
    const result=await fetch(releaseReloadUrl(new URL('/',location.href)),options);
    if(!result.ok) throw new Error('Version indisponible.');
    const html=await result.text();
    const version=html.match(/<html\b[^>]*\bdata-release="(\d+\.\d+\.\d+)"/i)?.[1];
    if(!version) throw new Error('Version illisible.');
    return {version,build:version};
  } finally {
    clearTimeout(timeout);
  }
}

export function createReleaseCheck(current,{load=publishedRelease,onChange=()=>{},now=Date.now}={}) {
  const interval=60_000;
  let state={phase:'idle',available:null};
  let lastCheck=-Infinity,pending;
  function show(phase,available=state.available) {
    state={phase,available};
    onChange(state);
  }
  function check(force=false) {
    if(pending) return pending;
    if(!force&&now()-lastCheck<interval) return Promise.resolve(state);
    lastCheck=now();
    pending=Promise.resolve().then(load).then(release=>{
      show(release.build===current?'current':'available',release.build===current?null:release);
    },()=>show('unavailable')).then(()=>state).finally(()=>{pending=null;});
    show('checking');
    return pending;
  }
  return {check,get state(){return state;}};
}

export function createAutomaticRelease({current,state,canApply,reload,storage=()=>sessionStorage,startedFromUpdate=false}) {
  const attemptKey='woof:automatic-release';
  const retryAfter=5*60_000;
  let timer,reloading=false;
  function alreadyTried(target) {
    try {
      const previous=JSON.parse(storage().getItem(attemptKey)??'null');
      return previous?.from===current&&previous.to===target&&Date.now()-previous.at<retryAfter;
    } catch {return startedFromUpdate;}
  }
  function ready() {
    const {phase,available}=state();
    const target=available?.build;
    return !reloading&&phase==='available'&&target&&canApply()&&!alreadyTried(target)?target:null;
  }
  return function schedule() {
    clearTimeout(timer);
    const target=ready();
    if(!target) return false;
    timer=setTimeout(()=>{
      if(ready()!==target) return;
      reloading=true;
      try {storage().setItem(attemptKey,JSON.stringify({from:current,to:target,at:Date.now()}));} catch {}
      reload();
    },900);
    return true;
  };
}
