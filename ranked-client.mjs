const $=id=>document.getElementById(id);
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const number=new Intl.NumberFormat(undefined,{maximumFractionDigits:2});
const signed=new Intl.NumberFormat(undefined,{maximumFractionDigits:2,signDisplay:'exceptZero'});
const names=new Intl.DisplayNames([navigator.language],{type:'region',fallback:'none'});
const preferredCountries=['IN','GB','US','CA','AU','AE','SG','DE','NZ','IE'];
const regionCodes=('AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW').split(' ');
const countries=[...preferredCountries,...regionCodes.filter(code=>!preferredCountries.includes(code))
  .sort((a,b)=>names.of(a).localeCompare(names.of(b)))];
const options='<option value="">Select country</option>'+countries.map(code=>'<option value="'+code+'">'+esc(names.of(code))+'</option>').join('');
document.querySelectorAll('select.countries').forEach(select=>{select.innerHTML=options;});
const initial=new URLSearchParams(location.search);
const profilePage=initial.get('account')==='profile';
let jumpToResults=location.hash==='#personal';
let rememberedGame,rememberedTrack;
try{
  rememberedGame=localStorage.getItem('patte-ranked-game');
  rememberedTrack=localStorage.getItem('patte-ranked-track');
}catch{}
const preferredTrack=initial.get('results')??(initial.has('game')?null:rememberedTrack);
let historyTrack=preferredTrack==='bot'?'bot':'human';
let firebase,auth,authSDK,settings,profile=null,scope='global',searching=false,pollTimer,polling=false,queueBusy=false,queueRevision=0,requestNo=0,next=null,personal=null;
function message(text='',error=false){$('rank-message').textContent=text;$('rank-message').dataset.error=String(error);}
async function api(action,data={}){
  const response=await fetch('/api/ranked',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...data})});
  const body=await response.json();
  if(!response.ok)throw Object.assign(new Error(body.error||'Ranked play is temporarily unavailable.'),{status:response.status});
  return body;
}
const authErrors={'auth/invalid-credential':'Check your email and password and try again.',
  'auth/weak-password':'Choose a password with at least six characters.',
  'auth/popup-blocked':'Allow the Google sign-in pop-up, or use email and password.',
  'auth/popup-closed-by-user':'The Google sign-in window closed. Try again when ready.',
  'auth/too-many-requests':'Too many attempts. Try again later.',
  'auth/email-already-in-use':'This email has an account. Sign in or reset the password.',
  'auth/account-exists-with-different-credential':'Sign in using the method you originally used for this email.'};
function report(error){message(authErrors[error.code]??(error.code?'Sign-in could not be completed. Try again.':error.message),true);}
function bind(id,callback,event='click'){
  $(id).addEventListener(event,async e=>{
    if(event==='submit')e.preventDefault();
    const button=e.submitter??(event==='click'&&e.currentTarget.tagName==='BUTTON'?e.currentTarget:null);
    if(button)button.disabled=true;
    try{await callback(e);}catch(error){report(error);}
    finally{if(button)button.disabled=false;updateFind();}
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
  $('standing-title').textContent=format?'Your standing · '+format.name:'Your standing';
  $('format').textContent=format?format.seats+' seats · '+(gameId()==='poker'?'20 hands or last player standing · play chips':gameId()==='bhikar'?'luck-based results':'standard ranked rules'):'';
  updateFind();
}
function showProfile(row){
  profile=row;
  $('signin').hidden=Boolean(row);
  $('profile').hidden=!row;
  $('personal').hidden=!row?.name;
  if(row){
    const form=$('profile-form');
    for(const field of ['name','country','state'])form.elements[field].value=row[field]??'';
    form.elements.listed.checked=row.listed;
    $('profile-label').textContent=row.name?'Profile · '+row.name:'Choose your public name';
    $('profile').open=profilePage||!row.name;
    const region=$('region-filter').elements;
    if(!region.country.value)region.country.value=row.country??'';
    if(!region.state.value)region.state.value=row.state??'';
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
    $('board').replaceChildren();$('board-note').textContent='Choose a region, then select Apply.';
    $('paging').hidden=$('near-section').hidden=true;
    return;
  }
  const data=await api('leaderboard',{game:gameId(),scope,...region,cursor});
  if(revision===requestNo){
    paintBoard(data,cursor===null);
    if(profile?.name&&jumpToResults){
      jumpToResults=false;
      $('personal').scrollIntoView({block:'start'});
    }
  }
}
async function openSession(user,refresh=false){
  if(!user)return;
  if(refresh)await user.reload();
  if(!user.emailVerified){$('verification').hidden=false;message('Verify your email, then return to Patte.');return;}
  $('verification').hidden=true;
  const latest=await api('login',{token:await user.getIdToken(true)});
  if(initial.get('account')==='premium'){location.replace('/premium');return;}
  showProfile(latest.profile);
  if(!profilePage)showQueue(latest);
  if(initial.get('resume')==='1')message('Sign-in restored. If a table was interrupted, search again.');
  await loadBoard();
}
function setupAuth(){
  bind('google',async()=>{message();await authSDK.signInWithPopup(auth,new authSDK.GoogleAuthProvider());});
  bind('credentials',async e=>{
    message();
    const {email,password}=inputs($('credentials'));
    if(e.submitter?.value==='register'){
      const result=await authSDK.createUserWithEmailAndPassword(auth,email,password);
      await authSDK.sendEmailVerification(result.user);
      message('Verification email sent. Tap the link, then return here.');
    }else await authSDK.signInWithEmailAndPassword(auth,email,password);
    $('credentials').elements.password.value='';
  },'submit');
  bind('reset',async()=>{
    const input=$('credentials').elements.email;
    if(!input.reportValidity())return;
    await authSDK.sendPasswordResetEmail(auth,input.value);
    message('If this email has an account, check your inbox for a reset link.');
  });
  bind('verify-again',()=>openSession(auth.currentUser,true));
  bind('resend',async()=>{if(auth.currentUser){await authSDK.sendEmailVerification(auth.currentUser);message('Verification email sent.');}});
  const logout=async()=>{
    try{await api('logout');}catch(error){if(error.status!==401)throw error;}
    await authSDK.signOut(auth);
    queueRevision++;showQueue({});showProfile(null);$('verification').hidden=true;message('Signed out.');
    await loadBoard();
  };
  bind('switch-account',logout);
  bind('signout',logout);
}
bind('profile-form',async()=>{
  const form=$('profile-form'),data=inputs(form);
  data.listed=form.elements.listed.checked;
  const res=await api('profile',data);
  queueRevision++;showProfile(res.profile);showQueue({});$('profile').open=false;message('Profile saved.');
  await loadBoard();
},'submit');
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
  scope=button.dataset.scope;
  for(const item of document.querySelectorAll('[data-scope]'))item.setAttribute('aria-pressed',String(item===button));
  $('region-filter').hidden=scope==='global';
  $('state-filter').hidden=scope!=='state';
  void loadBoard().catch(report);
}));
try{
  settings=await api('config');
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
    const sdk='https://www.gstatic.com/firebasejs/13.4.0/';
    const [firebaseApp, sdkAuth]=await Promise.all([import(sdk+'firebase-app.js'),import(sdk+'firebase-auth.js')]);
    authSDK=sdkAuth;
    auth=sdkAuth.getAuth(firebaseApp.initializeApp(firebase));
    $('signin').hidden=false;
    setupAuth();
    authSDK.onAuthStateChanged(auth,user=>{
      if(user)void openSession(user).catch(report);
      else void loadBoard().catch(report);
    });
  }
}catch(error){report(error);}
