import {randomUUID} from 'node:crypto';
import {ratingId} from './ranked-rating.mjs';
import {billingError, hostedLink, paymentId, razorpay, subscriptionId, verifyWebhook} from './razorpay.mjs';

const marker='patte_billing_account';
const hour=3600000;
const states=new Set(['created','authenticated','active','pending','halted','paused','cancelled','completed','expired']);
const terminal=new Set(['cancelled','completed','expired']);
const subscriptionEvents=new Set(['subscription.authenticated','subscription.activated','subscription.charged','subscription.completed',
  'subscription.updated','subscription.pending','subscription.halted','subscription.cancelled','subscription.paused','subscription.resumed']);
const cookieExists=(req,name)=>(req.headers.cookie??'').split(';').some(pair=>pair.trim().startsWith(name+'='));
const paid=(row,at)=>row?.paidUntil>at;

export function monetizationConfig(env,store){
  const publisher=/^ca-pub-\d{16}$/.test(env.PATTE_ADSENSE_CLIENT??'')?env.PATTE_ADSENSE_CLIENT:'';
  const slot=/^\d{5,20}$/.test(env.PATTE_ADSENSE_SLOT??'')?env.PATTE_ADSENSE_SLOT:'';
  const support=/^[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}$/.test(env.PATTE_SUPPORT_EMAIL??'')?env.PATTE_SUPPORT_EMAIL:'';
  let cmp='';
  try{
    const url=new URL(env.PATTE_GOOGLE_CMP_URL);
    if(publisher&&url.origin==='https://fundingchoicesmessages.google.com'&&!url.username&&!url.password&&!url.hash&&
      url.pathname==='/i/'+publisher.slice(3))cmp=url.href;
  }catch{}
  const ads=env.PATTE_ADS_ENABLED==='on'&&store&&publisher&&slot&&cmp&&support?{publisher,slot,cmp}:null;
  const mode=env.PATTE_BILLING_MODE;
  const keyId=env.PATTE_RAZORPAY_KEY_ID??'';
  const cycles=Number(env.PATTE_PREMIUM_CYCLES??12);
  const billing=store&&['test','live'].includes(mode)&&keyId.startsWith('rzp_'+mode+'_')&&
    /^plan_[a-zA-Z0-9]{6,40}$/.test(env.PATTE_RAZORPAY_PLAN_ID??'')&&env.PATTE_RAZORPAY_KEY_SECRET&&
    env.PATTE_RAZORPAY_WEBHOOK_SECRET?.length>=20&&support&&Number.isInteger(cycles)&&cycles>=1&&cycles<=60?{
      mode,keyId,keySecret:env.PATTE_RAZORPAY_KEY_SECRET,webhookSecret:env.PATTE_RAZORPAY_WEBHOOK_SECRET,
      planId:env.PATTE_RAZORPAY_PLAN_ID,cycles,
      sales:env.PATTE_PREMIUM_SALES==='on'&&(mode==='test'||Boolean(ads))
    }:null;
  return {publisher,support,ads,billing};
}

export function rememberBillingAccount(req,res,enabled){
  const local=/^(?:localhost|127\.0\.0\.1)(?::\d+)?$/.test(req.headers.host??'');
  res.appendHeader('Set-Cookie',marker+'='+(enabled?'1':'')+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+(enabled?31536000:0)+(local?'':'; Secure'));
}

export function createMonetization({config,store,user,provider=config.billing?razorpay(config.billing):null,now=Date.now,allowed=()=>true}){
  const {billing,ads,publisher,support}=config;
  const liveAccount=account=>'premiumAccounts/'+account;
  const prefix=billing?.mode==='test'?'premiumTest':'premium';
  const accountPath=account=>prefix+'Accounts/'+account;
  const paymentPath=id=>prefix+'Payments/'+id;
  const events=new Map(), updates=new Map(), usage=new Map(), cancellations=new Set();
  let planCache,planRequest,budget={until:0,count:0};
  const servingAds=()=>Boolean(ads&&allowed('ads'));
  const salesOpen=()=>Boolean(billing?.sales&&allowed('premiumSales')&&(billing.mode==='test'||servingAds()));

  function throttle(key){
    const at=now();
    if(budget.until<=at){budget={until:at+60000,count:0};usage.clear();}
    const attempts=usage.get(key)??0;
    if(budget.count>=90||attempts>=12)throw billingError('Billing is busy. Try again in a minute.',429);
    budget.count++;
    usage.set(key,attempts+1);
  }

  async function plan(){
    if(planCache?.until>now())return planCache.value;
    planRequest??=(async()=>{
      const remote=await provider.plan();
      if(remote.id!==billing.planId||remote.period!=='monthly'||remote.interval!==1||remote.item?.currency!=='INR'||
        !Number.isSafeInteger(remote.item.amount)||remote.item.amount<=0)throw billingError('The monthly Premium plan is temporarily unavailable.',503);
      const value={amount:remote.item.amount,currency:remote.item.currency,cycles:billing.cycles};
      planCache={value,until:now()+300000};
      return value;
    })().finally(()=>{planRequest=null;});
    return planRequest;
  }

  function present(row){
    const at=now();
    const status=row?.status??'free';
    const checkoutExpired=status==='created'&&row.expires*1000<=at;
    return {status,premium:paid(row,at),paidUntil:row?.paidUntil??0,cancelAt:row?.cancelAt??0,
      receipt:row?.receipt??'',checkoutExpired,checkout:salesOpen()&&status==='created'&&!checkoutExpired?row.checkout:'',
      canStart:salesOpen()&&(!row||terminal.has(status)&&!paid(row,at)||status==='preparing'&&row.expires*1000<=at),
      canCancel:Boolean(row?.subscription&&!row.cancelAt&&(checkoutExpired||['active','authenticated','pending','halted','paused'].includes(status)))};
  }

  async function begin(account,previous,expected,cycles){
    const current=previous?.data;
    if(!salesOpen())throw billingError('Premium checkout is currently paused.',503);
    if(present(current).checkout)return current;
    if(!present(current).canStart)throw billingError('Refresh your existing subscription before starting another.',409);
    const quote=await plan();
    if(!salesOpen())throw billingError('Premium checkout is currently paused.',503);
    if(expected!==quote.amount||cycles!==quote.cycles)throw billingError('The plan changed. Reload and review the current offer.',409);
    const reservation={status:'preparing',attempt:randomUUID(),expires:Math.floor(now()/1000)+1800,amount:quote.amount,plan:billing.planId};
    const path=accountPath(account);
    await store.commit([{path,data:reservation,previous}]);
    if(!salesOpen()){
      const reserved=await store.get(path);
      if(reserved?.data.attempt===reservation.attempt)await store.commit([{path,data:previous?.data??null,previous:reserved}]);
      throw billingError('Premium checkout is currently paused.',503);
    }
    const remote=await provider.create({...reservation,account});
    const checkout=hostedLink(remote.short_url);
    if(!subscriptionId(remote.id)||remote.plan_id!==reservation.plan||!checkout||remote.expire_by!==reservation.expires)
      throw billingError('Checkout is being prepared. Refresh your billing status shortly.',503);
    const reserved=await store.get(path);
    if(reserved?.data.attempt!==reservation.attempt)throw billingError('Refresh your billing status to continue.',409);
    const record={...reservation,checkout,subscription:remote.id,status:'created'};
    await store.commit([{path,data:record,previous:reserved}]);
    return record;
  }

  async function reconcile(account,initial){
    const {subscription,plan:planId,amount}=initial.data;
    if(!subscription)return initial.data;
    // Read again for each signal, even when a webhook arrives during an earlier refresh.
    const key=account+':'+subscription;
    const outstanding=updates.get(key);
    const pending=(async()=>{
      if(outstanding)await outstanding.catch(()=>{});
      const remote=await provider.subscription(subscription);
      if(remote.id!==subscription||remote.plan_id!==planId||remote.quantity!==1||!states.has(remote.status))
        throw billingError('Razorpay could not verify this Premium subscription.',503);
      const at=now();
      const status=remote.status;
      let paidUntil=0,receipt='',payment='';
      if(remote.paid_count>0){
        const invoices=await provider.invoices(subscription);
        if(!Array.isArray(invoices.items))throw billingError('Razorpay could not verify the invoice history.',503);
        const invoicesPaid=invoices.items.filter(invoice=>invoice.status==='paid'&&invoice.subscription_id===subscription&&
          invoice.currency==='INR'&&invoice.amount_paid===amount&&paymentId(invoice.payment_id)&&
          Number.isSafeInteger(invoice.billing_start)&&invoice.billing_start*1000<=at&&
          Number.isSafeInteger(invoice.billing_end)&&invoice.billing_end*1000>at&&invoice.billing_end>invoice.billing_start)
          .sort((a,b)=>b.billing_end-a.billing_end);
        for(const invoice of invoicesPaid){
          const transaction=await provider.payment(invoice.payment_id);
          if(transaction.id!==invoice.payment_id||transaction.invoice_id!==invoice.id||transaction.status!=='captured'||
            transaction.currency!=='INR'||transaction.amount!==amount||transaction.amount_refunded>=amount)continue;
          paidUntil=invoice.billing_end*1000;
          receipt=hostedLink(invoice.short_url);
          payment=invoice.payment_id;
          break;
        }
      }
      const path=accountPath(account);
      for(let attempt=0;attempt<3;attempt++){
        const previous=await store.get(path);
        if(previous?.data.subscription!==subscription)return previous?.data;
        const next={...previous.data,status,paidUntil,receipt:receipt||previous.data.receipt||'',payment,
          cancelAt:terminal.has(status)?0:previous.data.cancelAt??0};
        const writes=[];
        if(JSON.stringify(next)!==JSON.stringify(previous.data))writes.push({path,data:next,previous});
        if(payment&&payment!==previous.data.payment)writes.push({path:paymentPath(payment),data:{account,subscription}});
        try{if(writes.length)await store.commit(writes);return next;}
        catch(error){if(error.status!==409||attempt===2)throw error;}
      }
    })().finally(()=>{if(updates.get(key)===pending)updates.delete(key);});
    updates.set(key,pending);
    return pending;
  }

  async function cancel(account,previous){
    const row=previous?.data;
    if(!row?.subscription||row.cancelAt||terminal.has(row.status))return row;
    if(!present(row).canCancel)throw billingError('This subscription cannot be cancelled from this screen yet.',409);
    const remote=await provider.cancel(row.subscription);
    if(remote.id!==row.subscription||!states.has(remote.status))
      throw billingError('Razorpay could not confirm cancellation. Refresh billing status.',503);
    const path=accountPath(account);
    for(let attempt=0;attempt<3;attempt++){
      const current=await store.get(path);
      if(current?.data.subscription!==row.subscription)return current?.data;
      const next={...current.data,status:remote.status==='cancelled'?'cancelled':current.data.status,
        cancelAt:remote.status==='cancelled'?0:(remote.change_scheduled_at??remote.current_end)*1000};
      if(!Number.isSafeInteger(next.cancelAt)||(!next.cancelAt&&remote.status!=='cancelled'))
        throw billingError('Refresh billing status to check cancellation.',503);
      try{await store.commit([{path,data:next,previous:current}]);return next;}
      catch(error){if(error.status!==409||attempt===2)throw error;}
    }
  }

  async function adConfig(req){
    if(!servingAds())return {ads:null};
    const session=user(req);
    if(!session)return {ads:cookieExists(req,marker)||cookieExists(req,'patte_ranked')?null:ads};
    try{
      throttle('ads:'+session.uid);
      const row=(await store.get(liveAccount(ratingId(session.uid))))?.data;
      // Pending checkout and temporary entitlement uncertainty both suppress ad code.
      const settling=row&&['preparing','created','authenticated'].includes(row.status)&&row.expires*1000+hour>now();
      const renewing=row&&['active','pending'].includes(row.status)&&row.paidUntil>0&&row.paidUntil+hour>now();
      return {ads:settling||renewing||paid(row,now())?null:ads};
    }catch{return {ads:null};}
  }

  async function api(req,res,body){
    if(body.action==='ads')return adConfig(req);
    if(body.action==='membership'){
      const session=user(req);
      if(!session)throw billingError('Sign in to view your current plan.',401);
      const account=ratingId(session.uid);
      throttle(account);
      const row=(await store.get(liveAccount(account)))?.data;
      return {premium:paid(row,now()),paidUntil:row?.paidUntil??0,cancelAt:row?.cancelAt??0};
    }
    if(!billing)return {available:false,support};
    const session=user(req);
    if(!session){
      if(body.action!=='status')throw billingError('Sign in to manage Premium.',401);
      return {available:true,signedIn:false,mode:billing.mode,support};
    }
    const account=ratingId(session.uid);
    const managementKey=ratingId(session.token);
    if(body.action!=='status'&&body.managementKey!==managementKey)
      throw billingError('Your sign-in changed. Reload this page before continuing.',409);
    throttle(account);
    rememberBillingAccount(req,res,true);
    const previous=await store.get(accountPath(account));
    let row=previous?.data;
    switch(body.action){
      case 'start':row=await begin(account,previous,body.amount,body.cycles);break;
      case 'refresh':if(previous)row=await reconcile(account,previous);break;
      case 'cancel':{
        if(cancellations.has(account))throw billingError('Cancellation is already being checked.',409);
        cancellations.add(account);
        try{row=await cancel(account,previous);}finally{cancellations.delete(account);}
        break;
      }
      case 'status':break;
      default:throw billingError('Unknown Premium action.',400);
    }
    const view=present(row);
    return {available:true,signedIn:true,mode:billing.mode,support,managementKey,...view,
      plan:view.canStart?await plan().catch(()=>null):null};
  }

  async function webhook(raw,headers){
    if(!billing)throw billingError('Not found.',404);
    if(!verifyWebhook(billing.webhookSecret,raw,headers['x-razorpay-signature']))throw billingError('Invalid webhook signature.',401);
    let event;
    try{event=JSON.parse(raw);}catch{throw billingError('Invalid webhook payload.',400);}
    const eventId=headers['x-razorpay-event-id'];
    if(typeof eventId!=='string'||! /^[a-zA-Z0-9_-]{1,128}$/.test(eventId))throw billingError('Invalid webhook event ID.',400);
    if(events.has(eventId))return {ok:true};
    const remote=event?.payload?.subscription?.entity;
    let account=remote?.notes?.patte_account,id=remote?.id;
    if(event?.event==='refund.processed'){
      const payment=event.payload?.refund?.entity?.payment_id;
      if(paymentId(payment)){
        const matched=(await store.get(paymentPath(payment)))?.data;
        account=matched?.account;
        id=matched?.subscription;
      }
    }else if(!subscriptionEvents.has(event?.event))return {ok:true};
    if(typeof account!=='string'||! /^[a-f0-9]{64}$/.test(account)||!subscriptionId(id))return {ok:true};
    const previous=await store.get(accountPath(account));
    if(previous?.data.subscription===id){
      await reconcile(account,previous);
      if(events.size>=1000)events.delete(events.keys().next().value);
      events.set(eventId,true);
    }
    return {ok:true};
  }

  const adsText=publisher?'google.com, '+publisher.slice(3)+', DIRECT, f08c47fec0942fa0\n':'';
  return {api,webhook,adsText,billingEnabled:Boolean(billing),get adsEnabled(){return servingAds();},get salesEnabled(){return salesOpen();}};
}
