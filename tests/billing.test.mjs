import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import {billingRequest} from '../worker/billing.js';
import {rankDonationShelters,supportPage} from '../dist/support-ui.js';
import {woofShelter,woofShelters} from '../dist/solidarity.js';

const origin='https://woof.test';
const route=origin+'/api/billing/v1/';
const now=Date.parse('2026-12-13T10:00:00Z');
const config={
  WOOF_STRIPE_ENABLED:'true',
  STRIPE_SECRET_KEY:'sk_test_example',
  STRIPE_WEBHOOK_SECRET:'whsec_example',
  STRIPE_WOOF_PRICE_ID:'price_woof',
  STRIPE_WOOF_PORTAL_URL:'https://billing.stripe.com/p/login/test_woof',
  STRIPE_WOOF_SUPPORT_URL:'https://buy.stripe.com/test_woof',
};

function database(t) {
  const sqlite=new DatabaseSync(':memory:');
  sqlite.exec(readFileSync(new URL('../drizzle/0006_woof_solidarity_invoices.sql',import.meta.url),'utf8'));
  t.after(()=>sqlite.close());
  const DB={prepare(sql) {return {bind(...params) {return {run:async()=>sqlite.prepare(sql).run(...params)};}};}};
  return {env:{...config,DB},sqlite};
}

function webhookRequest(type,object,{live=false,offset=0,secret=config.STRIPE_WEBHOOK_SECRET}={}) {
  const event=JSON.stringify({type,livemode:live,data:{object}});
  const timestamp=now/1000+offset;
  const signature=createHmac('sha256',secret).update(timestamp+'.'+event).digest('hex');
  return new Request(route+'webhook',{method:'POST',headers:{'Stripe-Signature':'t='+timestamp+',v1='+signature},body:event});
}

function checkoutRequest(refuge='atpa-toulouse',from=origin) {
  return new Request(route+'checkout',{method:'POST',headers:{Origin:from,'Content-Type':'application/json'},
    body:JSON.stringify({refuge,attempt:'105e0d47-e16a-4a05-bf78-fa15c3ed4ae1'})});
}

test('preparation exposes refuge choice while checkout stays off without Stripe config',async ()=>{
  assert.match(supportPage(),/atpa-toulouse/);
  assert.match(supportPage(),/aimaa-epernay/);
  assert.match(supportPage(),/spa-basse-normandie/);
  assert.match(supportPage(),/2,50/);
  const status=await billingRequest(new Request(route+'status'),{});
  assert.deepEqual(await status.json(),{subscription:false,support:null,portal:null,testMode:false});
  assert.equal((await billingRequest(checkoutRequest(),{})).status,503);
  const withoutApi={WOOF_STRIPE_ENABLED:'true',STRIPE_WOOF_SUPPORT_URL:'https://buy.stripe.com/liveExample'};
  const tips=await billingRequest(new Request(route+'status'),withoutApi);
  assert.equal((await tips.json()).support,withoutApi.STRIPE_WOOF_SUPPORT_URL);
});

test('local discovery ranks verified beneficiaries without removing distant options',()=>{
  const paris=rankDonationShelters({lat:48.8566,lng:2.3522});
  const marseille=rankDonationShelters({lat:43.2965,lng:5.3698});
  assert.equal(paris[0].refuge.id,'chat-doc-paris');
  assert.equal(marseille[0].refuge.id,'spa-marseille-provence');
  assert.ok(marseille[0].meters<15_000);
  assert.equal(paris.length,woofShelters.length);
  assert.equal(new Set(paris.map(({refuge})=>refuge.id)).size,woofShelters.length);
  for(const [index,{refuge,meters}] of paris.entries()) {
    assert.deepEqual(woofShelter(refuge.id),refuge);
    assert.equal(new URL(refuge.donation).protocol,'https:');
    assert.ok(Number.isFinite(meters)&&(index===0||meters>=paris[index-1].meters));
  }
  assert.ok(rankDonationShelters({lat:91,lng:10}).every(({meters})=>meters===null));
});

test('Stripe receives the selected refuge only at the advertised monthly price',async t=>{
  const {env}=database(t);
  let unitAmount=499, created=0;
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    assert.equal(options.headers['Stripe-Version'],'2024-06-20');
    if(url.endsWith('/prices/price_woof')) return Response.json({
      active:true,currency:'eur',unit_amount:unitAmount,tax_behavior:'inclusive',
      recurring:{interval:'month',interval_count:1,usage_type:'licensed'},
    });
    assert.ok(url.endsWith('/checkout/sessions'));
    assert.equal(options.body.get('mode'),'subscription');
    assert.equal(options.body.get('subscription_data[metadata][woof_refuge]'),'aimaa-epernay');
    assert.equal(options.body.get('subscription_data[metadata][woof_program]'),'woof_solidarity_v1');
    assert.equal(options.body.get('line_items[0][price]'),'price_woof');
    assert.match(options.headers['Idempotency-Key'],/^woof-solidarity-aimaa-epernay-/);
    created++;
    return Response.json({url:'https://checkout.stripe.com/c/pay/cs_test_sample'});
  });
  assert.equal((await billingRequest(checkoutRequest('inconnu'),env)).status,400);
  assert.equal((await billingRequest(checkoutRequest('atpa-toulouse','https://other.test'),env)).status,403);
  const result=await billingRequest(checkoutRequest('aimaa-epernay'),env);
  assert.equal(result.status,201);
  assert.match((await result.json()).url,/^https:\/\/checkout\.stripe\.com\//);
  unitAmount=599;
  assert.equal((await billingRequest(checkoutRequest('aimaa-epernay'),env)).status,503);
  assert.equal(created,1);
  const paused=await billingRequest(new Request(route+'status'),{...env,WOOF_STRIPE_ENABLED:'false'});
  assert.deepEqual(await paused.json(),{subscription:false,support:null,portal:config.STRIPE_WOOF_PORTAL_URL,testMode:true});
});

test('renewals, retries, refunds and disputes yield a refuge balance without duplicate allocations',async t=>{
  const {env,sqlite}=database(t);
  let refund=0;
  t.mock.method(globalThis,'fetch',async url=>{
    const path=new URL(url).pathname;
    if(path==='/v1/charges/ch_First') return Response.json({invoice:'in_First'});
    const second=path==='/v1/invoices/in_Second';
    const charge=second?'ch_Second':'ch_First';
    return Response.json({
      status:'paid',currency:'eur',amount_paid:499,status_transitions:{paid_at:now/1000},
      subscription_details:{metadata:{woof_refuge:'atpa-toulouse',woof_program:'woof_solidarity_v1'}},
      lines:{data:[{price:{id:'price_woof'}}]},
      charge:{id:charge,status:'succeeded',currency:'eur',amount:499,amount_refunded:second?0:refund,disputed:false},
    });
  });
  const pay=id=>billingRequest(webhookRequest('invoice.paid',{id}),env,now);
  const total=()=>({...sqlite.prepare('SELECT * FROM woof_solidarity_totals').get()});
  assert.equal((await pay('in_First')).status,200);
  assert.equal((await pay('in_First')).status,200);
  assert.equal((await pay('in_Second')).status,200);
  assert.deepEqual(total(),{refuge_id:'atpa-toulouse',is_test:1,paid_invoices:2,donation_cents:500,review_cents:0});
  refund=100;
  assert.equal((await billingRequest(webhookRequest('charge.refunded',{id:'ch_First'}),env,now)).status,200);
  refund=0;
  await pay('in_First');
  assert.equal(total().donation_cents,450);
  assert.equal((await billingRequest(webhookRequest('charge.dispute.created',{charge:'ch_First'}),env,now)).status,200);
  assert.deepEqual(total(),{refuge_id:'atpa-toulouse',is_test:1,paid_invoices:2,donation_cents:250,review_cents:200});
  refund=499;
  await billingRequest(webhookRequest('charge.refunded',{id:'ch_First'}),env,now);
  assert.equal(total().review_cents,0);
});

test('unsigned, stale and cross-environment billing events stay outside the ledger',async t=>{
  const {env,sqlite}=database(t);
  for(const options of [{secret:'whsec_wrong'},{offset:-301},{live:true}]) {
    const request=webhookRequest('invoice.paid',{id:'in_First'},options);
    assert.equal((await billingRequest(request,env,now)).status,400);
  }
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS count FROM woof_solidarity_invoices').get().count,0);
});
