import {createHmac, timingSafeEqual} from 'node:crypto';

export const billingError=(message,status)=>Object.assign(new Error(message),{status});
export const subscriptionId=value=>typeof value==='string'&&/^sub_[a-zA-Z0-9]{6,40}$/.test(value);
export const paymentId=value=>typeof value==='string'&&/^pay_[a-zA-Z0-9]{6,40}$/.test(value);

export function hostedLink(value){
  try{
    const url=new URL(value);
    if(url.protocol==='https:'&&url.host==='rzp.io'&&!url.username&&!url.password&&
      /^\/(?:i|l|rzp)\/[a-zA-Z0-9_-]+\/?$/.test(url.pathname)&&!url.search&&!url.hash)return url.href;
  }catch{}
  return '';
}

export function razorpay(config,request=fetch){
  const credentials=Buffer.from(config.keyId+':'+config.keySecret).toString('base64');
  const headers={'Authorization':'Basic '+credentials,'Content-Type':'application/json','Accept':'application/json'};
  async function call(path,body){
    try{
      const response=await request('https://api.razorpay.com/v1'+path,{
        method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(6500),redirect:'error'
      });
      if(response.ok)return await response.json();
    }catch{}
    throw billingError('Razorpay could not confirm the request. Refresh your billing status shortly.',503);
  }
  return {
    plan:()=>call('/plans/'+config.planId),
    create:({attempt,account,expires})=>call('/subscriptions',{
      plan_id:config.planId,total_count:config.cycles,quantity:1,customer_notify:true,
      expire_by:expires,notes:{patte_attempt:attempt,patte_account:account}
    }),
    subscription:id=>call('/subscriptions/'+id),
    invoices:id=>call('/invoices?subscription_id='+id+'&count=100'),
    payment:id=>call('/payments/'+id),
    cancel:id=>call('/subscriptions/'+id+'/cancel',{cancel_at_cycle_end:true})
  };
}

export function verifyWebhook(secret,raw,signature){
  if(typeof signature!=='string'||! /^[a-f0-9]{64}$/i.test(signature))return false;
  return timingSafeEqual(createHmac('sha256',secret).update(raw).digest(),Buffer.from(signature,'hex'));
}
