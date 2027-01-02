/* Shared, optional UI craft. No timers, polling, game mutations or global
   observer. Pending feedback is attached to actual promise lifetimes. */
(() => {
  const motion=()=>{try{return !document.hidden&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches&&localStorage.patteMotion!=='off';}catch{return false;}};
  const animate=(element,frames,options)=>{if(motion())try{element?.animate?.(frames,options);}catch{/* optional */}};
  function pending(button){
    if(!button?.setAttribute||button.dataset?.craftBusy)return ()=>{};
    const old=button.getAttribute('aria-busy');
    button.dataset.craftBusy='true';button.setAttribute('aria-busy','true');
    return ()=>{delete button.dataset.craftBusy;if(old===null)button.removeAttribute('aria-busy');else button.setAttribute('aria-busy',old);};
  }
  function segment(container,index,previous=index){
    if(!container||!Number.isInteger(index))return;
    const count=container.querySelectorAll('button[aria-pressed]').length;
    if(index<0||index>=count)return;
    container.style.setProperty('--craft-count',String(count));
    container.style.setProperty('--craft-index',String(index));
    // One movement after a real selection, even when the group view replaced
    // its markup. The pill's position always reflects authoritative selection.
    if(previous!==index&&Number.isInteger(previous)&&previous>=0&&previous<count){
      const pill=container.querySelector('.craft-segment-pill');
      animate(pill,[{transform:'translateX('+previous*100+'%)'},{transform:'translateX('+index*100+'%)'}],{duration:220,easing:'cubic-bezier(.2,.8,.2,1)'});
    }
  }
  function guideSearch(root){
    const input=root.querySelector('#guide-query'),cards=[...root.querySelectorAll('.card-guide article')],counter=root.querySelector('#guide-count'),empty=root.querySelector('#guide-empty'),clear=root.querySelector('#guide-clear');
    if(!input||!cards.length)return;
    const rows=cards.map(card=>[card,card.textContent.toLocaleLowerCase()]);
    const filter=()=>{
      const terms=input.value.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
      let shown=0;for(const [card,search] of rows){card.hidden=!terms.every(term=>search.includes(term));if(!card.hidden)shown++;}
      counter.textContent=shown+' of '+cards.length+' guides';empty.hidden=shown!==0;clear.hidden=!input.value;
    };
    input.addEventListener('input',filter);
    clear.addEventListener('click',()=>{input.value='';filter();input.focus();});
    filter();
  }
  try{if(localStorage.patteMotion==='off')document.documentElement.classList.add('table-motion-off');}catch{/* optional storage */}
  globalThis.PatteCraft=Object.freeze({motion,animate,pending,segment,guideSearch});
  if(document.querySelector('#guide-query'))guideSearch(document);
})();
