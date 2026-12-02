const sourceDate=new Intl.DateTimeFormat('fr-FR',{dateStyle:'medium',timeZone:'UTC'});

export function outingAccessLabel(outing) {
  return outing.dogAccessDocumented?'Accès chiens documenté':'Accès chiens à vérifier';
}

export function outingSourceLabel(source) {
  const date=new Date(source.checkedOn);
  if(!Number.isFinite(date.getTime())) return source.name;
  return source.name+(source.dataset?' · extrait du ':' · source consultée le ')+sourceDate.format(date);
}

export function outingDirections(outing) {
  const reference=outing.referencePoint===true;
  const url=new URL(reference?'https://www.google.com/maps/search/':'https://www.google.com/maps/dir/');
  url.searchParams.set('api','1');
  url.searchParams.set(reference?'query':'destination',outing.center.join(','));
  const label=reference?'Ouvrir le repère':outing.trace||outing.source.imported?'Aller au début du tracé':'Aller au départ';
  return {href:url.href,label};
}
