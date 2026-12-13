export const reliefStyleUrl='https://tiles.openfreemap.org/styles/liberty';
const assets=new URL('./vendor/maplibre/',import.meta.url);
const lessDetail=new Set(['road_area_pattern','poi_r20','poi_r7','poi_r1']);
let engine;

export function loadReliefEngine() {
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
  background:['background-color','#e2ead7','#152f38'],
  park:['fill-color','#96ca8c','#256157'],
  park_outline:['line-color','#75a57a','#528878'],
  landuse_residential:['fill-color','#d2ddc7','#284149'],
  landcover_wood:['fill-color','#62a77d','#27564e'],
  landcover_grass:['fill-color','#abd18f','#416d5b'],
  landcover_wetland:['fill-color','#8fbaa0','#366e67'],
  landcover_sand:['fill-color','#eadab0','#7e7861'],
  water:['fill-color','#56a8ce','#206689'],
  waterway_river:['line-color','#559ec2','#3786a6'],
  waterway_other:['line-color','#68acd1','#427f95'],
  building:['fill-color','#c1ad8e','#697f8a'],
  'building-3d':['fill-extrusion-color','#ecdbb9','#91adba'],
  road_service_track:['line-color','#f6f1db','#576e6d'],
  road_minor_casing:['line-color','#b8c2ad','#2f454a'],
  road_minor:['line-color','#fffbec','#52717b'],
  road_secondary_tertiary_casing:['line-color','#b3bea7','#243b45'],
  road_secondary_tertiary:['line-color','#fff6da','#729099'],
  road_trunk_primary:['line-color','#f4ce90','#b19c76'],
  road_motorway:['line-color','#ecc391','#a98b76'],
  road_path_pedestrian:['line-color','#fcf1cd','#eac18a'],
  bridge_street:['line-color','#fff9e6','#6e8b96'],
  bridge_path_pedestrian:['line-color','#fff1d2','#eac18a'],
};

export function styleRelief(previous,style) {
  const dark=document.documentElement.dataset.theme==='dark';
  for(const layer of style.layers) {
    if(lessDetail.has(layer.id)) layer.layout={...layer.layout,visibility:'none'};
    if(layer.id==='poi_transit') layer.minzoom=17.5;
    const color=palette[layer.id];
    if(color) layer.paint={...layer.paint,[color[0]]:color[dark?2:1]};
    if(layer.id==='park') layer.paint['fill-opacity']=.84;
    if(layer.id==='building') layer.paint['fill-outline-color']=dark?'#4a6975':'#b09f85';
    if(layer.id==='building-3d') {
      layer.paint['fill-extrusion-opacity']=1;
      layer.paint['fill-extrusion-vertical-gradient']=true;
    }
    if(layer.id==='road_path_pedestrian') {
      layer.paint['line-width']=['interpolate',['linear'],['zoom'],14,1.3,17,2.8,20,5];
    }
    if(layer.id==='highway-name-minor') layer.minzoom=15.8;
    if(layer.type==='symbol'&&layer.layout?.['text-field']) {
      const onWater=layer.id.startsWith('water');
      layer.paint={...layer.paint,'text-color':onWater?(dark?'#e4f8ff':'#103d5a'):(dark?'#f4f3e7':'#243931'),
        'text-halo-color':onWater?(dark?'#174b66':'#b4ddec'):(dark?'#1b3842':'#f9f8e9'),
        'text-halo-width':onWater?1.1:1.35};
    }
  }
  style.light={anchor:'viewport',color:dark?'#d2e7fb':'#fff1d9',intensity:.64,position:[1.4,225,47]};
  style.sky={
    'sky-color':dark?'#153b59':'#98c9e6',
    'horizon-color':dark?'#376476':'#e5e9d8',
    'fog-color':dark?'#274858':'#e7ebd8',
    'sky-horizon-blend':.62,
    'horizon-fog-blend':.55,
    'fog-ground-blend':.16,
    'atmosphere-blend':0,
  };
  return style;
}
