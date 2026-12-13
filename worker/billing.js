import {body,response} from './live.js';
import {woofMonthlyCents,woofShelter} from '../dist/solidarity.js';

const billingPrefix='/api/billing/v1/';
const solidarityProgram='woof_solidarity_v1';
const stripeApiVersion='2024-06-20';

function stripeLink(value,host,path) {
  try {
    const url=new URL(value);
    if(url.origin==='https://'+host&&!url.username&&!url.password&&url.pathname.startsWith(path)) return url;
  } catch {}
  return null;
}

function billingConfig(env) {
  const mode=/^(?:sk|rk)_(test|live)_/.exec(env.STRIPE_SECRET_KEY??'')?.[1];
  const priceId=/^price_[a-zA-Z0-9]+$/.test(env.STRIPE_WOOF_PRICE_ID??'')?env.STRIPE_WOOF_PRICE_ID:null;
  const webhook=/^whsec_[a-zA-Z0-9_]+$/.test(env.STRIPE_WEBHOOK_SECRET??'')?env.STRIPE_WEBHOOK_SECRET:null;
  const portalUrl=stripeLink(env.STRIPE_WOOF_PORTAL_URL,'billing.stripe.com','/p/login/');
  const tip=stripeLink(env.STRIPE_WOOF_SUPPORT_URL,'buy.stripe.com','/');
  const portalCode=portalUrl?.pathname.slice('/p/login/'.length);
  const portal=mode&&portalCode&&portalCode.startsWith('test_')===(mode==='test')?portalUrl.href:null;
  const tipMode=tip?.pathname.startsWith('/test_')?'test':'live';
  const testMode=(mode??tipMode)==='test';
  const active=env.WOOF_STRIPE_ENABLED==='true';
  return {
    secretKey:env.STRIPE_SECRET_KEY,
    priceId,webhook,testMode,
    portal,
    support:active&&tip?.pathname.length>1&&(!mode||mode===tipMode)?tip.href:null,
    subscription:Boolean(active&&mode&&priceId&&portal&&webhook&&env.DB),
    events:Boolean(mode&&priceId&&webhook&&env.DB),
  };
}

async function stripeRequest(config,path,{params,idempotencyKey}={}) {
  const headers={Authorization:'Bearer '+config.secretKey,'Stripe-Version':stripeApiVersion};
  if(idempotencyKey) headers['Idempotency-Key']=idempotencyKey;
  const result=await fetch('https://api.stripe.com/v1/'+path,{method:params?'POST':'GET',headers,body:params});
  if(!result.ok) throw new Error('Stripe HTTP '+result.status);
  return result.json();
}

async function solidarityCheckout(request,config) {
  if(!config.subscription) return response({error:'Les abonnements ouvrent prochainement.'},503);
  if(request.headers.get('Origin')!==new URL(request.url).origin) return response({error:'Origine du paiement invalide.'},403);
  const input=await body(request);
  const refuge=woofShelter(input?.refuge);
  if(!refuge||!/^[a-f0-9-]{36}$/i.test(input?.attempt??'')) return response({error:'Choisis un refuge.'},400);
  const price=await stripeRequest(config,'prices/'+config.priceId);
  if(price.active!==true||price.currency!=='eur'||price.unit_amount!==woofMonthlyCents||
    price.recurring?.interval!=='month'||price.recurring.interval_count!==1||price.recurring.usage_type!=='licensed'||
    price.tax_behavior==='exclusive') {
    return response({error:'Le tarif de l’abonnement est indisponible.'},503);
  }
  const home=new URL('/#soutenir',request.url).href;
  const success=new URL('/?soutien=retour#soutenir',request.url).href;
  const params=new URLSearchParams({
    mode:'subscription',
    success_url:success,
    cancel_url:home,
    'payment_method_types[0]':'card',
    'line_items[0][price]':config.priceId,
    'line_items[0][quantity]':'1',
    'subscription_data[metadata][woof_program]':solidarityProgram,
    'subscription_data[metadata][woof_refuge]':refuge.id,
    'custom_text[submit][message]':'WOOF affecte 2,50 € par mois payé au refuge '+refuge.name+'.',
  });
  const session=await stripeRequest(config,'checkout/sessions',{params,idempotencyKey:'woof-solidarity-'+refuge.id+'-'+input.attempt});
  const url=stripeLink(session.url,'checkout.stripe.com','/');
  if(!url||url.pathname==='/') throw new Error('Lien Stripe indisponible');
  return response({url:url.href},201);
}

async function stripeEvent(request,secretKey,now) {
  const signature=request.headers.get('Stripe-Signature')??'';
  const fields=signature.split(',');
  const timestamp=fields.find(field=>field.startsWith('t='))?.slice(2);
  if(!/^\d{10}$/.test(timestamp??'')||Math.abs(now/1000-Number(timestamp))>300) return null;
  const signatures=fields.filter(field=>/^v1=[a-f0-9]{64}$/i.test(field));
  const reader=request.body?.getReader();
  if(!reader||!signatures.length) return null;
  const decoder=new TextDecoder();
  let raw='',size=0;
  while(true) {
    const {value,done}=await reader.read();
    if(done) break;
    size+=value.byteLength;
    if(size>256_000) {
      await reader.cancel();
      return null;
    }
    raw+=decoder.decode(value,{stream:true});
  }
  raw+=decoder.decode();
  const encoder=new TextEncoder();
  const key=await crypto.subtle.importKey('raw',encoder.encode(secretKey),{name:'HMAC',hash:'SHA-256'},false,['verify']);
  const signed=encoder.encode(timestamp+'.'+raw);
  for(const field of signatures) {
    const digest=Uint8Array.from(field.slice(3).match(/../g),byte=>parseInt(byte,16));
    if(await crypto.subtle.verify('HMAC',key,digest,signed)) {
      try {return JSON.parse(raw);} catch {return null;}
    }
  }
  return null;
}

async function billingInvoiceId(event,config) {
  const data=event.data?.object;
  if(event.type==='invoice.paid') return data?.id;
  if(event.type==='charge.refunded'||event.type==='charge.dispute.created') {
    const chargeId=event.type==='charge.refunded'?data?.id:data?.charge;
    if(!/^ch_[a-zA-Z0-9]+$/.test(chargeId??'')) return null;
    const charge=await stripeRequest(config,'charges/'+chargeId);
    return charge.invoice;
  }
  return null;
}

async function recordSolidarityInvoice(event,env,config) {
  const invoiceId=await billingInvoiceId(event,config);
  if(!/^in_[a-zA-Z0-9]+$/.test(invoiceId??'')) return;
  const invoice=await stripeRequest(config,'invoices/'+invoiceId+'?expand%5B%5D=charge');
  const metadata=invoice.subscription_details?.metadata;
  const refuge=woofShelter(metadata?.woof_refuge);
  if(metadata?.woof_program!==solidarityProgram||!refuge) return;
  const charge=invoice.charge;
  const paidAt=invoice.status_transitions?.paid_at;
  if(invoice.status!=='paid'||invoice.paid_out_of_band||invoice.currency!=='eur'||invoice.amount_paid!==woofMonthlyCents||
    !invoice.lines?.data?.some(line=>line.price?.id===config.priceId)||
    charge?.status!=='succeeded'||charge.currency!=='eur'||charge.amount!==woofMonthlyCents||
    !/^ch_[a-zA-Z0-9]+$/.test(charge.id)||!Number.isSafeInteger(paidAt)||paidAt<=0||
    !Number.isSafeInteger(charge.amount_refunded)||charge.amount_refunded<0||charge.amount_refunded>invoice.amount_paid) return;
  const disputed=charge.disputed===true||event.type==='charge.dispute.created';
  await env.DB.prepare(`
    INSERT INTO woof_solidarity_invoices
      (invoice_id, charge_id, refuge_id, currency, paid_cents, refunded_cents, disputed, paid_at, is_test)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(invoice_id) DO UPDATE SET
      refunded_cents=MAX(woof_solidarity_invoices.refunded_cents, excluded.refunded_cents),
      disputed=MAX(woof_solidarity_invoices.disputed, excluded.disputed)
  `).bind(invoiceId,charge.id,refuge.id,invoice.currency,invoice.amount_paid,charge.amount_refunded,
    Number(disputed),paidAt,Number(config.testMode)).run();
}

export async function billingRequest(request,env,now=Date.now()) {
  const config=billingConfig(env);
  const path=new URL(request.url).pathname;
  if(path===billingPrefix+'status'&&request.method==='GET') {
    return response({subscription:config.subscription,support:config.support,portal:config.portal,
      testMode:config.testMode});
  }
  try {
    if(path===billingPrefix+'checkout'&&request.method==='POST') return await solidarityCheckout(request,config);
    if(path===billingPrefix+'webhook'&&request.method==='POST') {
      if(!config.events) return response({error:'Service Stripe indisponible.'},503);
      const event=await stripeEvent(request,config.webhook,now);
      if(!event||event.livemode===config.testMode||typeof event.livemode!=='boolean') {
        return response({error:'Signature Stripe ou environnement invalide.'},400);
      }
      await recordSolidarityInvoice(event,env,config);
      return response({received:true});
    }
    return response({error:'Action indisponible.'},404);
  } catch(error) {
    console.warn('WOOF facturation',error?.message);
    return response({error:'Le paiement est temporairement indisponible.'},503);
  }
}
