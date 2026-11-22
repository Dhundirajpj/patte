const section=document.getElementById('catalog-ad');
const slot=document.getElementById('catalog-ad-slot');
const privacy=document.getElementById('ad-privacy');
let injected=false,consented=false,usAllowed=false,visible=false,settings;

function script(src,crossOrigin){
  const element=document.createElement('script');
  if(crossOrigin)element.crossOrigin=crossOrigin;
  element.async=true;
  element.src=src;
  document.head.append(element);
  return element;
}

function displayAd(){
  if(!consented||!usAllowed||!visible||injected||document.visibilityState!=='visible'||section.parentElement.clientWidth<300)return;
  injected=true;
  const ad=document.createElement('ins');
  ad.className='adsbygoogle';
  ad.dataset.adClient=settings.publisher;
  ad.dataset.adSlot=settings.slot;
  slot.append(ad);
  section.hidden=false;
  const loader=script('https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client='+settings.publisher,'anonymous');
  loader.addEventListener('error',()=>{section.hidden=true;slot.replaceChildren();},{once:true});
  window.adsbygoogle??=[];
  window.adsbygoogle.push({});
}

function updateConsent(allowed){
  consented=allowed;
  if(!allowed&&injected){slot.replaceChildren();section.hidden=true;return;}
  displayAd();
}

async function initialize(){
  if(navigator.globalPrivacyControl||!('IntersectionObserver' in window))return;
  const response=await fetch('/api/premium',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'ads'})});
  if(!response.ok)return;
  settings=(await response.json()).ads;
  if(!settings)return;
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;displayAd();},{rootMargin:'150px'});
  observer.observe(privacy.parentElement);
  document.addEventListener('visibilitychange',displayAd);
  window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});

  window.googlefc??={};
  window.googlefc.callbackQueue??=[];
  const cmp=window.googlefc;
  cmp.callbackQueue.push({INITIAL_US_STATES_OPT_OUT_DATA_READY:()=>{
    const provider=cmp.usstatesoptout;
    const status=provider?.getInitialUsStatesOptOutStatus?.();
    const choices=provider?.InitialUsStatesOptOutStatusEnum;
    usAllowed=Boolean(choices&&(status===choices.DOES_NOT_APPLY||status===choices.NOT_OPTED_OUT));
    displayAd();
  }});
  cmp.callbackQueue.push({CONSENT_MODE_DATA_READY:()=>{
    const grant=()=>{
      const status=cmp.getGoogleConsentModeValues?.();
      const values=cmp.ConsentModePurposeStatusEnum;
      if(!status||!values){updateConsent(false);return;}
      const permitted=value=>value===values.GRANTED||value===values.NOT_APPLICABLE;
      updateConsent(permitted(status.adStoragePurposeConsentStatus)&&permitted(status.adUserDataPurposeConsentStatus)&&
        permitted(status.adPersonalizationPurposeConsentStatus));
    };
    grant();
    if(typeof window.__tcfapi==='function')window.__tcfapi('addEventListener',2,(data,success)=>{
      if(success&&['tcloaded','useractioncomplete'].includes(data.eventStatus)){
        grant();
        privacy.hidden=data.gdprApplies!==true||typeof cmp.showRevocationMessage!=='function';
      }
    });
  }});
  privacy.addEventListener('click',()=>{
    updateConsent(false);
    cmp.showRevocationMessage?.();
  });
  script(settings.cmp);
}

await initialize().catch(()=>{});
