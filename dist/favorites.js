import {getOuting} from './outings.js?v=39';

export const savedOutingsKey='woof-saved-outings';

export function cleanFavorites(ids) {
  return [...new Set((Array.isArray(ids)?ids:[]).filter(id=>
    typeof id==='string' && (getOuting(id)||/^-?\d{1,2}_-?\d{1,2}~(?:fr|ch)-\d{1,15}~(?:short|half|hour|long)$/.test(id))))];
}

export function readLocalFavorites() {
  try {return cleanFavorites(JSON.parse(localStorage.getItem(savedOutingsKey)));}
  catch {return [];}
}

export function writeLocalFavorites(ids) {
  const clean=cleanFavorites(ids);
  localStorage.setItem(savedOutingsKey,JSON.stringify(clean));
  return clean;
}
