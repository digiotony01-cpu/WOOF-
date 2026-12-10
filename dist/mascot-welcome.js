export const mascotVisitKey='woof-mascot-last-visit';
const day=86_400_000;
const sameVisitInterval=30*60_000;

export function mascotMood(previous,now) {
  if(!Number.isFinite(previous)||previous<=0||previous>now) return 'awake';
  const away=now-previous;
  if(away>=5*day) return 'waiting';
  return away>=2*day?'sleepy':'awake';
}

// The original WOOF mark, split into the head, expressions and accent strokes.
const mascotMark=`<svg class="mascot-dog" viewBox="90 92 370 345" aria-hidden="true">
  <g class="mascot-dog-head">
    <path d="M161 176C180 138 218 116 262 121C308 126 326 151 341 190C347 205 368 211 398 210C418 209 420 237 408 257C398 275 366 289 312 287C299 308 289 328 302 385C267 407 208 401 164 385C180 343 160 304 145 265C132 230 144 202 161 176Z" fill="#FFF6E5"/>
    <path d="M165 364C203 378 257 386 300 368L308 394C267 417 202 411 157 390Z" fill="#FEAF75"/>
    <circle cx="277" cy="403" r="13" fill="#FFE1A8" stroke="#10494A" stroke-width="5"/>
    <g class="mascot-dog-ear">
      <path d="M219 155C198 142 175 151 155 177C132 208 103 274 117 314C125 338 153 340 177 328C207 313 213 277 220 246C227 216 242 171 219 155Z" fill="#FCAA72"/>
      <path d="M167 182C146 211 130 255 131 287" fill="none" stroke="#D27953" stroke-width="5" stroke-linecap="round"/>
    </g>
    <path d="M396 209C402 207 413 206 419 212C426 223 420 240 410 242C402 243 392 232 390 223C389 217 391 212 396 209Z" fill="#18265B"/>
    <g class="mascot-face mascot-face-awake" stroke="#18265B" stroke-width="6" stroke-linecap="round" fill="none">
      <path d="M275 193C285 184 296 185 306 191"/>
      <ellipse cx="296" cy="209" rx="8.5" ry="12" fill="#18265B" stroke="none"/>
      <path d="M320 260C338 268 368 267 383 258"/>
    </g>
    <g class="mascot-face mascot-face-sleepy" stroke="#18265B" stroke-width="6" stroke-linecap="round" fill="none">
      <path d="M274 192Q290 186 306 192M276 208Q292 224 306 207"/>
      <ellipse cx="350" cy="260" rx="14" ry="10"/>
    </g>
    <g class="mascot-face mascot-face-waiting" stroke="#18265B" stroke-width="6" stroke-linecap="round" fill="none">
      <path d="M275 190Q287 192 304 181M321 264Q349 251 377 260"/>
      <ellipse cx="297" cy="214" rx="8" ry="10" fill="#18265B" stroke="none"/>
    </g>
  </g>
  <g class="mascot-dog-spark" fill="none" stroke="#FFCF94" stroke-linecap="round" stroke-width="6">
    <circle cx="372" cy="159" r="7" fill="#FFCF94" stroke="none"/>
    <path d="M395 167L411 153M405 184L426 182"/>
  </g>
  <path class="mascot-dog-doze" d="M372 138h20l-20 21h20m10-43h15l-15 16h15" stroke="#FFDEAD" stroke-width="5" stroke-linejoin="round" stroke-linecap="round" fill="none"/>
</svg>`;

const messages={
  awake:'Bonjour !',
  sleepy:'Une petite sieste…',
  waiting:'Un petit air pensif…',
  welcome:'Content de te revoir !',
};

export function trackMascotWelcome() {
  const preview=new URLSearchParams(location.search).get('mascotte')==='apercu';
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const startedAt=Date.now();
  let home,splash,ready=false,active=false,mood=openingMood(startedAt),woke=false,wakeTimer,lastLeftAt;

  function remember(now) {
    try {localStorage.setItem(mascotVisitKey,String(now));} catch {}
  }
  function previousVisit() {
    try {return Number(localStorage.getItem(mascotVisitKey));} catch {return undefined;}
  }
  function openingMood(now) {
    return preview?'waiting':mascotMood(previousVisit(),now);
  }
  function stopWakeTimer() {
    clearTimeout(wakeTimer);
    wakeTimer=undefined;
  }
  function updateMascot() {
    const state=woke?'welcome':mood;
    for(const host of [splash,home]) {
      if(!host?.isConnected) continue;
      host.dataset.mascotMood=state;
      const message=host.querySelector('[data-mascot-message]');
      if(message) message.textContent=messages[state];
    }
    const showSplash=splash?.isConnected&&document.documentElement.hasAttribute('data-launching');
    const visible=!document.hidden&&(showSplash||active&&home?.isConnected);
    if(visible&&mood!=='awake'&&!woke&&!reducedMotion.matches&&wakeTimer===undefined) {
      wakeTimer=setTimeout(()=>{
        wakeTimer=undefined;
        if(document.hidden||!(splash?.isConnected||active&&home?.isConnected)) return;
        woke=true;
        updateMascot();
      },showSplash?810:1250);
    }
  }
  function arrive() {
    if(!ready||active||document.hidden) return;
    active=true;
    const now=Date.now();
    const previousOpen=lastLeftAt??startedAt;
    if(now-previousOpen>=sameVisitInterval||now<previousOpen) {
      mood=openingMood(now);
      woke=false;
      if(!preview&&lastLeftAt!==undefined&&mood!=='awake') window.dispatchEvent(new Event('woof:mascot-return'));
    }
    if(!preview) remember(now);
    updateMascot();
  }
  function leave() {
    if(!active) return;
    active=false;
    stopWakeTimer();
    lastLeftAt=Date.now();
    if(!preview) remember(lastLeftAt);
  }
  document.addEventListener('visibilitychange',()=>document.hidden?leave():arrive());
  window.addEventListener('pagehide',leave);
  window.addEventListener('pageshow',arrive);
  document.addEventListener('woof-clear-local',()=>{
    stopWakeTimer();
    active=false;
    lastLeftAt=undefined;
    mood='awake';
    woke=false;
    try {localStorage.removeItem(mascotVisitKey);} catch {}
    updateMascot();
  });
  window.addEventListener('woof:ready',()=>{ready=true;arrive();},{once:true});

  return {
    mount(root) {
      if(home===root) return;
      home=root;
      if(!home) return;
      home.innerHTML='<span class="mascot-emblem">'+mascotMark+'</span>'+
        '<span class="mascot-copy">'+(preview?'<small>Exemple après cinq jours</small>':'')+
        '<strong data-mascot-message></strong></span>';
      updateMascot();
    },
    mountSplash(root) {
      splash=root;
      if(splash) splash.innerHTML='<span class="mascot-emblem">'+mascotMark+'</span>';
      updateMascot();
    },
    replay() {
      if(!preview) return;
      stopWakeTimer();
      mood='waiting';
      woke=false;
      updateMascot();
    },
  };
}
