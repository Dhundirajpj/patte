/* Patte club experience: presentation, catalogue discovery and entry feedback.
   No game engine, message payload, polling interval or gameplay control is changed. */
const clubCollections={
  table:['poker','fasterFinger','sixSafe','fillFifteen'],
  classics:['saat','pach','badaam','rummy','mendhi','bluff','bhikar','zhabbu','gulam','ladis']
};
const clubCategories=['all','classics','table'];
let clubCategory='all',clubQuery='',clubSearchOpen=false;
const clubCategoryNames={all:'All games',classics:'Indian cards',table:'Poker & party games'};
const clubCoverCards={
  poker:['A♠','K♥'],saat:['A♠','7♥'],pach:['2♣','5♦','3♠'],badaam:['6♥','7♥','8♥'],
  rummy:['J♦','Q♦','K♦'],mendhi:['10♣','10♥'],bluff:['Q♦','?♠'],bhikar:['K♠','K♥','K♣'],
  zhabbu:['A♠','J♣'],gulam:['J♦','J♥'],ladis:['K♥','Q♥']
};
function clubCover(key){
  const art=key==='fasterFinger'?'<span class="cover-hint">?</span><span class="cover-hint">A<span>–</span>Z</span><span class="cover-flash">⚡</span>':
    key==='sixSafe'?'<span class="cover-number">6</span><span class="cover-number">✦</span><span class="cover-number">3</span>':
    key==='fillFifteen'?'<span class="cover-numbers">'+['12','34','48','',58,'',71,'','92'].map(n=>'<i>'+n+'</i>').join('')+'</span>':
    (clubCoverCards[key]??['A♠','7♥']).map(value=>'<span class="cover-playing'+(/[♥♦]/.test(value)?' cover-red':'')+'"><b>'+h(value.slice(0,-1))+'</b><i>'+h(value.at(-1))+'</i></span>').join('')+
      (key==='poker'?'<span class="cover-chip"><i></i></span>':'');
  return '<span class="club-cover-art" aria-hidden="true">'+art+'</span>';
}
const clubSearchText=value=>String(value??'').normalize('NFKC').toLocaleLowerCase().replace(/['’]/g,'').replace(/[-‐‑–—]/g,' ').replace(/\s+/g,' ').trim();
function clubMatch(key,entry,seats=catalogSeats,category=clubCategory,query=clubQuery){
  const words=clubSearchText(query).split(' ').filter(Boolean);
  const searchable=clubSearchText([key,entry.name,entry.native,entry.type,say(entry.name),say(entry.type)].filter(Boolean).join(' '));
  return (!seats||entry.sizes.includes(seats))&&(category==='all'||(category==='table'?!clubCollections.classics.includes(key):clubCollections.classics.includes(key)))&&words.every(word=>searchable.includes(word));
}
function clubTile(key,g,collection){
  return '<button type="button" class="tile club-tile '+(collection==='table'?'club-poster':'club-classic')+(key===game?' active':'')+
    '" data-action="game" data-game="'+key+'" aria-pressed="'+(key===game)+'"'+(clubMatch(key,g)?'':' hidden')+'>'+
    clubCover(key)+'<span class="club-tile-copy"><h3>'+ui(g.name)+'</h3><small>'+t(g.type)+'</small><span class="club-seat-count">'+sizeText(g.sizes)+'</span></span>'+
    '<span class="club-tile-arrow" aria-hidden="true">'+(key===game?'✓':'↗')+'</span></button>';
}
function clubFilters(count){
  const seats=[...new Set(Object.values(catalog).flatMap(entry=>entry.sizes))].sort((a,b)=>a-b);
  return '<div class="club-toolbar"><div class="club-tabs" role="group" aria-label="'+t('Game categories')+'" style="--club-tab:'+clubCategories.indexOf(clubCategory)+'">'+
    '<span class="club-tab-glide" aria-hidden="true"></span>'+clubCategories.map(key=>'<button type="button" data-club-category="'+key+'" aria-pressed="'+(key===clubCategory)+'">'+ui(clubCategoryNames[key])+'</button>').join('')+'</div>'+
    '<div class="club-discovery"><label class="club-seat-filter" for="catalog-seats"><span>'+ui('Players at your table')+'</span><select id="catalog-seats"><option value="0"'+(!catalogSeats?' selected':'')+'>'+t('Any size')+'</option>'+seats.map(n=>'<option value="'+n+'"'+(catalogSeats===n?' selected':'')+'>'+n+'</option>').join('')+'</select></label>'+
    '<details id="club-search" class="club-search"'+(clubSearchOpen||clubQuery?' open':'')+'><summary><span class="club-search-icon" aria-hidden="true"></span><span>'+ui('Search games')+'</span></summary>'+
    '<input id="club-query" type="search" maxlength="80" autocomplete="off" aria-label="'+t('Search games')+'" placeholder="'+t('Game name or type')+'" value="'+h(clubQuery)+'"></details></div>'+
    '<span class="catalog-count" id="club-count" role="status">'+h(tr(count===1?'{0} game':'{0} games',count))+'</span></div>';
}
function clubLibrary(){
  const entries=Object.entries(catalog),count=entries.filter(([key,g])=>clubMatch(key,g)).length;
  const group=(key,label,collection)=>{
    const games=collection.filter(k=>catalog[k]).map(k=>[k,catalog[k]]);
    if(!games.length)return '';
    return '<section class="club-collection club-collection-'+key+'" data-club-collection="'+key+'"'+(games.some(([k,g])=>clubMatch(k,g))?'':' hidden')+'>'+
      '<h3 class="club-collection-heading">'+ui(label)+'</h3><div class="club-game-grid">'+games.map(([k,g])=>clubTile(k,g,key)).join('')+'</div></section>';
  };
  // Unknown future games appear alongside the tabletop games rather than disappearing.
  const table=[...clubCollections.table,...entries.filter(([key])=>!clubCollections.classics.includes(key)&&!clubCollections.table.includes(key)).map(([key])=>key)];
  return '<section id="games" class="card-cabinet club-library"><div class="catalog-heading"><h2 class="section-title">'+ui('Choose your game.')+'</h2></div>'+
    clubFilters(count)+group('table','Poker & party games',table)+group('classics','Indian cards',clubCollections.classics)+
    '<p id="club-empty" class="club-empty" role="status"'+(count?' hidden':'')+'>'+ui('No games match these filters.')+' <button type="button" data-club-reset>'+ui('Clear filters')+'</button></p></section>';
}
function syncClubLibrary(){
  const library=document.getElementById('games');
  if(!library?.classList.contains('club-library'))return;
  let count=0;
  for(const tile of library.querySelectorAll('[data-game]')){
    const key=tile.dataset.game;
    const show=Boolean(catalog[key]&&clubMatch(key,catalog[key]));
    tile.hidden=!show;if(show)count++;
  }
  for(const section of library.querySelectorAll('[data-club-collection]'))
    section.hidden=!section.querySelector('.club-tile:not([hidden])');
  const empty=document.getElementById('club-empty');if(empty)empty.hidden=count!==0;
  const counter=document.getElementById('club-count');if(counter)counter.textContent=tr(count===1?'{0} game':'{0} games',count);
  const tabs=library.querySelector('.club-tabs');
  if(tabs){tabs.style.setProperty('--club-tab',String(clubCategories.indexOf(clubCategory)));for(const el of tabs.querySelectorAll('[data-club-category]'))el.setAttribute('aria-pressed',String(el.dataset.clubCategory===clubCategory));}
}
function setClubSeats(n){
  const choices=matchingGames(Number(n));
  if(!Number.isInteger(Number(n))||Number(n)<0||!choices.length)return;
  catalogSeats=Number(n);
  if(catalogSeats){
    if(!catalog[game]?.sizes.includes(catalogSeats))game=(choices.find(([key,g])=>clubMatch(key,g,catalogSeats))??choices[0])[0];
    size=catalogSeats;
  }
  render();
  document.getElementById('catalog-seats')?.focus({preventScroll:true});
}
function clubHome(invited){
  const primary=invited?button('Join invited table','invite','gold club-main-action'):resume?button('Resume table','resume','gold club-main-action'):
    '<a class="button gold club-main-action" href="#games"><span>'+ui('Browse games')+'</span><span aria-hidden="true">↓</span></a>';
  return '<div class="club-home"><section class="club-hero" aria-labelledby="veranda-title">'+
    '<div class="club-hero-copy"><h1 id="veranda-title">'+ui('Play cards. Together.')+'</h1><p>'+ui('Indian card games, poker, word puzzles and more. Play with friends or bots.')+'</p>'+
    '<div class="club-hero-action">'+primary+((invited||resume)?'<a href="#games">'+ui('Browse games')+'</a>':'')+'</div></div>'+
    '<picture class="club-hero-picture"><source media="(max-width: 640px)" srcset="/veranda-small-v2.10.0.webp"><img src="/veranda-v2.10.0.webp" alt="" width="1440" height="960" fetchpriority="high" decoding="async"></picture></section>'+
    '<section class="club-entry" aria-labelledby="club-entry-title"><div class="club-entry-heading"><h2 id="club-entry-title">'+ui('Play with friends')+'</h2>'+
    '<div class="club-identity"><label class="field" for="nickname">'+ui('Your nickname')+'<input id="nickname" maxlength="24" autocomplete="nickname" value="'+h(name)+'" placeholder="'+t('Enter a nickname')+'"></label>'+avatarButton()+'</div></div>'+
    '<div class="club-create">'+button('Create private room','create','primary')+'</div>'+
    '<form id="join-form" class="club-join"><label class="field" for="join-code">'+ui('Room code')+'<input id="join-code" maxlength="8" autocapitalize="characters" spellcheck="false" value="'+(invited?h(invite):'')+'" placeholder="'+t('8-character code')+'"></label><button class="button" type="submit">'+ui('Join room')+'</button></form></section></div>';
}
const clubPendingLabels={create:'Creating room…',createQuiz:'Creating room…',solo:'Opening table…',quickSolo:'Opening table…',queue:'Finding table…',invite:'Joining room…',join:'Joining room…',resume:'Opening table…'};
function beginClubPending(element,action){
  if(!element||!clubPendingLabels[action]||room)return ()=>{};
  const old=element.innerHTML;
  element.dataset.clubPending='true';element.setAttribute('aria-busy','true');
  element.innerHTML='<span role="status">'+ui(clubPendingLabels[action])+'</span>';
  return ()=>{
    if(!element.isConnected)return;
    delete element.dataset.clubPending;element.removeAttribute('aria-busy');element.innerHTML=old;
  };
}
function clubAnimate(el,frames,options){
  if(!el?.animate||!tableMotionEnabled())return;
  try{el.animate(frames,options);}catch{/* presentation never owns an action */}
}
function clubSwitchMotion(action,oldPressed){
  if(!tableMotionEnabled())return;
  const button=app.querySelector('[data-action="'+action+'"][aria-pressed]');
  if(!button||button.getAttribute('aria-pressed')===oldPressed)return;
  const knob=button.querySelector('.club-switch-knob');
  const on=button.getAttribute('aria-pressed')==='true';
  clubAnimate(knob,[{transform:'translateX('+(on?0:14)+'px) scaleX(1)'},{transform:'translateX('+(on?6:8)+'px) scaleX(1.25)',offset:.45},{transform:'translateX('+(on?14:0)+'px) scaleX(1)'}],{duration:200,easing:'cubic-bezier(.22,.75,.25,1)'});
}
function clubMenuMotion(summary){
  if(!tableMotionEnabled())return;
  const menu=summary.closest('details');
  if(!menu||!menu.open||!menu.isConnected)return;
  const panel=summary.nextElementSibling;
  if(!panel)return;
  clubAnimate(panel,[{opacity:.7,scale:'.97',translate:'0 -3px'},{opacity:1,scale:'1',translate:'0 0'}],{duration:145,easing:'cubic-bezier(.2,.72,.3,1)'});
}
const clubSwitchActions=new Set(['sound','turnChime','suitStacks','deck','tableMotion']);
function initClubExperience(){
document.addEventListener('click',event=>{
  const category=event.target.closest?.('[data-club-category]');
  if(category&&!room&&clubCategories.includes(category.dataset.clubCategory)){clubCategory=category.dataset.clubCategory;syncClubLibrary();return;}
  if(event.target.closest?.('[data-club-reset]')&&!room){clubCategory='all';clubQuery='';clubSearchOpen=false;const search=document.getElementById('club-search');if(search)search.open=false;setClubSeats(0);return;}
  const summary=event.target.closest?.('summary');
  if(summary?.closest('#club-search')&&!room){
    // Native details owns the open state; focus after the default action.
    requestAnimationFrame(()=>{const search=summary.closest('details');if(!search?.isConnected)return;clubSearchOpen=search.open;if(search.open)document.getElementById('club-query')?.focus();else if(clubQuery){clubQuery='';const input=document.getElementById('club-query');if(input)input.value='';syncClubLibrary();}});
  }else if(summary?.closest('#game-nav,#room-invite,#table-tools,#mk-menu,#music-dock,#lobby-game-cards,#lobby-seating,#group-setup,.rule-entry')){
    requestAnimationFrame(()=>clubMenuMotion(summary));
  }
  const el=event.target.closest?.('[data-action][aria-pressed]');
  if(el&&clubSwitchActions.has(el.dataset.action)&&!el.disabled){
    const action=el.dataset.action,old=el.getAttribute('aria-pressed');
    requestAnimationFrame(()=>clubSwitchMotion(action,old));
  }
},{capture:true});
document.addEventListener('input',event=>{
  if(event.target.id==='club-query'&&!room){clubQuery=event.target.value;syncClubLibrary();}
});
document.addEventListener('change',event=>{
  if(event.target.id==='catalog-seats'&&!room)setClubSeats(event.target.value);
});
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&event.target.id==='club-query'){
    event.preventDefault();clubQuery='';event.target.value='';clubSearchOpen=false;
    const details=document.getElementById('club-search');if(details){details.open=false;details.querySelector('summary')?.focus();}
    syncClubLibrary();
  }
});
// Magnetism is only on a homepage label, never on the real hit target or
// gameplay. Cache geometry on entry; at most one write per animation frame.
let clubMagnet=null,clubMagnetFrame=0;
document.addEventListener('pointerover',event=>{
  if(event.pointerType!=='mouse'||!tableMotionEnabled()||!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches)return;
  const button=event.target.closest?.('.club-main-action[href],.club-entry .primary,.club-selection .primary,.club-poster');if(!button||button.contains(event.relatedTarget))return;
  const art=button.classList.contains('club-poster');
  const label=art?button.querySelector('.club-cover-art'):button.firstElementChild;
  if(!label)return;
  clubMagnet={button,label,art,rect:button.getBoundingClientRect(),x:0,y:0};
});
document.addEventListener('pointermove',event=>{
  const m=clubMagnet;if(!m)return;
  m.x=Math.max(-4,Math.min(4,(event.clientX-m.rect.left-m.rect.width/2)*.06));
  m.y=Math.max(-3,Math.min(3,(event.clientY-m.rect.top-m.rect.height/2)*.1));
  if(!clubMagnetFrame)clubMagnetFrame=requestAnimationFrame(()=>{clubMagnetFrame=0;if(clubMagnet===m&&m.label?.isConnected)m.label.style.transform='translate('+m.x+'px,'+m.y+'px)'+(m.art?' rotate('+m.x*.6+'deg)':'');});
});
document.addEventListener('pointerout',event=>{
  const m=clubMagnet;if(!m||m.button.contains(event.relatedTarget))return;
  if(m.label)m.label.style.transform='';clubMagnet=null;
});
}
