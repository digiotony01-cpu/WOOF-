import {publicWoofBase} from './native-location.js?v=48';

export async function friendNetwork(id,action,body) {
  const storage='woof-network-key';
  let key=localStorage.getItem(storage);
  if(!key) {
    key=Array.from(crypto.getRandomValues(new Uint8Array(32)),byte=>byte.toString(16).padStart(2,'0')).join('');
    localStorage.setItem(storage,key);
  }
  const headers={Authorization:'Bearer '+key};
  if(body) headers['Content-Type']='application/json';
  const response=await fetch(new URL('/api/friends/v1/'+id+'/'+action,publicWoofBase()),{
    method:body?'POST':'GET',headers,keepalive:action==='presence',body:body&&JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout?.(8000),
  });
  const result=await response.json();
  if(!response.ok) throw new Error(result.error||'Le service Amis est indisponible.');
  return result;
}
