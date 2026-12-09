import {publicWoofBase} from './native-location.js?v=48';
import {canShareData,renderReport,storyFormats} from './share-walk.js?v=62';
import {PHOTO_ACCEPT,createPhotoUrls,preparePhoto} from './photo-store.js?v=48';
import {recordPilotMeasure} from './pilot.js?v=48';

export function reportOptions(report,styles,escape,walkPhotos=false) {
  return '<div class="story-studio"><div class="story-preview"><img class="share-card-image" alt="Aperçu de la carte WOOF" hidden></div>'+
    '<div class="story-controls"><div role="group" class="story-formats" aria-label="Format de partage">'+
    Object.entries(storyFormats).map(([id,{label}])=>'<button type="button" class="chip" data-report-format="'+id+
      '" aria-pressed="'+(id==='story')+'">'+label+'</button>').join('')+'</div>'+
    (styles.length>1?'<label>Couleurs<select data-report-style>'+styles.map(style=>
      '<option value="'+style.id+'">'+escape(style.label)+'</option>').join('')+'</select></label>':'')+
    (report.route?.length?'<label class="walk-screen-preference"><input type="checkbox" data-story-trace><span>Afficher le tracé</span></label>':'')+
    '<section class="story-cover"><h3>Photo de la story</h3>'+
    (walkPhotos?'<div class="story-walk-photos" data-walk-photos hidden><p>Photos de cette balade</p>'+
      '<div class="story-photo-list" role="group" aria-label="Photos de cette balade"></div></div>':'')+
    '<input type="file" data-report-photo accept="'+PHOTO_ACCEPT+'" hidden>'+
    '<div role="group" aria-label="Couverture" class="story-cover-actions">'+
    '<button type="button" class="chip" data-cover-mode="illustration" aria-pressed="true">Illustration</button>'+
    '<button type="button" class="chip" data-cover-mode="plain" aria-pressed="false">Sans photo</button>'+
    '<button type="button" class="chip" data-add-cover aria-pressed="false">Importer</button></div></section>'+
    '<div class="story-actions"><button class="button primary" type="button" data-share-card hidden>Partager sur mon téléphone</button>'+
    '<a class="button outline" data-download-card download hidden>Enregistrer l’image</a>'+
    '<button class="button outline" type="button" data-copy-woof>'+(report.publicUrl?'Copier le lien du parcours':'Copier le lien WOOF')+'</button></div>'+
    '<details class="story-help"><summary>Publier sur Instagram</summary><p>Choisis Instagram dans le menu de partage si ton téléphone le propose. Tu peux aussi enregistrer l’image puis ouvrir Instagram et l’ajouter depuis tes photos.</p>'+
    '<p>Pour que le lien soit cliquable, colle le lien WOOF dans un sticker Lien de la story.</p></details>'+
    '<details class="story-help"><summary>Partager en texte</summary><label>Résumé<textarea class="walk-share-preview" readonly rows="4">'+
    escape(report.text)+'</textarea></label><button class="button outline" type="button" data-copy-summary>Copier le texte</button></details>'+
    '<p class="muted" data-share-status role="status">Préparation de l’image…</p></div></div>';
}

export function mountShareStudio(dialog,report,styles,{loadPhotos,initialPhoto}={}) {
  const panel=dialog.querySelector('.story-studio');
  const get=selector=>panel.querySelector(selector);
  const status=get('[data-share-status]'), preview=get('.share-card-image');
  const download=get('[data-download-card]'), share=get('[data-share-card]');
  const formats=Array.from(panel.querySelectorAll('[data-report-format]'));
  const style=get('[data-report-style]'), photo=get('[data-report-photo]');
  const add=get('[data-add-cover]'), stock=get('[data-cover-mode="illustration"]');
  const plain=get('[data-cover-mode="plain"]'), photos=get('[data-walk-photos]');
  const thumbs=new Map(), photoUrls=createPhotoUrls();
  let url,data,cover=initialPhoto?.blob??(report.scope==='walk'?null:undefined),selected=initialPhoto?.id??(report.scope==='walk'?'plain':'illustration');
  let format='story',revision=0,photoRevision=0,importing=false;

  const isOpen=()=>panel.isConnected&&dialog.open;
  function showSelection() {
    stock.setAttribute('aria-pressed',String(selected==='illustration'));
    plain.setAttribute('aria-pressed',String(selected==='plain'));
    add.setAttribute('aria-pressed',String(selected==='import'));
    for(const [id,button] of thumbs) button.setAttribute('aria-pressed',String(id===selected));
  }
  function releaseImage() {
    if(url) URL.revokeObjectURL(url);
    url=data=undefined;
    preview.hidden=download.hidden=share.hidden=true;
    preview.removeAttribute('src');
    download.removeAttribute('href');
  }
  async function updateImage() {
    const request=++revision;
    releaseImage();
    status.textContent='Préparation de l’image…';
    if(importing) return;
    try {
      const file=await renderReport(report,styles.find(item=>item.id===style?.value)??styles[0],{format,cover,includeRoute:get('[data-story-trace]')?.checked===true});
      if(request!==revision||!isOpen()) return;
      url=URL.createObjectURL(file);
      preview.src=download.href=url;
      preview.hidden=download.hidden=false;
      download.download=file.name;
      data={files:[file]};
      share.hidden=!canShareData(data);
      download.classList.toggle('primary',share.hidden);
      download.classList.toggle('outline',!share.hidden);
      status.textContent=share.hidden?'Enregistre l’image pour l’ajouter à ton réseau.':'';
    } catch(error) {
      if(request===revision&&isOpen()) status.textContent=error.message;
    }
  }
  function selectCover(key,source) {
    photoRevision++;
    selected=key;
    cover=source;
    importing=false;
    add.disabled=false;
    showSelection();
    return updateImage();
  }
  async function loadWalkPhotos() {
    let items;
    try {items=await loadPhotos();} catch {items=[];}
    if(!isOpen()) return;
    const list=photos.querySelector('.story-photo-list');
    for(const [index,item] of items.entries()) {
      const button=document.createElement('button');
      button.type='button';
      button.className='story-photo-choice';
      button.setAttribute('aria-label','Photo '+(index+1)+' de cette balade');
      const thumbnail=new Image();
      thumbnail.alt='';
      thumbnail.loading='lazy';
      thumbnail.src=photoUrls.url(item);
      button.append(thumbnail);
      thumbs.set(item.id,button);
      button.addEventListener('click',()=>selectCover(item.id,item.blob));
      list.append(button);
    }
    photos.hidden=!items.length;
    if(!initialPhoto&&!photoRevision&&items.length) return selectCover(items[0].id,items[0].blob);
    showSelection();
    if(!initialPhoto&&!revision) return updateImage();
  }
  dialog.addEventListener('close',()=>{
    revision++;
    photoRevision++;
    releaseImage();
    photoUrls.clear();
  },{once:true});
  for(const button of formats) button.addEventListener('click',()=>{
    format=button.dataset.reportFormat;
    for(const choice of formats) choice.setAttribute('aria-pressed',String(choice===button));
    updateImage();
  });
  style?.addEventListener('change',updateImage);
  get('[data-story-trace]')?.addEventListener('change',updateImage);
  add.addEventListener('click',()=>photo.click());
  stock.addEventListener('click',()=>selectCover('illustration',undefined));
  plain.addEventListener('click',()=>selectCover('plain',null));
  photo.addEventListener('change',async()=>{
    const file=photo.files[0];
    photo.value='';
    if(!file) return;
    const request=++photoRevision;
    importing=true;
    add.disabled=true;
    updateImage();
    try {
      const result=await preparePhoto(file);
      if(request!==photoRevision||!isOpen()) return;
      await selectCover('import',result.blob);
    } catch(error) {
      if(request!==photoRevision||!isOpen()) return;
      importing=false;
      add.disabled=false;
      const fallback=updateImage();
      const fallbackRevision=revision;
      await fallback;
      if(fallbackRevision===revision&&isOpen()) status.textContent=error.message;
    }
  });
  share.addEventListener('click',async()=>{
    if(!data) return;
    try {await navigator.share(data);recordPilotMeasure('shareSheetsCompleted');}
    catch(error) {if(error.name!=='AbortError') status.textContent='Enregistre l’image pour l’ajouter à ton réseau.';}
  });
  get('[data-copy-woof]').addEventListener('click',async()=>{
    const link=report.publicUrl??new URL('/',publicWoofBase()).href;
    try {
      await navigator.clipboard.writeText(link);
      recordPilotMeasure('shareLinksCopied');
      status.textContent='Lien WOOF copié.';
    } catch {status.textContent=link;}
  });
  get('[data-copy-summary]').addEventListener('click',async()=>{
    try {
      await navigator.clipboard.writeText(report.text);
      status.textContent='Résumé copié.';
    } catch {
      const field=get('textarea');
      field.focus();
      field.select();
      status.textContent='Texte sélectionné pour être copié.';
    }
  });
  showSelection();
  if(loadPhotos&&photos) return initialPhoto?Promise.all([updateImage(),loadWalkPhotos()]):loadWalkPhotos();
  return updateImage();
}
