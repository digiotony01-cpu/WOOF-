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
  return report('Ma balade',metrics,simulated,'woof-ma-balade.png','walk');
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
    metrics.push(['Points d’aventure',number.format(rewards.points)],['Écussons',number.format(rewards.unlocked.length)]);
    if(rewards.earnedTrophies) metrics.push(['Trophées',number.format(rewards.earnedTrophies.length)]);
  }
  return report('Mon aventure',metrics,simulated,'woof-mon-aventure.png','progress');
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

export async function renderReport(report,style) {
  const {canvas,ctx}=makeCard(1080,Math.max(800,445+Math.ceil(report.metrics.length/2)*190));
  const background=ctx.createLinearGradient(0,0,1080,canvas.height);
  const [shade,light,highlight]=style?.colors??['#1b2b70','#365ce4','#ffd197'];
  background.addColorStop(0,shade);
  background.addColorStop(1,light);
  ctx.fillStyle=background;
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.strokeStyle='#c3d2ff55';
  ctx.lineWidth=2;
  for(const offset of [0,27,54]) {
    ctx.beginPath();
    ctx.ellipse(1110,174,320+offset,225+offset,-.58,0,2*Math.PI);
    ctx.stroke();
  }
  const logo=new Image();
  logo.src='woof-192.png?v=22';
  try {
    await logo.decode();
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(68,60,76,76,19);
    ctx.clip();
    ctx.drawImage(logo,68,60,76,76);
    ctx.restore();
  } catch {}
  ctx.textBaseline='top';
  ctx.fillStyle='#fff4de';
  ctx.font='bold 54px system-ui,sans-serif';
  ctx.fillText('woof.',163,69);
  ctx.font='bold 104px system-ui,sans-serif';
  ctx.fillText(report.title,65,194,950);
  ctx.fillStyle=highlight;
  ctx.font='600 25px system-ui,sans-serif';
  ctx.fillText(report.simulated?'DÉMONSTRATION':report.scope==='progress'?'DEPUIS LA PREMIÈRE BALADE':'BALADE ENREGISTRÉE',73,333);
  for(const [index,[label,value]] of report.metrics.entries()) {
    const x=70+(index%2)*480, y=405+Math.floor(index/2)*190;
    ctx.fillStyle='#fcf5e8';
    ctx.beginPath();
    ctx.roundRect(x,y,460,164,22);
    ctx.fill();
    ctx.fillStyle='#273a85';
    ctx.font='600 27px system-ui,sans-serif';
    ctx.fillText(label,x+27,y+22,406);
    ctx.fillStyle='#162149';
    ctx.font='bold 66px system-ui,sans-serif';
    ctx.fillText(value,x+26,y+66,407);
  }
  return cardFile(canvas,report.filename);
}
