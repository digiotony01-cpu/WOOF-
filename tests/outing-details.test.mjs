import test from 'node:test';
import assert from 'node:assert/strict';
import {officialOuting,outingAccessLabel,outingConditions,outingDirections,outingSourceLabel} from '../dist/outing-details.js';
import {getOuting} from '../dist/outings.js';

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

test('practical conditions distinguish a documented fountain from an unknown one',()=>{
  assert.deepEqual(outingConditions(getOuting('montsouris')),[
    ['Terrain','Allées d’un parc paysager'],
    ['Eau potable','Points d’eau potable recensés par la Ville.'],
    ['Ombre','Grands arbres signalés dans le parc.'],
  ]);
  assert.deepEqual(outingConditions({source:{dataset:true}}).map(([,value])=>value),['À vérifier','À vérifier','À vérifier']);
});

test('an official GPX uses its own start and distinguishes a complete loop from the short suggestion',()=>{
  const outing=getOuting('berges-journans');
  const start=[46.33053,6.05691];
  const official=officialOuting(outing,{center:start,path:[start,[46.333,6.059],start],meters:3852});
  assert.equal(outing.duration.label,'Objectif 15 min');
  assert.equal(official.duration.label,'1 h 10 selon le topo');
  assert.equal(official.summary,'Boucle officielle complète');
  assert.equal(official.distanceKm,3.852);
  assert.equal(new URL(outingDirections(official).href).searchParams.get('destination'),start.join(','));
  const other=[46.333,6.059];
  assert.match(officialOuting(outing,{center:start,path:[start,other],meters:340}).summary,/retour à prévoir/);
  assert.throws(()=>officialOuting(outing,{center:[47,5],path:[[47,5],[47.1,5.1]],meters:500}),/départ du fichier/);
});
