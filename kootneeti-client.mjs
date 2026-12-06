import {characters} from './characters.mjs';
import {allowedByChaos,baseRoles,characterGuide,distribution,factions,fateRoles,maxIndependents,phases,rolePlaces,roles,seatLimits,seatMixes,seals,sides,specialistLimits,voiceRooms} from './kootneeti-roles.mjs';

const query=new URLSearchParams(location.search);
const group=/^[a-f0-9]{24}$/.test(query.get('group'))?query.get('group'):null;
const normalize=value=>String(value??'').trim().toUpperCase();
let code=normalize(query.get('room'));
const app=document.querySelector('#kt-app'), status=document.querySelector('#kt-status'), poster=document.querySelector('#kt-poster');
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
const defaultConfig={size:seatLimits.defaultSize,wild:0,day:90,vote:25,night:30,chaos:true,ghost:false,dice:true,omen:false,pool:Object.keys(roles),required:[]};
let state=null, busy=false, reconnect=false, requested=0, accepted=0, clockBias=0, statusTimer, draft='';
let password='', animateRoll=false;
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
const phaseGuide={
  day:['Deliberation','Talk it through, compare claims and decide whether to restore a seal or banish a suspect.'],
  vote:['Council vote','Choose one option. More than half the active seats must agree. You can change your vote until time runs out.'],
  night:['Night actions','Check your private action below. Save a choice or pass. Results arrive when night ends.'],
  dawn:['Dawn report','Check the public ledger for changes and Your role for any new private findings.'],
  result:['Outcome','See who won, reveal all roles, or open the next lobby.']
};
function hero(active=false){
  const match=state?.match;
  return '<section class="kt-hero '+(match?'kt-hero-live':'')+'"><div class="kt-hero-copy"><span class="kt-kicker" lang="hi">कूटनीति</span>'+
    '<h1>Kootneeti <span class="kt-subtitle">(Court Intrigue)</span></h1></div>'+
    (active?'<div class="kt-summary"><p>Table <strong>'+h(state.code)+'</strong> · '+h(match?.label??phases.lobby)+
      (match?' · Round '+match.day:'')+'</p><div class="kt-actions">'+
      (match&&!match.winner?'<strong id="kt-timer" class="kt-timer" aria-label="Phase timer"></strong>':'')+
      button('Copy invite','invite')+button('Character guide','guide')+button('Role hierarchy','hierarchy')+'</div></div>':
      '<p>Three seals hold the royal court together. Find the Hidden Circle before it breaks them.</p>'+
      '<div class="kt-actions"><a class="button primary" href="'+(code?'#kt-join':'#kt-create')+'">'+(code?'Enter table':'Create a table')+'</a>'+
      '<a class="button" href="#kt-story">The story</a><a class="button" href="#kt-rules">How to play</a>'+button('Character guide','guide')+button('Role hierarchy','hierarchy')+'</div>')+'</section>';
}
function portrait(id){
  const icon=characterGuide[id].motif;
  return '<span class="kt-portrait kt-portrait-'+id+'" aria-hidden="true"><span>'+h(icon)+'</span></span>';
}
function posterLead(id){
  const role=roles[id], guide=characterGuide[id];
  return '<div class="kt-poster-lead '+role.faction+'">'+portrait(id)+'<div><span class="kt-devanagari" lang="hi">'+h(guide.script)+
    '</span><h3>'+h(role.name)+'</h3><p>'+h(factions[role.faction])+'</p><span class="kt-role-place">'+
    h(sides[role.faction].label)+' · '+h(rolePlaces[id])+'</span></div></div>';
}
function factionHeading(key,side){
  const count=Object.values(side.groups).flat().length;
  return '<p class="kt-side-count">'+h(side.label)+' · '+count+' roles</p><h3>'+h(factions[key])+'</h3><p>'+h(side.goal)+'</p>';
}
function gallery(){
  return '<div class="kt-sides">'+Object.entries(sides).map(([key,side])=>
    '<section class="kt-side '+key+'">'+factionHeading(key,side)+'<div class="kt-gallery kt-gallery-explained">'+
    Object.values(side.groups).flat().map(id=>
      '<button type="button" class="kt-character '+key+'" data-action="poster" data-seat="'+id+'">'+portrait(id)+
      '<span class="kt-devanagari" lang="hi">'+h(characterGuide[id].script)+'</span><strong>'+h(roles[id].name)+'</strong>'+
      '<span class="kt-place-label">'+h(rolePlaces[id])+'</span><span class="kt-role-summary">'+h(characterGuide[id].action)+'</span></button>').join('')+
    '</div></section>').join('')+'</div>';
}
function hierarchyView(){
  return '<div class="kt-hierarchy" aria-label="Role hierarchy">'+
    '<div class="kt-hierarchy-root"><strong>The Royal Court</strong><span>20 characters · 3 sides</span></div>'+
    '<div class="kt-branches">'+Object.entries(sides).map(([key,side])=>
      '<section class="kt-branch '+key+'">'+factionHeading(key,side)+'<ul class="kt-role-groups">'+
      Object.entries(side.groups).map(([place,ids])=>'<li><strong>'+h(place)+'</strong><ul>'+
        ids.map(id=>'<li>'+button(roles[id].name,'poster',id)+'</li>').join('')+'</ul></li>').join('')+'</ul></section>').join('')+'</div>'+
    '<p class="kt-muted">The branches show what each character does. Each active player gets one regular council vote.</p></div>';
}
function showPoster(id,view){
  const role=Object.hasOwn(roles,id)?roles[id]:null;
  const close='<form method="dialog"><button class="button">Close</button></form>';
  poster.classList.toggle('kt-poster-wide',!role);
  if(view==='combinations'){
    poster.innerHTML='<div class="kt-summary"><h2>Seat combinations</h2>'+close+'</div>'+combinations();
  }else if(!role){
    const isTree=view==='hierarchy';
    poster.innerHTML='<div class="kt-summary"><h2>'+(isTree?'Role hierarchy':'Character guide')+'</h2>'+close+'</div>'+
      '<div class="kt-actions kt-guide-nav">'+button(isTree?'All 20 characters':'Role hierarchy',isTree?'guide':'hierarchy')+'</div>'+
      (isTree?hierarchyView():gallery());
  }else{
    const guide=characterGuide[id];
    poster.innerHTML='<div class="kt-summary"><div class="kt-actions">'+button('All characters','guide')+
      button('Role hierarchy','hierarchy')+'</div>'+close+'</div>'+posterLead(id)+
      '<dl class="kt-poster-notes"><div><dt>What to do</dt><dd>'+h(guide.action)+'</dd></div>'+
      '<div><dt>Example</dt><dd>'+h(guide.example)+'</dd></div><div><dt>What can interfere</dt><dd>'+h(role.interaction)+'</dd></div>'+
      '<div><dt>Table talk</dt><dd>'+h(role.bluff)+'</dd></div>'+
      (fateRoles.has(id)?'<div><dt>Optional Fate Die</dt><dd>Save two questions first. You can name a cursed face and roll once per match. It has a 1 in 6 chance to eliminate you and a 5 in 6 chance to add one question.</dd></div>':'')+
      '</dl><p class="kt-muted">'+h(role.unlock)+'+ seats · '+(role.priority?'Night action':role.target==='day'?'Day action':'Passive role')+'</p>';
  }
  if(!poster.open)poster.showModal();
  poster.scrollTop=0;
}
function storyView(){
  return '<section id="kt-story" class="kt-story kt-panel" aria-labelledby="kt-story-title"><div class="kt-story-copy">'+
    '<p class="kt-story-kicker">A story inspired by the Mahabharata</p><h2 id="kt-story-title">The Night of the Three Seals</h2>'+
    '<p>After a game of dice divides the kingdom, the rival houses agree to one last night of talks. Three seals hold their truce together: Accord, Justice and Trust.</p>'+
    '<p>Someone inside the court wants the truce to fail. By day, citizens question each other and vote. By night, the Hidden Circle moves against the seals. A few guests have plans of their own.</p>'+
    '<p><strong>Even an ordinary citizen can decide what happens next. One careful question or one vote can change the fate of the court.</strong></p>'+
    '</div><div class="kt-story-art" aria-hidden="true"><div>◈ <span>✥</span> ❋</div></div></section>';
}
function rulesView(){
  return '<section id="kt-rules" class="kt-panel kt-wide"><h2>How to play</h2>'+
    '<ol class="kt-lesson">'+Object.keys(phaseGuide).filter(key=>key!=='result').map(key=>
      '<li><strong>'+h(phaseGuide[key][0])+'</strong><span>'+h(phaseGuide[key][1])+'</span></li>').join('')+'</ol>'+
    '<p><strong>How do we win?</strong> The Council must unseat the whole Circle. The Circle wins by breaking all three seals or becoming as numerous as everyone else still at the table. Independents can earn their own wins.</p>'+
    '<details><summary>Rules for dice, ties and short tables</summary><p>During the first night, the Circle can target seals. It can remove a seat from the second night. Voting ties and votes without a majority leave things unchanged. A match still unresolved after 15 rounds is a draw.</p>'+
    '<p>With the Fate Die on, Sahadeva and Kripa can safely ask two questions, then risk elimination for a third. With the optional First Night Omen on, 1–3 ward one seal for that night. Faces 4–6 leave all seals as they are.</p></details>'+
    '<div class="kt-actions">'+button('All 20 character cards','guide')+button('See the role hierarchy','hierarchy')+
      button('Seat combinations','combinations')+'</div></section>';
}
function combinations(){
  return '<p>Each row covers one table size. Pick a Neutral column to see how many Good seats remain. The Bad count is fixed.</p>'+
    '<p class="kt-muted">Four seats start with one Dushasana, two Samanya Jana and one of Vidura or Bhishma. The host can exclude the two protectors for a simpler three-citizen setup.</p>'+
    '<div class="kt-seat-matrix" role="region" aria-label="All supported seat combinations" tabindex="0"><table><thead><tr>'+
      '<th scope="col">Seats</th><th scope="col">Bad</th>'+[0,1,2,3].map(wild=>'<th scope="col">Good with '+wild+' Neutral</th>').join('')+
    '</tr></thead><tbody>'+seatMixes.map(({size,counts})=>
      '<tr><th scope="row">'+size+'</th><td>'+counts[0].circle+'</td>'+
        [0,1,2,3].map(wild=>'<td>'+(counts[wild]?.council??'—')+'</td>').join('')+'</tr>').join('')+
    '</tbody></table></div><p class="kt-muted">Use the same mix for humans and bots. Each player draws one role.</p>';
}
function rolePoolFields(config){
  return Object.entries(sides).map(([faction,side])=>'<fieldset><legend>'+h(side.label)+'</legend>'+
    '<p class="kt-muted" data-role-limit="'+faction+'"></p><div class="kt-roles kt-role-choices">'+
    Object.values(side.groups).flat().map(id=>{
      const role=roles[id], fixed=baseRoles.includes(id);
      const picked=config.required?.includes(id)?'required':config.pool.includes(id)||role.unlock>config.size?'draw':'excluded';
      const selection=[['draw','In the draw'],['required','Required'],['excluded','Excluded']];
      return '<label data-unlock="'+role.unlock+'"><span>'+h(role.name)+'</span>'+(fixed?'<span class="kt-pool-fixed">Always dealt</span>':
        '<select name="roleChoice" data-role="'+id+'">'+selection.map(([value,label])=>option(value,label,picked)).join('')+'</select>')+'</label>';
    }).join('')+'</div></fieldset>').join('');
}
function configFields(config){
  const wild=[0,1,2,3].map(n=>option(String(n),n===0?'Off':String(n),String(config.wild))).join('');
  return '<div class="kt-controls">'+number('size','Total seats',config.size,seatLimits.min,seatLimits.max)+
    field('Svapaksha (Independents)','<select name="wild">'+wild+'</select>')+
    number('day','Deliberation (sec)',config.day,20,240)+number('vote','Vote (sec)',config.vote,10,90)+
    number('night','Night (sec)',config.night,10,90)+'</div><div class="kt-counts" data-counts>'+countsText(config)+'</div>'+
    '<div class="kt-actions">'+button('See all seat combinations','combinations')+'</div>'+
    check('chaos','Allow Visha (Corruption) and Bhranti (Illusion)',config.chaos)+
    check('ghost','Allow one restoration vote from each banished seat',config.ghost)+
    check('dice','Fate Die · Risk your seat for a third question',config.dice)+
    check('omen','First Night Omen · Roll for a public seal ward',config.omen)+
    '<details class="kt-role-settings"><summary>Choose characters</summary>'+
    '<p>Required characters are guaranteed a seat. In the draw means they may be dealt. Excluded removes them. The deal still assigns every role at random.</p>'+
    '<p class="kt-muted">Samanya Jana and Dushasana always appear and fill spare seats on their sides.</p>'+
    rolePoolFields(config)+'</details>';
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
  app.innerHTML=hero()+storyView()+'<div class="kt-grid">'+
    (valid?'<div id="kt-join">'+panel('Pravesha (Join table)',join)+'</div>':'')+
    '<div id="kt-create">'+panel(group?'Create a Group table':'Create a private table',create)+'</div>'+
    (!valid&&!group?'<div id="kt-join">'+panel('Pravesha (Join table)',join)+'</div>':'')+rulesView()+'</div>';
  syncConfig();
}
function voiceView(){
  const links=Object.entries(state.voice);
  if(!links.length&&!state.manager)return '';
  return panel('Call links',links.length?'<div class="kt-call-list">'+links.map(([key,url])=>
    '<a class="button kt-call" href="'+h(url)+'" target="_blank" rel="noopener noreferrer"><strong>'+h(voiceRooms[key])+
    '</strong><small>'+h(new URL(url).hostname)+'</small></a>').join('')+'</div>'+
    '<p class="kt-muted">Calls open in a new tab or app. Mute there when deliberation ends.</p>':'<p class="kt-muted">Add a call link for the table to use.</p>')+
    (state.manager?'<details class="kt-panel"><summary>Edit call links</summary>'+form('voice',
      '<p class="kt-muted">Paste an HTTPS link from your call app. Breakouts and a separate spectator call are optional.</p>'+
      Object.entries(voiceRooms).map(([key,label])=>field(label,'<input name="'+key+'" type="url" maxlength="2048" value="'+h(state.voice[key]??'')+'" placeholder="https://…">')).join(''),'Save call links')+'</details>':'');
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
const dieGlyphs=['⚀','⚁','⚂','⚃','⚄','⚅'];
function die(face){
  return '<span class="kt-die" aria-label="Die face '+face+'">'+dieGlyphs[face-1]+'</span>';
}
function diceControls(me){
  const used=me.fate;
  if(used)return '<div class="kt-dice '+(used.survived?'survived':'lost')+(animateRoll?' rolled':'')+'">'+die(used.face)+
    '<div><strong>'+h(used.survived?'You earned a third question.':'Your seat is out.')+'</strong><p>Rolled '+used.face+
    ' · Cursed face '+used.curse+' · Round '+used.day+'</p></div></div>';
  if(!me.choices.fate?.length)return '';
  return '<details class="kt-dice-choice"><summary>Risk the Fate Die</summary>'+
    '<p><strong>5 in 6</strong> chance to add a third question. <strong>1 in 6</strong> chance to lose your seat immediately and receive no answers from this action. One roll per match.</p>'+
    form('fate',field('Bonus question',select('extra',me.choices.fate,actionLabel))+
      field('Cursed face',select('curse',['1','2','3','4','5','6'],n=>n+' · '+dieGlyphs[n-1])),'Roll the die')+'</details>';
}
function investigation(match,me,ability,picked){
  if(match.dice&&fateRoles.has(me.role)){
    return '<p class="kt-muted">Choose two different '+(me.role==='kripa'?'seals':'players')+
      '. You’ll receive two separate answers after night. Saving two questions is safe.</p>'+
      form('ability','<div class="kt-two-fields">'+field('First question',select('first',ability,actionLabel,picked?.[0]))+
        field('Second question',select('second',ability,actionLabel,picked?.[1]))+'</div>',Array.isArray(picked)?'Update two questions':'Save two questions')+
      button('Skip questions tonight','skipAbility');
  }
  let inputs='';
  if(me.role==='sahadeva'){
    const used=new Set(me.past);
    const pairs=ability.flatMap((id,i)=>ability.slice(i+1).map(other=>[id,other].sort().join('|'))).filter(value=>!used.has(value));
    const pairLabel=value=>value.split('|').map(nameFor).join(' and ');
    if(pairs.length)inputs=field('Pair to check',select('value',[...pairs,'pass'],value=>value==='pass'?'Pass':pairLabel(value),picked));
  }else if(me.role==='sanjaya'){
    inputs=field('Seat',select('value',[...ability,'pass'],actionLabel,picked?.id??picked))+
      field('Signal',select('signal',['Trust','Doubt','Compare Claims'],value=>value,picked?.signal??'Trust'));
  }else inputs=field('Choose a target',select('value',[...ability,'pass'],actionLabel,picked));
  return inputs?form('ability',inputs,picked?'Update action':'Save action'):'';
}
function privateControls(match){
  const {me,phase}=match;
  if(!me)return panel('Spectator view','<p>Watch the public ledger and sealed votes after each ballot. All roles are revealed at the end.</p>');
  const role=roles[me.role];
  let controls='';
  if(match.paused!==null)controls='<p>The host has paused the table.</p>';
  else if(phase==='day'&&me.alive){
    controls=me.claimBlocked?'<p class="kt-muted">You may talk and vote this round. The public role-claim control is unavailable.</p>':
      '<p class="kt-muted">A claim is public. You can claim your actual role, bluff, or leave it blank.</p>'+
      form('claim',field('Public role claim',select('value',match.pool,id=>roles[id].name,match.claims[me.id])),'Publish claim');
    if(me.canExtend)controls+=button('Ask for 20 more seconds','extendDiscussion');
    if(me.canRestore)controls+=button('Call restoration vote','restoreVote');
  }else if(phase==='vote'&&me.ballots.length){
    controls='<p class="kt-muted">Your choice stays private until the ballot closes.</p>'+
      form('vote',field('Your private ballot',select('value',me.ballots,ballotLabel,me.vote)),me.vote?'Update vote':'Cast vote');
  }else if(phase==='night'&&me.alive){
    const {ability,plot}=me.choices;
    if(ability?.length)controls+=investigation(match,me,ability,me.picked.ability);
    if(plot?.length)controls+='<p class="kt-muted">Choose one plan with your allies. The Circle resolves one shared move.</p>'+
      form('plot',field('Hidden Circle plan',select('value',plot,key=>key.startsWith('seal:')?'Break '+actionLabel(key):actionLabel(key),me.picked.plot)),me.picked.plot?'Update plan':'Save plan');
  }
  const roll=match.paused!==null&&!me.fate?'':diceControls(me);
  if(!controls&&!match.winner)controls='<p class="kt-muted">'+(me.alive?(roll?'Your questions are recorded.':'No action is needed from you now.'):'Your seat is out. You can follow the public ledger.')+'</p>';
  const roleLine=match.dice&&fateRoles.has(me.role)?characterGuide[me.role].action:role.trigger;
  return panel('Your role',posterLead(me.role)+'<p>'+h(roleLine)+'</p>'+
    '<div>'+button('Read your character poster','poster',me.role)+'</div>'+controls+roll+
    (me.notes.length?'<details open><summary>Private findings</summary><ul class="kt-log">'+[...me.notes].reverse().map(note=>'<li><small>Round '+note.day+'</small> '+h(note.text)+
      (note.evidence?.ids?.length?' <small>('+h(note.evidence.ids.map(nameFor).join(', '))+')</small>':'')+'</li>').join('')+'</ul></details>':''),'kt-role');
}
function ledgerView(match){
  const line=row=>{
    switch(row.type){
      case 'claim':return nameFor(row.seat)+' claims '+roles[row.role].name+'.';
      case 'extended':return nameFor(row.seat)+' gave the council 20 more seconds to talk.';
      case 'restoreMotion':return nameFor(row.seat)+' called a restoration vote.';
      case 'exiled':return nameFor(row.seat)+' was banished by the Council.';
      case 'removed':return nameFor(row.seat)+' lost their seat overnight.';
      case 'restored':return seals[row.seal]+' was restored.';
      case 'broken':return seals[row.seal]+' was broken.';
      case 'fateLost':return 'Fate claimed '+nameFor(row.seat)+'’s seat.';
      case 'omen':return row.seal==null?'First Night Omen ('+row.face+'). No seal was warded.':
        'First Night Omen ('+row.face+'). '+seals[row.seal]+' received a ward.';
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
  const omen=match.day===1&&match.phase==='night'?match.omen:null;
  const sealList='<ul class="kt-seals">'+seals.map((label,i)=>'<li class="kt-seal '+(match.seals[i]?'':'broken')+'">'+
    '<span aria-hidden="true">'+['◈','✥','❋'][i]+'</span><strong>'+h(label)+'</strong>'+
    '<small>'+h(!match.seals[i]?'Broken':omen?.seal===i?'Warded tonight':'Intact')+'</small></li>').join('')+'</ul>';
  const result=match.winner?panel(phases.result,'<h3>'+h(match.winner==='draw'?'Draw':factions[match.winner]+' wins')+'</h3>'+
    (match.personal.length?'<p>Personal wins · '+h(match.personal.map(nameFor).join(', '))+'</p>':'')+
    (state.manager?button('Open next lobby','replay','', 'primary'):''),'kt-result'):'';
  const [label,guide]=phaseGuide[match.phase];
  return '<div class="kt-phase"><strong>'+h(label)+'</strong><span>'+h(guide)+'</span></div>'+
    '<div class="kt-grid kt-table"><div class="kt-stack kt-court">'+result+panel('Rajamudra (Royal Seals)',sealList+
    (omen?'<div class="kt-dice kt-omen">'+die(omen.face)+'<p>'+h(omen.seal==null?'The First Night Omen gave no ward.':
      seals[omen.seal]+' is warded for the first night.')+'</p></div>':'')+
    '<p class="kt-muted">Three broken seals give the Hidden Circle a win. It also wins if it has as many active seats as everyone else combined.</p>')+
    seatsView()+ledgerView(match)+'</div><div class="kt-stack kt-play">'+privateControls(match)+chatView(match)+voiceView()+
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
    const size=Number(element.elements.size.value);
    if(!Number.isInteger(size)||size<seatLimits.min||size>seatLimits.max)continue;
    const max=maxIndependents(size);
    for(const item of element.elements.wild.options)item.disabled=Number(item.value)>max;
    if(Number(element.elements.wild.value)>max)element.elements.wild.value='0';
    const wild=Number(element.elements.wild.value), chaos=element.elements.chaos.checked;
    const limits=specialistLimits(size,wild);
    for(const row of element.querySelectorAll('[data-unlock]'))row.hidden=Number(row.dataset.unlock)>size;
    const selected={council:0,circle:0,independent:0};
    for(const choice of element.querySelectorAll('[data-role]')){
      const id=choice.dataset.role, faction=roles[id].faction;
      choice.disabled=roles[id].unlock>size||!allowedByChaos(id,chaos);
      choice.options[1].disabled=limits[faction]===0;
      if(!choice.disabled&&choice.value==='required'){
        if(limits[faction]===0)choice.value='draw';
        else selected[faction]++;
      }
    }
    for(const node of element.querySelectorAll('[data-role-limit]')){
      const faction=node.dataset.roleLimit;
      node.textContent=selected[faction]+' of '+limits[faction]+' specialist slots marked Required.';
      node.classList.toggle('kt-pool-over',selected[faction]>limits[faction]);
    }
    element.querySelector('[data-counts]').innerHTML=countsText({size,wild});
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
  const size=Number(fields.get('size'));
  const choices=[...element.querySelectorAll('[data-role]')].filter(choice=>roles[choice.dataset.role].unlock<=size);
  return {size,wild:Number(fields.get('wild')),day:Number(fields.get('day')),
    vote:Number(fields.get('vote')),night:Number(fields.get('night')),chaos:fields.has('chaos'),ghost:fields.has('ghost'),dice:fields.has('dice'),omen:fields.has('omen'),
    pool:[...baseRoles,...choices.filter(choice=>choice.value!=='excluded').map(choice=>choice.dataset.role)],
    required:choices.filter(choice=>!choice.disabled&&choice.value==='required').map(choice=>choice.dataset.role)};
}
async function action(name,extra){
  if(busy)return;
  busy=true;
  const id=++requested;
  try{
    let next=await request(name,extra);
    remember(next);
    if(name==='groupStart')next=await request('view');
    animateRoll=name==='fate';
    take(next,true,id);
    animateRoll=false;
    if(name==='voice')notify('Call links saved.');
  }catch(error){
    if(name==='chat')draft=extra.text;
    notify(error.message);
  }finally{busy=false;}
}
app.addEventListener('input',event=>{
  if(['size','wild','chaos','roleChoice'].includes(event.target.name))syncConfig();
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
    if(kind==='fate')value={extra:fields.get('extra'),curse:Number(fields.get('curse'))};
    if(kind==='ability'&&value!=='pass'){
      if(fields.has('first'))value=[fields.get('first'),fields.get('second')];
      else if(state.match.me.role==='sahadeva')value=value.split('|');
      if(state.match.me.role==='sanjaya')value={id:value,signal:fields.get('signal')};
    }
    void action(kind,{phaseId:state.match.phaseId,value});
  }
});
document.body.addEventListener('click',event=>{
  const el=event.target.closest('button[data-action]');
  if(!el)return;
  const name=el.dataset.action;
  if(['guide','hierarchy','poster','combinations'].includes(name)){
    showPoster(el.dataset.seat,name);
  }else if(name==='skipAbility'){
    void action('ability',{value:'pass',phaseId:state.match.phaseId});
  }else if(name==='invite'){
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
