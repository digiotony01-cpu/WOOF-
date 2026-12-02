import test from 'node:test';
import assert from 'node:assert/strict';
import {outingAccessLabel,outingDirections,outingSourceLabel} from '../dist/outing-details.js';

test('a map reference opens a pin without offering directions to an unverified entrance',()=>{
  const outing={center:[48.858896,2.269648],referencePoint:true,source:{}};
  const {href,label}=outingDirections(outing);
  const url=new URL(href);
  assert.equal(label,'Ouvrir le repère');
  assert.equal(url.pathname,'/maps/search/');
  assert.equal(url.searchParams.get('query'),'48.858896,2.269648');
  assert.equal(url.searchParams.has('destination'),false);
  assert.equal(outingDirections({...outing,referencePoint:false}).label,'Aller au départ');
  assert.equal(outingDirections({...outing,referencePoint:false,trace:'abcd'}).label,'Aller au début du tracé');
});

test('catalogue imports show an extraction date rather than a verified access rule',()=>{
  const outlet={source:{name:'OpenStreetMap',dataset:true,checkedOn:'2026-11-30'}};
  assert.equal(outingAccessLabel(outlet),'Accès chiens à vérifier');
  assert.match(outingSourceLabel(outlet.source),/OpenStreetMap · extrait du 30 nov/);
  assert.equal(outingAccessLabel({dogAccessDocumented:true}),'Accès chiens documenté');
});
