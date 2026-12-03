import {canShareData,cardFile,makeCard} from './share-walk.js?v=40';

export async function storyPhoto(file) {
  if(!file?.size) return '';
  if(file.size>20_000_000) throw new Error('Choisis une photo de moins de 20 Mo.');
  const url=URL.createObjectURL(file);
  try {
    const image=new Image();
    image.src=url;
    await image.decode();
    const {canvas,ctx}=makeCard(320,216);
    crop(ctx,image,0,0,320,216);
    for(const quality of [.7,.52,.34,.22]) {
      const jpeg=canvas.toDataURL('image/jpeg',quality);
      if(jpeg.length<=29_000) return jpeg;
    }
    throw new Error('Choisis une photo plus légère.');
  } finally {URL.revokeObjectURL(url);}
}

function crop(ctx,image,x,y,width,height) {
  const scale=Math.max(width/image.naturalWidth,height/image.naturalHeight);
  const w=image.naturalWidth*scale, h=image.naturalHeight*scale;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x,y,width,height,28);
  ctx.clip();
  ctx.drawImage(image,x+(width-w)/2,y+(height-h)/2,w,h);
  ctx.restore();
}

function textLines(ctx,text,x,y,width,lineHeight,limit) {
  const result=[];
  let line='';
  for(const word of text.split(/\s+/)) {
    const next=line?line+' '+word:word;
    if(ctx.measureText(next).width<=width) {line=next;continue;}
    if(line) result.push(line);
    line=word;
    while(ctx.measureText(line).width>width&&line.length>1) {
      let end=line.length-1;
      while(end>1&&ctx.measureText(line.slice(0,end)).width>width) end--;
      result.push(line.slice(0,end));
      line=line.slice(end);
    }
  }
  if(line) result.push(line);
  result.slice(0,limit).forEach((value,i)=>ctx.fillText(value+(i===limit-1&&result.length>limit?'…':''),x,y+i*lineHeight,width));
}

function stamp(ctx,x,y,radius,fill) {
  const circles=[[-.62,-.37,.23],[-.24,-.68,.22],[.23,-.68,.22],[.61,-.37,.23],[0,.24,.53]];
  ctx.fillStyle=fill;
  for(const [dx,dy,size] of circles) {
    ctx.beginPath();
    ctx.ellipse(x+dx*radius,y+dy*radius,radius*size,radius*size*(dy>0?.83:1.04),0,0,2*Math.PI);
    ctx.fill();
  }
}

export async function makeExperienceStory(title,entries) {
  const {canvas,ctx}=makeCard(1080,1920);
  ctx.fillStyle='#0c2e34';
  ctx.fillRect(0,0,1080,1920);
  ctx.strokeStyle='#42766b';
  ctx.lineWidth=3;
  for(let i=0;i<6;i++) {
    ctx.beginPath();
    ctx.ellipse(850,85,160+i*80,65+i*30,-.3,0,2*Math.PI);
    ctx.stroke();
  }
  ctx.fillStyle='#ffc47d';
  ctx.font='800 44px system-ui';
  ctx.fillText('WOOF',76,161);
  ctx.fillStyle='#fff4dd';
  ctx.font='800 76px system-ui';
  textLines(ctx,title,76,281,915,85,3);
  for(const [index,entry] of entries.entries()) {
    const y=520+index*555;
    const height=entries.length===1?1010:510;
    const pictureHeight=height-230;
    ctx.fillStyle=index?'#d7e9be':'#ffdfae';
    ctx.beginPath();
    ctx.roundRect(76,y,928,height,37);
    ctx.fill();
    let image;
    if(entry.photo) {
      image=new Image();image.src=entry.photo;
      try {await image.decode();} catch {image=undefined;}
    }
    if(image) crop(ctx,image,107,y+30,866,pictureHeight);
    else {
      ctx.fillStyle=index?'#b9d8b8':'#f3bf80';
      ctx.beginPath();ctx.roundRect(107,y+30,866,pictureHeight,29);ctx.fill();
      stamp(ctx,540,y+30+pictureHeight/2,pictureHeight*.41,'#164f48');
    }
    ctx.fillStyle='#103b36';
    ctx.font='800 48px system-ui';
    ctx.fillText(entry.name,112,y+pictureHeight+95,855);
    ctx.font='600 35px system-ui';
    textLines(ctx,entry.note,112,y+pictureHeight+155,855,39,2);
  }
  ctx.fillStyle='#aed6c6';
  ctx.font='650 32px system-ui';
  ctx.fillText('Les balades qu’on garde en mémoire.',76,1795);
  return cardFile(canvas,'woof-souvenir.png');
}

export async function showExperienceStory(modal,title,entries,isCurrent=()=>true) {
  const file=await makeExperienceStory(title,entries);
  if(!isCurrent()) return;
  modal('Ton souvenir WOOF','<img class="experience-story" data-experience-preview alt="Aperçu de la story WOOF">'+
    '<div class="actions"><button class="button primary" type="button" data-experience-share>Partager la story</button><a class="button outline" data-experience-download>Télécharger l’image</a></div>');
  const dialog=document.querySelector('#dialog');
  const url=URL.createObjectURL(file);
  dialog.addEventListener('close',()=>URL.revokeObjectURL(url),{once:true});
  dialog.querySelector('[data-experience-preview]').src=url;
  const download=dialog.querySelector('[data-experience-download]');
  download.href=url;
  download.download=file.name;
  const share=dialog.querySelector('[data-experience-share]');
  const data={title,files:[file]};
  share.hidden=!canShareData(data);
  share.addEventListener('click',()=>navigator.share(data).catch(error=>{if(error.name!=='AbortError') download.focus();}));
}
