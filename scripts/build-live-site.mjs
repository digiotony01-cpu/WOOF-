import {createHash} from 'node:crypto';
import {cp,mkdir,readFile,readdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const source=fileURLToPath(new URL('../',import.meta.url));
if(!process.argv[2]) throw new Error('Indique un dossier de préparation vide.');
const output=resolve(process.argv[2]);
const dist=resolve(output,'dist');
await mkdir(output,{recursive:false});
await mkdir(resolve(dist,'server'),{recursive:true});
await cp(resolve(source,'.openai'),resolve(output,'.openai'),{recursive:true});
await cp(resolve(source,'.openai'),resolve(dist,'.openai'),{recursive:true});
await cp(resolve(source,'drizzle'),resolve(dist,'.openai/drizzle'),{recursive:true});
await cp(resolve(source,'dist'),resolve(dist,'client'),{recursive:true});
const live=await readFile(resolve(source,'worker/live.js'),'utf8');
const experiences=await readFile(resolve(source,'worker/experiences.js'),'utf8');
const outings=await readFile(resolve(source,'dist/outings.js'),'utf8');
const sos=await readFile(resolve(source,'worker/sos.js'),'utf8');
const territories=await readFile(resolve(source,'worker/territories.js'),'utf8');
const friends=await readFile(resolve(source,'worker/friends.js'),'utf8');
const solidarity=await readFile(resolve(source,'dist/solidarity.js'),'utf8');
const billing=await readFile(resolve(source,'worker/billing.js'),'utf8');
const entry=await readFile(resolve(source,'worker/index.js'),'utf8');
const bundle=[live,outings,experiences,sos,territories,friends,solidarity,billing,entry].map(module=>module
  .replace(/^import .*;$/gm,'')
  .replace(/^export \{.*\};$/gm,'')
  .replace(/^export (?!default)/gm,'')).join('\n');
const client=resolve(dist,'client');
const files=(await readdir(client,{recursive:true,withFileTypes:true})).filter(file=>file.isFile())
  .map(file=>resolve(file.parentPath,file.name)).sort();
const revision=createHash('sha256').update(bundle);
for(const file of files) {
  revision.update(file.slice(client.length)).update('\0').update(await readFile(file));
}
const build=revision.digest('hex').slice(0,16);
const html=await readFile(resolve(client,'index.html'),'utf8');
const version=html.match(/\bdata-release="(\d+\.\d+\.\d+)"/)?.[1];
if(!version) throw new Error('Version WOOF introuvable dans dist/index.html.');
for(const file of files.filter(file=>!file.startsWith(resolve(client,'vendor')+'/')&&/\.(?:html|css|js|webmanifest)$/.test(file))) {
  const original=await readFile(file,'utf8');
  let content=original.replace(/(\.(?:css|js|png|jpe?g|webp|mp3|webmanifest|json|svg|woff2)\?v=\d+)\b/g,'$1&rev='+build);
  if(file===resolve(client,'index.html')) content=content.replace('data-release="'+version+'"','data-release="'+version+'" data-build="'+build+'"');
  if(file===resolve(client,'sw.js')) content=content.replace('woof-demo-shell-'+version,'woof-demo-shell-'+version+'-'+build);
  if(content!==original) await writeFile(file,content);
}
await writeFile(resolve(client,'release.json'),JSON.stringify({version,build})+'\n');
await writeFile(resolve(dist,'server/index.js'),bundle);
await writeFile(resolve(dist,'server/wrangler.json'),JSON.stringify({
  name:'woof',main:'index.js',compatibility_date:'2026-03-01',
  assets:{directory:'../client',binding:'ASSETS'},
},null,2)+'\n');
