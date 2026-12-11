import {splitTrack} from './route-guide.js?v=48';
import {createStoryTileLoader,storyMapViewport,trimStoryTrace} from './story-map.js?v=75';
const number = new Intl.NumberFormat('fr-FR', {maximumFractionDigits:2});

export function formatWalkDistance(meters) {
  return meters < 1000 ? number.format(Math.round(meters))+' m' : number.format(meters/1000)+' km';
}

function duration(ms) {
  const seconds=Math.floor(ms/1000);
  const hours=Math.floor(seconds/3600), minutes=Math.floor(seconds/60)%60;
  if(hours) return hours+' h'+(minutes?' '+minutes+' min':'');
  if(minutes) return minutes+' min'+(seconds%60?' '+seconds%60+' s':'');
  return seconds+' s';
}

function stats(walk) {
  const elapsed=walk?.elapsed ?? (walk?.ended-walk?.started);
  return Number.isFinite(elapsed) && elapsed>=0 && Number.isFinite(walk?.meters) && walk.meters>=0
    ? {elapsed,meters:walk.meters} : null;
}

export function averageWalkSpeed(walk) {
  const measured=stats(walk);
  if(!measured||measured.meters<100||measured.elapsed<60_000) return '';
  return new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1}).format(measured.meters/measured.elapsed*3600)+' km/h';
}

function report(title,metrics,simulated,filename,scope) {
  const text=[title+' · WOOF'+(simulated?' (démo)':''),...metrics.map(([label,value])=>label+' · '+value)].join('\n');
  return {title,metrics,text,simulated,filename,scope};
}

export function walkReport(walk,simulated) {
  const data=stats(walk);
  if(!data) throw new Error('Les statistiques de cette promenade sont indisponibles.');
  const metrics=[['Distance',formatWalkDistance(data.meters)],['Durée',duration(data.elapsed)]];
  const speed=!simulated&&averageWalkSpeed(walk);
  if(speed) metrics.push(['Vitesse moyenne',speed]);
  metrics.push(['Territoires marqués',number.format(walk.territoryPoints?.length??walk.marks??0)]);
  const route=splitTrack(walk.points??[]).filter(segment=>
    segment.some(([lat,lng])=>lat!==segment[0][0]||lng!==segment[0][1]));
  return {...report('Ma balade',metrics,simulated,'woof-ma-balade.png','walk'),
    route,trimmedRoute:trimStoryTrace(route)};
}

export function progressReport(walks,rewards,simulated) {
  const seen=new Set();
  let elapsed=0, meters=0;
  for(const walk of walks) {
    const data=stats(walk);
    if(!data || !walk.id || seen.has(walk.id)) continue;
    seen.add(walk.id);
    elapsed+=data.elapsed;
    meters+=data.meters;
  }
  const metrics=[['Sorties',number.format(seen.size)],['Distance',formatWalkDistance(meters)],['Temps dehors',duration(elapsed)]];
  if(rewards) {
    metrics.push(['Points d’aventure',number.format(rewards.points)]);
    if(rewards.earnedTrophies) metrics.push(['Trophées',number.format(rewards.earnedTrophyCount??rewards.earnedTrophies.length)]);
  }
  return report('Mon aventure',metrics,simulated,'woof-mon-aventure.png','progress');
}

export function duoReport(own,friend) {
  return report('Nos petites balades',[
    ['Ensemble',formatWalkDistance(own.meters+friend.meters)],
    ['Ma balade',duration(own.elapsed)],
    ['L’autre balade',duration(friend.elapsed)],
  ],false,'woof-nos-balades.png','duo');
}

export function canShareData(data,platform=navigator) {
  try {
    return typeof platform.share==='function' &&
      (typeof platform.canShare==='function' ? platform.canShare(data) : !data.files);
  } catch {
    return false;
  }
}

export function makeCard(width,height) {
  const canvas=document.createElement('canvas');
  canvas.width=width;
  canvas.height=height;
  const ctx=canvas.getContext('2d');
  if(!ctx) throw new Error('Impossible de créer une image dans ce navigateur.');
  return {canvas,ctx};
}

export function cardFile(canvas,name) {
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>{
    if(blob) resolve(new File([blob],name,{type:'image/png'}));
    else reject(new Error('Impossible de préparer l’image.'));
  },'image/png'));
}

export const storyFormats={
  story:{label:'Story',height:1920,top:232,photoY:350,photoHeight:600,extraPhoto:88,bodyY:988,footer:1645,cover:'woof-story-cover.webp?v=48'},
  feed:{label:'Publication',height:1350,top:58,photoY:166,photoHeight:466,extraPhoto:100,bodyY:667,footer:1230,cover:'woof-feed-cover.webp?v=48'},
};

async function loadPicture(source) {
  const disposable=source instanceof Blob;
  const url=disposable?URL.createObjectURL(source):source;
  try {
    const image=new Image();
    image.src=url;
    await image.decode();
    return image;
  } finally {if(disposable) URL.revokeObjectURL(url);}
}

function roundBox(ctx,x,y,width,height,radius,color) {
  ctx.fillStyle=color;
  ctx.beginPath();
  ctx.roundRect(x,y,width,height,radius);
  ctx.fill();
}

function drawCover(ctx,image,x,y,width,height) {
  const scale=Math.max(width/image.naturalWidth,height/image.naturalHeight);
  const drawnWidth=image.naturalWidth*scale, drawnHeight=image.naturalHeight*scale;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x,y,width,height,43);
  ctx.clip();
  ctx.drawImage(image,x+(width-drawnWidth)/2,y+(height-drawnHeight)*.43,drawnWidth,drawnHeight);
  ctx.restore();
}

async function drawStoryRoute(ctx,segments,x,y,w,h,accent,loadTile,simulated,masked) {
  const frame=storyMapViewport(segments,w,h);
  if(!frame) return false;
  const images=frame.tiles.length?await Promise.all(frame.tiles.map(tile=>loadTile(tile.url))).catch(()=>[]):[];
  ctx.save();
  ctx.translate(x,y);
  ctx.beginPath();
  ctx.roundRect(0,0,w,h,32);
  ctx.clip();
  ctx.fillStyle=images.length?'#e7eadf':'#193732';
  ctx.fillRect(0,0,w,h);
  if(images.length) {
    for(const [index,tile] of frame.tiles.entries()) {
      ctx.drawImage(images[index],tile.x,tile.y,frame.tileWidth+.5,frame.tileWidth+.5);
    }
    ctx.fillStyle='#fffbec29';
    ctx.fillRect(0,0,w,h);
  }
  ctx.lineCap=ctx.lineJoin='round';
  for(const [color,thickness] of [['#20362f',15],[accent,8]]) {
    ctx.lineWidth=thickness;ctx.strokeStyle=color;
    ctx.beginPath();
    for(const path of frame.paths) path.forEach(([px,py],index)=>{
      if(index) ctx.lineTo(px,py);
      else ctx.moveTo(px,py);
    });
    ctx.stroke();
  }
  if(!masked) for(const [px,py] of [frame.paths[0][0],frame.paths.at(-1).at(-1)]) {
    ctx.beginPath();
    ctx.arc(px,py,8,0,Math.PI*2);
    ctx.fillStyle='#fff9eb';
    ctx.fill();
    ctx.strokeStyle='#20362f';
    ctx.lineWidth=4;
    ctx.stroke();
  }
  const label=simulated?'PARCOURS SIMULÉ':images.length?'TRACÉ GPS':'TRACÉ GPS · SCHÉMA';
  ctx.font='750 24px "DM Sans",system-ui,sans-serif';
  roundBox(ctx,16,15,ctx.measureText(label).width+26,37,14,'#17372eea');
  ctx.fillStyle='#fffaeb';
  ctx.fillText(label,29,20);
  if(images.length) {
    const attribution='© OpenStreetMap contributors · openstreetmap.org/copyright';
    ctx.font='650 20px "DM Sans",system-ui,sans-serif';
    const width=ctx.measureText(attribution).width;
    roundBox(ctx,w-width-28,h-42,width+20,32,12,'#fcf8eadf');
    ctx.fillStyle='#20362f';
    ctx.fillText(attribution,w-width-18,h-36);
  }
  ctx.restore();
  return Boolean(images.length);
}

export async function renderReport(report,style,{
  format='story',cover,includeRoute=false,hideEdges=false,loadMapTile,onMapRendered,
}={}) {
  const frame=storyFormats[format];
  if(!frame) throw new Error('Choisis un format de carte.');
  const {height,top,photoY,footer}=frame;
  const fewMetrics=report.metrics.length<=3;
  const extraPhoto=fewMetrics?frame.extraPhoto:0;
  const photoHeight=frame.photoHeight+extraPhoto;
  const bodyY=frame.bodyY+extraPhoto;
  const {canvas,ctx}=makeCard(1080,height);
  const [ink,shade,highlight]=style?.colors??['#241949','#4e37bd','#d8f786'];
  const background=ctx.createLinearGradient(0,0,1080,height);
  background.addColorStop(0,ink);
  background.addColorStop(1,shade);
  ctx.fillStyle=background;
  ctx.fillRect(0,0,1080,height);
  if(style?.art) {
    const decor=await loadPicture('dog-decor/'+style.art+'.webp').catch(()=>undefined);
    if(decor) {
      drawCover(ctx,decor,0,0,1080,height);
      ctx.globalAlpha=.73;
      ctx.fillStyle=background;
      ctx.fillRect(0,0,1080,height);
      ctx.globalAlpha=1;
    }
  }
  try {
    await Promise.all([document.fonts?.load('800 90px Bricolage'),document.fonts?.load('700 36px "DM Sans"')]);
  } catch {}
  ctx.textBaseline='top';
  const route=hideEdges?(report.trimmedRoute?.segments??report.route):report.route;
  const showRoute=includeRoute&&route?.length;
  const image=cover===null?undefined:await loadPicture(cover??frame.cover).catch(()=>{
    if(cover) throw new Error('Impossible de lire la photo sélectionnée.');
  });
  const logo=await loadPicture('woof-192.png?v=48').catch(()=>undefined);
  if(logo) drawCover(ctx,logo,70,top,67,67);
  ctx.fillStyle='#fff';
  ctx.font='800 61px Bricolage,system-ui,sans-serif';
  ctx.fillText('woof.',logo?154:70,top-1);
  ctx.fillStyle=highlight;
  ctx.font='800 29px "DM Sans",system-ui,sans-serif';
  ctx.textAlign='right';
  ctx.fillText(report.simulated?'SIMULATION':report.scope==='progress'?'BILAN WOOF':'BALADE WOOF',1010,top+22,470);
  ctx.textAlign='left';

  const imageHeight=showRoute&&image?Math.round(photoHeight*.45):photoHeight;
  roundBox(ctx,70,photoY,940,photoHeight,43,'#ffffff25');
  if(image) {
    drawCover(ctx,image,70,photoY,940,imageHeight);
    if(!cover) {
      const label='Photo d’illustration';
      ctx.font='650 23px "DM Sans",system-ui,sans-serif';
      roundBox(ctx,91,photoY+imageHeight-68,ctx.measureText(label).width+36,44,22,'#1c182fe8');
      ctx.fillStyle='#fff';
      ctx.fillText(label,109,photoY+imageHeight-58);
    }
  } else if(!showRoute) {
    const centerY=photoY+photoHeight/2;
    const glow=ctx.createRadialGradient(540,centerY,40,540,centerY,photoHeight/2);
    glow.addColorStop(0,highlight+'80');
    glow.addColorStop(1,'#ffffff00');
    roundBox(ctx,70,photoY,940,photoHeight,43,glow);
    ctx.strokeStyle='#ffffff38';
    ctx.lineWidth=3;
    for(const [radius,rotation] of [[152,-.35],[196,.2],[258,-.2]]) {
      ctx.beginPath();
      ctx.ellipse(540,centerY,radius,radius*.7,rotation,0,Math.PI*2);
      ctx.stroke();
    }
    if(logo) drawCover(ctx,logo,455,centerY-85,170,170);
    else {
      ctx.font='800 61px Bricolage,system-ui,sans-serif';
      ctx.fillStyle=highlight;
      ctx.fillText('woof.',465,centerY-30);
    }
  }

  if(showRoute) {
    const mapOffset=image?imageHeight+18:0;
    const mapped=await drawStoryRoute(ctx,route,70,photoY+mapOffset,940,photoHeight-mapOffset,highlight,
      loadMapTile??createStoryTileLoader(),report.simulated,hideEdges&&report.trimmedRoute?.hidden>0);
    onMapRendered?.(mapped);
  }
  ctx.fillStyle='#fff';
  ctx.font='800 92px Bricolage,system-ui,sans-serif';
  ctx.fillText(report.title,70,bodyY,940);
  const [[heroLabel,heroValue],...details]=report.metrics;
  const metricY=bodyY+104;
  roundBox(ctx,70,metricY,940,151,35,highlight);
  ctx.fillStyle='#191732';
  ctx.font='800 84px Bricolage,system-ui,sans-serif';
  ctx.fillText(heroValue,101,metricY+30,553);
  ctx.font='800 35px "DM Sans",system-ui,sans-serif';
  ctx.textAlign='right';
  ctx.fillText(heroLabel,972,metricY+56,322);
  ctx.textAlign='left';
  for(const [index,[label,value]] of details.entries()) {
    const x=70+(index%2)*480, y=metricY+167+Math.floor(index/2)*83;
    ctx.fillStyle='#fff';
    ctx.font=(fewMetrics?'800 57px':'800 41px')+' Bricolage,system-ui,sans-serif';
    ctx.fillText(value,x,y,432);
    ctx.fillStyle='#f8f2ff';
    ctx.font='670 27px "DM Sans",system-ui,sans-serif';
    ctx.fillText(label,x,y+(fewMetrics?60:44),432);
  }
  ctx.fillStyle='#fff';
  ctx.font='750 29px "DM Sans",system-ui,sans-serif';
  ctx.fillText('Balades avec ton chien',70,footer);
  return cardFile(canvas,report.filename.replace('.png','-'+format+'.png'));
}
