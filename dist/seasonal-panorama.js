const panoramas={
  spring:'woof-panorama.webp',
  summer:'panoramas/summer-dry.webp',
  fireflies:'panoramas/fireflies.webp',
  lanterns:'panoramas/lanterns.webp',
  aurora:'panoramas/aurora.webp',
  autumn:'panoramas/autumn.webp',
  winter:'panoramas/winter.webp',
};

export function seasonForDate(date) {
  const month=date.getMonth();
  if(month>=2&&month<5) return 'spring';
  if(month>=5&&month<8) return 'summer';
  if(month>=8&&month<11) return 'autumn';
  return 'winter';
}

export function timeUntilLocalMidnight(date) {
  return new Date(date.getFullYear(),date.getMonth(),date.getDate()+1)-date;
}

const particles=[
  {left:7,size:4,seconds:16,phase:4,drift:35},
  {left:22,size:6,seconds:21,phase:13,drift:-44},
  {left:37,size:4,seconds:25,phase:7,drift:55},
  {left:49,size:5,seconds:19,phase:16,drift:-26},
  {left:62,size:7,seconds:27,phase:10,drift:38},
  {left:78,size:4,seconds:22,phase:18,drift:-53},
  {left:90,size:5,seconds:29,phase:7,drift:-30},
  {left:96,size:3,seconds:24,phase:12,drift:26},
];

export function mountSeasonalPanorama(root=document.body) {
  const layer=document.createElement('div');
  layer.id='seasonal-atmosphere';
  layer.setAttribute('aria-hidden','true');
  for(const {left,size,seconds,phase,drift} of particles) {
    const particle=document.createElement('span');
    particle.style.setProperty('--particle-left',left+'%');
    particle.style.setProperty('--particle-size',size+'px');
    particle.style.setProperty('--particle-duration',seconds+'s');
    particle.style.setProperty('--particle-delay',-phase+'s');
    particle.style.setProperty('--particle-drift',drift+'px');
    layer.append(particle);
  }
  root.prepend(layer);
  let season='spring', override=null, pending, midnightTimer;
  const imageFor=key=>new URL(panoramas[key],import.meta.url).href;

  function show(key) {
    season=key;
    const image=imageFor(key);
    root.style.setProperty('--woof-panorama-image','url("'+image+'")');
    root.dataset.panoramaSeason=key;
  }
  function refresh() {
    clearTimeout(midnightTimer);
    root.toggleAttribute('data-season-paused',document.hidden);
    if(document.hidden) return;
    const now=new Date(Date.now());
    const today=override??seasonForDate(now);
    midnightTimer=setTimeout(refresh,timeUntilLocalMidnight(now));
    if(today===season) {pending=undefined;return;}
    if(pending?.season===today) return;
    const request=pending={season:today,image:new Image()};
    request.image.onload=async()=>{
      try {await request.image.decode?.();} catch {}
      if(pending!==request) return;
      pending=undefined;
      show(today);
    };
    request.image.onerror=()=>{if(pending===request)pending=undefined;};
    request.image.src=imageFor(today);
  }
  show(season);
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('pageshow',refresh);
  window.addEventListener('focus',refresh);
  window.addEventListener('online',refresh);
  refresh();
  return {
    get override(){return override;},
    imageFor(key){return imageFor(key??seasonForDate(new Date()));},
    select(key) {
      if(key!==null&&!Object.hasOwn(panoramas,key)) return;
      override=key;
      refresh();
    },
  };
}
