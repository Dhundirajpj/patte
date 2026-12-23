import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';
import {createMonetization,monetizationConfig} from '../monetization.mjs';
import {ratingId} from '../ranked-rating.mjs';
import {hostedLink,razorpay} from '../razorpay.mjs';

const env={PATTE_BILLING_MODE:'live',PATTE_PREMIUM_SALES:'on',PATTE_PREMIUM_CYCLES:'12',
  PATTE_SUPPORT_EMAIL:'help@patte.example',PATTE_RAZORPAY_KEY_ID:'rzp_live_example',PATTE_RAZORPAY_KEY_SECRET:'test-key-secret',
  PATTE_RAZORPAY_PLAN_ID:'plan_premium1',PATTE_RAZORPAY_WEBHOOK_SECRET:'fake-webhook-secret-for-tests',
  PATTE_ADS_ENABLED:'on',PATTE_ADSENSE_CLIENT:'ca-pub-1234567890123456',PATTE_ADSENSE_SLOT:'1234567890',
  PATTE_GOOGLE_CMP_URL:'https://fundingchoicesmessages.google.com/i/pub-1234567890123456?ers=1'};
const setup=(config=env,allowed)=>{
  const rows=new Map();
  let now=1750000000000,version=0,created=0;
  const account=ratingId('first-player');
  const start=Math.floor(now/1000),end=start+31*86400;
  const subId='sub_z123456789',payId='pay_z123456789';
  let remote,invoiceRows=[];
  const txn={id:payId,invoice_id:'inv_12345678',status:'captured',currency:'INR',amount:9900,amount_refunded:0};
  const store={get:async path=>structuredClone(rows.get(path)??null),commit:async writes=>{
    for(const row of writes){
      if(row.previous!==undefined&&rows.get(row.path)?.version!==row.previous?.version)
        throw Object.assign(new Error('Conflict'),{status:409});
    }
    for(const row of writes)rows.set(row.path,{version:++version,data:structuredClone(row.data)});
  }};
  const provider={
    plan:async()=>({id:config.PATTE_RAZORPAY_PLAN_ID,period:'monthly',interval:1,item:{currency:'INR',amount:9900}}),
    create:async data=>{
      created++;
      remote={id:subId,plan_id:env.PATTE_RAZORPAY_PLAN_ID,status:'created',quantity:1,paid_count:0,notes:{patte_account:data.account},
        expire_by:data.expires,short_url:'https://rzp.io/rzp/FakePaymentLink',current_end:end};
      return structuredClone(remote);
    },
    subscription:async()=>structuredClone(remote),invoices:async()=>({items:structuredClone(invoiceRows)}),payment:async()=>({...txn}),
    cancel:async()=>{remote.has_scheduled_changes=true;remote.change_scheduled_at=end;return {...remote};}
  };
  const session={uid:'first-player',token:'fake-session-token'};
  const guest={headers:{host:'patte.example'}};
  const registered={headers:{host:'patte.example',cookie:'patte_ranked=fake-session-token'}};
  let hold='';
  const response={appendHeader:(name,value)=>{assert.equal(name,'Set-Cookie');hold=value;}};
  const settings=monetizationConfig(config,store);
  const create=()=>createMonetization({config:settings,store,provider,now:()=>now,user:req=>req===registered?session:null,allowed});
  let commerce=create();
  const call=(action,fields={},req=registered)=>commerce.api(req,response,{action,managementKey:ratingId(session.token),...fields});
  const webhook=(event,payload,seq,valid=true)=>{
    const raw=Buffer.from(JSON.stringify({event,payload}));
    const signature=createHmac('sha256',valid?env.PATTE_RAZORPAY_WEBHOOK_SECRET:'wrong-secret').update(raw).digest('hex');
    return commerce.webhook(raw,{'x-razorpay-signature':signature,'x-razorpay-event-id':'id_'+seq});
  };
  return {rows,settings,account,call,guest,registered,webhook,txn,setRemote:properties=>Object.assign(remote,properties),
    start,end,payId,subId,clock:seconds=>{now+=seconds*1000;},created:()=>created,cookie:()=>hold,restart:()=>{commerce=create();},
    invoice:()=>{invoiceRows=[{id:txn.invoice_id,subscription_id:subId,payment_id:payId,status:'paid',amount_paid:9900,
      currency:'INR',billing_start:start,billing_end:end,short_url:'https://rzp.io/i/FakeReceipt'}];},
    subEvent:(type,seq)=>webhook('subscription.'+type,{subscription:{entity:remote}},seq)};
};

test('Monetization is off by default and test purchases cannot turn off live ads',async()=>{
  const off=setup({});
  assert.deepEqual(await off.call('ads',{},off.guest),{ads:null});
  assert.deepEqual(await off.call('status',{},off.guest),{available:false,support:''});
  assert.equal(monetizationConfig({...env,PATTE_GOOGLE_CMP_URL:'https://untrusted.example/i/pub-1234567890123456'},{}).ads,null);
  assert.equal(monetizationConfig({...env,PATTE_ADS_ENABLED:'off'},{}).billing.sales,false);
  const demo=setup({...env,PATTE_BILLING_MODE:'test',PATTE_RAZORPAY_KEY_ID:'rzp_test_fake'});
  assert.equal((await demo.call('status',{},demo.guest)).signedIn,false);
  await demo.call('start',{amount:9900,cycles:12});
  assert.ok(demo.rows.has('premiumTestAccounts/'+demo.account));
  assert.ok((await demo.call('ads')).ads);
  assert.match(demo.cookie(),/^patte_billing_account=1;.*; Secure$/);
});

test('Checkout validates account and quote, reserves once, and resumes after restart',async()=>{
  const f=setup();
  await assert.rejects(f.call('start',{amount:9900,cycles:12},f.guest),{status:401});
  await assert.rejects(f.call('start',{amount:9900,cycles:12,managementKey:'stale-account'}),{status:409});
  await assert.rejects(f.call('start',{amount:100,cycles:12}),{status:409});
  const status=await f.call('status');
  assert.equal(status.plan.amount,9900);
  const purchases=await Promise.allSettled(Array.from({length:2},()=>f.call('start',{amount:9900,cycles:12})));
  assert.equal(purchases.filter(result=>result.status==='fulfilled').length,1);
  assert.equal(f.created(),1);
  f.restart();
  const record=await f.call('status');
  assert.equal(record.checkout,'https://rzp.io/rzp/FakePaymentLink');
  assert.equal(record.premium,false);
  assert.deepEqual(await f.call('ads'),{ads:null});
  assert.deepEqual(await f.call('ads',{},{headers:{cookie:'patte_billing_account=1'}}),{ads:null});
  assert.ok((await f.call('ads',{},f.guest)).ads);
});

test('Signed webhooks grant only a paid billing period and deduplicate delivery',async()=>{
  const f=setup();
  await f.call('start',{amount:9900,cycles:12});
  f.setRemote({status:'authenticated'});
  await f.subEvent('authenticated',1);
  assert.equal((await f.call('status')).premium,false);
  await assert.rejects(f.webhook('subscription.charged',{},2,false),{status:401});
  f.setRemote({status:'active',paid_count:1});
  f.invoice();
  await f.subEvent('charged',2);
  const doc=f.rows.get('premiumAccounts/'+f.account);
  await f.subEvent('charged',2);
  assert.deepEqual(f.rows.get('premiumAccounts/'+f.account),doc);
  f.restart();
  await f.subEvent('authenticated',1);
  assert.equal((await f.call('status')).paidUntil,f.end*1000);
  assert.equal((await f.call('status')).receipt,'https://rzp.io/i/FakeReceipt');
  assert.deepEqual(await f.call('ads'),{ads:null});
  const cancelled=await f.call('cancel');
  assert.equal(cancelled.cancelAt,f.end*1000);
  assert.equal(cancelled.premium,true);
  assert.equal(cancelled.canCancel,false);
  f.clock(32*86400);
  f.setRemote({status:'cancelled'});
  await f.subEvent('cancelled',3);
  assert.equal((await f.call('status')).premium,false);
  assert.ok((await f.call('ads')).ads);
});

test('A full refund removes entitlement and an older payment event cannot restore it',async()=>{
  const f=setup();
  await f.call('start',{amount:9900,cycles:12});
  f.setRemote({status:'active',paid_count:1});
  f.invoice();
  await f.subEvent('charged',1);
  assert.equal((await f.call('status')).premium,true);
  f.txn.amount_refunded=9900;
  await f.webhook('refund.processed',{refund:{entity:{payment_id:f.payId}}},2);
  await f.subEvent('charged',3);
  assert.equal((await f.call('status')).premium,false);
  assert.ok((await f.call('ads')).ads);
});

test('An expired checkout link does not start a second subscription until Razorpay closes the first',async()=>{
  const f=setup();
  await f.call('start',{amount:9900,cycles:12});
  f.clock(1801);
  const stale=await f.call('refresh');
  assert.equal(stale.checkout,'');
  assert.equal(stale.checkoutExpired,true);
  assert.equal(stale.canStart,false);
  assert.equal(stale.canCancel,true);
  await assert.rejects(f.call('start',{amount:9900,cycles:12}),{status:409});
  f.setRemote({status:'expired'});
  assert.equal((await f.call('refresh')).canStart,true);
});

test('Admin pauses stop new sales and ads while paid members can still manage billing',async()=>{
  const state={ads:true,premiumSales:true};
  const f=setup(env,key=>state[key]);
  await f.call('start',{amount:9900,cycles:12});
  f.setRemote({status:'active',paid_count:1});
  f.invoice();
  await f.subEvent('charged',1);
  state.premiumSales=false;
  assert.ok((await f.call('ads',{},f.guest)).ads);
  state.ads=false;
  assert.deepEqual(await f.call('ads',{},f.guest),{ads:null});
  await assert.rejects(f.call('start',{amount:9900,cycles:12}),{status:503});
  assert.equal((await f.call('cancel')).cancelAt,f.end*1000);
  assert.equal((await f.call('status')).premium,true);
});

test('Razorpay adapter uses the documented endpoints and accepts only hosted checkout links',async()=>{
  const requests=[];
  const config=monetizationConfig(env,{}).billing;
  const api=razorpay(config,async (url,options)=>{
    requests.push({url,options});
    return new Response('{"id":"sub_abcdef"}');
  });
  await api.create({attempt:'uuid',account:'digest',expires:12345});
  await api.invoices('sub_abcdef');
  await api.cancel('sub_abcdef');
  const [creation,invoices,cancellation]=requests;
  assert.equal(creation.url,'https://api.razorpay.com/v1/subscriptions');
  assert.equal(JSON.parse(creation.options.body).notes.patte_account,'digest');
  assert.equal(creation.options.redirect,'error');
  assert.match(invoices.url,/\/invoices\?subscription_id=sub_abcdef/);
  assert.deepEqual(JSON.parse(cancellation.options.body),{cancel_at_cycle_end:true});
  assert.equal(hostedLink('https://rzp.io/i/abc'),'https://rzp.io/i/abc');
  for(const unsafe of ['https://rzp.io.evil.example/i/abc','http://rzp.io/i/abc','https://evil:password@rzp.io/i/abc','https://rzp.io/elsewhere'])
    assert.equal(hostedLink(unsafe),'');
});

test('The guide loads the ad script once, only after consent and viewport visibility',async()=>{
  const source=await readFile(new URL('../learn-ads.mjs',import.meta.url),'utf8');
  const run=async ({ads,protectedBrowser=false})=>{
    const scripts=[];
    const node=()=>({hidden:true,dataset:{},parentElement:{clientWidth:400},addEventListener(){},append(){},replaceChildren(){}});
    const nodes=Object.fromEntries(['catalog-ad','catalog-ad-slot','ad-privacy'].map(id=>[id,node()]));
    const window={addEventListener(){}};
    let intersection,requests=0;
    const document={head:{append:script=>scripts.push(script.src)},getElementById:id=>nodes[id],createElement:node,
      addEventListener(){},visibilityState:'visible'};
    class Observer{constructor(callback){intersection=callback;}observe(){}}
    window.IntersectionObserver=Observer;
    await runInNewContext('(async()=>{'+source+'})()',{
      window,document,IntersectionObserver:Observer,navigator:{globalPrivacyControl:protectedBrowser},
      fetch:async ()=>{requests++;return {ok:true,json:async()=>({ads})};}
    });
    return {scripts,window,requests,enter:()=>intersection([{isIntersecting:true}])};
  };
  const none=await run({ads:null});
  assert.deepEqual(none.scripts,[]);
  const ads=monetizationConfig(env,{}).ads;
  assert.equal((await run({ads,protectedBrowser:true})).requests,0);
  const guide=await run({ads});
  assert.deepEqual(guide.scripts,[ads.cmp]);
  const cmp=guide.window.googlefc;
  cmp.ConsentModePurposeStatusEnum={GRANTED:1,NOT_APPLICABLE:3};
  cmp.usstatesoptout={InitialUsStatesOptOutStatusEnum:{DOES_NOT_APPLY:1,NOT_OPTED_OUT:2,OPTED_OUT:3},getInitialUsStatesOptOutStatus:()=>1};
  let optedIn=false;
  cmp.getGoogleConsentModeValues=()=>({adStoragePurposeConsentStatus:1,adUserDataPurposeConsentStatus:1,
    adPersonalizationPurposeConsentStatus:optedIn?1:2});
  cmp.callbackQueue[0].INITIAL_US_STATES_OPT_OUT_DATA_READY();
  cmp.callbackQueue[1].CONSENT_MODE_DATA_READY();
  guide.enter();
  assert.deepEqual(guide.scripts,[ads.cmp]);
  optedIn=true;
  cmp.callbackQueue[1].CONSENT_MODE_DATA_READY();
  guide.enter();
  assert.equal(guide.scripts.length,2);
  assert.match(guide.scripts[1],/^https:\/\/pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js/);
});
