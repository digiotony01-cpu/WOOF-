const number = new Intl.NumberFormat('fr-FR', {maximumFractionDigits: 2});

export function walkShareText(walk) {
  const elapsed = walk?.elapsed ?? (walk?.ended - walk?.started);
  const meters = walk?.meters;
  if (!Number.isFinite(elapsed) || elapsed < 0 || !Number.isFinite(meters) || meters < 0) {
    throw new Error('Les statistiques de cette promenade sont indisponibles.');
  }
  const seconds = Math.floor(elapsed / 1000);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const remainder = seconds % 60;
  const duration = hours ? hours+' h'+(minutes ? ' '+minutes+' min' : '') :
    minutes ? minutes+' min'+(remainder ? ' '+remainder+' s' : '') : seconds+' s';
  const rounded = Math.round(meters / 10) * 10;
  const distance = rounded < 1000 ? rounded+' m' : number.format(rounded / 1000)+' km';
  return 'Promenade WOOF · '+duration+' · '+distance;
}

export async function shareWalk(walk, platform = globalThis.navigator) {
  const text = walkShareText(walk);
  const data = {text};
  if (typeof platform?.share === 'function') {
    try {
      if (typeof platform.canShare !== 'function' || platform.canShare(data)) {
        await platform.share(data);
        return 'shared';
      }
    } catch (error) {
      if (error?.name === 'AbortError') return 'cancelled';
    }
  }
  if (typeof platform?.clipboard?.writeText === 'function') {
    try {
      await platform.clipboard.writeText(text);
      return 'copied';
    } catch {
      // The caller can show the same text for manual copying.
    }
  }
  throw new Error('La copie automatique est indisponible dans ce navigateur.');
}
