import {mountMapDiscovery} from './map-discovery.js?v=46';
import {attachDogFigure} from './companion-map.js?v=46';
import {accuracyArea} from './map-motion.js?v=46';

const vectorStyle='https://tiles.openfreemap.org/styles/liberty';
const assets=new URL('./vendor/maplibre/',import.meta.url);
const cameraPitch=55;
const exploreZoom=15.15;
const lessDetail=new Set(['road_area_pattern','poi_r20','poi_r7','poi_r1']);
const emptyCollection=()=>({type:'FeatureCollection',features:[]});
let engine;

function loadEngine() {
  if(engine) return engine;
  const css=document.createElement('link');
  css.rel='stylesheet';
  css.href=new URL('maplibre-gl.css',assets);
  const script=document.createElement('script');
  script.src=new URL('maplibre-gl.js',assets);
  engine=new Promise((resolve,reject)=>{
    script.onload=()=>window.maplibregl?resolve(window.maplibregl):reject(new Error('WebGL'));
    script.onerror=()=>reject(new Error('Carte 3D'));
    document.head.append(css,script);
  }).catch(error=>{
    engine=undefined;
    css.remove();
    script.remove();
    throw error;
  });
  return engine;
}

const palette={
  background:['background-color','#23545a','#102f39'],
  park:['fill-color','#4eb78a','#248767'],
  park_outline:['line-color','#6acda0','#46ac81'],
  landuse_residential:['fill-color','#326367','#1c464d'],
  landcover_wood:['fill-color','#3aad75','#268757'],
  landcover_grass:['fill-color','#70c78e','#3da577'],
  water:['fill-color','#1388b4','#186c96'],
  building:['fill-color','#a9bab0','#60888a'],
  'building-3d':['fill-extrusion-color','#edcaa3','#a0c0b8'],
  road_minor:['line-color','#77928c','#52747a'],
  road_secondary_tertiary:['line-color','#adb9ad','#779b9d'],
  road_trunk_primary:['line-color','#d2c49e','#96b3a5'],
  road_path_pedestrian:['line-color','#fff0bb','#efd08d'],
};

function dressStyle(previous,style) {
  const dark=document.documentElement.dataset.theme==='dark';
  for(const layer of style.layers) {
    if(lessDetail.has(layer.id)) layer.layout={...layer.layout,visibility:'none'};
    if(layer.id==='poi_transit') layer.minzoom=16.5;
    const color=palette[layer.id];
    if(color) layer.paint={...layer.paint,[color[0]]:color[dark?2:1]};
    if(layer.id==='building-3d') layer.paint['fill-extrusion-opacity']=.94;
    if(layer.id==='road_path_pedestrian') {
      layer.paint['line-width']=['interpolate',['linear'],['zoom'],14,1.4,17,2.4,20,5];
    }
    if(layer.type==='symbol'&&layer.layout?.['text-field']) {
      layer.paint={...layer.paint,'text-color':'#fff7dd','text-halo-color':'#173e42','text-halo-width':1.4};
    }
  }
  style.light={anchor:'viewport',color:dark?'#bbdcf4':'#ffedd7',intensity:.52,position:[1.2,200,38]};
  return style;
}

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
  const status=document.querySelector('[data-explore-status]');
  const hint=section.querySelector('[data-explore-hint]');
  const planar=map.getContainer();
  let globe,lib,pins=[],discoveryPins=[],companion,position,ready=false,generation=0,frame,timeout;
  let figure,companionKey,lastPose,accuracyKey,companionFrame,lastBearing;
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
    clearCompanion();
    globe?.remove();
    globe=companion=undefined;
    pins=[];
    discoveryPins=[];
    ready=false;
    section.hidden=true;
    planar.inert=false;
    section.parentElement.classList.remove('has-explore-map');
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

  function clearCompanion() {
    cancelAnimationFrame(companionFrame);
    figure?.destroy();
    companion?.remove();
    companion=figure=companionKey=lastPose=lastBearing=undefined;
  }

  function orientFigure(point,speed=0,animate=true) {
    const bearing=globe.getBearing();
    lastBearing=bearing;
    figure?.update(Number.isFinite(point.heading)?point.heading-bearing:undefined,speed,animate);
  }

  function drawCompanion() {
    if(!ready) return;
    const {point,dog,mode,simulated,stale,animate}=position??{};
    centerPosition.disabled=!point;
    const nextAccuracy=point&&!simulated?[point.lat,point.lng,point.accuracy].join(','):'';
    if(nextAccuracy!==accuracyKey) {
      const feature=nextAccuracy?accuracyArea(point):null;
      globe.getSource('woof-position-accuracy').setData({type:'FeatureCollection',features:feature?[feature]:[]});
      accuracyKey=nextAccuracy;
    }
    if(!point) {clearCompanion();return;}
    const person=mode==='person';
    const name=person?'Vous':dog?.name||'Votre chien';
    const color=dog?.color??dog?.avatar??'sun';
    const key=[mode,name,simulated,color].join('|');
    const next=[point.lng,point.lat];
    if(key!==companionKey) {
      clearCompanion();
      const element=pinElement(person?'user-round':'paw-print',name+(simulated?' · position simulée':' · position GPS'),'companion');
      companion=new lib.Marker({element,anchor:'bottom'}).setLngLat(next).addTo(globe);
      if(!person) {
        const host=document.createElement('span');
        host.className='map-dog-model';
        host.setAttribute('aria-hidden','true');
        element.append(host);
        figure=attachDogFigure(host,color,()=>!motionAllowed());
      }
      companionKey=key;
    }
    companion.getElement().dataset.stale=String(Boolean(stale));
    if(lastPose===point&&!stale) return;
    const freshMovement=point.t!==lastPose?.t&&!stale;
    const from=companion.getLngLat();
    cancelAnimationFrame(companionFrame);
    if(freshMovement&&animate&&motionAllowed()&&!point.gap&&point.pace&&Math.abs(from.lng-point.lng)<.002&&
      Math.abs(from.lat-point.lat)<.002) {
      let start;
      function move(now) {
        start??=now;
        const fraction=1-(1-Math.min(1,(now-start)/280))**3;
        companion.setLngLat([from.lng+(point.lng-from.lng)*fraction,from.lat+(point.lat-from.lat)*fraction]);
        if(fraction<1) companionFrame=requestAnimationFrame(move);
      }
      companionFrame=requestAnimationFrame(move);
    } else companion.setLngLat(next);
    orientFigure(point,freshMovement?point.pace:0,animate&&!stale);
    lastPose=point;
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
    const attempt=++generation;
    const handleError=()=>{
      if(attempt!==generation) return;
      close({keepCenter:false,note:'La vue 3D est indisponible sur cet appareil ou cette connexion. Le plan reste accessible.'});
    };
    section.hidden=false;
    section.dataset.state='loading';
    planar.inert=true;
    section.parentElement.classList.add('has-explore-map');
    onMode(true);
    message('Chargement de la vue 3D…');
    timeout=setTimeout(handleError,14_000);
    try {
      lib=await loadEngine();
      if(attempt!==generation) return;
      const zoom=map.getZoom()-1;
      const point=position?.point;
      const focus=zoom<exploreZoom&&point&&map.getBounds().contains([point.lat,point.lng]);
      const {lng,lat}=focus?point:map.getCenter();
      globe=new lib.Map({container:scene,center:[lng,lat],zoom:Math.max(exploreZoom,zoom),
        pitch:cameraPitch,bearing:-18,maxPitch:70,maxZoom:18,scrollZoom:false,canvasContextAttributes:{antialias:true}});
      globe.setStyle(vectorStyle,{transformStyle:dressStyle});
      globe.getCanvas().setAttribute('aria-label','Carte 3D interactive');
      globe.getCanvas().addEventListener('webglcontextlost',handleError,{once:true});
      hint.textContent=matchMedia('(pointer: coarse)').matches?'Incline et pivote avec deux doigts':'Pivote en glissant avec le clic droit';
      globe.on('rotate',()=>{
        const bearing=globe.getBearing();
        north.style.setProperty('--bearing',-bearing+'deg');
        if(position?.point&&Math.abs(bearing-lastBearing)>3) orientFigure(position.point);
      });
      globe.once('load',()=>{
        if(attempt!==generation) return;
        const source=globe.getSource('openmaptiles');
        if(!source || (typeof source.loaded==='function'&&!source.loaded())) {handleError();return;}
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
        globe.addLayer({id:'woof-paths',type:'line',source:'woof-exploration',filter:['==',['get','kind'],'outing'],
          layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':['get','color'],'line-width':['get','weight']}});
        for(const [id,color,width] of [['outline','#102f34',9],['path','#ffd082',5]]) {
          globe.addLayer({id:'woof-discovery-'+id,type:'line',source:'woof-discovery',
            layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':color,'line-width':width}});
        }
        ready=true;
        draw();
        drawCompanion();
        section.dataset.state='ready';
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
  section.querySelector('[data-explore-discover]').addEventListener('click',()=>{if(ready) discovery.focus();});
  for(const button of section.querySelectorAll('[data-explore-zoom]')) button.addEventListener('click',()=>{
    if(ready) globe.zoomTo(globe.getZoom()+Number(button.dataset.exploreZoom),{duration:motionAllowed()?260:0});
  });

  return {close,updateCompanion(point,settings) {position={point,...settings};drawCompanion();}};
}
