import {characters} from './characters.mjs';
import {titleScript,factions,phases,roles,setupFor,jyoti,voiceRooms} from './kootneeti-roles.mjs';
import {h,roleCard,gallery} from './mayasabha-cards.mjs';
import {mayasabhaLanguages,mayasabhaLanguage,mayasabhaGuidePath} from './mayasabha-language.mjs';

const params=new URLSearchParams(location.search),group=/^[a-f0-9]{24}$/.test(params.get('group'))?params.get('group'):null;
const language=mayasabhaLanguage(params.get('lang'),localStorage.getItem('patteLanguage'));
const copy=mayasabhaLanguages[language],guidePath=mayasabhaGuidePath(language);
document.title=`${copy.title} · ${copy.subtitle} | Patte.in`;
const uppercase=value=>String(value??'').trim().toUpperCase();
let code=uppercase(params.get('room')),state=null,password='',busy=false,polling=false,sequence=0,applied=0,offset=0,noticeTimer,deferred=false;
const app=document.querySelector('#kt-app'),dialog=document.querySelector('#kt-poster'),notice=document.querySelector('#kt-status');
const groupHref=group?'/groups?id='+group:'/groups';
document.querySelector('#kt-groups').href=groupHref;
const seatKey=()=>`patte-kootneeti:${code}`;
const watcherKey=()=>`patte-kootneeti-watch:${code}`;
const name=id=>state?.roster.find(row=>row.id===id)?.name??'Seat';
const selectOption=(value,label,current)=>`<option value="${h(value)}"${String(value)===String(current)?' selected':''}>${h(label)}</option>`;
const btn=(label,action,seat='',primary=false)=>`<button type="button" class="button ${primary?'primary':''}" data-action="${h(action)}" data-seat="${h(seat)}">${h(label)}</button>`;
const field=(label,input)=>`<label class="field"><span>${h(label)}</span>${input}</label>`;
const number=(key,label,value,min,max)=>field(label,`<input required name="${key}" type="number" value="${value}" min="${min}" max="${max}">`);
const panel=(label,content,classes='')=>`<section class="kt-panel ${classes}"><h2>${h(label)}</h2>${content}</section>`;
const form=(method,content,label)=>`<form data-form="${h(method)}">${content}<div><button class="button primary">${h(label)}</button></div></form>`;
const defaultConfig={size:7,support:18,intel:24,day:90,night:25,ward:18};
const reasonText={leadership:'All original Evil leaders were captured.',darkness:'Every Jyoti went dark.',majority:'Evil held a strict majority with one Jyoti left.',elimination:'No Council players survived.',endurance:'The Council survived the final Dawn.',solo:'Shishupala survived to the round cap after spending his shield.'};
const phaseHelp={support:'If your card offers an opening move, choose it privately.',intel:'Check your card for a private read or a public shot.',day:'Discuss what you learned. Cast or revise both ballots before time expires.',night:'Authorized Evil seats may lock their private attack plans.',ward:'Council defenders may act. Night resolves when the timer ends.',dawn:'Read the public ledger and your private findings.',result:'The table can inspect the revealed roles.'};
function message(text,sticky=false){
 clearTimeout(noticeTimer);notice.hidden=!text;notice.textContent=text;
 if(text&&!sticky)noticeTimer=setTimeout(()=>{notice.hidden=true;},4700);
}
async function call(action,extra={}){
 const data=action==='groupStart'?{action:'start',id:group,setup:extra}:
  {action,...(code&&action!=='create'?{code,credential:localStorage.getItem(seatKey()),watchCredential:sessionStorage.getItem(watcherKey()),password}:{}),...extra};
 const response=await fetch(action==='groupStart'?'/api/groups':'/api/kootneeti',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
 const result=await response.json();
 if(!response.ok)throw Object.assign(new Error(result.error??'Could not reach the table.'),{status:response.status});
 return result;
}
function remember(next){
 code=next.code??next.table??code;
 if(next.credential)localStorage.setItem(seatKey(),next.credential);
 if(next.watchCredential)sessionStorage.setItem(watcherKey(),next.watchCredential);
 if(code){
  const url=new URL(location.href);url.pathname='/mayasabha';url.searchParams.set('room',code);
  history.replaceState(null,'',url);
 }
}
function paintClock(){
 const timer=document.querySelector('#gh-timer'),match=state?.match;
 if(!timer||!match)return;
 const seconds=Math.max(0,Math.ceil((match.paused??(match.deadline-Date.now()-offset))/1000));
 timer.textContent=(match.paused===null?'':'Paused · ')+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
}
function accept(next,token,force=false){
 if(token<applied)return;
 applied=token;
 const old=state;state=next;offset=(next.match?.serverAt??Date.now())-Date.now();
 const changed=force||old?.revision!==next.revision;
 if(changed){
  const editing=document.activeElement?.closest('#kt-app form');
  if(!force&&editing&&old?.match?.phaseId===next.match?.phaseId&&
    (old?.match?.paused!=null)===(next.match?.paused!=null))deferred=true;
  else render();
 }
 paintClock();
}
async function send(action,extra={}){
 if(busy)return;
 busy=true;const token=++sequence;
 try{
  let next=await call(action,extra);remember(next);
  if(action==='groupStart'){next=await call('view');remember(next);}
  accept(next,token,true);
 }catch(error){message(error.message);}
 finally{busy=false;}
}
const clock=()=>{
 if(!state?.match||state.match.winner)return '';
 return '<strong id="gh-timer" class="kt-timer" aria-label="Time left"></strong>';
};
function languageLinks(){
 const url=new URL(location.href);
 url.pathname='/mayasabha';
 return `<nav class="gh-languages" aria-label="Mayasabha language">${Object.entries(mayasabhaLanguages).map(([key,item])=>{
  url.searchParams.set('lang',key);
  return `<a href="${h(url.pathname+url.search)}" lang="${key}" hreflang="${key}"${key===language?' aria-current="true"':''}>${h(item.name)}</a>`;
 }).join('')}</nav>`;
}
function hero(){
 const live=Boolean(state?.match);
 return `<section class="kt-hero ${live?'kt-hero-live':''}"><div class="kt-hero-copy" lang="${language}">${language==='en'?`<span class="kt-kicker" lang="sa">${h(titleScript)}</span>`:''}<h1>${h(copy.title)}<span class="kt-subtitle">${h(copy.subtitle)}</span></h1></div>${state?`<div class="kt-summary"><p>Table <strong>${h(code)}</strong>${state.match?` · Round ${state.match.day} of ${state.match.maxRounds}`:' · Lobby'}</p>${clock()}</div>`:`<p lang="${language}">${h(copy.pitch)}</p>`}<nav class="kt-actions" aria-label="Game"><a class="button" href="${guidePath}" lang="${language}" target="_blank" rel="noopener">${h(copy.rulebook)}</a>${btn('Character cards','gallery')}${state?btn('Copy invite','invite'):''}</nav>${live?'':languageLinks()}</section>`;
}
function budget(size){
 const setup=setupFor(size);
 return `<div class="kt-counts">${Object.entries(setup.counts).map(([key,n])=>`<span>${h(factions[key])} · ${n}</span>`).join('')}</div><p>${setup.flames} Jyoti · ${setup.rekindles} rekindles · ${setup.wards} wards · ${setup.rounds} rounds</p>`;
}
function settings(config){
 return `${number('size','Seats',config.size,4,25)}<div data-budget>${budget(config.size)}</div><details><summary>Phase timers in seconds</summary><div class="kt-controls">${number('support','Opening powers',config.support,10,90)}${number('intel','Intelligence',config.intel,10,90)}${number('day','Assembly',config.day,20,240)}${number('night','Night plans',config.night,10,90)}${number('ward','Ward',config.ward,10,90)}</div></details>`;
}
const nickname=()=>localStorage.getItem('patte.nickname')??localStorage.getItem('patteName')??'';
const nameField=()=>field('Nickname',`<input name="name" maxlength="24" required autocomplete="nickname" value="${h(nickname())}">`);
const avatarField=()=>field('Avatar',`<select name="avatar"><option value="">Default</option>${Object.entries(characters).map(([id,[label,icon]])=>selectOption(id,icon+' '+label)).join('')}</select>`);
const passField=label=>field(label,'<input name="password" type="password" maxlength="64" autocomplete="off">');
function entrance(){
 const showCreate=!group||!code;
 return `<div class="kt-grid">${showCreate?panel('Create a table',form('create',
  (group?'':nameField()+avatarField()+passField('Room password (optional)'))+settings(defaultConfig)+
  '<label class="kt-check"><input name="fill" type="checkbox" checked> Fill remaining seats with bots</label>',group?'Open Group table':'Create table')):''}${panel('Enter a table',
  form('join',field('Table code',`<input name="code" required pattern="[Kk][0-9A-Fa-f]{8}" maxlength="9" value="${h(code)}">`)+
    (group?'':nameField()+avatarField()+passField('Room password (if set)')),'Take a seat')+
  form('watch',field('Table code',`<input name="code" required pattern="[Kk][0-9A-Fa-f]{8}" maxlength="9" value="${h(code)}">`)+
  (group?'':passField('Room password (if set)')),'Watch'))}</div>`;
}
function seatsView(match){
 return panel('Seats',`<ul class="kt-seats">${state.roster.map(row=>{
  const seat=match?.seats.find(s=>s.id===row.id),mine=row.id===state.viewer;
  const canManage=state.manager&&row.id!==state.host;
  const labels=[mine?'You':'',row.id===state.host?'Host':row.id===state.cohost?'Co-host':'',row.bot?'Bot':row.online?'':'Offline',seat&&!seat.alive?'Captured':''].filter(Boolean);
  const icon=Object.hasOwn(characters,row.avatar)?`${h(characters[row.avatar][1])} `:'';
  const revealed=seat?.role?roles[seat.role]:null;
  return `<li class="kt-seat ${mine?'mine':''} ${seat&&!seat.alive?'inactive':''}"${revealed?` data-revealed-faction="${revealed.faction}"`:''}><strong>${icon}${h(row.name)}</strong><small>${h(labels.join(' · '))}</small>${revealed?btn(revealed.name+' · '+revealed.label,'card',seat.role):''}${canManage&&!match?btn('Remove','remove',row.id):''}${state.viewer===state.host&&canManage&&!row.bot?btn(row.id===state.cohost?'Remove co-host':'Make co-host','cohost',row.id):''}${canManage&&match&&!match.winner&&seat?.alive&&!row.online&&!row.bot?btn('Replace with bot','replace',row.id):''}</li>`;
 }).join('')}</ul>`);
}
function voice(){
 const links=Object.entries(state.voice??{}).map(([key,url])=>
  `<a class="button" href="${h(url)}" target="_blank" rel="noopener noreferrer">${h(voiceRooms[key])}</a>`).join('');
 const controls=state.manager?`<details><summary>Edit call links</summary>${form('voice',Object.entries(voiceRooms).map(([key,label])=>
  field(label,`<input name="${key}" type="url" placeholder="https://…" value="${h(state.voice?.[key]??'')}">`)).join(''),'Save links')}</details>`:'';
 return links||controls?panel('Call links',`<div class="kt-actions">${links}</div>${controls}`):'';
}
function lobby(){
 return `<div class="kt-grid"><div class="kt-stack">${panel('Lobby',budget(state.config.size)+
  (!state.viewer?(group?btn('Take a seat','join'):btn('Enter nickname','enter')):'')+
  (state.manager?`<div class="kt-actions">${btn('Add bot','addBot')}${btn('Fill with bots','fill')}${btn('Start match','start','',true)}</div><details><summary>Table settings</summary>${form('settings',settings(state.config),'Save settings')}</details>`:''))}${seatsView()}</div><div class="kt-stack">${voice()}${panel('How this table starts','<p>Every seat receives one private card. Your card shows the moves available in each phase. The opening lineup is fixed by table size.</p><a href="'+guidePath+'#how-to-win" target="_blank" rel="noopener" lang="'+language+'">'+h(copy.win)+'</a>')}</div></div>`;
}
function actionForm(action,option,saved){
 const selected=Array.isArray(saved)?saved:saved===undefined?[]:[saved];
 const label=id=>option.kind==='jyoti'?jyoti[id]:name(id);
 const inputs=Array.from({length:option.count},(_,i)=>field(option.count>1?`${option.label} · target ${i+1}`:option.label,
  `<select name="target" ${i===0||!option.optional?'required':''}><option value="">${i&&option.optional?'Optional second target':'Choose target'}</option>${option.values.map(id=>selectOption(id,label(id),selected[i])).join('')}</select>`)).join('');
 return `<div class="gh-action">${form(action,inputs,selected.length?'Update':'Save')}${selected.length?btn('Clear / pass','pass',action):''}</div>`;
}
function privateView(match){
 const me=match.me;
 if(!me)return panel('Spectator','<p>You can follow the public ledger. Private cards appear here only for seated players.</p>');
 const charges=[me.wards===undefined?'':`Ward charges · ${me.wards}`,me.hearthCharges===undefined?'':`Hearth charges · ${me.hearthCharges}`,me.shotCharge===undefined?'':`Shots available · ${me.shotCharge}`,me.strikes===undefined?'':`Strikes available · ${me.strikes}`].filter(Boolean);
 return panel('Your private card',roleCard(me.role,false)+btn('Read full card','card',me.role)+
  (charges.length?`<div class="kt-counts">${charges.map(text=>`<span>${h(text)}</span>`).join('')}</div>`:'')+
  (me.allies.length?`<p>Known allies · ${h(me.allies.map(name).join(', '))}</p>`:'')+
  (me.bonds?.length?`<p>Secret bonds · ${h(me.bonds.map(name).join(', '))}</p>`:'')+
  (me.hint?.length?`<p>Ember Sight · ${h(me.hint.map(i=>jyoti[i]).join(' or '))}</p>`:'')+
  (!me.alive?'<p>Your seat has been captured. Follow the public ledger.</p>':
   !match.winner?(Object.keys(me.choices).length?Object.entries(me.choices).map(([key,option])=>actionForm(key,option,me.picked[key])).join(''):'<p class="kt-muted">No move is available from this seat in this phase.</p>'):'')+
  (me.notes.length?`<details open><summary>Private findings</summary><ul class="kt-log">${[...me.notes].reverse().map(row=>`<li>Round ${row.day} · ${h(row.text)} ${row.seats?.length?h(row.seats.map(name).join(', ')):''}</li>`).join('')}</ul></details>`:''));
}
function ledgerLine(row){
 switch(row.type){
  case 'shot':return `${name(row.actor)} took a shot at ${name(row.seat)}.`;
  case 'captured':return `${name(row.seat)} was captured by ${row.cause==='strike'?'a Night Strike':row.cause==='shot'?'Arjuna’s shot':'Banishment'}.`;
  case 'shield':return `${name(row.seat)} revealed ${roles[row.role].name} and survived Banishment.`;
  case 'rekindled':return `${jyoti[row.index]} was rekindled.`;
  case 'extinguished':return `${jyoti[row.index]} went dark.`;
  case 'replaced':return `${name(row.seat)} is now controlled by a bot.`;
  case 'result':return reasonText[row.reason];
  case 'ballot':{
   const label=id=>row.lane==='rekindle'?jyoti[id]:name(id);
   const entries=row.rows?.map(([voter,target])=>`${name(voter)} → ${label(target)}`)??row.totals.map(([target,n])=>`${label(target)} · ${n}`);
   return `${row.lane==='banish'?'Banishment':'Rekindle'} (${row.required} needed). ${entries.join(' / ')||'No votes cast.'}`;
  }
  default:return '';
 }
}
function chat(match){
 const evil=match.phase==='night'&&Array.isArray(match.me?.circleChat);
 const log=evil?match.me.circleChat:match.chat;
 const active=match.paused===null&&match.me?.alive&&(evil||match.phase==='day');
 return panel(evil?'Private Conspiracy chat':'Assembly chat',`<ol class="kt-log">${[...log].reverse().map(row=>`<li><strong>${h(name(row.seat))}</strong> ${h(row.text)}</li>`).join('')}</ol>`+
 (active?form('chat',field('Message','<input name="text" maxlength="360" required autocomplete="off">'),'Send'):'<p class="kt-muted">Chat opens in the appropriate phase.</p>'));
}
function playView(match){
 const result=match.winner?panel('Final verdict',`<p class="gh-verdict">${h(match.winner==='shishupala'?'Shishupala':factions[match.winner])} wins</p><p>${h(reasonText[match.reason])}</p>${match.winner!=='shishupala'&&match.personal.length?`<p>Co-winner · ${h(match.personal.map(name).join(', '))}</p>`:''}${state.manager?btn('Open next lobby','replay','',true):''}`,'kt-result'):'';
 return `<div class="kt-phase"><strong>${h(phases[match.phase])}</strong><span>${h(phaseHelp[match.phase])}</span></div><div class="kt-grid kt-table"><div class="kt-stack">${result}${panel('Sacred Jyoti',`<ul class="kt-seals gh-jyoti">${match.lights.map((on,i)=>`<li class="kt-seal ${on?'':'broken'}"><span aria-hidden="true">${on?'✦':'◇'}</span> ${jyoti[i]}<small>${on?'Lit':'Dark'}</small></li>`).join('')}</ul><p>Rekindles left · ${match.rekindles} ${match.phase==='day'?' · Each ballot needs '+match.majority+' votes':''}</p>`)}${seatsView(match)}${panel('Public ledger',`<ol class="kt-log">${[...match.ledger].reverse().map(row=>`<li>Round ${row.day} · ${h(ledgerLine(row))}</li>`).join('')}</ol>`)}</div><div class="kt-stack">${privateView(match)}${chat(match)}${voice()}${state.manager&&!match.winner?panel('Host controls',btn(match.paused===null?'Pause timer':'Resume timer','pause')):''}</div></div>`;
}
function render(){
 deferred=false;app.innerHTML=hero()+(state?(state.match?playView(state.match):lobby()):entrance());
 paintClock();
}
function parse(fields){return Object.fromEntries(Object.keys(defaultConfig).map(key=>[key,Number(fields.get(key))]));}
app.addEventListener('input',event=>{
 if(event.target.name!=='size')return;
 const size=Number(event.target.value);
 if(Number.isInteger(size)&&size>=4&&size<=25)event.target.form.querySelector('[data-budget]').innerHTML=budget(size);
});
app.addEventListener('focusout',()=>setTimeout(()=>{
 if(deferred&&!document.activeElement?.closest('#kt-app form'))render();
},0));
app.addEventListener('submit',event=>{
 const kind=event.target.dataset.form;if(!kind)return;
 event.preventDefault();const fields=new FormData(event.target);
 if(kind==='create'){
  const input={...parse(fields),name:fields.get('name'),avatar:fields.get('avatar'),password:fields.get('password'),
   fill:fields.has('fill'),game:'kootneeti'};
  void send(group?'groupStart':'create',input);return;
 }
 if(kind==='settings'){void send(kind,{config:parse(fields)});return;}
 if(kind==='voice'){void send(kind,{voice:Object.fromEntries(fields)});return;}
 if(kind==='join'||kind==='watch'){
  code=uppercase(fields.get('code'));password=String(fields.get('password')??'').trim();
  void send(kind,{name:fields.get('name'),avatar:fields.get('avatar')});return;
 }
 const match=state.match;
 if(kind==='chat'){void send(kind,{text:fields.get('text'),phaseId:match.phaseId,channel:match.phase==='night'&&match.me.circleChat?'circle':'council'});return;}
 const {count,kind:type}=match.me.choices[kind]??{};
 if(!count)return;
 const values=fields.getAll('target').filter(Boolean).map(value=>type==='jyoti'?Number(value):value);
 void send(kind,{phaseId:match.phaseId,value:count===1?values[0]:values});
});
app.addEventListener('click',event=>{
 const button=event.target.closest('[data-action]');if(!button)return;
 const {action,seat}=button.dataset;
 if(action==='card'||action==='gallery'){
  dialog.innerHTML='<form method="dialog" class="gh-dialog-close"><button class="button">Close</button></form>'+
    (action==='card'?roleCard(seat):gallery(state?.config.size));
  dialog.showModal();return;
 }
 if(action==='invite'){
  const url=new URL(group?groupHref:`/mayasabha?room=${encodeURIComponent(code)}`,location.origin).href;
  void navigator.clipboard.writeText(url).then(()=>message('Invite copied.')).catch(()=>message(url,true));return;
 }
 if(action==='enter'){state=null;render();app.querySelector('[name=name]')?.focus();return;}
 if(action==='pass'){void send(seat,{value:'pass',phaseId:state.match.phaseId});return;}
 if(action==='replace'&&!confirm('Replace this offline player with a bot for the rest of the match?'))return;
 void send(action,{seat});
});
async function refresh(){
 if(!code||!state||busy||polling)return;
 polling=true;const token=++sequence;
 try{accept(await call('view'),token);}
 catch(error){if(token>=applied){if(error.status===404||error.status===403){state=null;render();}message(error.message);}}
 finally{polling=false;}
}
async function boot(){
 if(/^K[0-9A-F]{8}$/.test(code)&&(group||localStorage.getItem(seatKey())||sessionStorage.getItem(watcherKey()))){
  try{const next=await call('view');remember(next);accept(next,++sequence,true);return;}
  catch(error){message(error.message);}
 }
 render();
}
setInterval(paintClock,300);
setInterval(()=>{void refresh();},2400);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refresh();});
void boot();
