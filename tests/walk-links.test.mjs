import test from 'node:test';
import assert from 'node:assert/strict';
import {readWalkLink,shortWalkStats} from '../dist/walk-links.js';

test('public walk links accept catalog identifiers and portable challenge summaries',()=>{
  assert.deepEqual(readWalkLink('#sortie=46_6~ch-12~half'),{kind:'sortie',value:'46_6~ch-12~half'});
  assert.deepEqual(readWalkLink('#sortie=jardin-du-ranelagh-1778'),{kind:'sortie',value:'jardin-du-ranelagh-1778'});
  assert.deepEqual(readWalkLink('#defi=balade-15'),{kind:'defi',value:'balade-15'});
  assert.deepEqual(readWalkLink('#duo=780~605'),{kind:'duo',value:'780~605'});
  assert.deepEqual(shortWalkStats('780~605'),{meters:780,elapsed:605000});
  for(const hash of ['#sortie=../walks/private','#sortie=%', '#sortie=46_6~ch-12~unknown','#duo=100~299','#duo=2~600','#duo=1~2~3']) {
    assert.equal(readWalkLink(hash),undefined,hash);
  }
});
