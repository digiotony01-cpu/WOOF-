export function territoryMap(map,L) {
  const canvas=document.createElement('canvas');
  canvas.className='leaflet-zoom-hide territory-ownership';
  canvas.setAttribute('aria-hidden','true');
  map.getPanes().overlayPane.prepend(canvas);
  const ctx=canvas.getContext('2d');
  let marks=[];
  function paint() {
    if(!ctx) return;
    const size=map.getSize();
    const dpr=Math.min(devicePixelRatio||1,2);
    canvas.width=size.x*dpr;
    canvas.height=size.y*dpr;
    Object.assign(canvas.style,{position:'absolute',pointerEvents:'none',width:size.x+'px',height:size.y+'px'});
    L.DomUtil.setPosition(canvas,map.containerPointToLayerPoint([0,0]));
    const width=canvas.width,height=canvas.height;
    if(!width||!height) return;
    const owners=new Uint16Array(width*height);
    const palette=[null], indexes=new Map();
    for(const mark of marks) {
      const pos=map.latLngToContainerPoint([mark.lat,mark.lng]);
      const radius=(mark.diameter??10)/2;
      const east=radius/(111195*Math.max(.01,Math.cos(mark.lat*Math.PI/180)));
      const pixels=Math.abs(map.latLngToContainerPoint([mark.lat,mark.lng+east]).x-pos.x)*dpr;
      if(!pixels) continue;
      const x=pos.x*dpr,y=pos.y*dpr;
      const name=mark.test?'test':mark.other?(mark.owner??mark.id??'other'):'mine';
      if(!indexes.has(name)) {
        indexes.set(name,palette.length);
        palette.push(mark.other?[[233,139,57,168],[188,89,29,255],mark.test]:[[57,114,239,168],[45,80,216,255],false]);
      }
      const owner=indexes.get(name);
      for(let row=Math.max(0,Math.ceil(y-pixels));row<=Math.min(height-1,Math.floor(y+pixels));row++) {
        const half=Math.sqrt(Math.max(0,pixels**2-(row-y)**2));
        const first=Math.max(0,Math.ceil(x-half)),last=Math.min(width-1,Math.floor(x+half));
        if(first<=last) owners.fill(owner,row*width+first,row*width+last+1);
      }
    }
    const result=ctx.createImageData(width,height);
    const edgeSize=Math.max(1,Math.round(dpr));
    for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
      const index=y*width+x, owner=owners[index];
      if(!owner) continue;
      const [fill,border,dashed]=palette[owner];
      const edge=x>=edgeSize&&owners[index-edgeSize]!==owner||x+edgeSize<width&&owners[index+edgeSize]!==owner||
        y>=edgeSize&&owners[index-edgeSize*width]!==owner||y+edgeSize<height&&owners[index+edgeSize*width]!==owner;
      const color=edge&&(!dashed||Math.floor((x+y)/(6*dpr))%2===0)?border:fill;
      result.data.set(color,index*4);
    }
    ctx.putImageData(result,0,0);
  }
  function destroy() {
    map.off('moveend zoomend resize',paint);
    map.off('unload',destroy);
    canvas.remove();
  }
  map.on('moveend zoomend resize',paint);
  map.on('unload',destroy);
  return {update(next) {marks=next;paint();}};
}

export function personalTerritories(walks) {
  return walks.flatMap(walk=>(walk?.territoryPoints??[]).map((mark,index)=>({
    ...mark,dogId:walk.dog,at:mark.at??(walk.started??0)+index,
  })));
}

export function ownershipOrder(local,shared,test) {
  const synced=new Set(local.map(mark=>mark.publicId).filter(Boolean));
  const others=shared.filter(mark=>!synced.has(mark.id)).map(mark=>({...mark,other:!mark.mine}));
  return [...others,...local,...(test?[{...test,other:true,test:true}]:[])].sort((a,b)=>a.at-b.at);
}
