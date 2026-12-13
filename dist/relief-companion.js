import {attachDogFigure} from './companion-map.js?v=93';
import {dogZoomScale,shortestTurn} from './map-motion.js?v=92';

const radians=Math.PI/180;

export function createReliefCompanion(map,leaflet,motionAllowed,figureModel='classic') {
  let marker,figure,key,lastPose,lastBearing,frame;

  function clear() {
    cancelAnimationFrame(frame);
    figure?.destroy();
    marker?.remove();
    marker=figure=key=lastPose=lastBearing=undefined;
  }

  function orient(point,speed,animate=true) {
    const bearing=map.getBearing();
    lastBearing=bearing;
    figure?.update(Number.isFinite(point.heading)?point.heading-bearing:undefined,speed,animate);
  }

  function rotate() {
    if(lastPose&&Math.abs(shortestTurn(lastBearing*radians,map.getBearing()*radians))>2*radians) orient(lastPose);
  }
  function resizeDog() {
    const element=marker?.getElement();
    if(!element?.classList.contains('explore-pin--dog')) return;
    // MapLibre uses 512 px tiles at the same scale as Leaflet one zoom level higher.
    element.style.setProperty('--dog-zoom',dogZoomScale(map.getZoom()+1));
  }
  map.on('rotate',rotate);
  map.on('zoom',resizeDog);

  function update(point,{dog,mode='dog',simulated=false,stale=false,animate=true}={}) {
    if(!point) {clear();return;}
    const person=mode==='person';
    const name=person?'Vous':dog?.name||'Votre chien';
    const color=dog?.color??dog?.avatar??'sun';
    const nextKey=JSON.stringify([mode,name,simulated,color]);
    const next=[point.lng,point.lat];
    if(nextKey!==key) {
      clear();
      const element=document.createElement('span');
      element.className='explore-pin explore-pin--companion';
      if(!person) element.classList.add('explore-pin--dog');
      element.setAttribute('role','img');
      element.title=name+(simulated?' · position simulée':' · position GPS');
      element.setAttribute('aria-label',element.title);
      element.innerHTML='<span class="explore-pin-badge"><img src="icons/'+
        (person?'user-round':'paw-print')+'.svg" alt="" draggable="false"></span>';
      marker=new leaflet.Marker({element,anchor:'bottom'}).setLngLat(next).addTo(map);
      if(!person) {
        const host=document.createElement('span');
        host.className='map-dog-model';
        host.setAttribute('aria-hidden','true');
        element.append(host);
        figure=attachDogFigure(host,color,()=>!motionAllowed(),figureModel);
      }
      key=nextKey;
      resizeDog();
    }
    marker.getElement().dataset.stale=String(stale);
    if(lastPose===point&&!stale) return;
    const freshMovement=point.t!==lastPose?.t&&!stale;
    const from=marker.getLngLat();
    cancelAnimationFrame(frame);
    if(freshMovement&&animate&&motionAllowed()&&!point.gap&&point.pace&&Math.abs(from.lng-point.lng)<.002&&
      Math.abs(from.lat-point.lat)<.002) {
      let start;
      function move(now) {
        start??=now;
        const progress=Math.min(1,(now-start)/460);
        const fraction=progress*progress*(3-2*progress);
        marker.setLngLat([from.lng+(point.lng-from.lng)*fraction,from.lat+(point.lat-from.lat)*fraction]);
        if(fraction<1) frame=requestAnimationFrame(move);
      }
      frame=requestAnimationFrame(move);
    } else marker.setLngLat(next);
    orient(point,freshMovement?point.pace??0:0,animate&&!stale);
    lastPose=point;
  }

  return {update,destroy(){map.off('rotate',rotate);map.off('zoom',resizeDog);clear();}};
}
