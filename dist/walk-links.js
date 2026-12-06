import {publicWoofBase} from './native-location.js?v=48';

export const shortChallenge='balade-15';
const outingPattern=/^(?:[a-z][a-z0-9-]{0,80}|-?\d{1,2}_-?\d{1,2}~(?:fr|ch)-\d+~(?:short|half|hour|long))$/;

export function publicOutingId(value) {
  return typeof value==='string'&&outingPattern.test(value)?value:undefined;
}

export function walkLink(kind,value) {
  const url=new URL('/',publicWoofBase());
  url.hash=kind+'='+encodeURIComponent(value);
  return url.href;
}

export function shortWalkStats(value) {
  const [meters,seconds,...rest]=String(value??'').split('~').map(Number);
  if(rest.length||!Number.isSafeInteger(meters)||meters<8||meters>8_000||
    !Number.isSafeInteger(seconds)||seconds<300||seconds>1500) return;
  return {meters,elapsed:seconds*1000};
}

export function readWalkLink(hash) {
  try {
    const [kind,encoded]=hash.slice(1).split('=');
    if(!encoded) return;
    const value=decodeURIComponent(encoded);
    if(kind==='sortie'&&publicOutingId(value)) return {kind,value};
    if(kind==='defi'&&value===shortChallenge) return {kind,value};
    if(kind==='duo'&&shortWalkStats(value)) return {kind,value};
  } catch {}
}
