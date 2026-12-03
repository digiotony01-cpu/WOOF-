const vectorStyle='https://tiles.openfreemap.org/styles/liberty';
const assets=new URL('./vendor/maplibre/',import.meta.url);
const cameraPitch=55;
const exploreZoom=15.15;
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
  road_path_pedestrian:['line-color','#c2dbad','#80af91'],
};

function dressStyle(previous,style) {
  const dark=document.documentElement.dataset.theme==='dark';
  for(const layer of style.layers) {
    const color=palette[layer.id];
    if(color) layer.paint={...layer.paint,[color[0]]:color[dark?2:1]};
    if(layer.id==='building-3d') layer.paint['fill-extrusion-opacity']=.94;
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

function approximateArea(layer,feature) {
  const [lng,lat]=feature.geometry.coordinates;
  const bounds=layer.getBounds();
  const width=(bounds.getEast()-bounds.getWest())/2;
  const height=(bounds.getNorth()-bounds.getSouth())/2;
  const ring=Array.from({length:48},(_,index)=>{
    const angle=index*Math.PI/24;
    return [lng+width*Math.cos(angle),lat+height*Math.sin(angle)];
  });
  feature.geometry={type:'Polygon',coordinates:[[...ring,ring[0]]]};
  feature.properties={kind:'friend',color:layer.options.color};
  return feature;
}

export function mountMapExplore({map,groups,motionAllowed,playCue,onMode}) {
  const section=document.querySelector('#map-explore');
  const scene=section.querySelector('[data-explore-scene]');
  const north=section.querySelector('[data-explore-north]');
  const toggle=document.querySelector('[data-explore-toggle]');
  const status=document.querySelector('[data-explore-status]');
  const hint=section.querySelector('[data-explore-hint]');
  const planar=map.getContainer();
  let globe,lib,pins=[],companion,position,ready=false,generation=0,frame,timeout;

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
    companion?.remove();
    globe?.remove();
    globe=companion=undefined;
    pins=[];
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
        if(kind==='friend'&&layer.getBounds) {
          features.push(approximateArea(layer,feature));
          return;
        }
        const content=layer.getTooltip?.()?.getContent()??layer.getPopup?.()?.getContent();
        const title=typeof content==='string'?content:kind==='friend'?content?.textContent:content?.querySelector('strong')?.textContent;
        if(!title) return;
        const action=kind==='friend'?undefined:()=>returnToPlace(layer);
        const element=pinElement(kind==='friend'?'users-round':kind==='outing'?'footprints':'trees',title,kind,action);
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
    companion?.remove();
    if(!position?.point) return;
    const {point,dog,mode,simulated}=position;
    const person=mode==='person';
    const name=person?'Vous':dog?.name||'Votre chien';
    const element=pinElement(person?'user-round':'paw-print',name+(simulated?' · position simulée':' · position GPS'),'companion');
    companion=new lib.Marker({element,anchor:'bottom'}).setLngLat([point.lng,point.lat]).addTo(globe);
  }

  function syncPlanCamera() {
    if(!ready) return;
    const {lng,lat}=map.getCenter();
    globe.easeTo({center:[lng,lat],zoom:Math.max(exploreZoom,map.getZoom()-1),duration:motionAllowed()?410:0});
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
      const {lng,lat}=map.getCenter();
      globe=new lib.Map({container:scene,center:[lng,lat],zoom:Math.max(exploreZoom,map.getZoom()-1),
        pitch:cameraPitch,bearing:-18,maxPitch:70,maxZoom:18,scrollZoom:false});
      globe.setStyle(vectorStyle,{transformStyle:dressStyle});
      globe.getCanvas().setAttribute('aria-label','Carte 3D interactive');
      globe.getCanvas().addEventListener('webglcontextlost',handleError,{once:true});
      hint.textContent=matchMedia('(pointer: coarse)').matches?'Incline et pivote avec deux doigts':'Pivote en glissant avec le clic droit';
      globe.on('rotate',()=>{north.style.setProperty('--bearing',-globe.getBearing()+'deg');});
      globe.once('load',()=>{
        if(attempt!==generation) return;
        const source=globe.getSource('openmaptiles');
        if(!source || (typeof source.loaded==='function'&&!source.loaded())) {handleError();return;}
        clearTimeout(timeout);
        globe.addSource('woof-exploration',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
        globe.addLayer({id:'woof-territories',type:'fill',source:'woof-exploration',filter:['in',['get','kind'],['literal',['zone','friend']]],
          paint:{'fill-color':['get','color'],'fill-opacity':0.26,'fill-outline-color':['get','color']}});
        globe.addLayer({id:'woof-paths',type:'line',source:'woof-exploration',filter:['==',['get','kind'],'outing'],
          layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':['get','color'],'line-width':['get','weight']}});
        ready=true;
        draw();
        drawCompanion();
        section.dataset.state='ready';
        message();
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
  for(const button of section.querySelectorAll('[data-explore-zoom]')) button.addEventListener('click',()=>{
    if(ready) globe.zoomTo(globe.getZoom()+Number(button.dataset.exploreZoom),{duration:motionAllowed()?260:0});
  });

  return {close,updateCompanion(point,settings) {position={point,...settings};drawCompanion();}};
}
