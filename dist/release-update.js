export function releaseReloadUrl(href,now=Date.now()) {
  const url=new URL(href);
  url.searchParams.set('woof-reload',now.toString(36));
  return url.href;
}

export async function publishedRelease() {
  const requestUrl=releaseReloadUrl(new URL('/',location.href));
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),6000);
  try {
    const result=await fetch(requestUrl,{cache:'no-store',signal:controller.signal});
    if(!result.ok) throw new Error('Version indisponible.');
    const html=await result.text();
    const release=html.match(/<html\b[^>]*\bdata-release="(\d+\.\d+\.\d+)"/i)?.[1];
    if(!release) throw new Error('Version illisible.');
    return release;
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
      show(release===current?'current':'available',release===current?null:release);
    },()=>show('unavailable')).then(()=>state).finally(()=>{pending=null;});
    show('checking');
    return pending;
  }
  return {check,get state(){return state;}};
}
