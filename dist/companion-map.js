import {dogZoomScale} from './map-motion.js?v=92';

const avatars = Object.freeze({sun:'dog',moss:'paw-print',lilac:'sparkles'});
const colors = new Set(['sun','moss','lilac','coral','blue']);
const maxSlideMeters = 120;
const maxSlideGap = 35_000;
const markerSize = 42;

function dogName(dog) {
  if (typeof dog?.name!=='string') return 'Votre compagnon';
  const name=dog.name.replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu,'').trim();
  return Array.from(name).slice(0,40).join('') || 'Votre compagnon';
}

function appearance({dog,badge,mode,simulated,approximate}) {
  const person=mode==='person';
  const avatar=Object.hasOwn(avatars,dog?.avatar) ? dog.avatar : 'sun';
  const color=colors.has(dog?.color) ? dog.color : avatar;
  const icon=person ? 'user-round' : avatars[avatar];
  const kind=person ? 'person' : 'dog';
  const source=simulated ? 'simulated' : 'gps';
  const title=(person ? 'Vous' : dogName(dog))+' · '+(simulated ? 'position simulée' : approximate ? 'position approximative' : 'position GPS');
  return {color,icon,kind,source,title,badge:person?undefined:badge};
}

function isPoint(point) {
  return Number.isFinite(point?.lat) && Math.abs(point.lat)<=90 &&
    Number.isFinite(point?.lng) && Math.abs(point.lng)<=180;
}

function validAccuracy(value) {
  return Number.isFinite(value) && value>0;
}

const radiusFormat = new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1});

export function companionAccuracyText(accuracy) {
  if (!validAccuracy(accuracy)) return '';
  if (accuracy<1000) return '± '+Math.max(1,Math.round(accuracy))+' m';
  return '± '+radiusFormat.format(accuracy/1000)+' km';
}

export function attachDogFigure(host,color,reducedMotion,model='classic') {
  let figure, pose, destroyed=false;
  if(typeof WebGL2RenderingContext!=='undefined') {
    const load=model==='moka'?
      import('./walk-companion.js?v=92').then(({mountMokaMarker})=>()=>mountMokaMarker(host,reducedMotion)):
      import('./dog-figure.js?v=92').then(({mountDogFigure})=>()=>mountDogFigure(host,{color,reducedMotion}));
    load.then(mount=>{
      if(destroyed||!host.isConnected) return;
      figure=mount();
      if(pose) figure?.pose(...pose);
    }).catch(()=>{});
  }
  return {
    update(...next) {pose=next;figure?.pose(...pose);},
    destroy() {destroyed=true;figure?.destroy();},
  };
}

export function createMapCompanion(map,{
  leaflet=globalThis.L,
  figureModel='classic',
  requestFrame=callback=>globalThis.requestAnimationFrame(callback),
  cancelFrame=id=>globalThis.cancelAnimationFrame(id),
  reducedMotion=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
}={}) {
  const doc=map.getContainer().ownerDocument;
  let marker, accuracy, previous, style, frame, figure, figureHost;
  let generation=0, destroyed=false;

  function cancelSlide() {
    generation++;
    if (frame!==undefined) cancelFrame(frame);
    frame=undefined;
  }

  function clear() {
    cancelSlide();
    figure?.destroy();
    accuracy?.remove();
    marker?.remove();
    marker=accuracy=previous=style=figure=figureHost=undefined;
  }

  function destroy() {
    if (destroyed) return;
    destroyed=true;
    map.off('unload',destroy);
    map.off('zoom zoomanim',resizeDog);
    clear();
  }

  function resizeDog(event) {
    const element=marker?.getElement();
    if(!element?.classList.contains('companion-pin--dog')) return;
    element.style.setProperty('--dog-zoom',dogZoomScale(event?.zoom??map.getZoom()));
  }

  function tooltip(title) {
    const label=doc.createElement('span');
    label.textContent=title;
    return label;
  }

  function divIcon(next) {
    const badge=next.badge ? '<span aria-hidden="true" class="companion-pin-reward reward-tone-'+next.badge.tone+'">'+
      '<img src="icons/'+next.badge.icon+'.svg" alt=""></span>' : '';
    const avatar=figureModel==='moka'&&next.kind==='dog'?'models/moka.webp':'icons/'+next.icon+'.svg';
    return leaflet.divIcon({
      className:'companion-pin companion-pin--'+next.color+
        ' companion-pin--'+next.kind+' companion-pin--'+next.source,
      html:'<span class="companion-pin-body"><img class="companion-pin-avatar" src="'+
        avatar+'" alt="" draggable="false"></span>'+
        (next.kind==='dog'?'<span class="map-dog-model" aria-hidden="true"></span>':'')+badge,
      iconSize:[markerSize,markerSize],
      iconAnchor:[markerSize/2,markerSize/2],
    });
  }

  function labelMarker(title) {
    const element=marker.getElement();
    if (!element) return;
    element.title=title;
    element.setAttribute('aria-label',title);
  }

  function setAppearance(next,position) {
    if (!marker) {
      marker=leaflet.marker(position,{icon:divIcon(next),title:next.title,zIndexOffset:900})
        .addTo(map)
        .bindTooltip(tooltip(next.title),{direction:'top',offset:[0,-markerSize/2],opacity:1});
      marker.on('click',()=>marker.openTooltip());
    } else {
      const iconChanged=style.icon!==next.icon || style.color!==next.color || style.badge!==next.badge ||
        style.kind!==next.kind || style.source!==next.source;
      if (!iconChanged && style.title===next.title) return;
      marker.options.title=next.title;
      if (iconChanged) marker.setIcon(divIcon(next));
      if (style.title!==next.title) marker.setTooltipContent(tooltip(next.title));
    }
    labelMarker(next.title);
    style=next;
    resizeDog();
  }

  function setAccuracy(radius) {
    if (!validAccuracy(radius)) {
      accuracy?.remove();
      accuracy=undefined;
      return;
    }
    if (!accuracy) {
      accuracy=leaflet.circle(marker.getLatLng(),{
        radius,className:'companion-accuracy',color:'#5144d8',weight:1,
        opacity:.52,fillColor:'#4065de',fillOpacity:.12,interactive:false,
      }).addTo(map);
      accuracy.getElement()?.setAttribute('aria-hidden','true');
    } else if(accuracy.getRadius()!==radius) accuracy.setRadius(radius);
  }

  function move(position) {
    marker.setLatLng(position);
    accuracy?.setLatLng(position);
  }

  function slide(from,position,duration) {
    const animation=generation;
    let started;
    function step(now) {
      if (animation!==generation) return;
      frame=undefined;
      started ??= now;
      const progress=reducedMotion()?1:Math.min(1,(now-started)/duration);
      if (progress===1) {
        move(position);
        return;
      }
      const fraction=progress*progress*(3-2*progress);
      move([from.lat+(position[0]-from.lat)*fraction,from.lng+(position[1]-from.lng)*fraction]);
      frame=requestFrame(step);
    }
    frame=requestFrame(step);
  }

  function update(point,{dog,badge,mode='dog',simulated=true,animate=true,stale=false,model=true,approximate=false}={}) {
    if (destroyed) return;
    if (point===null || point===undefined) return clear();
    if (!isPoint(point)) return;
    const position=[point.lat,point.lng];
    const prior=previous;
    const oldSource=style?.source;
    const next=appearance({dog,badge,mode,simulated,approximate});
    setAppearance(next,position);
    const markerEl=marker.getElement();
    const host=model?markerEl?.querySelector('.map-dog-model'):null;
    const newFigure=host!==figureHost;
    if(newFigure) {
      figure?.destroy();
      figure=host?attachDogFigure(host,next.color,reducedMotion,figureModel):undefined;
      figureHost=host;
    }
    if(markerEl) markerEl.dataset.stale=String(stale);
    const freshMovement=point.t!==prior?.t&&!stale;
    if(newFigure||freshMovement||!animate||stale) figure?.update(point.heading,freshMovement?point.pace??0:0,animate&&!stale);
    setAccuracy(simulated ? undefined : point.accuracy);
    previous={lat:point.lat,lng:point.lng,t:point.t};

    const longGap=Number.isFinite(prior?.t) && Number.isFinite(point.t) &&
      (point.t<prior.t || point.t-prior.t>maxSlideGap);
    const canSlide=animate&&prior&&oldSource===next.source&&!point.gap&&(simulated||!longGap)&&!reducedMotion();
    if (canSlide && prior.lat===point.lat && prior.lng===point.lng) return;
    cancelSlide();
    const from=marker.getLatLng();
    if (canSlide && Math.abs(point.lng-from.lng)<180) {
      const distance=map.distance([from.lat,from.lng],position);
      if(distance<=maxSlideMeters) {
        slide(from,position,simulated?490:420+Math.min(distance,25)*8);
        return;
      }
    }
    move(position);
  }

  map.on('unload',destroy);
  map.on('zoom zoomanim',resizeDog);
  return {update,clear,destroy};
}
