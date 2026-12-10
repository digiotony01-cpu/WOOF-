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

  intro.addEventListener('animationend', event => {
    if (event.target === intro) dismiss();
  }, {signal});
  intro.querySelector('button').addEventListener('click', event => {
    playLaunchCue(event.isTrusted);
    dismiss();
  }, {signal});
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') dismiss();
  }, {signal});
  document.addEventListener('focusin', event => {
    if (!intro.contains(event.target)) dismiss();
  }, {signal});
  playLaunchCue();
}
if(root.hasAttribute('data-launching')) bindOpeningScene();
window.addEventListener('woof:mascot-return',()=>{
  if(!root.hasAttribute('data-launching')&&!document.body.hasAttribute('data-walk-active')) bindOpeningScene(true);
});

let prompt;
const standalone = matchMedia('(display-mode: standalone)');
let installed = Boolean(globalThis.Capacitor?.isNativePlatform?.() || standalone.matches || navigator.standalone === true);
export const isInstalled=()=>installed;

function refreshInstallCard() {
  const card = document.querySelector('#install-card');
  if (!card) return;
  card.hidden = installed;
  card.querySelector('[data-install]').hidden = !prompt;
  card.querySelector('.install-instructions').hidden = Boolean(prompt);
}
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  prompt = event;
  refreshInstallCard();
});
window.addEventListener('appinstalled', () => {
  installed = true;
  prompt = null;
  refreshInstallCard();
});

export function bindInstallCard(card) {
  if (!card) return;
  const button = card.querySelector('[data-install]');
  button.addEventListener('click', async () => {
    const pending = prompt;
    if (!pending) return;
    button.disabled = true;
    try {
      await pending.prompt();
      const {outcome} = await pending.userChoice;
      if (outcome === 'accepted') installed = true;
    } catch {
      // The browser's install menu remains available if the prompt expires.
    } finally {
      if (prompt === pending) prompt = null;
      button.disabled = false;
      refreshInstallCard();
    }
  });
  refreshInstallCard();
}
