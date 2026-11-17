const app=document.querySelector('#app'), feedback=document.querySelector('#feedback');
const adminPage=location.pathname==='/admin';
const invite=new URLSearchParams(location.search).get('room')?.toUpperCase();
const symbols=['♠','♥','♦','♣'];
const labelRank=n=>({0:'★',1:'A',11:'J',12:'Q',13:'K'}[n]||n);
const face=card=>card?.split(':')[0];
const caption=card=>{const c=face(card);return c?(c.startsWith('0')?'★':labelRank(Number(c.slice(0,-1)))+c.slice(-1)):'';};
const h=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let id=localStorage.patteId, name=localStorage.patteName||'', catalog={}, room=null, queue=null;
let game='saat',size=2,allowBots=false,locked=false,version=0,selected=[],claimRank=null;
let admin=null,adminGame='saat',messageTimer,resume=false,suppressInvite=false;
const button=(text,action,variant='',attributes='')=>'<button type="button" class="button '+variant+'" data-action="'+action+'" '+attributes+'>'+text+'</button>';
const control=(text,action,value,variant='')=>button(text,'move',variant,'data-move="'+action+'"'+
  (value===undefined?'':' data-value="'+h(JSON.stringify(value))+'"'));
const teamGame=key=>['mendhi','ladis'].includes(key);
const player=(index)=>h(room.seats[index]?.name??'Seat '+(index+1));
const sizeText=sizes=>sizes.length===1?sizes[0]+' players':sizes[0]+'–'+sizes.at(-1)+' players';
function toast(message){
  clearTimeout(messageTimer);
  feedback.textContent=message;
  feedback.hidden=!message;
  if(message) messageTimer=setTimeout(()=>{feedback.hidden=true;},5500);
}
async function request(path,action,data={}){
  const response=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,id,...data})});
  const body=await response.json();
  if(!response.ok) throw Error(body.error||'Could not connect.');
  return body;
}
const api=(action,data={})=>request('/api',action,{code:room?.code,...data});
const manage=(action,data={})=>request('/api/admin',action,data);
function sizes(key,value){
  return '<label class="field">Seats<select id="size">'+catalog[key].sizes.map(n=>'<option '+(n===value?'selected':'')+'>'+n+'</option>').join('')+'</select></label>';
}
const gamesSelect=(key)=>'<label class="field">Game<select id="lobby-game">'+Object.entries(catalog).map(([k,g])=>'<option value="'+k+'" '+(k===key?'selected':'')+'>'+h(g.name)+'</option>').join('')+'</select></label>';
function card(value,action,index){
  const classes='playing-card '+(!value?'back':/[♥♦]/.test(value)?'red':'')+(selected.includes(value)?' selected':'');
  const content=value?caption(value):'✦';
  if(!action) return '<span class="'+classes+'">'+content+'</span>';
  return '<button type="button" class="'+classes+'" aria-label="'+h(value?caption(value):'Draw covered card '+(index+1))+'" data-action="'+
    (action==='select'?'select':'move')+'" data-move="'+action+'" data-value="'+h(JSON.stringify(value??index))+'">'+content+'</button>';
}
function home(){
  const active=catalog[game];
  const tiles=Object.entries(catalog).map(([key,g],i)=>'<button class="tile '+(key===game?'active':'')+
    '" data-action="game" data-game="'+key+'" aria-pressed="'+(key===game)+'"><span class="suit-mark">'+symbols[i%4]+
    '</span><h3>'+h(g.name)+'</h3><small>'+h(g.type)+' · '+sizeText(g.sizes)+'</small></button>').join('');
  app.innerHTML='<section class="hero"><div><h1>Play Indian<br><em>card games.</em></h1><p>Pick a game, invite friends, or take a seat against the computer.</p>'+
    '<div class="actions"><a class="button gold" href="#games">Choose a game</a></div></div><div class="art" aria-hidden="true"><span class="art-card">✺</span><span class="art-card"><i>7</i>♥</span></div></section>'+
    '<section class="panel quick"><form id="nick-form"><label class="field">Your nickname<input id="nickname" maxlength="24" autocomplete="nickname" value="'+h(name)+'" placeholder="Enter a nickname"></label>'+
    (invite&&!suppressInvite?button('Join invited table','invite','primary'):resume?button('Resume table','resume','primary'):'')+'</form>'+
    '<form id="join-form"><label class="field">Room code<input id="join-code" maxlength="8" placeholder="8-character code"></label><button class="button">Join room</button></form></section>'+
    (queue?'<section class="panel queue"><p>Waiting for a table · '+queue.count+'/'+queue.size+' seats'+(queue.allowBots?' · bots can fill spare seats':'')+'</p>'+button('Cancel search','cancel')+'</section>':'')+
    '<section id="games"><div class="catalog-heading"><h2 class="section-title">Find your table</h2></div><div class="catalog">'+tiles+'</div></section>'+
    '<section id="selection" class="panel selection"><div><h2>'+h(active.name)+'</h2><p class="subtle">'+h(active.native)+' · '+sizeText(active.sizes)+'</p></div>'+
    '<p>'+h(active.rules)+'</p><div class="actions">'+sizes(game,size)+'</div><div class="actions">'+button('Play with bots','solo','primary')+
    button('Create private room','create')+button('Find public table','queue')+'</div><label class="inline-check"><input type="checkbox" id="allow-bots" '+(allowBots?'checked':'')+'> Allow bots to fill empty seats in public matches</label></section>';
}
function roomHead(){
  return '<div class="room-head"><div><h1 class="room-title">'+h(catalog[room.game].name)+'</h1><p class="subtle">'+
    (room.mode==='private'?'Private room '+room.code:room.mode==='solo'?'Playing with bots':'Public table')+
    ' · '+room.seats.length+'/'+room.size+' seats</p></div><div class="actions">'+
    (room.mode==='private'?button('Copy invite','copy'):'')+button('Report','report')+button('Leave table','leave')+'</div></div>';
}
function lobby(){
  const host=room.seat===room.adminSeat;
  const slots=Array.from({length:room.size},(_,i)=>{
    const seat=room.seats[i];
    const changes=host&&seat?(seat.bot?button('Remove bot','removeBot','','data-index="'+i+'"'):'')+
      (i<room.seats.length-1?button('Swap down','swap','','data-index="'+i+'"'):''):'';
    return '<div class="lobby-seat"><span>'+h(seat?.name||'Open seat')+
      (i===room.seat?' (you)':'')+(teamGame(room.game)?' · Team '+(i%2+1):'')+'</span><div class="actions">'+changes+'</div></div>';
  }).join('');
  const boards=Object.entries(room.scorecards).map(([k,p])=>h(catalog[k].name)+' · '+p.join(' / ')).join(' | ');
  app.innerHTML=roomHead()+'<section class="panel"><h2>Lobby</h2><div class="lobby-seats">'+slots+'</div>'+
    (boards?'<p class="subtle">'+boards+'</p>':'')+
    (!host?'<p>The host will start the hand.</p>':'<div class="actions">'+gamesSelect(game)+sizes(game,size)+button('Apply','settings')+'</div>'+
    '<div class="actions hand">'+button('Start hand','start','primary',room.seats.length===room.size?'':'disabled')+
    button('Add bot','addBot','',''+(room.seats.length===room.size?'disabled':''))+'</div>')+'</section>';
}
function visibleTable(g){
  if(g.key==='badaam') return symbols.map(s=>'<div class="row">'+Array.from({length:13},(_,i)=>g.layout.includes((i+1)+s)?card((i+1)+s):'<span class="blank"></span>').join('')+'</div>').join('');
  if(g.key==='rummy') return '<div class="actions"><span>Cut joker</span>'+card(g.cut)+'<span>Open pile</span>'+(g.discard?card(g.discard):'Empty')+
    '<span>Draw pile · '+g.stockCount+'</span></div>';
  if(g.key==='bluff'&&g.phase==='challenge') return '<p>'+player(g.claim.seat)+' claims '+g.claim.count+' × '+labelRank(g.claim.rank)+' · '+g.pileCount+' in pile</p>';
  let content=g.center?.length?'<div class="cards">'+g.center.map(item=>card(item.card)).join('')+'</div>':'';
  if(g.key==='saat'&&g.covered[1-room.seat]?.some(x=>x.back))
    content+='<p class="subtle">Opponent’s table cards</p><div class="cards">'+g.covered[1-room.seat].filter(x=>x.back).map(x=>card(x.card)).join('')+'</div>';
  if(g.last) content+='<p class="subtle">'+player(g.last.seat)+' · '+g.last.cards.map(c=>h(caption(c))).join(' · ')+'</p>';
  if(g.key==='mendhi') content+='<p>Tens captured · '+g.tens.join(' / ')+'</p>';
  if(g.debts) content+='<p>Kalya debt · '+g.debts.map(n=>n>=16?Math.floor(n/16)+' Ladoo + '+n%16:n).join(' / ')+' · Hand value '+g.stake+'</p>';
  if(g.penalty) content+='<p>Cards to pay · '+g.penalty+'</p>';
  return content;
}
function playControls(g){
  const o=g.options;
  let html='';
  if(o.hukum) html+=o.hukum.map(s=>control('Hukum '+s,'hukum',s,'primary')).join('');
  if(o.pass) html+=control('Pass','pass');
  if(o.flip) html+=control('Flip top card','flip',undefined,'primary');
  if(o.challenge) html+=control('Challenge!','challenge',undefined,'primary');
  if(o.raise) html+=o.raise.map(n=>control('Vakkhai · '+n,'raise',n)).join('');
  if(o.continue) html+=control('Continue','continue',undefined,'primary');
  if(o.draw) html+=o.draw.map(d=>control(d==='stock'?'Draw covered card':'Take open card','draw',d,'primary')).join('');
  if(o.drop) html+=control('Drop hand','drop');
  if(o.take) html+='<p>Draw from '+player(o.from)+'</p><div class="cards">'+o.take.map(i=>card(null,'take',i)).join('')+'</div>';
  if(o.claim){
    const chosen=o.claim.includes(claimRank)?claimRank:o.claim[0];
    html+='<label class="field">Claim<select id="claim-rank">'+o.claim.map(n=>'<option value="'+n+'" '+(n===chosen?'selected':'')+'>'+labelRank(n)+'</option>').join('')+'</select></label>'+
      button('Play selected cards','claim','primary',selected.length?'':'disabled');
  }
  if(o.discard&&selected.length){
    html+=control('Discard '+caption(selected[0]),'discard',selected[0],'primary')+
      control('Declare with '+caption(selected[0])+' as finish card','show',selected[0]);
  }
  return '<div class="actions">'+html+'</div>';
}
function table(){
  const g=room.gameState, o=g.options, mine=g.turn===room.seat;
  let status=mine?'Your turn':player(g.turn)+'’s turn';
  if(g.phase==='hukum') status=mine?(g.key==='mendhi'?'Choose a card to hide as Hukum':'Choose Hukum'):player(g.turn)+' is choosing Hukum';
  if(g.phase==='pull') status=mine?'Return a different card to complete the exchange':player(g.turn)+' is exchanging a card';
  if(g.phase==='raise') status=mine?'Raise the hand value or continue':player(g.turn)+' is considering Vakkhai';
  if(g.phase==='challenge') status='Challenge window open';
  if(g.phase==='result') status=g.matchWinners?.length?'Match winner · '+g.matchWinners.map(player).join(' & '):
    g.handWinners?.length?'Hand winner · '+g.handWinners.map(player).join(' & '):'Hand complete';
  let seats=room.seats.map((seat,i)=>'<div class="seat-label '+(g.turn===i&&g.phase!=='result'?'active':'')+'"><strong>'+
    player(i)+(i===room.seat?' (you)':'')+'</strong><small>'+(seat.away?'Bot covering · ':'')+
    (teamGame(g.key)?'Team '+(i%2+1)+' · ':'')+g.points[teamGame(g.key)?i%2:i]+' pts · '+g.counts[i]+' cards'+
    (g.quotas?' · '+g.won[i]+'/'+g.quotas[i]+' tricks':'')+'</small></div>').join('');
  const hand=[...g.hand].sort((a,b)=>face(a).slice(-1).localeCompare(face(b).slice(-1))||
    Number(face(a).slice(0,-1))-Number(face(b).slice(0,-1)));
  const clickCard=c=>o.play?.includes(c)?'play':o.hide?.includes(c)?'hide':o.return?.includes(c)?'return':
    o.claim||o.discard?.includes(c)?'select':null;
  const cards=g.phase==='result'?'':hand.length?'<section class="hand"><h3>Your hand</h3><div class="cards">'+hand.map(c=>card(c,clickCard(c))).join('')+'</div></section>':'';
  const own=g.key==='saat'&&g.phase!=='result'&&g.covered[room.seat]?.some(x=>x.back)?
    '<section class="hand"><h3>Your table cards</h3><div class="cards">'+g.covered[room.seat].filter(x=>x.back).map(x=>card(x.card,clickCard(x.card))).join('')+'</div></section>':'';
  const next=g.phase==='result'&&room.seat===room.adminSeat?'<div class="actions hand">'+button(g.matchWinners.length?'New match':'Next hand','start','primary')+
    (room.mode==='private'?button('Back to lobby','lobby'):'')+'</div>':'';
  const rankName=g.loser!=null?'<p>Last holding cards · '+player(g.loser)+'</p>':'';
  const history=g.history.length?'<details class="panel history"><summary>Scorecard</summary><table><thead><tr><th>Hand</th>'+
    (teamGame(g.key)?'<th>Team 1</th><th>Team 2</th>':room.seats.map((_,i)=>'<th>'+player(i)+'</th>').join(''))+
    '</tr></thead><tbody>'+g.history.map((entry,i)=>'<tr><td>'+(i+1)+'</td>'+entry.delta.map(n=>'<td>'+n+'</td>').join('')+'</tr>').join('')+'</tbody></table></details>':'';
  app.innerHTML=roomHead()+'<div class="seat-list">'+seats+'</div><section class="felt"><p class="status"><strong>'+status+'</strong>'+
    (g.trump?' · Hukum '+g.trump:'')+(g.trumpCard?' · '+caption(g.trumpCard):'')+'</p>'+
    (g.notice?'<p>'+h(g.notice)+'</p>':'')+rankName+
    (g.pulled?'<p>You pulled '+caption(g.pulled)+'.</p>':'')+visibleTable(g)+
    (g.declared?g.declared.map(group=>'<div class="cards">'+group.map(c=>card(c)).join('')+'</div>').join(''):'')+'</section>'+
    cards+own+playControls(g)+next+history+'<details class="panel"><summary>How to play</summary><p>'+h(g.help)+'</p></details>';
}
function dashboard(){
  if(!admin){
    app.innerHTML='<h1 class="room-title">Site admin</h1><form id="admin-login" class="panel"><div class="actions"><label class="field">Password<input id="admin-password" type="password" required></label><button class="button primary">Sign in</button></div></form>';
    return;
  }
  const rules=admin.rules[adminGame];
  const access=admin.availability[adminGame];
  const fields=Object.entries(catalog[adminGame].fields).map(([key,field])=>typeof field.value==='boolean'?
    '<label><input data-field="'+key+'" type="checkbox" '+(rules[key]?'checked':'')+'>'+h(field.label)+'</label>':
    '<label class="field">'+h(field.label)+'<input data-field="'+key+'" type="number" min="'+field.min+'" max="'+field.max+'" value="'+rules[key]+'" required></label>').join('');
  app.innerHTML='<div class="room-head"><h1 class="room-title">Site admin</h1>'+button('Sign out','adminLogout')+'</div><div class="admin-grid"><section class="panel"><h2>Game rules</h2>'+
    '<form id="admin-rules">'+gamesSelect(adminGame)+fields+'<label class="field">Player help<textarea maxlength="2500" id="rule-help" required>'+h(rules.help)+'</textarea></label>'+
    '<div class="actions"><button class="button primary">Save for new matches</button>'+
    button('Restore previous version','restore','',admin.history[adminGame]?'':'disabled')+'</div></form><details class="hand"><summary>Availability</summary>'+
    '<div class="hand"><label><input id="access-game" type="checkbox" '+(access.enabled?'checked':'')+'> Allow new tables</label>'+
    '<label><input id="access-public" type="checkbox" '+(access.public?'checked':'')+'> Allow public matchmaking</label>'+button('Save availability','availability')+'</div></details>'+
    '</section><section class="panel"><h2>Active tables</h2><div class="lobby-seats">'+
    (admin.rooms.length?admin.rooms.map(r=>'<div class="lobby-seat"><span>'+h(r.code)+' · '+h(catalog[r.game].name)+' · '+r.players+'</span>'+
      button('Close','closeRoom','','data-room="'+h(r.code)+'"')+'</div>').join(''):'<p>There are no rooms yet.</p>')+'</div>'+button('Refresh tables','adminRefresh')+
      '<div class="hand"><h2>Player reports</h2>'+admin.reports.map(r=>'<p>'+h(r.code)+' · '+h(r.reason)+'</p>'+
      button('Dismiss','dismiss','','data-key="'+h(r.key)+'"')).join('')+(admin.reports.length?'':'<p>No reports.</p>')+'</div></section></div>';
}
function render(){
  if(adminPage) dashboard();
  else if(!room) home();
  else if(room.lobby) lobby();
  else table();
}
function update(out){
  if(out.code){
    const first=room?.code!==out.code;
    if(out.gameState?.phase!==room?.gameState?.phase||out.gameState?.turn!==room?.gameState?.turn) selected=[];
    if(JSON.stringify(room)===JSON.stringify(out)) return;
    room=out;queue=null;resume=false;
    sessionStorage.setItem('patteTable',out.code);
    if(first){game=out.game;size=out.size;window.scrollTo(0,0);}
  }else{
    if(JSON.stringify(queue)===JSON.stringify(out.queued?out:null)&&!room) return;
    room=null;queue=out.queued?out:null;
  }
  render();
}
async function signGuest(){
  if(!name.trim()){
    document.querySelector('#nickname')?.focus();throw Error('Enter a nickname first.');
  }
  const guest=await api('guest',{name});
  id=guest.id;name=guest.name;
  localStorage.setItem('patteId',id);localStorage.setItem('patteName',name);
}
async function operate(fn){
  if(locked) return;
  locked=true;version++;
  try{await fn();}catch(error){toast(error.message);}
  finally{locked=false;}
}
app.addEventListener('change',event=>{
  const el=event.target;
  if(el.id==='size') size=Number(el.value);
  if(el.id==='allow-bots') allowBots=el.checked;
  if(el.id==='claim-rank') claimRank=Number(el.value);
  if(el.id==='lobby-game'){
    if(adminPage) adminGame=el.value;
    else {game=el.value;size=catalog[game].sizes.find(n=>n>=room.seats.filter(p=>!p.bot).length)??catalog[game].sizes[0];}
    render();
  }
});
app.addEventListener('input',event=>{if(event.target.id==='nickname') name=event.target.value;});
app.addEventListener('submit',event=>{
  event.preventDefault();
  operate(async()=>{
    if(event.target.id==='join-form'){
      const code=document.querySelector('#join-code').value.trim().toUpperCase();
      await signGuest();update(await api('join',{code}));
    }else if(event.target.id==='admin-login'){
      await manage('login',{password:document.querySelector('#admin-password').value});
      admin=await manage('get');render();
    }else if(event.target.id==='admin-rules'){
      const rules={help:document.querySelector('#rule-help').value};
      for(const input of event.target.querySelectorAll('[data-field]')) rules[input.dataset.field]=input.type==='checkbox'?input.checked:Number(input.value);
      await manage('save',{game:adminGame,rules});admin=await manage('get');render();toast('Rules saved for new matches.');
    }
  });
});
app.addEventListener('click',event=>{
  const el=event.target.closest('[data-action]');
  if(!el||el.disabled||locked) return;
  const action=el.dataset.action;
  if(action==='game'){
    game=el.dataset.game;size=catalog[game].sizes.includes(4)?4:catalog[game].sizes[0];render();
    document.querySelector('#selection').scrollIntoView({block:'nearest'});return;
  }
  if(action==='select'){
    const value=JSON.parse(el.dataset.value), multiple=Boolean(room.gameState.options.claim);
    selected=selected.includes(value)?selected.filter(c=>c!==value):multiple?[...selected,value].slice(-4):[value];
    render();return;
  }
  operate(async()=>{
    if(adminPage){
      if(action==='adminLogout'){await manage('logout');admin=null;render();return;}
      if(action==='closeRoom'&&confirm('Close this table for every player?')) await manage('close',{code:el.dataset.room});
      if(action==='restore'&&confirm('Restore the previous rules for new matches?')) await manage('restore',{game:adminGame});
      if(action==='dismiss') await manage('dismiss',{key:el.dataset.key});
      if(action==='availability') await manage('availability',{game:adminGame,enabled:document.querySelector('#access-game').checked,
        public:document.querySelector('#access-public').checked});
      admin=await manage('get');render();return;
    }
    if(action==='copy'){
      const url=new URL(location.origin);
      url.searchParams.set('room',room.code);
      try{await navigator.clipboard.writeText(url.href);toast('Invite link copied.');}
      catch{prompt('Copy this invite link',url.href);}
      return;
    }
    if(action==='report'){
      const reason=prompt('What happened at this table?');
      if(reason?.trim()){await api('report',{reason});toast('Report sent.');}
      return;
    }
    let out;
    if(['solo','create','queue','invite'].includes(action)){
      await signGuest();
      out=action==='invite'?await api('join',{code:invite}):await api(action,{game,size,allowBots});
    }else if(action==='resume'){
      out=await api('get',{code:sessionStorage.getItem('patteTable')});
    }else if(action==='move'){
      const value=el.dataset.value===undefined?undefined:JSON.parse(el.dataset.value);
      if(el.dataset.move==='show'&&!confirm('Declare this hand? An invalid declaration costs 80 points.')) return;
      out=await api('move',{move:el.dataset.move,value});selected=[];
    }else if(action==='claim'){
      out=await api('move',{move:'claim',value:{rank:Number(document.querySelector('#claim-rank').value),cards:selected}});selected=[];
    }else{
      const index=Number(el.dataset.index);
      out=await api(action,{game,size,index,other:index+1});
      if(action==='leave'){
        sessionStorage.removeItem('patteTable');suppressInvite=true;
        history.replaceState(null,'','/');
      }
    }
    update(out);
  });
});
let checking=false;
setInterval(async()=>{
  if(adminPage||locked||checking||(!room&&!queue)||!id) return;
  checking=true;
  const revision=version;
  try{
    const out=await api(room?'get':'status');
    if(revision===version&&!locked) update(out);
  }catch(error){
    if(revision===version&&!locked){
      toast(error.message);
      if(error.message==='Table not found.') update({});
    }
  }finally{checking=false;}
},420);
async function boot(){
  try{
    catalog=await request('/api/catalog','get');
    if(adminPage) try{admin=await manage('get');}catch{}
    else if(id){
      const last=invite||sessionStorage.getItem('patteTable');
      if(last) try{update(await api('get',{code:last}));}catch{resume=false;}
    }
    render();
  }catch(error){toast(error.message);}
}
boot();
