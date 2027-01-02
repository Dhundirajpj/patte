import {names} from './regions.mjs';
const $=id=>document.getElementById(id);
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const number=new Intl.NumberFormat(undefined,{maximumFractionDigits:2});
const signed=new Intl.NumberFormat(undefined,{maximumFractionDigits:2,signDisplay:'exceptZero'});
const initial=new URLSearchParams(location.search);
let jumpToResults=location.hash==='#personal';
let rememberedGame,rememberedTrack;
try{
  rememberedGame=localStorage.getItem('patte-ranked-game');
  rememberedTrack=localStorage.getItem('patte-ranked-track');
}catch{}
const preferredTrack=initial.get('results')??(initial.has('game')?null:rememberedTrack);
let historyTrack=preferredTrack==='bot'?'bot':'human';
let firebase,settings,profile=null,scope='global',searching=false,pollTimer,polling=false,queueBusy=false,queueRevision=0,requestNo=0,next=null,personal=null;
function message(text='',error=false){$('rank-message').textContent=text;$('rank-message').dataset.error=String(error);}
async function api(action,data={}){
  const response=await fetch('/api/ranked',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...data})});
  const body=await response.json();
  if(!response.ok)throw Object.assign(new Error(body.error||'Ranked play is temporarily unavailable.'),{status:response.status});
  return body;
}
function report(error){message(error.message,true);}
function bind(id,callback,event='click'){
  $(id).addEventListener(event,async e=>{
    if(event==='submit')e.preventDefault();
    const button=e.submitter??(event==='click'&&e.currentTarget.tagName==='BUTTON'?e.currentTarget:null);
    const finish=globalThis.PatteCraft?.pending(button)??(()=>{});
    if(button)button.disabled=true;
    try{await callback(e);}catch(error){report(error);}
    finally{if(button)button.disabled=false;finish();updateFind();}
  });
}
const inputs=form=>Object.fromEntries(new FormData(form));
const gameId=()=>$('rank-game').value;
function updateFind(){
  $('find').disabled=!profile?.name||searching||!settings?.formats[gameId()]?.available;
  $('rank-game').disabled=searching;
}
function rememberSelection(){
  try{
    localStorage.setItem('patte-ranked-game',gameId());
    localStorage.setItem('patte-ranked-track',historyTrack);
  }catch{}
}
function details(){
  const format=settings?.formats[gameId()];
  $('signin-link').href='/profile?next=ranked'+(format?'&game='+encodeURIComponent(gameId()):'');
  $('standing-title').textContent=format?'Your standing · '+format.name:'Your standing';
  $('format').textContent=format?format.seats+' seats · '+(gameId()==='poker'?'20 hands or last player standing · play chips':gameId()==='bhikar'?'luck-based results':'standard ranked rules'):'';
  updateFind();
}
function showProfile(row){
  profile=row;
  $('signin').hidden=Boolean(row?.name);
  $('signin-link').textContent=row?'Complete your profile':'Sign in to play ranked';
  $('personal').hidden=!row?.name;
  if(row){
    const region=$('region-filter').elements;
    region.country.value=row.country??'';
    region.state.value=row.state??'';
  }
  updateFind();
}
function roomURL(code){return /^[0-9A-F]{8}$/.test(code??'')?'/?ranked='+code:null;}
function showQueue(data){
  const url=roomURL(data.room);
  if(url){stopPoll();location.assign(url);return;}
  searching=Boolean(data.queued);
  updateFind();
  $('queue-actions').hidden=!searching;
  $('ready').hidden=!data.ready;
  $('ready').disabled=Boolean(data.accepted);
  $('bots').hidden=!data.botAvailable;
  $('queue-status').textContent=data.pending?'Saving your last result. You can search again shortly.':
    data.ready?data.accepted?'Waiting for the other players…':'Table found. Confirm in '+data.seconds+' seconds.':
    searching?'Searching for '+data.seats+' seats · '+data.waiting+' seconds':'';
  if(searching&&!pollTimer)pollTimer=setInterval(poll,1100);
  else if(!searching)stopPoll();
}
function stopPoll(){clearInterval(pollTimer);pollTimer=null;}
async function poll(){
  if(polling||queueBusy)return;
  polling=true;
  const revision=queueRevision;
  try{const data=await api('status');if(revision===queueRevision&&searching)showQueue(data);}
  catch(error){if(revision===queueRevision){showQueue({});report(error);}}
  finally{polling=false;}
}
async function queueAction(action){
  if(queueBusy)return;
  queueBusy=true;
  queueRevision++;
  message();
  try{
    const data=await api(action,{game:gameId()});
    if(action==='enqueue'||data.room){
      historyTrack=action==='bots'?'bot':'human';
      rememberSelection();
    }
    showQueue(data);
  }
  finally{queueBusy=false;}
}
function sparkline(entries){
  const chart=$('rating-trend'),ctx=chart.getContext('2d');
  ctx.clearRect(0,0,chart.width,chart.height);
  chart.hidden=entries.length<2;
  if(chart.hidden)return;
  const points=[...entries].reverse().map(row=>row.after);
  const lo=Math.min(...points)-5,hi=Math.max(...points)+5;
  const y=value=>125-(value-lo)/(hi-lo)*109;
  ctx.strokeStyle='#dfd1ad';ctx.lineWidth=1;
  for(const line of [20,71,122]){
    ctx.beginPath();ctx.moveTo(10,line);ctx.lineTo(620,line);ctx.stroke();
  }
  ctx.strokeStyle='#2a634a';ctx.lineWidth=4;ctx.lineJoin='round';ctx.beginPath();
  points.forEach((value,i)=>{const x=13+i*604/(points.length-1);if(i)ctx.lineTo(x,y(value));else ctx.moveTo(x,y(value));});
  ctx.stroke();
  ctx.fillStyle='#846127';ctx.beginPath();ctx.arc(617,y(points.at(-1)),5,0,Math.PI*2);ctx.fill();
  chart.setAttribute('aria-label','Rating moved from '+number.format(points[0])+' to '+number.format(points.at(-1))+
    ' across '+points.length+' recent results.');
}
function paintHistory(){
  const entries=personal?.history?.filter(row=>row.track===historyTrack)??[];
  const record=personal?.[historyTrack];
  const previous=$('human-history').getAttribute('aria-pressed')==='true'?0:1;
  $('craft-history-segment')?.style.setProperty('--craft-index',historyTrack==='human'?'0':'1');
  globalThis.PatteCraft?.segment($('craft-history-segment'),historyTrack==='human'?0:1,previous);
  $('human-history').setAttribute('aria-pressed',String(historyTrack==='human'));
  $('bot-history').setAttribute('aria-pressed',String(historyTrack==='bot'));
  $('rank-record').textContent=record?`${record.wins} wins · ${record.draws} draws · ${record.losses} losses`:'';
  sparkline(entries);
  $('rank-history').innerHTML=entries.length?entries.slice(0,8).map(row=>'<li><div><strong>'+esc(row.result[0].toUpperCase()+row.result.slice(1))+
    ' · '+(row.place===1?'First place':'Place '+number.format(row.place))+'</strong><small>'+
    esc(row.opponents.map(p=>p.name+' ('+number.format(p.rating)+(p.bot?', bot':'')+')').join(' · '))+' · '+
    esc(new Date(row.at).toLocaleDateString())+(row.forfeit?' · forfeit':'')+'</small></div><b data-loss="'+(row.change<0)+'">'+
    esc(signed.format(row.change))+' → '+esc(number.format(row.after))+'</b></li>').join(''):'<li>'+
    (personal?.history===null?'Recent results are temporarily unavailable.':
      record?.played?'No recent results to show for this game.':
      historyTrack==='bot'?'Complete a ranked match vs bots to see its result here.':'Complete a ranked match vs players to see its result here.')+'</li>';
}
function paintBoard(payload,first){
  $('board-note').textContent=payload.boardUnavailable?'The public leaderboard is temporarily unavailable.':
    payload.total?number.format(payload.total)+' eligible '+(payload.total===1?'player':'players')+
    (scope==='global'?'':' · regions are self-reported'):'No eligible players in this view. Complete five human matches to place.';
  $('board').innerHTML=payload.rows.map(row=>'<tr data-you="'+row.you+'"><td>'+number.format(row.rank)+'</td><td><strong>'+
    esc(row.name)+(row.you?' · You':'')+'</strong>'+(row.country?'<small>'+esc([row.state,names.of(row.country)??row.country].filter(Boolean).join(' · '))+'</small>':'')+
    '</td><td>'+number.format(row.rating)+'</td><td>'+number.format(row.played)+'</td></tr>').join('');
  next=payload.next;
  $('paging').hidden=first&&!next;
  $('first-page').disabled=first;
  $('next-page').disabled=!next;
  if(!first)return;
  personal=payload.me;
  $('near-section').hidden=!personal?.near?.length;
  $('near').textContent=personal?.near?.map(row=>row.name+' '+number.format(row.rating)).join(' · ')??'';
  const status=$('standing-status');
  status.hidden=Boolean(personal);
  status.textContent=payload.standingUnavailable?'Your ratings could not load. Refresh this page to retry.':'Loading your ratings…';
  $('ratings').hidden=$('rank-record').hidden=$('rank-history').hidden=!personal;
  if(!personal){$('rating-trend').hidden=true;return;}
  $('ratings').innerHTML=[
    ['Player Rating',number.format(personal.human.rating),personal.human.played<5?personal.human.played+' / 5 placement matches':'Peak '+number.format(personal.human.peak)],
    ['Bot Rating',number.format(personal.bot.rating),personal.bot.played+' completed'],
    ['Player rank',personal.rank?'#'+number.format(personal.rank):'–',
      personal.rankUnavailable||payload.boardUnavailable?'Leaderboard unavailable':
      personal.rank?'of '+number.format(payload.total):'In this leaderboard']
  ].map(([label,value,sub])=>'<div><span>'+label+'</span><strong>'+esc(value)+'</strong><small>'+esc(sub)+'</small></div>').join('');
  paintHistory();
}
async function loadBoard(cursor=null){
  if(!firebase||!gameId())return;
  const region=inputs($('region-filter'));
  const revision=++requestNo;
  if(scope!=='global'&&(!region.country||scope==='state'&&!region.state.trim())){
    $('board').removeAttribute('aria-busy');$('board').replaceChildren();$('board-note').textContent='Choose a region, then select Apply.';
    $('paging').hidden=$('near-section').hidden=true;
    return;
  }
  $('board').setAttribute('aria-busy','true');
  let data;
  try{data=await api('leaderboard',{game:gameId(),scope,...region,cursor});}
  finally{if(revision===requestNo)$('board').removeAttribute('aria-busy');}
  if(revision===requestNo){
    paintBoard(data,cursor===null);
    if(profile?.name&&jumpToResults){
      jumpToResults=false;
      $('personal').scrollIntoView({block:'start'});
    }
  }
}
for(const [id,action] of [['find','enqueue'],['ready','ready'],['bots','bots'],['cancel','cancel']])bind(id,()=>queueAction(action));
bind('rank-game',()=>{
  rememberSelection();
  details();
  personal=null;
  $('ratings').replaceChildren();
  $('rank-record').textContent='';
  $('rank-history').replaceChildren();
  $('rating-trend').hidden=true;
  return loadBoard();
},'change');
bind('region-filter',()=>loadBoard(),'submit');
bind('next-page',()=>next&&loadBoard(next));
bind('first-page',()=>loadBoard());
bind('human-history',()=>{historyTrack='human';rememberSelection();paintHistory();});
bind('bot-history',()=>{historyTrack='bot';rememberSelection();paintHistory();});
document.querySelectorAll('[data-scope]').forEach(button=>button.addEventListener('click',()=>{
  const scopes=['global','country','state'],previous=scopes.indexOf(scope);
  scope=button.dataset.scope;
  globalThis.PatteCraft?.segment($('craft-region-segment'),scopes.indexOf(scope),previous);
  for(const item of document.querySelectorAll('[data-scope]'))item.setAttribute('aria-pressed',String(item===button));
  $('region-filter').hidden=scope==='global';
  $('state-filter').hidden=scope!=='state';
  void loadBoard().catch(report);
}));
try{
  settings=await api('config');
  message();
  firebase=settings.firebase;
  $('rank-game').innerHTML=Object.entries(settings.formats).map(([key,format])=>'<option value="'+key+'">'+esc(format.name)+'</option>').join('');
  const selected=initial.get('game')??rememberedGame;
  if(Object.hasOwn(settings.formats,selected))$('rank-game').value=selected;
  if(initial.has('game'))rememberSelection();
  details();
  if(!firebase){
    message('Ranked play is awaiting setup. You can still play with friends or bots.');
    $('board-note').textContent='The ranked leaderboard will appear here once the service is configured.';
  }else{
    const latest=await api('me').catch(error=>{if(error.status!==401)throw error;return null;});
    showProfile(latest?.profile);
    if(!jumpToResults&&latest)showQueue(latest);
    if(initial.get('play')==='1'){
      const current=new URL(location.href);
      current.searchParams.delete('play');
      history.replaceState(null,'',current);
      if(latest?.profile.name&&!latest.queued&&!latest.room&&!latest.pending&&settings.formats[gameId()]?.available)
        await queueAction('enqueue');
    }
    await loadBoard();
  }
}catch(error){report(error);}
