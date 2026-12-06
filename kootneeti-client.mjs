import {characters} from './characters.mjs';
import {distribution,factions,phases,roles,seals,voiceRooms} from './kootneeti-roles.mjs';

const query=new URLSearchParams(location.search);
const group=/^[a-f0-9]{24}$/.test(query.get('group'))?query.get('group'):null;
const normalize=value=>String(value??'').trim().toUpperCase();
let code=normalize(query.get('room'));
const app=document.querySelector('#kt-app'), status=document.querySelector('#kt-status');
const groupHref=group?'/groups?id='+group:'/groups';
document.querySelector('#kt-groups').href=groupHref;
const h=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const option=(value,label,active)=>'<option value="'+h(value)+'"'+(value===active?' selected':'')+'>'+h(label)+'</option>';
const nameFor=id=>state?.roster.find(row=>row.id===id)?.name??'Seat';
const button=(label,action,seat='',color='')=>'<button type="button" class="button '+color+'" data-action="'+action+
  '"'+(seat?' data-seat="'+h(seat)+'"':'')+'>'+h(label)+'</button>';
const panel=(title,content,kind='')=>'<section class="kt-panel '+kind+'"><h2>'+h(title)+'</h2>'+content+'</section>';
const form=(action,content,label)=>'<form data-form="'+action+'">'+content+'<div><button class="button primary">'+h(label)+'</button></div></form>';
const field=(label,inner)=>'<label class="field"><span>'+h(label)+'</span>'+inner+'</label>';
const number=(key,label,n,min,max)=>field(label,'<input name="'+key+'" type="number" value="'+n+'" min="'+min+'" max="'+max+'" required>');
const check=(key,label,checked)=>'<label class="kt-check"><input name="'+key+'" type="checkbox"'+(checked?' checked':'')+'>'+h(label)+'</label>';
const preferredName=()=>localStorage.getItem('patte.nickname')??localStorage.getItem('patteName')??'';
const defaultConfig={size:7,wild:0,day:90,vote:25,night:30,chaos:true,ghost:false,pool:Object.keys(roles)};
let state=null, busy=false, reconnect=false, requested=0, accepted=0, clockBias=0, statusTimer, draft='';
let password='';
const seatSecret=()=>localStorage.getItem('patte-kootneeti:'+code)??'';
const watchSecret=()=>sessionStorage.getItem('patte-kootneeti-watch:'+code)??'';
function notify(message,hold=false){
  clearTimeout(statusTimer);
  status.hidden=!message;
  status.textContent=message;
  if(message&&!hold)statusTimer=setTimeout(()=>{status.hidden=true;},4300);
}
async function request(action,extra={}){
  const missing=action==='create'||!code;
  const endpoint=action==='groupStart'?'/api/groups':'/api/kootneeti';
  const data=action==='groupStart'?{action:'start',id:group,setup:extra}:{action,...(!missing?
    {code,credential:seatSecret(),watchCredential:watchSecret(),password}:{}),...extra};
  const response=await fetch(endpoint,{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify(data)});
  const result=await response.json();
  if(!response.ok)throw Object.assign(new Error(result.error??'Could not reach the table.'),{status:response.status});
  return result;
}
function remember(next){
  code=next.code??next.table??code;
  if(next.credential)localStorage.setItem('patte-kootneeti:'+code,next.credential);
  if(next.watchCredential)sessionStorage.setItem('patte-kootneeti-watch:'+code,next.watchCredential);
  if(!code)return;
  const url=new URL(location.href);
  url.searchParams.set('room',code);
  history.replaceState(null,'',url);
}
function take(next,force=false,id=++requested){
  if(id<accepted)return;
  const before=state;
  accepted=id;
  state=next;
  clockBias=(state.match?.serverNow??Date.now())-Date.now();
  if(reconnect){reconnect=false;notify('Connection restored.');}
  if(force||!before||before.revision!==next.revision||before.roster.some((seat,i)=>seat.online!==next.roster[i]?.online)){
    const editing=document.activeElement?.closest('form');
    if(force||!editing||before.match?.phaseId!==next.match?.phaseId||(before.match?.paused!=null)!==(next.match?.paused!=null)){
      if(!force&&editing?.dataset.form==='chat')draft=editing.elements.text.value;
      render();
    }else pendingRender=true;
  }
  paintClock();
}
let pendingRender=false;
app.addEventListener('focusout',()=>setTimeout(()=>{
  if(pendingRender&&!document.activeElement?.closest('#kt-app form')){pendingRender=false;render();}
},0));

function countsText(config){
  const counts=distribution(config.size,config.wild);
  return Object.entries(counts).map(([key,count])=>'<span>'+h(factions[key])+' · '+count+'</span>').join('');
}
function hero(active=false){
  const match=state?.match;
  return '<section class="kt-hero"><div><h1>Kootneeti <span class="kt-subtitle">(Court Intrigue)</span></h1></div>'+
    (active?'<div class="kt-summary"><p>Table <strong>'+h(state.code)+'</strong> · '+h(match?.label??phases.lobby)+
      (match?' · Round '+match.day:'')+'</p><div class="kt-actions">'+
      (match&&!match.winner?'<strong id="kt-timer" class="kt-timer" aria-label="Phase timer"></strong>':'')+
      button('Copy invite','invite')+'</div></div>':
      '<p>Hold the royal council together. Unmask the Hidden Circle before it breaks all three seals.</p>'+
      '<div class="kt-actions"><a class="button primary" href="'+(code?'#kt-join':'#kt-create')+'">'+(code?'Enter table':'Create a table')+'</a>'+
      '<a class="button" href="#kt-rules">How to play</a></div>')+'</section>';
}
function rulesView(){
  return '<section id="kt-rules" class="kt-panel kt-wide"><h2>How to play</h2>'+
    '<p><strong>Mantrana (Deliberation).</strong> Discuss what changed and use the claim control to put a role on the public record.</p>'+
    '<p><strong>Sabhamata (Council Vote).</strong> Vote to banish one seat or restore a broken seal. A choice needs more than half the active seats’ votes. Ballots become public after voting.</p>'+
    '<p><strong>Nishitha (Night Actions).</strong> Use your private power. The Circle votes to break one seal or remove one seat. On the first night, the Circle can target seals. Seat removal becomes available from the second night.</p>'+
    '<p><strong>Phala (Outcome).</strong> The Council wins by unseating the whole Circle. The Circle wins at three broken seals or when it equals or outnumbers all other active seats. An unresolved game draws after 15 rounds. Independents can also earn personal wins.</p>'+
    '<details><summary>Character roster and powers</summary><div class="kt-stack">'+Object.values(roles).map(role=>'<article><h3>'+h(role.name)+'</h3><p class="kt-muted">'+h(factions[role.faction])+' · '+(role.priority?'Night priority '+role.priority:'Day or passive')+
      ' · '+role.unlock+'+ seats</p><p>'+h(role.trigger)+' '+h(role.interaction)+'</p><p class="kt-muted">Bluffing: '+h(role.bluff)+'</p></article>').join('')+'</div></details></section>';
}
function configFields(config){
  const wild=[0,1,2].map(n=>option(String(n),n===0?'Off':String(n),String(config.wild))).join('');
  return '<div class="kt-controls">'+number('size','Total seats',config.size,5,25)+
    field('Svapaksha (Independents)','<select name="wild">'+wild+'</select>')+
    number('day','Deliberation (sec)',config.day,20,240)+number('vote','Vote (sec)',config.vote,10,90)+
    number('night','Night (sec)',config.night,10,90)+'</div><div class="kt-counts" data-counts>'+countsText(config)+'</div>'+
    check('chaos','Allow Visha (Corruption) and Bhranti (Illusion)',config.chaos)+
    check('ghost','Allow one restoration vote from each banished seat',config.ghost)+
    '<details><summary>Role pool</summary><fieldset><legend>Eligible roles</legend><div class="kt-roles">'+Object.entries(roles).map(([id,role])=>
      '<label data-unlock="'+role.unlock+'"><input type="checkbox" name="pool" value="'+id+'"'+
      (config.pool.includes(id)||role.unlock>config.size?' checked':'')+(['nakula','dushasana'].includes(id)?' disabled':'')+'>'+h(role.name)+'</label>').join('')+'</div></fieldset></details>';
}
function profileFields(){
  return field('Nickname','<input name="name" autocomplete="nickname" maxlength="24" value="'+h(preferredName())+'" required>')+
    field('Avatar','<select name="avatar">'+option('','Initial')+Object.entries(characters).map(([id,[name,icon]])=>option(id,icon+' '+name)).join('')+'</select>');
}
function entrance(){
  const valid=/^K[0-9A-F]{8}$/.test(code);
  const join=group?'<p>Use your existing group profile to take a seat.</p><div class="kt-actions">'+button('Join table','join','', 'primary')+button('Watch table','watch')+'</div>':
    form('join',field('Room code','<input name="code" required value="'+h(code)+'" maxlength="9" autocapitalize="characters" spellcheck="false" placeholder="K followed by 8 characters">')+
      profileFields()+field('Room password, if set','<input name="password" type="password" maxlength="64" autocomplete="off">'),'Join table')+
    (valid?form('watch',field('Room password, if set','<input name="password" type="password" maxlength="64" autocomplete="off">'),'Watch table'):'');
  const create=form('create',(!group?profileFields()+field('Room password (optional)','<input name="password" type="password" minlength="4" maxlength="64" autocomplete="new-password">'):'')+
    configFields(defaultConfig)+check('fill','Fill every spare seat with bots',false),'Create table');
  app.innerHTML=hero()+'<div class="kt-grid">'+
    (valid?'<div id="kt-join">'+panel('Pravesha (Join table)',join)+'</div>':'')+
    '<div id="kt-create">'+panel(group?'Create a Group table':'Create a private table',create)+'</div>'+
    (!valid&&!group?'<div id="kt-join">'+panel('Pravesha (Join table)',join)+'</div>':'')+rulesView()+'</div>';
  syncConfig();
}
function voiceView(){
  const links=Object.entries(state.voice);
  if(!links.length&&!state.manager)return '';
  return panel('Discord voice',links.length?'<div class="kt-actions">'+links.map(([key,url])=>
    '<a class="button" href="'+h(url)+'" target="_blank" rel="noopener noreferrer">'+h(voiceRooms[key])+'</a>').join('')+'</div>'+
      '<p class="kt-muted">Switch channels in Discord. Mute there when deliberation ends.</p>':'<p class="kt-muted">The host can add voice links for this table.</p>')+
    (state.manager?'<details class="kt-panel"><summary>Edit Discord links</summary>'+form('voice',
      '<p class="kt-muted">Paste invites or links from your own Discord server. Breakout rooms can be restricted in Discord. For secret faction plans, use the Hidden Circle chat in Patte.</p>'+
      Object.entries(voiceRooms).map(([key,label])=>field(label,'<input name="'+key+'" type="url" value="'+h(state.voice[key]??'')+'" placeholder="https://discord.gg/…">')).join(''),'Save voice links')+'</details>':'');
}
function seatsView(){
  const match=state.match, privateSeat=match?.me, members=state.roster;
  const seats=members.map(seat=>{
    const card=match?.seats.find(row=>row.id===seat.id);
    const tag=seat.id===state.host?'Host':seat.id===state.cohost?'Co-host':'';
    const claim=match?.claims[seat.id];
    let controls='';
    if(state.manager&&!match&&seat.id!==state.host){
      controls=button('Remove seat','remove',seat.id)+(state.viewer===state.host&&!seat.bot?
        button(tag==='Co-host'?'Remove co-host':'Make co-host','cohost',seat.id):'');
    }
    if(state.manager&&match&&!match.winner&&card?.alive&&!seat.online&&!seat.bot&&seat.id!==state.host)
      controls=button('Replace with bot','replace',seat.id);
    const avatar=Object.hasOwn(characters,seat.avatar)?characters[seat.avatar][1]:[...seat.name][0]?.toUpperCase()??'?';
    return '<li class="kt-seat '+(seat.id===state.viewer?'mine':'')+(card&&!card.alive?' inactive':'')+'"><strong>'+h(avatar+' '+seat.name)+'</strong>'+
      '<small>'+h([seat.bot?'Bot':seat.online?'Online':'Offline',tag,seat.id===state.viewer?'You':'',card&&!card.alive?'Out':'',
        privateSeat?.allies?.includes(seat.id)?'Hidden Circle':''].filter(Boolean).join(' · '))+'</small>'+
      (card?.role?'<small>'+h(roles[card.role].name)+'</small>':'')+
      (claim&&!card?.role?'<small>Claims '+h(roles[claim].name)+'</small>':'')+controls+'</li>';
  });
  return panel('Seats · '+members.length+'/'+state.config.size,'<ul class="kt-seats">'+seats.join('')+'</ul>');
}
function lobby(){
  const remaining=state.config.size-state.roster.length;
  return panel(phases.lobby,
    '<div class="kt-counts">'+countsText(state.config)+'</div><p>'+h(remaining?
      remaining+(remaining===1?' open seat.':' open seats.'):'Every seat is filled.')+'</p>'+
    (!state.viewer?button('Take a seat','takeSeat','', 'primary'):'')+
    (state.manager?'<div class="kt-actions">'+(remaining?button('Add bot','addBot')+button('Fill with bots','fill','', 'primary'):
      button('Deal roles','start','', 'primary'))+'</div>':'')+
    (state.manager?'<details><summary>Table settings</summary>'+form('settings',configFields(state.config),'Save table settings')+'</details>':''));
}
function ballotLabel(value){
  const [kind,key]=value.split(':');
  if(kind==='pass')return 'Pass';
  return (kind==='restore'?'Restore ':'Banish ')+(kind==='restore'?seals[Number(key)]:nameFor(key));
}
function actionLabel(value){
  const [kind,key]=value.split(':');
  if(kind==='pass')return 'Pass';
  if(kind==='audit')return 'Audit the last ballot';
  if(kind==='seal')return seals[Number(key)];
  if(kind==='remove')return 'Remove '+nameFor(key);
  return nameFor(value);
}
const select=(key,choices,labelFor,active)=>'<select name="'+key+'" required>'+option('','Choose…',active??'')+
  choices.map(value=>option(value,labelFor(value),active)).join('')+'</select>';
function privateControls(match){
  const {me,phase}=match;
  if(!me)return panel('Spectator view','<p>Public announcements and the council ballot appear here. Roles are revealed at the end.</p>');
  const role=roles[me.role];
  let controls='';
  if(match.paused!==null)controls='<p>The host has paused the table.</p>';
  else if(phase==='day'&&me.alive){
    controls=form('claim',field('Public role claim',select('value',match.pool,id=>roles[id].name,match.claims[me.id])),'Publish claim');
    if(me.canRestore)controls+=button('Call restoration vote','restoreVote');
  }else if(phase==='vote'&&me.ballots.length){
    controls=form('vote',field('Your private ballot',select('value',me.ballots,ballotLabel,me.vote)),me.vote?'Update vote':'Cast vote');
  }else if(phase==='night'&&me.alive){
    const {ability,plot}=me.choices;
    if(ability?.length){
      const picked=me.picked.ability;
      let inputs='';
      if(me.role==='sahadeva'){
        const used=new Set(me.past);
        const pairs=ability.flatMap((id,i)=>ability.slice(i+1).map(other=>[id,other].sort().join('|'))).filter(value=>!used.has(value));
        const pairLabel=value=>value.split('|').map(nameFor).join(' and ');
        if(pairs.length)inputs=field('Pair to check',select('value',[...pairs,'pass'],value=>value==='pass'?'Pass':pairLabel(value),picked));
      }else if(me.role==='sanjaya'){
        inputs=field('Seat',select('value',[...ability,'pass'],actionLabel,picked?.id??picked))+
          field('Signal',select('signal',['Trust','Doubt','Compare Claims'],value=>value,picked?.signal??'Trust'));
      }else inputs=field('Your ability',select('value',[...ability,'pass'],actionLabel,picked));
      if(inputs)controls+=form('ability',inputs,picked?'Update ability':'Submit ability');
    }
    if(plot?.length)controls+=form('plot',field('Hidden Circle move',select('value',plot,key=>key.startsWith('seal:')?'Break '+actionLabel(key):actionLabel(key),me.picked.plot)),me.picked.plot?'Update plan':'Submit plan');
  }
  if(!controls&&!match.winner)controls='<p class="kt-muted">'+(me.alive?'No action available in this phase.':'Your seat is out. You can follow the public ledger.')+'</p>';
  return panel('Your role','<h3>'+h(role.name)+'</h3><p class="kt-muted">'+h(factions[role.faction])+'</p><p>'+h(role.trigger)+'</p>'+controls+
    (me.notes.length?'<details open><summary>Private findings</summary><ul class="kt-log">'+[...me.notes].reverse().map(note=>'<li><small>Round '+note.day+'</small> '+h(note.text)+
      (note.evidence?.ids?.length?' <small>('+h(note.evidence.ids.map(nameFor).join(', '))+')</small>':'')+'</li>').join('')+'</ul></details>':''),'kt-role');
}
function ledgerView(match){
  const line=row=>{
    switch(row.type){
      case 'claim':return nameFor(row.seat)+' claims '+roles[row.role].name+'.';
      case 'restoreMotion':return nameFor(row.seat)+' called a restoration vote.';
      case 'exiled':return nameFor(row.seat)+' was banished by the Council.';
      case 'removed':return nameFor(row.seat)+' lost their seat overnight.';
      case 'restored':return seals[row.seal]+' was restored.';
      case 'broken':return seals[row.seal]+' was broken.';
      case 'quiet':return 'No seat or seal changed overnight.';
      case 'noDecision':return 'No proposal reached a majority.';
      case 'ballot':return row.rows.length?row.rows.map(vote=>nameFor(vote.seat)+' · '+ballotLabel(vote.choice)).join(' / '):'No ballots cast.';
      case 'replaced':return nameFor(row.seat)+' is now controlled by a bot.';
      case 'result':return row.winner==='draw'?'The Council reached no final decision.':factions[row.winner]+' wins.';
      default:return '';
    }
  };
  return panel('Lekha (Public ledger)',match.ledger.length?'<ol class="kt-log">'+[...match.ledger].reverse().map(row=>
    '<li><small>Round '+row.day+'</small> '+h(line(row))+'</li>').join('')+'</ol>':'<p class="kt-muted">There are no public events yet.</p>');
}
function chatView(match){
  const circle=match.phase==='night'&&Array.isArray(match.me?.circleChat)&&match.me.alive;
  const chat=circle?match.me.circleChat:match.chat;
  const canSend=match.paused===null&&match.me?.alive&&(circle||match.phase==='day');
  return panel(circle?'Gudhapaksha (Private Circle chat)':'Mantrana (Council chat)',
    '<div role="log"><ol class="kt-log">'+[...chat].reverse().map(row=>'<li><strong>'+h(nameFor(row.seat))+'</strong> '+h(row.text)+'</li>').join('')+'</ol></div>'+
    (canSend?form('chat',field('Message','<input name="text" maxlength="360" autocomplete="off" value="'+h(draft)+'" required>'),'Send message'):
      '<p class="kt-muted">Discussion is closed for this phase.</p>'));
}
function matchView(match){
  const sealList='<ul class="kt-seals">'+seals.map((label,i)=>'<li class="kt-seal '+(match.seals[i]?'':'broken')+'">'+h(label)+
    '<small>'+h(match.seals[i]?'Intact':'Broken')+'</small></li>').join('')+'</ul>';
  const result=match.winner?panel(phases.result,'<h3>'+h(match.winner==='draw'?'Draw':factions[match.winner]+' wins')+'</h3>'+
    (match.personal.length?'<p>Personal wins · '+h(match.personal.map(nameFor).join(', '))+'</p>':'')+
    (state.manager?button('Open next lobby','replay','', 'primary'):''),'kt-result'):'';
  return '<div class="kt-grid kt-table"><div class="kt-stack">'+result+panel('Rajamudra (Royal Seals)',sealList+
    '<p class="kt-muted">The Hidden Circle wins if all three seals break or it reaches parity with everyone still seated.</p>')+
    seatsView()+ledgerView(match)+'</div><div class="kt-stack">'+privateControls(match)+chatView(match)+voiceView()+
    (state.manager&&!match.winner?panel('Host controls','<div class="kt-actions">'+button(match.paused!==null?'Resume timer':'Pause timer','pause')+
      (['day','dawn'].includes(match.phase)?button(match.ghost?'Turn ghost votes off':'Turn ghost votes on','ghost'):'')+'</div>'):'')+
    (group?'<a href="'+h(groupHref)+'">Return to Group</a>':'')+'</div></div>';
}
function render(){
  pendingRender=false;
  if(!state){entrance();return;}
  if(state.match)app.innerHTML=hero(true)+matchView(state.match);
  else app.innerHTML=hero(true)+'<div class="kt-grid"><div class="kt-stack">'+lobby()+seatsView()+'</div><div class="kt-stack">'+voiceView()+
    (group?'<a href="'+h(groupHref)+'">Return to Group</a>':'')+'</div>'+rulesView()+'</div>';
  syncConfig();
  paintClock();
}
function syncConfig(){
  for(const element of app.querySelectorAll('form')){
    if(!element.elements.size)continue;
    const size=Number(element.elements.size.value), max=size>=18?2:size>=11?1:0;
    for(const item of element.elements.wild.options)item.disabled=Number(item.value)>max;
    if(Number(element.elements.wild.value)>max)element.elements.wild.value='0';
    for(const role of element.querySelectorAll('[data-unlock]'))role.hidden=Number(role.dataset.unlock)>size;
    element.querySelector('[data-counts]').innerHTML=countsText({size,wild:Number(element.elements.wild.value)});
  }
}
function paintClock(){
  const timer=document.querySelector('#kt-timer');
  if(!timer||!state?.match)return;
  const {paused,deadline}=state.match;
  const seconds=Math.max(0,Math.ceil((paused??deadline-Date.now()-clockBias)/1000));
  timer.textContent=(paused!==null?'Paused · ':'')+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
}
function parseConfig(fields,element){
  return {size:Number(fields.get('size')),wild:Number(fields.get('wild')),day:Number(fields.get('day')),
    vote:Number(fields.get('vote')),night:Number(fields.get('night')),chaos:fields.has('chaos'),ghost:fields.has('ghost'),
    pool:['nakula','dushasana',...Array.from(element.querySelectorAll('[name=pool]:checked:not([disabled])')).map(input=>input.value)]};
}
async function action(name,extra){
  if(busy)return;
  busy=true;
  const id=++requested;
  try{
    let next=await request(name,extra);
    remember(next);
    if(name==='groupStart')next=await request('view');
    take(next,true,id);
    if(name==='voice')notify('Voice links saved.');
  }catch(error){
    if(name==='chat')draft=extra.text;
    notify(error.message);
  }finally{busy=false;}
}
app.addEventListener('input',event=>{
  if(['size','wild'].includes(event.target.name))syncConfig();
  if(event.target.form?.dataset.form==='chat')draft=event.target.value;
});
app.addEventListener('submit',event=>{
  const element=event.target, fields=new FormData(element), kind=element.dataset.form;
  if(!kind)return;
  event.preventDefault();
  if(kind==='create'){
    const input={...parseConfig(fields,element),fill:fields.has('fill'),name:fields.get('name'),avatar:fields.get('avatar'),password:fields.get('password')};
    if(group)void action('groupStart',{game:'kootneeti',...input});
    else void action('create',input);
  }else if(kind==='settings')void action(kind,{config:parseConfig(fields,element)});
  else if(kind==='voice')void action(kind,{voice:Object.fromEntries(fields)});
  else if(kind==='join'){
    code=normalize(fields.get('code'));
    password=String(fields.get('password')??'').trim();
    void action(kind,{name:fields.get('name'),avatar:fields.get('avatar')});
  }else if(kind==='watch'){
    password=String(fields.get('password')??'').trim();
    void action(kind);
  }else if(kind==='chat'){
    const text=String(fields.get('text')??'');
    draft='';
    void action(kind,{phaseId:state.match.phaseId,text,channel:state.match.phase==='night'?'circle':'council'});
  }else {
    let value=fields.get('value');
    if(kind==='ability'&&value!=='pass'){
      if(state.match.me.role==='sahadeva')value=value.split('|');
      if(state.match.me.role==='sanjaya')value={id:value,signal:fields.get('signal')};
    }
    void action(kind,{phaseId:state.match.phaseId,value});
  }
});
app.addEventListener('click',event=>{
  const el=event.target.closest('button[data-action]');
  if(!el)return;
  const name=el.dataset.action;
  if(name==='invite'){
    const url=new URL(group?groupHref:'/kootneeti?room='+encodeURIComponent(code),location.origin).href;
    void navigator.clipboard.writeText(url).then(()=>notify(group?'Group member link copied.':'Table invite copied.')).catch(()=>notify(url,true));
  }else if(name==='takeSeat'){
    if(group)void action('join');
    else{state=null;render();document.querySelector('#kt-join')?.scrollIntoView();}
  }else if(name==='replace'){
    if(confirm('Replace this disconnected player with a bot for the match?'))void action(name,{seat:el.dataset.seat});
  }else
    void action(name,{seat:el.dataset.seat,phaseId:state?.match?.phaseId});
});
let checking=false;
async function refresh(){
  if(!code||!state||checking||busy)return;
  checking=true;
  const id=++requested;
  try{
    const next=await request('view');
    remember(next);take(next,false,id);
  }catch(error){
    if(id<accepted)return;
    if(error.status===404||error.status===403){
      state=null;render();notify(error.message,true);
    }else if(!reconnect){reconnect=true;notify('Connection interrupted. Trying again…',true);}
  }finally{checking=false;}
}
async function boot(){
  if(/^K[0-9A-F]{8}$/.test(code)&&(group||seatSecret()||watchSecret())){
    try{
      const next=await request('view');
      remember(next);take(next,true);
      return;
    }catch(error){notify(error.message,true);}
  }
  render();
}
setInterval(paintClock,300);
setInterval(()=>{void refresh();},2400);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refresh();});
void boot();
