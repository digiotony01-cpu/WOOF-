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
    ctx.setTransform(dpr,0,0,dpr,0,0);
    for(const mark of marks) {
      const pos=map.latLngToContainerPoint([mark.lat,mark.lng]);
      const radius=(mark.diameter??10)/2;
      const east=radius/(111195*Math.max(.01,Math.cos(mark.lat*Math.PI/180)));
      const pixels=Math.abs(map.latLngToContainerPoint([mark.lat,mark.lng+east]).x-pos.x);
      if(!pixels||pos.x+pixels<0||pos.y+pixels<0||pos.x-pixels>size.x||pos.y-pixels>size.y) continue;
      ctx.beginPath();
      ctx.arc(pos.x,pos.y,pixels,0,2*Math.PI);
      ctx.globalCompositeOperation='destination-out';
      ctx.fillStyle='#000';
      ctx.fill();
      ctx.strokeStyle='#000';
      ctx.lineWidth=2;
      ctx.stroke();
      ctx.globalCompositeOperation='source-over';
      ctx.fillStyle=mark.other?'#e98b39a8':'#3972efa8';
      ctx.fill();
      ctx.strokeStyle=mark.other?'#bc591d':'#2d50d8';
      ctx.setLineDash(mark.test?[6,5]:[]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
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
