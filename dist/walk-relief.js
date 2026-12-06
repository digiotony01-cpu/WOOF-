import {loadReliefEngine,reliefStyleUrl,styleRelief} from './map-scenery.js?v=48';
import {createReliefCompanion} from './relief-companion.js?v=54';
import {accuracyArea,followCameraOffset,walkCameraBias} from './map-motion.js?v=48';
import {splitTrack} from './route-guide.js?v=48';

const collection=features=>({type:'FeatureCollection',features});
const line=path=>({type:'Feature',geometry:{type:'LineString',coordinates:path.map(([lat,lng])=>[lng,lat])},properties:{}});

export function mountWalkRelief(root,{motionAllowed,planView,viewport,onReady,onUnavailable,onDrag}) {
  let globe,companion,generation=0,timeout,position,settings,walk;
  let previousPath,previousTrack,previousCount,previousZones,previousAccuracy;
  const ready=()=>root.dataset.state==='ready';

  function close() {
    generation++;
    clearTimeout(timeout);
    const view=ready()&&globe?{center:globe.getCenter(),zoom:globe.getZoom()+1}:null;
    root.dataset.state='off';
    companion?.destroy();
    globe?.remove();
    companion=globe=undefined;
    previousPath=previousTrack=previousCount=previousZones=previousAccuracy=undefined;
    return view;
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
      const path=walk.routePlan?.path;
      const center=walk.routePlan?.center;
      const features=path?.length>1?[line(path)]:center?[{
        type:'Feature',properties:{},geometry:{type:'Point',coordinates:[center[1],center[0]]},
      }]:[];
      globe.getSource('woof-walk-guide').setData(collection(features));
      previousPath=walk.routePlan;
    }
    if(previousZones!==walk.territoryPoints) {
      const zones=(walk.territoryPoints??[]).map(point=>accuracyArea({...point,accuracy:(point.diameter??10)/2})).filter(Boolean);
      globe.getSource('woof-walk-territories').setData(collection(zones));
      previousZones=walk.territoryPoints;
    }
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
      const view=close();
      onUnavailable(view);
    };
    root.dataset.state='loading';
    timeout=setTimeout(fail,12_000);
    try {
      const lib=await loadReliefEngine();
      if(attempt!==generation) return;
      const {center,zoom}=planView();
      globe=new lib.Map({container:root,center,zoom:zoom-1,pitch:55,bearing:-18,maxPitch:65,maxZoom:20,
        pixelRatio:Math.min(1.7,window.devicePixelRatio||1),attributionControl:{compact:true},
        canvasContextAttributes:{antialias:false,powerPreference:'low-power'}});
      globe.getCanvas().setAttribute('aria-label','Carte de la balade en relief');
      globe.getCanvas().addEventListener('webglcontextlost',fail,{once:true});
      globe.on('dragstart',onDrag);
      globe.setStyle(reliefStyleUrl,{transformStyle:styleRelief});
      globe.once('load',()=>{
        if(attempt!==generation) return;
        const source=globe.getSource('openmaptiles');
        if(!source||!source.loaded()) {fail();return;}
        clearTimeout(timeout);
        const current=planView();
        globe.jumpTo({center:current.center,zoom:current.zoom-1});
        for(const id of ['woof-walk-guide','woof-live-track','woof-walk-territories','woof-gps-accuracy']) {
          globe.addSource(id,{type:'geojson',data:collection([])});
        }
        for(const [id,source,color,opacity] of [
          ['planned-zones','woof-walk-territories','#5144d8',.22],['position-area','woof-gps-accuracy','#4e71cf',.18],
        ]) {
          globe.addLayer({id,type:'fill',source,paint:{'fill-color':color,'fill-opacity':opacity,'fill-outline-color':color}});
        }
        globe.addLayer({id:'scheduled-path',type:'line',source:'woof-walk-guide',
          paint:{'line-color':'#735481','line-width':4,'line-dasharray':[2,2]}});
        globe.addLayer({id:'scheduled-start',type:'circle',source:'woof-walk-guide',
          paint:{'circle-color':'#f8e6d3','circle-radius':8,'circle-stroke-width':3,'circle-stroke-color':'#735481'}});
        for(const [id,color,width] of [['outline','#fffcf2',9],['path','#5144d8',5]]) {
          globe.addLayer({id:'woof-live-'+id,type:'line',source:'woof-live-track',layout:{'line-cap':'round','line-join':'round'},
            paint:{'line-color':color,'line-width':width}});
        }
        companion=createReliefCompanion(globe,lib,motionAllowed,'moka');
        root.dataset.state='ready';
        drawWalk();
        drawPosition();
        onReady();
      });
    } catch {fail();}
  }

  return {
    open,close,get ready(){return ready();},
    update(walkState,point,appearance) {
      walk=walkState;
      position=point;
      settings=appearance;
      drawPosition();
      drawWalk();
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
    zoom(step,point) {
      if(!ready()) return;
      globe.zoomTo(globe.getZoom()+step,{
        around:point?[point.lng,point.lat]:undefined,duration:motionAllowed()?260:0,
      });
    },
  };
}
