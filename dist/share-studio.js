import {canShareData,renderReport} from './share-walk.js?v=63';
import {PHOTO_ACCEPT,createPhotoUrls,preparePhoto} from './photo-store.js?v=48';
import {recordPilotMeasure} from './pilot.js?v=48';

export function reportOptions(report,styles,escape,walkPhotos=false) {
  const hasRoute=report.route?.length>0;
  return '<div class="story-studio"><div class="story-preview"><img class="share-card-image" alt="Aperçu de la story WOOF" hidden></div>'+
    '<div class="story-controls">'+(styles.length?'<label>Fond de la story<select data-report-style>'+styles.map(style=>
    '<option value="'+style.id+'">'+escape(style.label)+'</option>').join('')+'</select></label>':'')+
    '<div class="story-media"><label class="walk-screen-preference"><input type="checkbox" data-story-photo><span>Ajouter une photo</span></label>'+
    (report.scope==='walk'?'<label class="walk-screen-preference"><input type="checkbox" data-story-trace'+
    (hasRoute?'':' disabled')+'><span>Ajouter le parcours</span></label>':'')+
    (report.scope==='walk'&&!hasRoute?'<p class="muted">Aucun parcours enregistré sur cette balade.</p>':'')+'</div>'+
    '<section class="story-cover" data-story-photo-controls hidden>'+
    (walkPhotos?'<div class="story-walk-photos" data-walk-photos hidden><div class="story-photo-list" role="group" aria-label="Photos de cette balade"></div></div>':'')+
    '<input type="file" data-report-photo accept="'+PHOTO_ACCEPT+'" hidden>'+
    '<button type="button" class="button outline" data-add-cover>Choisir une photo</button></section>'+
    '<div class="story-actions"><a class="button outline" data-download-card download hidden>Enregistrer dans ma galerie</a>'+
    '<button class="button primary" type="button" data-share-card disabled>Partager</button></div>'+
    '<p class="muted" data-share-status role="status">Préparation de l’image…</p></div></div>';
}

export function mountShareStudio(dialog,report,styles,{loadPhotos,initialPhoto,onShared}={}) {
  const panel=dialog.querySelector('.story-studio');
  const get=selector=>panel.querySelector(selector);
  const status=get('[data-share-status]'), preview=get('.share-card-image');
  const download=get('[data-download-card]'), share=get('[data-share-card]');
  const style=get('[data-report-style]'), picker=get('[data-report-photo]');
  const add=get('[data-add-cover]'), photos=get('[data-walk-photos]');
  const includePhoto=get('[data-story-photo]'), includeRoute=get('[data-story-trace]');
  const photoControls=get('[data-story-photo-controls]');
  const thumbs=new Map(), urls=createPhotoUrls();
  let cover=initialPhoto?.blob,selected=initialPhoto?.id;
  let revision=0,photoRevision=0,url,file;
  const isOpen=()=>panel.isConnected&&dialog.open;
  includePhoto.checked=Boolean(initialPhoto);
  photoControls.hidden=!includePhoto.checked;

  async function updateImage() {
    const request=++revision;
    share.disabled=true;
    download.hidden=true;
    status.textContent='Préparation de l’image…';
    try {
      const rendered=await renderReport(report,styles.find(item=>item.id===style?.value)??styles[0],{
        cover:includePhoto.checked&&cover?cover:null,includeRoute:includeRoute?.checked===true,
      });
      if(request!==revision||!isOpen()) return;
      if(url) URL.revokeObjectURL(url);
      file=rendered;
      url=URL.createObjectURL(file);
      preview.src=download.href=url;
      preview.hidden=download.hidden=false;
      download.download=file.name;
      share.disabled=false;
      status.textContent=includePhoto.checked&&!cover?'Choisis une photo pour l’ajouter.':'';
    } catch(error) {
      if(request===revision&&isOpen()) status.textContent=error.message;
    }
  }
  function selectPhoto(id,blob) {
    selected=id;
    cover=blob;
    for(const [key,button] of thumbs) button.setAttribute('aria-pressed',String(key===selected));
    return updateImage();
  }
  async function loadWalkPhotos() {
    const items=await loadPhotos().catch(()=>[]);
    if(!isOpen()) return;
    const list=photos.querySelector('.story-photo-list');
    for(const [index,item] of items.entries()) {
      const button=document.createElement('button');
      button.type='button';
      button.className='story-photo-choice';
      button.setAttribute('aria-label','Photo '+(index+1)+' de cette balade');
      button.setAttribute('aria-pressed',String(item.id===selected));
      const thumbnail=new Image();
      thumbnail.alt='';
      thumbnail.loading='lazy';
      thumbnail.src=urls.url(item);
      button.append(thumbnail);
      thumbs.set(item.id,button);
      button.addEventListener('click',()=>selectPhoto(item.id,item.blob));
      list.append(button);
    }
    photos.hidden=!items.length;
    if(items.length&&!cover&&!photoRevision) {
      selected=items[0].id;
      cover=items[0].blob;
      thumbs.get(selected).setAttribute('aria-pressed','true');
      if(includePhoto.checked) await updateImage();
    }
  }
  dialog.addEventListener('close',()=>{
    revision++;
    photoRevision++;
    if(url) URL.revokeObjectURL(url);
    urls.clear();
  },{once:true});
  includePhoto.addEventListener('change',()=>{
    photoControls.hidden=!includePhoto.checked;
    updateImage();
  });
  includeRoute?.addEventListener('change',updateImage);
  style?.addEventListener('change',updateImage);
  add.addEventListener('click',()=>picker.click());
  picker.addEventListener('change',async()=>{
    const photo=picker.files[0];
    picker.value='';
    if(!photo) return;
    const request=++photoRevision;
    try {
      const result=await preparePhoto(photo);
      if(request===photoRevision&&isOpen()) await selectPhoto('device',result.blob);
    } catch(error) {
      if(request===photoRevision&&isOpen()) status.textContent=error.message;
    }
  });
  share.addEventListener('click',async()=>{
    if(!file) return;
    const data={files:[file]};
    if(!canShareData(data)) {
      status.textContent='Le partage direct n’est pas disponible dans ce navigateur. Enregistre l’image, puis ouvre ton application.';
      return;
    }
    try {
      await navigator.share(data);
      recordPilotMeasure('shareSheetsCompleted');
      onShared?.();
    }
    catch(error) {
      if(error.name!=='AbortError') status.textContent='Le partage n’a pas abouti. Tu peux enregistrer l’image.';
    }
  });
  return Promise.all([updateImage(),loadPhotos&&photos?loadWalkPhotos():undefined]);
}
