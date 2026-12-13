import {loadReliefEngine,reliefStyleUrl,styleRelief} from './map-scenery.js?v=92';
import {createReliefCompanion} from './relief-companion.js?v=93';
import {accuracyArea,followCameraOffset,walkCameraBias} from './map-motion.js?v=92';
import {plannedRouteColor,plannedRouteWaypoints,splitTrack} from './route-guide.js?v=93';

const collection=features=>({type:'FeatureCollection',features});
const line=path=>({type:'Feature',geometry:{type:'LineString',coordinates:path.map(([lat,lng])=>[lng,lat])},properties:{}});

export function mountWalkRelief(root,{motionAllowed,planView,viewport,onReady,onUnavailable,onDrag,onMoveEnd}) {
  let globe,lib,companion,generation=0,timeout,position,settings,walk;
  let previousPath,previousTrack,previousCount,previousAccuracy,territories=[];
  const ready=()=>root.dataset.state==='ready';
  const view=()=>ready()&&globe?{center:globe.getCenter(),zoom:globe.getZoom()+1}:null;

  function close() {
    generation++;
    clearTimeout(timeout);
    const position=view();
    root.dataset.state='off';
    root.inert=true;
    companion?.destroy();
    globe?.remove();
    companion=globe=undefined;
    previousPath=previousTrack=previousCount=previousAccuracy=undefined;
    return position;
  }

  function drawWalk() {
    if(!ready()||!walk) return;
    if(previousTrack!==walk.points||previousCount!==walk.points.length) {
      globe.getSource('woof-live-track').setData(collection(splitTrack(walk.points)
        .filter(path=>path.length>1).map(line)));
      previousTrack=walk.points;
      previousCount=walk.points.length;
    }
    if(previousPath!==walk.routePlan) {
      const plan=walk.routePlan;
      const features=plan?.path.length>1?[line(plan.path)]:[];
      if(plan?.center) {
        for(const {position:[lat,lng],kind} of plannedRouteWaypoints(plan)) {
          features.push({type:'Feature',properties:{kind},geometry:{type:'Point',coordinates:[lng,lat]}});
        }
      }
      globe.getSource('woof-walk-guide').setData(collection(features));
      previousPath=walk.routePlan;
    }
  }

  function drawTerritories() {
    if(!ready()) return;
    const zones=territories.flatMap((point,order)=>{
      const feature=accuracyArea({...point,accuracy:(point.diameter??10)/2});
      if(!feature) return [];
      feature.properties={order,other:Boolean(point.other)};
      return feature;
    });
    globe.getSource('woof-walk-territories').setData(collection(zones));
  }

  function drawPosition() {
    if(!ready()) return;
    companion.update(position,settings);
    const key=position?[position.lat,position.lng,position.accuracy].join(','):'';
    if(previousAccuracy===key) return;
    const area=accuracyArea(position);
    globe.getSource('woof-gps-accuracy').setData(collection(area?[area]:[]));
    previousAccuracy=key;
  }

  async function open() {
    if(ready()||root.dataset.state==='loading') return;
    const attempt=++generation;
    const fail=()=>{
      if(attempt!==generation) return;
      const hadFocus=root.contains(document.activeElement);
      onUnavailable(close(),hadFocus);
    };
    root.dataset.state='loading';
    timeout=setTimeout(fail,12_000);
    try {
      lib=await loadReliefEngine();
      if(attempt!==generation) return;
      const {center,zoom}=planView();
      globe=new lib.Map({container:root,center,zoom:zoom-1,pitch:55,bearing:-18,maxPitch:65,maxZoom:20,
        scrollZoom:false,
        pixelRatio:Math.min(1.7,window.devicePixelRatio||1),attributionControl:{compact:true},
        canvasContextAttributes:{antialias:false,powerPreference:'low-power'}});
      globe.getCanvas().setAttribute('aria-label','Carte de la balade en relief');
      globe.getCanvas().addEventListener('webglcontextlost',fail,{once:true});
      globe.on('dragstart',onDrag);
      globe.on('moveend',()=>{if(ready()) onMoveEnd();});
      globe.setStyle(reliefStyleUrl,{transformStyle:styleRelief});
      globe.once('load',()=>{
        if(attempt!==generation) return;
        try {
          const source=globe.getSource('openmaptiles');
          if(!source||!source.loaded()) {fail();return;}
          const current=planView();
          globe.jumpTo({center:current.center,zoom:current.zoom-1});
          for(const id of ['woof-walk-guide','woof-live-track','woof-walk-territories','woof-gps-accuracy']) {
            globe.addSource(id,{type:'geojson',data:collection([])});
          }
          const zoneColor=['case',['get','other'],'#c66a2d','#3c5fc9'];
          globe.addLayer({id:'planned-zones',type:'fill',source:'woof-walk-territories',layout:{'fill-sort-key':['get','order']},
            paint:{'fill-color':zoneColor,'fill-opacity':.26,'fill-outline-color':zoneColor}});
          globe.addLayer({id:'position-area',type:'fill',source:'woof-gps-accuracy',
            paint:{'fill-color':'#4e71cf','fill-opacity':.18,'fill-outline-color':'#4e71cf'}});
          globe.addLayer({id:'scheduled-path-edge',type:'line',source:'woof-walk-guide',
            paint:{'line-color':'#fffaf3','line-width':7,'line-opacity':.84}});
          globe.addLayer({id:'scheduled-path',type:'line',source:'woof-walk-guide',
            paint:{'line-color':plannedRouteColor,'line-width':4,'line-dasharray':[2,1.5]}});
          for(const [id,color,width] of [['outline','#fffcf2',9],['path','#375aca',5]]) {
            globe.addLayer({id:'woof-live-'+id,type:'line',source:'woof-live-track',layout:{'line-cap':'round','line-join':'round'},
              paint:{'line-color':color,'line-width':width}});
          }
          globe.addLayer({id:'scheduled-waypoints',type:'circle',source:'woof-walk-guide',filter:['==',['geometry-type'],'Point'],
            paint:{'circle-color':['case',['==',['get','kind'],'finish'],'#fff','#ffedcd'],
              'circle-radius':6.5,'circle-stroke-width':2.5,'circle-stroke-color':plannedRouteColor}});
          companion=createReliefCompanion(globe,lib,motionAllowed,'moka');
          clearTimeout(timeout);
          root.dataset.state='ready';
          root.inert=false;
          drawWalk();
          drawTerritories();
          drawPosition();
          onReady();
        } catch {fail();}
      });
    } catch {fail();}
  }

  return {
    open,close,
    get ready(){return ready();},
    get active(){return root.dataset.state!=='off';},
    get state(){return root.dataset.state;},
    get view(){return view();},
    setTerritories(marks) {territories=marks;drawTerritories();},
    update(walkState,point,appearance) {
      walk=walkState;
      position=point;
      settings=appearance;
      drawPosition();
      drawWalk();
    },
    fitPlan(plan,animate) {
      if(!ready()) return;
      const traced=plan.path.length>1;
      const bounds=new lib.LngLatBounds();
      for(const [lat,lng] of traced?plan.path:[plan.center]) bounds.extend([lng,lat]);
      const {top,bottom}=viewport(root.clientHeight);
      globe.fitBounds(bounds,{
        padding:{top:top+24,bottom:root.clientHeight-bottom+24,left:24,right:24},
        bearing:globe.getBearing(),pitch:globe.getPitch(),
        maxZoom:traced?16:15,linear:true,duration:animate?420:0,
      });
    },
    follow(point,force) {
      if(!ready()) return;
      const size={x:root.clientWidth,y:root.clientHeight};
      const bounds=viewport(size.y);
      const target=[point.lng,point.lat];
      if(!followCameraOffset(size,globe.project(target),bounds,force,walkCameraBias)) return;
      const shift=bounds.top+(bounds.bottom-bounds.top)*walkCameraBias-size.y/2;
      globe.easeTo({center:target,offset:[0,shift],duration:motionAllowed()&&!point.gap?360:0});
    },
  };
}
