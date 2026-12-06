export function mountExploreFullscreen({onResize}) {
  const surface=document.querySelector('#explore-map-surface');
  const toggle=surface.querySelector('[data-explore-fullscreen]');
  const view=surface.querySelector('[data-explore-fullscreen-view]');
  const locate=surface.querySelector('[data-explore-fullscreen-locate]');
  const relief=document.querySelector('[data-explore-toggle]');
  const sourceLocate=document.querySelector('.map-toolbar .map-locate');
  const outside=new Set();
  let spacer,previousFocus,frame;

  function resize() {
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(onResize);
  }
  function syncView() {
    const active=surface.hasAttribute('data-fullscreen');
    const inRelief=relief.getAttribute('aria-pressed')==='true';
    view.hidden=!active;
    view.disabled=relief.disabled;
    view.textContent=inRelief?'Plan':'Relief 3D';
    view.setAttribute('aria-label',inRelief?'Afficher le plan':'Afficher le relief 3D');
    locate.hidden=!active||inRelief;
  }
  function handleKeys(event) {
    if(event.key==='Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if(event.key!=='Tab') return;
    const items=[...surface.querySelectorAll('button:not(:disabled),a[href],[tabindex]')].filter(item=>
      item.tabIndex>=0&&item.getClientRects().length&&getComputedStyle(item).visibility!=='hidden'&&!item.closest('[inert]'));
    const index=items.indexOf(document.activeElement);
    if(index<0||(event.shiftKey?index===0:index===items.length-1)) {
      event.preventDefault();
      (event.shiftKey?items.at(-1):items[0])?.focus();
    }
  }
  function open() {
    previousFocus=document.activeElement;
    spacer=document.createElement('div');
    spacer.style.height=surface.offsetHeight+'px';
    spacer.setAttribute('aria-hidden','true');
    surface.before(spacer);
    for(let child=surface;child!==document.body;child=child.parentElement) {
      for(const sibling of child.parentElement.children) {
        if(sibling===child||!(sibling instanceof HTMLElement)||sibling.inert) continue;
        sibling.inert=true;
        outside.add(sibling);
      }
    }
    surface.setAttribute('data-fullscreen','');
    surface.setAttribute('role','dialog');
    surface.setAttribute('aria-modal','true');
    surface.setAttribute('aria-label','Carte Explorer en plein écran');
    toggle.setAttribute('aria-pressed','true');
    syncView();
    toggle.focus({preventScroll:true});
    document.addEventListener('keydown',handleKeys,true);
    resize();
  }
  function close({restoreFocus=true}={}) {
    if(!surface.hasAttribute('data-fullscreen')) return;
    surface.removeAttribute('data-fullscreen');
    surface.removeAttribute('role');
    surface.removeAttribute('aria-modal');
    surface.removeAttribute('aria-label');
    toggle.setAttribute('aria-pressed','false');
    for(const element of outside) element.inert=false;
    outside.clear();
    spacer.remove();
    document.removeEventListener('keydown',handleKeys,true);
    syncView();
    if(restoreFocus) (surface.contains(previousFocus)?previousFocus:toggle).focus({preventScroll:true});
    resize();
  }

  toggle.addEventListener('click',()=>surface.hasAttribute('data-fullscreen')?close():open());
  view.addEventListener('click',()=>relief.click());
  locate.addEventListener('click',()=>sourceLocate.click());
  surface.addEventListener('click',event=>{
    if(event.target.closest('[data-explore-discover]')) close({restoreFocus:false});
  },true);
  new MutationObserver(syncView).observe(relief,{attributes:true,attributeFilter:['aria-pressed','disabled']});
  toggle.disabled=false;
  return {close};
}
