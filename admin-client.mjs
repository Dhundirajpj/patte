const $=id=>document.getElementById(id);
const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const time=value=>new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'}).format(value);
const number=new Intl.NumberFormat();
const flag=value=>value?'On':'Paused';
const modeNames={private:'Friends',public:'Public',solo:'Solo',ranked:'Ranked'};
const labels={privateRooms:'New friend rooms',soloRooms:'New solo rooms',publicMatching:'Public matchmaking',rankedMatching:'Ranked matchmaking',
  publicReactions:'Quick reactions at public tables',ads:'Ads on Card Guides',premiumSales:'New Premium subscriptions'};
const panel=$('panel');
const endpoint=document.body.dataset.api;
const google=JSON.parse(document.body.dataset.google);
let data, tab='overview', game='saat', mode='', roomSearch='', reportFilter='open', busy=false, signWithGoogle;

function notice(message='',problem=false){
  $('feedback').textContent=message;
  $('feedback').hidden=!message;
  $('feedback').dataset.error=String(problem);
}
async function request(action,fields={}){
  const response=await fetch(endpoint,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action,...fields}),
    signal:AbortSignal.timeout(15000)});
  const body=await response.json();
  if(!response.ok)throw Object.assign(new Error(body.error??'The request failed.'),{status:response.status});
  return body;
}

async function withBusy(work){
  if(busy)return;
  busy=true;
  const buttons=[...document.querySelectorAll('button:not(:disabled)')];
  for(const button of buttons)button.disabled=true;
  notice();
  try{await work();}
  catch(error){
    if(error.status===401&&data){data=null;render();}
    notice(error.code?'Google sign-in could not be completed. Try again.':error.message,true);
  }finally{busy=false;for(const button of buttons)button.disabled=false;}
}

function overview(){
  const {counters,settings,announcement,setup}=data;
  const totals=[['Live tables',counters.rooms],['Seated players online',counters.connected],['Waiting for a public table',counters.publicQueue],
    ['Waiting for a ranked table',counters.rankedQueue],['Open reports',data.reports.filter(row=>row.outcome==='open').length],
    ['Home page visits',counters.hits],['Matches completed',counters.games]];
  const storage={connected:'Firestore connected',local:'Local server files',loading:'Connecting to Firestore',retrying:'Reconnecting to Firestore'};
  const status=[['Settings storage',storage[setup.storage]],['Admin authentication',setup.google?'Password and approved Google account':'Admin password'],
    ['Ranked accounts',setup.ranked?'Configured':'Setup needed'],['Guide ads',setup.adServing?'Enabled':setup.adConfigured?'Paused':'Setup needed'],
    ['Razorpay',setup.billing==='off'?'Setup needed':setup.billing==='test'?'Test mode':'Live mode'],
    ['Premium checkout',setup.salesOpen?'Open':setup.salesConfigured?'Paused':'Closed in Render']];
  return '<div class="ops-number">'+totals.map(([label,value])=>'<div><span>'+label+'</span><strong>'+numberOrDash(value)+'</strong></div>').join('')+
    '</div><div class="ops-grid"><section class="ops-panel"><h2>Site controls</h2><p>Pauses affect new activity. Players already at a table can finish.</p>'+
    '<fieldset class="ops-switches" aria-label="Site switches">'+Object.entries(labels).map(([key,label])=>'<div><span><strong>'+label+
    '</strong><small>'+(['ads','premiumSales'].includes(key)&&settings[key]?'Allowed when configured':flag(settings[key]))+'</small></span><button data-action="setting" data-key="'+key+'" data-next="'+(!settings[key])+
    '" aria-label="'+(settings[key]?'Pause ':'Enable ')+label.toLowerCase()+'">'+(settings[key]?'Pause':'Enable')+'</button></div>').join('')+
    '</fieldset></section><section class="ops-panel"><h2>Service status</h2><dl class="ops-status">'+status.map(([label,value])=>'<dt>'+label+'</dt><dd>'+escape(value)+'</dd>').join('')+
    '</dl></section></div><section class="ops-panel ops-announcement"><h2>Homepage announcement</h2><p>Visitors see the announcement above the game list.</p>'+
    (announcement?.until?'<p>Current notice expires '+escape(time(announcement.until))+'.</p>':'')+
    '<form id="announcement"><label>Title<input name="title" maxlength="80" value="'+escape(announcement?.title)+'" required></label>'+
    '<label>Message<textarea name="text" maxlength="280" rows="3">'+escape(announcement?.text)+'</textarea></label>'+
    '<label>Show for<select name="minutes"><option value="0">Until removed</option><option value="60">1 hour</option><option value="240">4 hours</option>'+
    '<option value="1440">1 day</option><option value="10080">7 days</option></select></label><div class="ops-actions">'+
    '<button class="primary">Publish announcement</button>'+(announcement?'<button type="button" data-action="unpublish">Remove announcement</button>':'')+'</div></form></section>';
}
function numberOrDash(value){return Number.isFinite(value)?number.format(value):'—';}
const checked=value=>value?' checked':'';
const selected=(a,b)=>a===b?' selected':'';
const checkbox=(key,label,value)=>'<label class="inline"><input type="checkbox" name="'+escape(key)+'"'+checked(value)+'>'+escape(label)+'</label>';

function games(){
  const item=data.games[game], rules=data.rules[game], access=data.availability[game];
  const fields=Object.entries(item.fields).map(([key,field])=>typeof field.value==='boolean'?checkbox(key,field.label,rules[key]):
    '<label>'+escape(field.label)+'<input name="'+escape(key)+'" type="number" required min="'+field.min+'" max="'+field.max+'" value="'+escape(rules[key])+'"></label>').join('');
  return '<div class="ops-filters"><label>Choose a game<select id="game-select">'+Object.entries(data.games).map(([key,row])=>'<option value="'+key+'"'+
    selected(key,game)+'>'+escape(row.name)+'</option>').join('')+'</select></label></div><div class="ops-grid"><section class="ops-panel"><h2>Casual rules</h2><p>Changes apply to new matches. Ranked games use fixed rules.</p>'+
    '<form id="rules"><div class="ops-fields">'+fields+'</div><label>Player instructions<textarea name="help" required maxlength="2500" rows="5">'+escape(rules.help)+
    '</textarea></label><div class="ops-actions"><button class="primary">Save rules</button><button type="button" data-action="restore"'+
    (data.history[game]?'':' disabled')+'>Undo last rule change</button><button type="button" data-action="resetRules">Reset to defaults</button></div></form></section>'+
    '<section class="ops-panel"><h2>Availability</h2><form id="availability">'+checkbox('enabled','Allow new starts',access.enabled)+
    checkbox('public','Allow public matchmaking',access.public)+checkbox('ranked','Allow ranked matchmaking',access.ranked)+
    '<div><button class="primary">Save availability</button></div></form></section></div>';
}

function rooms(){
  return '<section class="ops-panel"><h2>Live tables</h2><p>Showing up to 200 recent tables. Use Refresh to update.</p><div class="ops-filters">'+
    '<label>Room code or game<input type="search" id="room-search" value="'+escape(roomSearch)+'"></label><label>Table type<select id="room-filter">'+
    '<option value="">All tables</option>'+Object.entries(modeNames).map(([key,label])=>'<option value="'+key+'"'+selected(key,mode)+'>'+label+'</option>').join('')+
    '</select></label></div><div id="room-list">'+roomList()+'</div></section>';
}
function roomList(){
  const rows=data.rooms.filter(row=>(!mode||row.mode===mode)&&[row.code,data.games[row.game]?.name??'Lobby'].join(' ').toLowerCase().includes(roomSearch.trim().toLowerCase()));
  const button=(action,code,label,next='',danger=false)=>'<button type="button" data-action="'+action+'" data-code="'+escape(code)+'" data-next="'+next+'"'+
    (danger?' class="danger"':'')+'>'+label+'</button>';
  return rows.map(row=>'<article class="ops-record"><div><strong>'+escape(data.games[row.game]?.name??'Lobby')+' · '+escape(row.code)+'</strong><small>'+
    escape(modeNames[row.mode]??row.mode)+' · '+(row.lobby?'Waiting lobby':row.rankedStatus??'At table')+' · '+row.humans+' online · '+row.players+' seated'+
    (row.joinsLocked?' · Invites locked':'')+(row.chatMuted?' · Chat muted':'')+'</small></div><div class="ops-actions">'+
    (row.mode==='private'?button('roomLock',row.code,row.joinsLocked?'Unlock invites':'Lock invites',!row.joinsLocked):'')+
    (['private','public'].includes(row.mode)?button('roomMute',row.code,row.chatMuted?'Unmute chat':'Mute chat',!row.chatMuted):'')+
    (row.messages?button('clearChat',row.code,'Clear chat'):'')+button('close',row.code,'Close table','',true)+'</div></article>').join('')||'<p>No matching tables.</p>';
}

function reports(){
  const options={open:'Open',reviewed:'Reviewed',dismissed:'Dismissed',all:'All reports'};
  return '<section class="ops-panel"><h2>Player reports</h2><div class="ops-filters"><label>Status<select id="report-filter">'+Object.entries(options).map(([key,label])=>
    '<option value="'+key+'"'+selected(key,reportFilter)+'>'+label+'</option>').join('')+'</select></label></div>'+
    (data.reports.filter(row=>reportFilter==='all'||row.outcome===reportFilter).map(row=>'<article class="ops-record"><div><strong>'+escape(row.code)+' · '+
    options[row.outcome]+'</strong><p>'+escape(row.reason)+'</p><small>'+escape(time(row.at))+'</small></div><div class="ops-actions">'+
    Object.entries({open:'Reopen',reviewed:'Mark reviewed',dismissed:'Dismiss'}).filter(([key])=>key!==row.outcome).map(([key,label])=>
      '<button data-action="reportStatus" data-key="'+escape(row.key)+'" data-next="'+key+'">'+label+'</button>').join('')+
    '</div></article>').join('')||'<p>No reports with this status.</p>')+'</section>';
}

function activity(){
  return '<section class="ops-panel"><h2>Change history</h2><p>Recent dashboard changes are kept here.</p><button data-action="export">Download current settings</button>'+
    (data.audit.map(row=>'<article class="ops-record"><div><strong>'+escape(row.action)+'</strong><span>'+escape(labelDetail(row.detail))+
    '</span></div><small>'+escape(row.actor)+' · '+escape(time(row.at))+'</small></article>').join('')||'<p>No changes recorded.</p>')+'</section>';
}
function labelDetail(detail){
  const [key,...rest]=detail.split(' ');
  return Object.hasOwn(labels,key)?[labels[key],...rest].join(' '):detail;
}

const pages={overview,games,rooms,reports,activity};
function render(){
  $('dashboard').hidden=$('refresh').hidden=$('sign-out').hidden=!data;
  $('login-panel').hidden=Boolean(data);
  $('version').textContent=data?'Version '+data.version:'';
  if(!data){panel.replaceChildren();return;}
  for(const item of $('sections').querySelectorAll('[data-tab]'))item.setAttribute('aria-pressed',String(item.dataset.tab===tab));
  panel.innerHTML=pages[tab]();
}

function confirmAction(title,text){
  const dialog=$('confirm');
  $('confirm-title').textContent=title;
  $('confirm-text').textContent=text;
  dialog.returnValue='';
  dialog.showModal();
  return new Promise(resolve=>dialog.addEventListener('close',()=>resolve(dialog.returnValue==='continue'),{once:true}));
}
async function change(action,fields,message){
  await request(action,fields);
  data=await request('get');
  render();
  notice(message);
}
function exportSettings(){
  const {settings,availability,rules,announcement,version}=data;
  const blob=new Blob([JSON.stringify({version,settings,availability,rules,announcement},null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob), link=document.createElement('a');
  link.href=url;link.download='patte-settings.json';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

$('sections').addEventListener('click',event=>{
  const next=event.target.closest('[data-tab]')?.dataset.tab;
  if(next&&!busy){tab=next;render();}
});
panel.addEventListener('input',event=>{
  if(event.target.id==='room-search'){roomSearch=event.target.value;$('room-list').innerHTML=roomList();}
});
panel.addEventListener('change',event=>{
  if(event.target.id==='room-filter'){mode=event.target.value;$('room-list').innerHTML=roomList();}
  if(event.target.id==='report-filter'){reportFilter=event.target.value;render();}
  if(event.target.id==='game-select'){game=event.target.value;render();}
});
panel.addEventListener('submit',event=>{
  event.preventDefault();
  const form=event.target;
  const values=Object.fromEntries(new FormData(form));
  if(form.id==='announcement')void withBusy(()=>change('announcement',{...values,minutes:Number(values.minutes)},'Announcement published.'));
  if(form.id==='availability')void withBusy(()=>change('availability',{game,enabled:values.enabled==='on',public:values.public==='on',ranked:values.ranked==='on'},'Game availability saved.'));
  if(form.id==='rules'){
    const rules={help:values.help};
    for(const [key,field] of Object.entries(data.games[game].fields))rules[key]=typeof field.value==='boolean'?values[key]==='on':Number(values[key]);
    void withBusy(()=>change('save',{game,rules},'Rules saved for new casual matches.'));
  }
});
panel.addEventListener('click',async event=>{
  const button=event.target.closest('[data-action]');
  if(!button||busy)return;
  const {action,key,code,next}=button.dataset;
  if(action==='export'){exportSettings();return;}
  const confirmations={close:['Close table '+code+'?','Players will leave the table. An ongoing ranked match ends without a rating change.'],
    clearChat:['Clear the chat?','This removes all current messages at table '+code+'.'],restore:['Undo the last rule change?','The previous rules apply to new casual matches.'],
    resetRules:['Reset to defaults?','The original rules will apply to new casual matches.']};
  if(confirmations[action]&&!await confirmAction(...confirmations[action]))return;
  const values={setting:{key,enabled:next==='true'},reportStatus:{key,outcome:next},unpublish:{title:'',text:'',minutes:0},
    roomLock:{code,enabled:next==='true'},roomMute:{code,enabled:next==='true'},clearChat:{code},close:{code},restore:{game},resetRules:{game}};
  if(Object.hasOwn(values,action))void withBusy(()=>change(action==='unpublish'?'announcement':action,values[action],'Change saved.'));
});
$('refresh').addEventListener('click',()=>void withBusy(async()=>{data=await request('get');render();}));
$('sign-out').addEventListener('click',()=>void withBusy(async()=>{await request('logout');data=null;render();notice('Signed out.');}));
$('login').addEventListener('submit',event=>{
  event.preventDefault();
  const input=event.target.elements.password;
  void withBusy(async()=>{
    const fields={password:input.value};
    input.value='';
    if(google)fields.token=await signWithGoogle();
    await request('login',fields);
    data=await request('get');render();
  });
});

try{data=await request('get');}catch(error){if(error.status!==401)notice(error.message,true);}
render();
if(google){
  const button=$('login-submit');
  button.disabled=true;
  button.textContent='Verify with Google and sign in';
  try{
    const sdk='https://www.gstatic.com/firebasejs/13.4.0/';
    const [firebase,auth]=await Promise.all([import(sdk+'firebase-app.js'),import(sdk+'firebase-auth.js')]);
    const adminAuth=auth.initializeAuth(firebase.initializeApp(google,'patte-admin'),{persistence:auth.inMemoryPersistence,popupRedirectResolver:auth.browserPopupRedirectResolver});
    signWithGoogle=async()=>{
      const provider=new auth.GoogleAuthProvider();
      provider.setCustomParameters({prompt:'select_account'});
      const result=await auth.signInWithPopup(adminAuth,provider);
      try{return await result.user.getIdToken();}finally{await auth.signOut(adminAuth);}
    };
    button.disabled=false;
  }catch{notice('Google admin sign-in is temporarily unavailable.',true);}
}
