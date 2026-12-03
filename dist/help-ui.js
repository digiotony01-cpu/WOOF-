import {playCue,reveal} from './feedback.js?v=39';
import {canShareData,cardFile,makeCard} from './share-walk.js?v=39';

const draftKey = 'woof:missing-dog-draft:v1';
const draftFields = ['name', 'date', 'place', 'description'];
const dateFormat = new Intl.DateTimeFormat('fr-FR', {dateStyle: 'long'});

export function renderHelp() {
  return `
    <div class="help-hub" data-help>
      <section class="panel help-services" aria-labelledby="help-services-title">
        <div class="help-services-lead">
          <i data-icon="heart-handshake" aria-hidden="true"></i>
          <div>
            <h2 id="help-services-title">Un chien a disparu ?</h2>
            <p>Déclare sa disparition auprès du service de ton pays pour faciliter les retrouvailles.</p>
          </div>
        </div>
        <div class="help-services-grid">
          <div class="help-service">
            <h3>France · I-CAD</h3>
            <p>Munis-toi du numéro d’identification de ton chien. Déclare la perte via ton espace détenteur ou Filalapat.</p>
            <a class="button outline" href="https://www.i-cad.fr/articles/animal_perdu" target="_blank" rel="noopener noreferrer">Démarches I-CAD <span class="help-link-hint">(nouvel onglet)</span></a>
          </div>
          <div class="help-service">
            <h3>Suisse · STMZ</h3>
            <p>Crée un avis auprès du Centre suisse d’appels pour animaux.</p>
            <a class="button outline" href="https://www.stmz.ch/fr/rediger-avis-de-disparition" target="_blank" rel="noopener noreferrer">Créer un avis STMZ <span class="help-link-hint">(nouvel onglet)</span></a>
          </div>
        </div>
      </section>

      <section class="panel help-directory" aria-labelledby="help-directory-title">
        <h2 id="help-directory-title">Trouver un lieu d’aide</h2>
        <p class="muted">Consulte les refuges, les fourrières et les vétérinaires autour de la ville choisie.</p>
        <div class="actions"><button class="button outline" type="button" data-action="directory-refuges">
          <i data-icon="map-pin" aria-hidden="true"></i> Ouvrir les lieux utiles
        </button></div>
      </section>

      <section class="panel help-directory" aria-labelledby="help-volunteer-title">
        <h2 id="help-volunteer-title">Aider un refuge</h2>
        <p>Les refuges indiquent sur leur site comment devenir bénévole. Si tu veux promener un chien du refuge, demande d’abord quelles sorties sont encadrées et comment y participer.</p>
        <div class="actions"><button type="button" class="button outline" data-action="directory-refuges">
          <i data-icon="heart-handshake" aria-hidden="true"></i> Trouver un refuge
        </button><button type="button" class="button primary" data-action="refuge-programs">Voir les programmes de promenade</button></div>
      </section>

      <section class="panel help-editor" aria-labelledby="help-editor-title">
        <div class="help-editor-heading">
          <h2 id="help-editor-title">Créer une affiche de disparition</h2>
          <p>Prépare une affiche à partager avec tes proches ou auprès d’un réseau comme <a href="https://www.petalert.fr/fr" target="_blank" rel="noopener noreferrer">Pet Alert France</a>.</p>
        </div>
        <form data-help-form aria-describedby="help-privacy">
          <div class="help-fields">
            <label>Prénom du chien
              <input name="name" required maxlength="80" autocomplete="off">
            </label>
            <label>Date de disparition
              <input name="date" type="date" required>
            </label>
            <label class="help-field-wide">Commune ou secteur
              <input name="place" required maxlength="120" autocomplete="off" placeholder="Ex. Lyon 6e, près du parc">
            </label>
            <label class="help-field-wide">Description et signes distinctifs
              <textarea name="description" required maxlength="600" rows="4" placeholder="Ex. Petit chien fauve, collier bleu, timide."></textarea>
            </label>
            <label class="help-field-wide">Contact à partager (facultatif)
              <input name="contact" maxlength="120" autocomplete="off" placeholder="Téléphone, e-mail ou profil public" aria-describedby="help-contact">
            </label>
            <label class="help-field-wide">Photo du chien (facultative)
              <input name="photo" type="file" accept="image/*">
            </label>
          </div>
          <p id="help-contact" class="help-note">Le contact saisi figure dans l’aperçu. Choisis uniquement des coordonnées que tu souhaites diffuser.</p>
          <p id="help-privacy" class="help-note">Le brouillon conserve les quatre premiers champs dans ce navigateur. Le partage se fait uniquement à ton initiative. Évite d’indiquer ton adresse privée ou le numéro de puce.</p>
          <div class="help-form-actions">
            <button type="submit" class="button primary">Voir l’aperçu</button>
            <button type="button" class="button outline" data-help-save>Enregistrer le brouillon</button>
            <button type="button" class="button help-text-button" data-help-erase hidden>Effacer le brouillon</button>
          </div>
          <div class="help-erase" data-help-confirm hidden>
            <p>Effacer les informations de cette fiche sur cet appareil ?</p>
            <div class="help-form-actions">
              <button type="button" class="button outline" data-help-cancel>Annuler</button>
              <button type="button" class="button help-danger" data-help-remove>Effacer la fiche</button>
            </div>
          </div>
        </form>
        <p data-help-status class="help-status" role="status" aria-live="polite"></p>
      </section>

      <section class="panel help-preview" data-help-preview hidden aria-labelledby="help-preview-title">
        <h2 id="help-preview-title" tabindex="-1">Aperçu de l’affiche</h2>
        <div class="story-formats help-form-actions" role="group" aria-label="Format de l’affiche">
          <button class="chip" type="button" data-poster-format="poster" aria-pressed="true">Affiche</button>
          <button class="chip" type="button" data-poster-format="story" aria-pressed="false">Story</button>
        </div>
        <img class="help-poster share-card-image" data-help-image alt="Affiche de disparition avec le texte affiché ci-dessous" hidden>
        <p class="help-preview-text" data-help-message></p>
        <div class="help-form-actions">
          <button type="button" class="button primary" data-help-share hidden>Partager l’affiche</button>
          <a class="button outline" data-help-download download="woof-chien-perdu.png" hidden>Télécharger l’affiche</a>
          <button type="button" class="button outline" data-help-copy>Copier le texte</button>
        </div>
        <p data-help-preview-status class="help-status" role="status" aria-live="polite"></p>
        <label data-help-manual hidden>Texte à copier manuellement
          <textarea data-help-copy-text rows="5" readonly></textarea>
        </label>
      </section>
    </div>`;
}

function draftData(form) {
  return Object.fromEntries(draftFields.map(field => [field, form.elements.namedItem(field).value.trim()]));
}

function readDraft(form) {
  try {
    const draft = JSON.parse(localStorage.getItem(draftKey));
    if (!draft || typeof draft !== 'object') return false;
    for (const field of draftFields) {
      const input = form.elements.namedItem(field);
      if (typeof draft[field] === 'string') input.value = draft[field].slice(0, input.maxLength > 0 ? input.maxLength : 10);
    }
    return draftFields.some(field => form.elements.namedItem(field).value);
  } catch {
    return false;
  }
}

function localDateString(date) {
  const [year, month, day] = [date.getFullYear(), date.getMonth() + 1, date.getDate()];
  return [year, String(month).padStart(2, '0'), String(day).padStart(2, '0')].join('-');
}

function composeMessage({name, date, place, description, contact}) {
  const when = dateFormat.format(new Date(date + 'T12:00:00'));
  const lines = ['Chien perdu · ' + name, 'Disparu le ' + when + ' à ' + place + '.', '', description.replace(/\s+/g,' ')];
  if (contact) lines.push('', 'Contact · ' + contact);
  return lines.join('\n');
}

function lines(ctx,text,width) {
  return text.split('\n').flatMap(paragraph=>{
    const result=[];
    let line='';
    for (const word of paragraph.split(/\s+/)) {
      const next=[line,word].filter(Boolean).join(' ');
      if(ctx.measureText(next).width<=width) {line=next;continue;}
      if(line) result.push(line);
      line='';
      for(const char of word) {
        if(ctx.measureText(line+char).width>width) {result.push(line);line='';}
        line+=char;
      }
    }
    result.push(line);
    return result;
  });
}

export async function renderPoster(message,photo,format='poster') {
  let image,photoUnavailable=false;
  if(photo?.size) {
    const url=URL.createObjectURL(photo);
    try {image=new Image();image.src=url;await image.decode();}
    catch {image=undefined;photoUnavailable=true;}
    finally {URL.revokeObjectURL(url);}
  }
  const story=format==='story';
  const {canvas,ctx}=makeCard(1080,story?1920:1);
  const top=story?205:0, photoTop=top+188, photoHeight=story?410:505;
  const start=top+(image?photoHeight+255:232);
  let fontSize=story?37:34, text;
  do {
    ctx.font=fontSize+'px system-ui,sans-serif';
    text=lines(ctx,message,906);
    if(!story||start+(text.length-1)*(fontSize+11)<=1664) break;
    fontSize-=2;
  } while(fontSize>=31);
  if(story&&fontSize<31) throw new Error('Ce texte est trop long pour une story. Raccourcis-le ou choisis Affiche.');
  const spacing=fontSize+11;
  if(!story) canvas.height=start+text.length*spacing+56;
  ctx.fillStyle='#fff8ef';
  ctx.fillRect(0,0,1080,canvas.height);
  ctx.fillStyle='#3c2b6f';
  ctx.fillRect(0,0,1080,top+166);
  ctx.fillStyle='#ffe0b1';
  ctx.font='800 67px system-ui,sans-serif';
  ctx.fillText('CHIEN PERDU',80,top+111,785);
  ctx.font='bold 34px system-ui,sans-serif';
  ctx.fillText('woof.',898,top+111,112);
  if(image) {
    const scale=Math.min(920/image.naturalWidth,photoHeight/image.naturalHeight);
    const width=image.naturalWidth*scale,height=image.naturalHeight*scale;
    ctx.fillStyle='#eee8fb';
    ctx.fillRect(80,photoTop,920,photoHeight);
    ctx.drawImage(image,Math.round((1080-width)/2),Math.round(photoTop+(photoHeight-height)/2),width,height);
  }
  ctx.fillStyle='#271e44';
  ctx.font=fontSize+'px system-ui,sans-serif';
  for(const [index,line] of text.entries()) ctx.fillText(line,84,start+index*spacing,906);
  return {file:await cardFile(canvas,story?'woof-chien-perdu-story.png':'woof-chien-perdu.png'),photoUnavailable};
}

export function bindHelp(container) {
  const hub = container.querySelector('[data-help]');
  if (!hub) return;
  const find = selector => hub.querySelector(selector);
  const form = find('[data-help-form]');
  const status = find('[data-help-status]');
  const preview = find('[data-help-preview]');
  const previewStatus = find('[data-help-preview-status]');
  const share = find('[data-help-share]');
  const download = find('[data-help-download]');
  const poster = find('[data-help-image]');
  const formats=Array.from(preview.querySelectorAll('[data-poster-format]'));
  const erase = find('[data-help-erase]');
  const confirmErase = find('[data-help-confirm]');
  const manual = find('[data-help-manual]');
  const copyText = find('[data-help-copy-text]');
  const contact = form.elements.namedItem('contact');
  form.elements.namedItem('date').max = localDateString(new Date());

  let message = '', posterUrl, shareData, revision=0, format='poster';
  let saved = readDraft(form);
  if (saved) status.textContent = 'Brouillon restauré depuis ce navigateur.';
  erase.hidden = !saved;

  const clearPreview = () => {
    revision++;
    shareData=undefined;
    share.hidden=download.hidden=poster.hidden=true;
    poster.removeAttribute('src');
    download.removeAttribute('href');
    if(posterUrl) URL.revokeObjectURL(posterUrl);
    posterUrl=undefined;
    message = '';
    preview.hidden = true;
    previewStatus.textContent = '';
    manual.hidden = true;
  };
  form.addEventListener('input', event => {
    event.target.setCustomValidity?.('');
    clearPreview();
    confirmErase.hidden = true;
    status.textContent = '';
    erase.hidden = !saved && !draftFields.some(field => form.elements.namedItem(field).value.trim()) && !contact.value.trim();
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const data = draftData(form);
    for (const field of draftFields) {
      if (data[field]) continue;
      form.elements.namedItem(field).setCustomValidity('Complète ce champ pour préparer le message.');
      form.elements.namedItem(field).reportValidity();
      return;
    }
    clearPreview();
    message=composeMessage({...data,contact:contact.value.trim()});
    find('[data-help-message]').textContent=message;
    preview.hidden=false;
    reveal(preview,{distance:3});
    find('#help-preview-title').focus();
    await updatePoster();
  });
  async function updatePoster() {
    const request=++revision;
    if(posterUrl) URL.revokeObjectURL(posterUrl);
    posterUrl=shareData=undefined;
    share.hidden=download.hidden=poster.hidden=true;
    const textData={text:message};
    previewStatus.textContent='Préparation de l’image…';
    try {
      const {file,photoUnavailable}=await renderPoster(message,form.elements.namedItem('photo').files[0],format);
      if(request!==revision||!preview.isConnected) return;
      posterUrl=URL.createObjectURL(file);
      poster.src=download.href=posterUrl;
      download.download=file.name;
      poster.hidden=download.hidden=false;
      const imageData={files:[file]};
      shareData=canShareData(imageData)?imageData:canShareData(textData)?textData:undefined;
      share.textContent=shareData?.files?'Partager l’image':'Partager le texte';
      share.hidden=!shareData;
      previewStatus.textContent=photoUnavailable?'La photo n’a pas pu être ouverte. Choisis une autre image.':'';
    } catch(error) {
      if(request!==revision) return;
      shareData=canShareData(textData)?textData:undefined;
      share.textContent='Partager le texte';
      share.hidden=!shareData;
      previewStatus.textContent=error.message||'L’image est indisponible. Le texte reste prêt à partager.';
    }
  }
  for(const button of formats) button.addEventListener('click',()=>{
    format=button.dataset.posterFormat;
    for(const choice of formats) choice.setAttribute('aria-pressed',String(choice===button));
    if(message) updatePoster();
  });
  find('[data-help-save]').addEventListener('click', () => {
    const data = draftData(form);
    if (!draftFields.some(field => data[field])) {
      status.textContent = 'Ajoute une information pour enregistrer le brouillon.';
      return;
    }
    try {
      localStorage.setItem(draftKey, JSON.stringify(data));
      saved = true;
      erase.hidden = false;
      status.textContent = 'Brouillon enregistré dans ce navigateur.';
      playCue('select');
    } catch {
      status.textContent = 'Le navigateur bloque l’enregistrement. Tu peux préparer et copier le message.';
    }
  });
  erase.addEventListener('click', () => {
    confirmErase.hidden = false;
    find('[data-help-cancel]').focus();
  });
  find('[data-help-cancel]').addEventListener('click', () => {
    confirmErase.hidden = true;
    erase.focus();
  });
  find('[data-help-remove]').addEventListener('click', () => {
    try {
      if (saved) localStorage.removeItem(draftKey);
    } catch {
      status.textContent = 'Le navigateur empêche l’effacement du brouillon.';
      return;
    }
    form.reset();
    for (const field of draftFields) form.elements.namedItem(field).setCustomValidity('');
    saved = false;
    clearPreview();
    erase.hidden = true;
    confirmErase.hidden = true;
    status.textContent = 'Fiche effacée.';
    form.elements.namedItem('name').focus();
  });
  find('[data-help-copy]').addEventListener('click', async () => {
    if (!message) return;
    try {
      await navigator.clipboard.writeText(message);
      previewStatus.textContent = 'Message copié.';
      playCue('select');
    } catch {
      manual.hidden = false;
      copyText.value = message;
      copyText.focus();
      copyText.select();
      previewStatus.textContent = 'Le texte est prêt pour une copie manuelle.';
    }
  });
  share.addEventListener('click', async () => {
    if (!shareData) return;
    try {
      await navigator.share(shareData);
    } catch (error) {
      if (error.name !== 'AbortError') previewStatus.textContent = 'Tu peux télécharger l’affiche ou copier le texte pour l’envoyer.';
    }
  });
  return clearPreview;
}
