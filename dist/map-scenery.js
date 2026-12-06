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
  background:['background-color','#dbe7d4','#182f40'],
  park:['fill-color','#a5d095','#357c6e'],
  park_outline:['line-color','#6aad86','#509a84'],
  landuse_residential:['fill-color','#c2d4c3','#244051'],
  landcover_wood:['fill-color','#82ba8e','#276b65'],
  landcover_grass:['fill-color','#a3cc9d','#448b74'],
  water:['fill-color','#5ba8bc','#286582'],
  building:['fill-color','#c9b991','#66878d'],
  'building-3d':['fill-extrusion-color','#ebd1a7','#a1b9b8'],
  road_minor:['line-color','#f8f5e3','#4f7580'],
  road_secondary_tertiary:['line-color','#fff5dc','#789ba1'],
  road_trunk_primary:['line-color','#f2d89e','#afae9a'],
  road_path_pedestrian:['line-color','#fff7cc','#efd08d'],
};

export function styleRelief(previous,style) {
  const dark=document.documentElement.dataset.theme==='dark';
  for(const layer of style.layers) {
    if(lessDetail.has(layer.id)) layer.layout={...layer.layout,visibility:'none'};
    if(layer.id==='poi_transit') layer.minzoom=17.5;
    const color=palette[layer.id];
    if(color) layer.paint={...layer.paint,[color[0]]:color[dark?2:1]};
    if(layer.id==='building-3d') layer.paint['fill-extrusion-opacity']=.94;
    if(layer.id==='road_path_pedestrian') {
      layer.paint['line-width']=['interpolate',['linear'],['zoom'],14,1.4,17,2.4,20,5];
    }
    if(layer.type==='symbol'&&layer.layout?.['text-field']) {
      layer.paint={...layer.paint,'text-color':dark?'#f4f3df':'#153f39',
        'text-halo-color':dark?'#193748':'#eff3df','text-halo-width':1.45};
    }
  }
  style.light={anchor:'viewport',color:dark?'#bbdcf4':'#fff0d9',intensity:.58,position:[1.3,210,39]};
  return style;
}
