import {playCue,reveal} from './feedback.js?v=11.1';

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

      <section class="panel help-editor" aria-labelledby="help-editor-title">
        <div class="help-editor-heading">
          <h2 id="help-editor-title">Préparer une fiche de recherche</h2>
          <p>Crée un message à transmettre à tes proches ou à diffuser auprès d’un réseau comme <a href="https://www.petalert.fr/fr" target="_blank" rel="noopener noreferrer">Pet Alert France</a>.</p>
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
        <h2 id="help-preview-title" tabindex="-1">Aperçu du message</h2>
        <p class="help-preview-text" data-help-message></p>
        <div class="help-form-actions">
          <button type="button" class="button primary" data-help-copy>Copier le message</button>
          <button type="button" class="button outline" data-help-share hidden>Partager…</button>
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
  const lines = ['Chien perdu · ' + name, 'Disparu le ' + when + ' à ' + place + '.', '', description];
  if (contact) lines.push('', 'Contact · ' + contact);
  return lines.join('\n');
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
  const erase = find('[data-help-erase]');
  const confirmErase = find('[data-help-confirm]');
  const manual = find('[data-help-manual]');
  const copyText = find('[data-help-copy-text]');
  const contact = form.elements.namedItem('contact');
  form.elements.namedItem('date').max = localDateString(new Date());

  let message = '';
  let saved = readDraft(form);
  if (saved) status.textContent = 'Brouillon restauré depuis ce navigateur.';
  erase.hidden = !saved;

  const clearPreview = () => {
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
  form.addEventListener('submit', event => {
    event.preventDefault();
    const data = draftData(form);
    for (const field of draftFields) {
      if (data[field]) continue;
      form.elements.namedItem(field).setCustomValidity('Complète ce champ pour préparer le message.');
      form.elements.namedItem(field).reportValidity();
      return;
    }
    message = composeMessage({...data, contact: contact.value.trim()});
    find('[data-help-message]').textContent = message;
    try {
      share.hidden = !navigator.share || (navigator.canShare && !navigator.canShare({text: message}));
    } catch {
      share.hidden = true;
    }
    preview.hidden = false;
    reveal(preview,{distance:3});
    previewStatus.textContent = '';
    manual.hidden = true;
    find('#help-preview-title').focus();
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
    if (!message) return;
    try {
      await navigator.share({text: message});
    } catch (error) {
      if (error.name !== 'AbortError') previewStatus.textContent = 'Le partage est indisponible. Tu peux copier le message.';
    }
  });
}
