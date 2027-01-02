const $=id=>document.getElementById(id);
const feedback=$('membership-feedback');
const price=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',minimumFractionDigits:0});
const date=new Intl.DateTimeFormat(undefined,{dateStyle:'medium'});
let membership,busy=false;

function feedbackText(text='',error=false){feedback.textContent=text;feedback.dataset.error=String(error);}
function link(id,url){
  const element=$(id);
  element.hidden=!url;
  if(url)element.href=url;else element.removeAttribute('href');
}

async function request(action,fields={}){
  const response=await fetch('/api/premium',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({action,managementKey:membership?.managementKey,...fields})});
  const data=await response.json();
  if(!response.ok)throw new Error(data.error||'Billing is temporarily unavailable.');
  return data;
}

function render(data){
  membership=data;
  $('membership-sandbox').hidden=data.mode!=='test';
  $('membership-signin').hidden=!data.available||data.signedIn;
  $('membership-start').hidden=!data.canStart||!data.plan;
  $('membership-refresh').hidden=!data.signedIn||data.status==='free';
  $('membership-cancel').hidden=!data.canCancel;
  $('membership-cancel').textContent=data.checkoutExpired?'Close expired checkout':'Cancel renewal';
  link('membership-checkout',data.checkout);
  link('membership-receipt',data.receipt);
  link('membership-support',data.support?'mailto:'+data.support:'');
  $('membership-details').hidden=!data.signedIn;
  $('membership-price').textContent=data.plan?price.format(data.plan.amount/100)+' per month':'';
  $('membership-period').textContent=data.plan?
    (data.plan.cycles===1?'One monthly billing cycle.':'Renews monthly for up to '+data.plan.cycles+' payments. Cancel renewal at any time.'):'';
  $('membership-renewal').textContent=data.cancelAt?'Renewal scheduled to stop on '+date.format(data.cancelAt)+'.':'';
  const copy={free:'You have a free Patte account.',preparing:'Checkout is being prepared. Refresh in a moment.',
    created:'Complete checkout, then return here and refresh billing status.',authenticated:'Razorpay has received your authorisation. We’ll check for your payment.',
    active:'Your subscription is on file. Refresh to check your latest payment.',pending:'Razorpay is retrying your latest payment.',
    halted:'Renewal payments stopped. Use billing support if you need help.',paused:'Your subscription is paused.',
    cancelled:'Renewal is cancelled.',completed:'Your subscription term is complete.',expired:'Your checkout link has expired.'};
  $('membership-status').textContent=!data.available?'Premium checkout is not open yet.':!data.signedIn?'Sign in with your existing Patte account.':
    data.premium?(data.mode==='test'?'Test membership verified through ':'Ad-free access through ')+date.format(data.paidUntil)+'.':
    data.checkoutExpired?'This checkout link expired. Close it before starting another.':copy[data.status];
  if(data.signedIn&&data.canStart&&!data.plan)feedbackText('The plan price is temporarily unavailable. Reload to try again.',true);
}

async function perform(action,fields){
  if(busy)return;
  busy=true;
  const buttons=[...document.querySelectorAll('.membership-actions button')];
  const source=$('membership-'+action),finish=globalThis.PatteCraft?.pending(source)??(()=>{});
  for(const button of buttons)button.disabled=true;
  feedbackText();
  try{
    const data=await request(action,fields);
    render(data);
    if(action==='start'&&data.checkout)location.assign(data.checkout);
    if(action==='cancel')feedbackText(data.premium?'Renewal cancelled. Your paid access continues until the end of its billing period.':'Billing status updated.');
  }catch(error){feedbackText(error.message,true);}
  finally{for(const button of buttons)button.disabled=false;finish();busy=false;}
}

$('membership-start').addEventListener('click',()=>{
  if(membership?.plan)void perform('start',{amount:membership.plan.amount,cycles:membership.plan.cycles});
});
$('membership-refresh').addEventListener('click',()=>void perform('refresh'));
const dialog=$('cancel-renewal');
$('membership-cancel').addEventListener('click',()=>{
  $('cancel-title').textContent=membership?.checkoutExpired?'Close expired checkout?':'Cancel Premium renewal?';
  $('cancel-description').textContent=membership?.checkoutExpired?'Ask Razorpay to close this checkout so you can start a new one.':
    'Your paid ad-free access continues through the end of its billing period.';
  dialog.returnValue='';
  dialog.showModal();
});
dialog.addEventListener('close',()=>{if(dialog.returnValue==='cancel')void perform('cancel');});
window.addEventListener('pageshow',event=>{if(event.persisted)void perform('status');});
await perform('status');
if(membership?.signedIn&&['created','authenticated','pending'].includes(membership.status))void perform('refresh');
