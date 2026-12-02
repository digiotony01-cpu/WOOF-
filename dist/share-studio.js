import {publicWoofBase} from './native-location.js?v=33';
import {canShareData,renderReport,storyFormats} from './share-walk.js?v=33';
import {PHOTO_ACCEPT,preparePhoto} from './photo-store.js?v=33';
import {recordPilotMeasure} from './pilot.js?v=33';

export function reportOptions(report,styles,escape) {
  return '<div class="story-studio"><div class="story-preview"><img class="share-card-image" alt="Aperçu de la carte WOOF" hidden></div>'+
    '<div class="story-controls"><div role="group" class="story-formats" aria-label="Format de partage">'+
    Object.entries(storyFormats).map(([id,{label}])=>'<button type="button" class="chip" data-report-format="'+id+
      '" aria-pressed="'+(id==='story')+'">'+label+'</button>').join('')+'</div>'+
    (styles.length>1?'<label>Couleurs<select data-report-style>'+styles.map(style=>
      '<option value="'+style.id+'">'+escape(style.label)+'</option>').join('')+'</select></label>':'')+
    '<input type="file" data-report-photo accept="'+PHOTO_ACCEPT+'" hidden>'+
    '<div class="actions story-cover-actions"><button type="button" class="button outline" data-add-cover>Ajouter ma photo</button>'+
    '<button type="button" class="button outline" data-remove-cover hidden>Retirer la photo</button></div>'+
    '<div class="story-actions"><button class="button primary" type="button" data-share-card hidden>Partager sur mon téléphone</button>'+
    '<a class="button outline" data-download-card download hidden>Enregistrer l’image</a>'+
    '<button class="button outline" type="button" data-copy-woof>'+(report.publicUrl?'Copier le lien du parcours':'Copier le lien WOOF')+'</button></div>'+
    '<details class="story-help"><summary>Publier sur Instagram</summary><p>Choisis Instagram dans le menu de partage si ton téléphone le propose. Tu peux aussi enregistrer l’image puis ouvrir Instagram et l’ajouter depuis tes photos.</p>'+
    '<p>Pour que le lien soit cliquable, colle le lien WOOF dans un sticker Lien de la story.</p></details>'+
    '<details class="story-help"><summary>Partager en texte</summary><label>Résumé<textarea class="walk-share-preview" readonly rows="4">'+
    escape(report.text)+'</textarea></label><button class="button outline" type="button" data-copy-summary>Copier le texte</button></details>'+
    '<p class="muted" data-share-status role="status">Préparation de l’image…</p></div></div>';
}

export function mountShareStudio(dialog,report,styles) {
  const panel=dialog.querySelector('.story-studio');
  const get=selector=>panel.querySelector(selector);
  const status=get('[data-share-status]'), preview=get('img');
  const download=get('[data-download-card]'), share=get('[data-share-card]');
  const formats=Array.from(panel.querySelectorAll('[data-report-format]'));
  const style=get('[data-report-style]'), photo=get('[data-report-photo]');
  const add=get('[data-add-cover]'), remove=get('[data-remove-cover]');
  let url, data, cover, format='story', revision=0, photoRevision=0;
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
    try {
      const file=await renderReport(report,styles.find(item=>item.id===style?.value)??styles[0],{format,cover});
      if(request!==revision||!panel.isConnected||!dialog.open) return;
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
      if(request===revision&&panel.isConnected) status.textContent=error.message;
    }
  }
  dialog.addEventListener('close',()=>{revision++;photoRevision++;releaseImage();},{once:true});
  for(const button of formats) button.addEventListener('click',()=>{
    format=button.dataset.reportFormat;
    for(const choice of formats) choice.setAttribute('aria-pressed',String(choice===button));
    updateImage();
  });
  style?.addEventListener('change',updateImage);
  add.addEventListener('click',()=>photo.click());
  remove.addEventListener('click',()=>{
    photoRevision++;
    cover=undefined;
    add.textContent='Ajouter ma photo';
    remove.hidden=true;
    updateImage();
  });
  photo.addEventListener('change',async()=>{
    const file=photo.files[0];
    photo.value='';
    if(!file) return;
    const request=++photoRevision;
    add.disabled=true;
    try {
      const result=await preparePhoto(file);
      if(request!==photoRevision||!panel.isConnected||!dialog.open) return;
      cover=result.blob;
      add.textContent='Changer ma photo';
      remove.hidden=false;
      updateImage();
    } catch(error) {
      if(request===photoRevision&&panel.isConnected) status.textContent=error.message;
    } finally {add.disabled=false;}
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
  return updateImage();
}
