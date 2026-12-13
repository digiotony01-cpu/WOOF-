import {playLaunchCue} from './feedback.js?v=48';
import {trackMascotWelcome} from './mascot-welcome.js?v=69';

const root = document.documentElement;
const intro = document.querySelector('#launch-screen');
export const mascotWelcome=trackMascotWelcome();

function bindOpeningScene(returning=false) {
  if(!intro) return;
  if(returning) root.setAttribute('data-launching','');
  const lifecycle = new AbortController();
  const {signal} = lifecycle;
  let timer;
  const dismiss = () => {
    const focusHome = intro.contains(document.activeElement);
    root.removeAttribute('data-launching');
    mascotWelcome.mountSplash(null);
    clearTimeout(timer);
    lifecycle.abort();
    if(focusHome) {
      const title=document.querySelector('#detail-page:not([hidden]) :is(h1,.walk-start-button:enabled)')||
        document.querySelector('#startup-status:not([hidden]) [role="status"]');
      if(!title) return;
      if(title.tagName!=='BUTTON') title.tabIndex=-1;
      title.focus({preventScroll:true});
    }
  };
  if(returning) timer=setTimeout(dismiss,1800);
  mascotWelcome.mountSplash(intro.querySelector('.launch-mark'));
  window.addEventListener('woof:intro-timeout',dismiss,{signal});

  const enter=intro.querySelector('button');
  enter.addEventListener('click', event => {
    playLaunchCue(event.isTrusted);
    dismiss();
  }, {signal});
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') dismiss();
    if(event.key==='Tab') {
      event.preventDefault();
      enter.focus({preventScroll:true});
    }
  }, {signal});
  playLaunchCue();
}
if(root.hasAttribute('data-launching')) bindOpeningScene();
window.addEventListener('woof:mascot-return',()=>{
  if(!root.hasAttribute('data-launching')&&!document.body.hasAttribute('data-walk-active')) bindOpeningScene(true);
});

let prompt;
let installing = false;
let installed = Boolean(globalThis.Capacitor?.isNativePlatform?.() ||
  matchMedia('(display-mode: standalone)').matches || navigator.standalone === true);
export const isInstalled=()=>installed;

function markInstalled() {
  installed = true;
  prompt = null;
  root.setAttribute('data-woof-installed','');
}

if(installed) markInstalled();
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  if(!installed) prompt = event;
});
window.addEventListener('appinstalled',markInstalled);

export async function requestInstall() {
  if(installed||installing) return true;
  if(!prompt) return false;
  const pending = prompt;
  prompt = null;
  installing = true;
  try {
    await pending.prompt();
    const {outcome} = await pending.userChoice;
    if(outcome==='accepted') markInstalled();
    return true;
  } catch {
    return installed;
  } finally {
    installing = false;
  }
}
