import {mountMapDiscovery} from './map-discovery.js?v=76';
import {createReliefCompanion} from './relief-companion.js?v=93';
import {accuracyArea} from './map-motion.js?v=92';

import {loadReliefEngine,reliefStyleUrl,styleRelief} from './map-scenery.js?v=92';

const cameraPitch=57;
const exploreZoom=15.55;
const emptyCollection=()=>({type:'FeatureCollection',features:[]});

function pinElement(icon,title,kind,action) {
  const element=document.createElement(action?'button':'span');
  if(action) {
    element.type='button';
    element.addEventListener('click',action);
  } else {
    element.setAttribute('role','img');
  }
  element.className='explore-pin explore-pin--'+kind;
  element.setAttribute('aria-label',title);
  element.title=title;
  const base=document.createElement('span');
  base.className='explore-pin-badge';
  const image=document.createElement('img');
  image.src='icons/'+icon+'.svg';
  image.alt='';
  image.draggable=false;
  base.append(image);
  element.append(base);
  return element;
}

function circularArea(layer,feature,kind) {
  const [lng,lat]=feature.geometry.coordinates;
  const bounds=layer.getBounds();
  const width=(bounds.getEast()-bounds.getWest())/2;
  const height=(bounds.getNorth()-bounds.getSouth())/2;
  const ring=Array.from({length:48},(_,index)=>{
    const angle=index*Math.PI/24;
    return [lng+width*Math.cos(angle),lat+height*Math.sin(angle)];
  });
  feature.geometry={type:'Polygon',coordinates:[[...ring,ring[0]]]};
  feature.properties={kind,color:layer.options.color};
  return feature;
}

export function mountMapExplore({map,groups,motionAllowed,playCue,onMode,onOutingDetails}) {
  const section=document.querySelector('#map-explore');
  const scene=section.querySelector('[data-explore-scene]');
  const north=section.querySelector('[data-explore-north]');
  const centerPosition=section.querySelector('[data-explore-center]');
  const toggle=document.querySelector('[data-explore-toggle]');
  const viewLabel=toggle.querySelector('[data-explore-view-label]');
  const status=document.querySelector('[data-explore-status]');
  const hint=section.querySelector('[data-explore-hint]');
  const planar=map.getContainer();
  let globe,lib,pins=[],discoveryPins=[],companion,position,ready=false,generation=0,frame,timeout;
  let accuracyKey;
  const discovery=mountMapDiscovery({getCenter:()=>globe.getCenter(),onUpdate:drawDiscovery,
    onSelect:selectDiscovery,onDetails:onOutingDetails,showMap() {
      section.scrollIntoView({block:'nearest',behavior:motionAllowed()?'smooth':'instant'});
      globe.getCanvas().focus({preventScroll:true});
    },
  });

  function message(text='') {
    status.hidden=!text;
    status.textContent=text;
  }

  function close({keepCenter=true,note=''}={}) {
    if(section.hidden) return;
    generation++;
    clearTimeout(timeout);
    cancelAnimationFrame(frame);
    const center=keepCenter&&ready?globe.getCenter():null;
    const zoom=center?Math.round(globe.getZoom()+1):null;
    if(section.contains(document.activeElement)) toggle.focus({preventScroll:true});
    for(const pin of pins) pin.remove();
    for(const {marker} of discoveryPins) marker.remove();
    discovery.close();
    companion?.destroy();
    globe?.remove();
    globe=companion=undefined;
    pins=[];
    discoveryPins=[];
    ready=false;
    section.hidden=true;
    planar.inert=false;
    section.parentElement.classList.remove('has-explore-map');
    toggle.removeAttribute('aria-busy');
    viewLabel.textContent='Vue 3D';
    if(center) map.setView([center.lat,center.lng],Math.min(map.getMaxZoom(),zoom),{animate:false});
    onMode(false);
    message(note);
  }

  function returnToPlace(layer) {
    close();
    layer.openPopup();
    layer.getPopup()?.getElement()?.querySelector('button, a')?.focus({preventScroll:true});
    playCue('select');
  }

  function draw() {
    if(!ready) return;
    for(const pin of pins) pin.remove();
    pins=[];
    const features=[];
    for(const {group,kind} of groups) group.eachLayer(layer=>{
      const feature=layer.toGeoJSON?.();
      if(!feature) return;
      if(feature.geometry.type==='Point') {
        if((kind==='friend'||kind==='zone')&&layer.getBounds) {
          features.push(circularArea(layer,feature,kind));
          return;
        }
        const content=layer.getTooltip?.()?.getContent()??layer.getPopup?.()?.getContent();
        const title=typeof content==='string'?content:kind==='outing'?content?.querySelector('strong')?.textContent:content?.textContent;
        if(!title) return;
        const actions={sense:()=>layer.fire('click'),outing:()=>returnToPlace(layer),place:()=>returnToPlace(layer)};
        const icons={friend:'users-round',outing:'footprints',place:'trees',sense:'paw-print'};
        const element=pinElement(icons[kind],title,kind,actions[kind]);
        pins.push(new lib.Marker({element,anchor:'bottom'}).setLngLat(feature.geometry.coordinates).addTo(globe));
      } else {
        feature.properties={color:layer.options.color,weight:layer.options.weight,kind};
        features.push(feature);
      }
    });
    globe.getSource('woof-exploration').setData({type:'FeatureCollection',features});
  }

  function drawCompanion() {
    if(!ready) return;
    const {point,simulated}=position??{};
    centerPosition.disabled=!point;
    const nextAccuracy=point&&!simulated?[point.lat,point.lng,point.accuracy].join(','):'';
    if(nextAccuracy!==accuracyKey) {
      const feature=nextAccuracy?accuracyArea(point):null;
      globe.getSource('woof-position-accuracy').setData({type:'FeatureCollection',features:feature?[feature]:[]});
      accuracyKey=nextAccuracy;
    }
    companion.update(point,position);
  }

  function drawDiscovery(items) {
    if(!ready) return;
    for(const {marker} of discoveryPins) marker.remove();
    globe.getSource('woof-discovery').setData(emptyCollection());
    discoveryPins=items.map(outing=>{
      const element=pinElement(outing.trace?'route':'paw-print',outing.name,'discovery',()=>discovery.choose(outing.id,{fromMap:true}));
      element.dataset.traced=String(Boolean(outing.trace));
      element.setAttribute('aria-pressed','false');
      const marker=new lib.Marker({element,anchor:'bottom'}).setLngLat([...outing.center].reverse()).addTo(globe);
      return {id:outing.id,marker};
    });
  }

  function selectDiscovery(outing,path) {
    if(!ready) return;
    for(const {id,marker} of discoveryPins) marker.getElement().setAttribute('aria-pressed',String(id===outing.id));
    const coordinates=path.map(([lat,lng])=>[lng,lat]);
    const geometry=coordinates.length>1?{type:'LineString',coordinates}:null;
    globe.getSource('woof-discovery').setData({type:'FeatureCollection',features:geometry?[{type:'Feature',geometry,properties:{}}]:[]});
    const duration=motionAllowed()?420:0;
    if(geometry) {
      const bounds=new lib.LngLatBounds();
      for(const point of coordinates) bounds.extend(point);
      globe.fitBounds(bounds,{padding:48,maxZoom:16.5,bearing:globe.getBearing(),pitch:globe.getPitch(),duration});
    } else {
      const [lat,lng]=outing.center;
      globe.easeTo({center:[lng,lat],zoom:Math.max(exploreZoom,globe.getZoom()),duration});
    }
    playCue('select');
  }

  function syncPlanCamera() {
    if(!ready) return;
    const {lng,lat}=map.getCenter();
    globe.easeTo({center:[lng,lat],zoom:Math.max(exploreZoom,map.getZoom()-1),duration:motionAllowed()?410:0});
    discovery.refresh({lat,lng});
  }

  for(const {group} of groups) group.on('layeradd layerremove',()=>{
    if(!ready) return;
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(draw);
  });
  map.on('moveend',syncPlanCamera);

  async function open() {
    if(!section.hidden) return;
    const attempt=++generation;
    const handleError=()=>{
      if(attempt!==generation) return;
      close({keepCenter:false,note:'Vue 3D indisponible. Tu peux continuer sur le plan.'});
    };
    section.hidden=false;
    section.dataset.state='loading';
    toggle.setAttribute('aria-busy','true');
    viewLabel.textContent='Annuler la 3D';
    message('Ouverture du relief…');
    timeout=setTimeout(handleError,14_000);
    try {
      lib=await loadReliefEngine();
      if(attempt!==generation) return;
      const zoom=map.getZoom()-1;
      const planCenter=map.getCenter();
      const point=position?.point;
      const focus=zoom<exploreZoom&&point&&map.getBounds().contains([point.lat,point.lng]);
      const {lng,lat}=focus?point:planCenter;
      globe=new lib.Map({container:scene,center:[lng,lat],zoom:Math.max(exploreZoom,zoom),
        pitch:cameraPitch,bearing:-22,maxPitch:68,maxZoom:19,scrollZoom:false,canvasContextAttributes:{antialias:true}});
      globe.setStyle(reliefStyleUrl,{transformStyle:styleRelief});
      globe.getCanvas().setAttribute('aria-label','Carte 3D interactive');
      globe.getCanvas().addEventListener('webglcontextlost',handleError,{once:true});
      hint.textContent=matchMedia('(pointer: coarse)').matches?'Incline et pivote avec deux doigts':'Pivote en glissant avec le clic droit';
      globe.on('rotate',()=>{
        const bearing=globe.getBearing();
        north.style.setProperty('--bearing',-bearing+'deg');
      });
      globe.once('load',()=>{
        if(attempt!==generation) return;
        const source=globe.getSource('openmaptiles');
        if(!source || (typeof source.loaded==='function'&&!source.loaded())) {handleError();return;}
        const latestCenter=map.getCenter();
        const latestZoom=map.getZoom()-1;
        if(!latestCenter.equals(planCenter)||latestZoom!==zoom) {
          globe.jumpTo({center:[latestCenter.lng,latestCenter.lat],zoom:Math.max(exploreZoom,latestZoom)});
        }
        clearTimeout(timeout);
        globe.addSource('woof-exploration',{type:'geojson',data:emptyCollection()});
        globe.addSource('woof-discovery',{type:'geojson',data:emptyCollection()});
        globe.addSource('woof-position-accuracy',{type:'geojson',data:emptyCollection()});
        accuracyKey=undefined;
        globe.addLayer({id:'woof-position-accuracy-fill',type:'fill',source:'woof-position-accuracy',
          paint:{'fill-color':'#75c6ff','fill-opacity':.21}});
        globe.addLayer({id:'woof-position-accuracy-edge',type:'line',source:'woof-position-accuracy',
          paint:{'line-color':'#75c6ff','line-width':2,'line-dasharray':[2,2]}});
        globe.addLayer({id:'woof-territories',type:'fill',source:'woof-exploration',filter:['in',['get','kind'],['literal',['zone','friend']]],
          paint:{'fill-color':['get','color'],'fill-opacity':0.26,'fill-outline-color':['get','color']}});
        const pathLayer={type:'line',source:'woof-exploration',filter:['==',['get','kind'],'outing'],
          layout:{'line-cap':'round','line-join':'round'}};
        globe.addLayer({...pathLayer,id:'woof-paths-edge',paint:{'line-color':'#163b38','line-width':['+',['get','weight'],3],'line-opacity':.82}});
        globe.addLayer({...pathLayer,id:'woof-paths',paint:{'line-color':['get','color'],'line-width':['get','weight']}});
        for(const [id,color,width] of [['outline','#183d3d',9],['path','#ffd382',5]]) {
          globe.addLayer({id:'woof-discovery-'+id,type:'line',source:'woof-discovery',
            layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':color,'line-width':width}});
        }
        companion=createReliefCompanion(globe,lib,motionAllowed,'moka');
        ready=true;
        draw();
        drawCompanion();
        section.dataset.state='ready';
        planar.inert=true;
        section.parentElement.classList.add('has-explore-map');
        toggle.removeAttribute('aria-busy');
        viewLabel.textContent='Plan 2D';
        onMode(true);
        message();
        discovery.refresh();
      });
    } catch {handleError();}
  }

  toggle.addEventListener('click',()=>{
    playCue('select');
    if(section.hidden) open();
    else close();
  });
  toggle.disabled=false;
  north.addEventListener('click',()=>{
    if(ready) globe.easeTo({bearing:0,pitch:cameraPitch,duration:motionAllowed()?350:0});
  });
  centerPosition.addEventListener('click',()=>{
    const point=position?.point;
    if(ready&&point) globe.easeTo({center:[point.lng,point.lat],duration:motionAllowed()?400:0});
  });
  section.querySelector('[data-explore-discover]').addEventListener('click',()=>{if(ready) discovery.open();});
  for(const button of section.querySelectorAll('[data-explore-zoom]')) button.addEventListener('click',()=>{
    if(ready) globe.zoomTo(globe.getZoom()+Number(button.dataset.exploreZoom),{duration:motionAllowed()?260:0});
  });

  return {
    open,close,
    resize(){globe?.resize();},
    updateCompanion(point,settings) {position={point,...settings};drawCompanion();},
  };
}
