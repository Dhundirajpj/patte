const groupPage=location.pathname==='/groups';
const groupQuery=groupPage?new URLSearchParams(location.search):null;
let groupId=groupQuery?.get('id')??'';
const inviteFromHash=()=>new URLSearchParams(location.hash.slice(1)).get('invite');
let groupInvite=groupPage?inviteFromHash():null;
let groupData=null, groupEntrance=null, groupList=null, groupError='';
let groupHistory=[], groupHistoryNext=null, groupHistoryLoaded=false, groupFilter='human', groupGame='all';
let groupChecking=false, groupHistoryCount=-1, groupViewVersion=0;
const groupPath=id=>'/groups?id='+encodeURIComponent(id);
const groupRequest=(action,fields={})=>request('/api/groups',action,{id:groupId,...fields});

function knownGroupIds(){
  try{return JSON.parse(localStorage.patteKnownGroups||'[]').filter(id=>typeof id==='string');}
  catch{return [];}
}
function rememberGroup(){
  localStorage.patteKnownGroups=JSON.stringify([groupId,...knownGroupIds().filter(id=>id!==groupId)].slice(0,24));
}
function groupAvatarOptions(active=''){
  return [['',['Initial','☺']],...Object.entries(characters)].map(([value,[label,icon]])=>
    '<option value="'+value+'"'+(active===value?' selected':'')+'>'+icon+' '+t(label)+'</option>').join('');
}
function groupProfileFields(name='',avatar=''){
  return '<label class="field">'+ui('Your nickname')+
    '<input name="nickname" maxlength="24" autocomplete="nickname" value="'+h(name)+'" required></label>'+
    '<label class="field">'+ui('Choose avatar')+'<select name="avatar">'+groupAvatarOptions(avatar)+'</select></label>';
}
const groupSubmit=(label,style='primary')=>'<button class="button '+style+'">'+ui(label)+'</button>';
const groupRole=role=>({owner:'Owner',cohost:'Co-host',member:'Member'}[role]??'Member');
const groupManager=()=>['owner','cohost'].includes(groupData?.member.role);
const groupGameName=key=>t(catalog[key]?.name??key);
function groupOutput(message,error=false){
  const output=document.getElementById('group-feedback');
  if(output){output.textContent=say(message);output.classList.toggle('group-error',error);}
}
function groupStatus(){
  return '<p id="group-feedback" class="group-message" role="status">'+h(groupError)+'</p>';
}
function groupCard(title,content,extra=''){
  return '<section class="panel group-card"><h2>'+ui(title)+'</h2>'+content+extra+'</section>';
}
function renderGroupDirectory(){
  const groups=groupList?.groups??[];
  const cards=groups.length?'<ul class="group-directory">'+groups.map(row=>'<li><a href="'+groupPath(row.id)+'">'+
    h(row.name)+'</a><small>'+t(groupRole(row.role))+'</small></li>').join('')+'</ul>':
    '<p>'+ui(groupList?'Open a group invite to join your friends.':'Loading groups…')+'</p>';
  return '<div class="group-shell"><header class="group-banner"><h1>'+ui('Groups')+'</h1></header>'+groupStatus()+
    '<div class="group-columns">'+groupCard('Your groups',cards)+groupCard('Create a group',groupList?.signedIn?
      '<form data-group-form="create" class="group-form"><label class="field">'+ui('Group name')+
      '<input name="name" maxlength="48" required></label>'+groupProfileFields(publicName||name,preferredAvatar)+groupSubmit('Create group')+'</form>':
      '<p>'+ui('Sign in to create a group. Friends can join without an account.')+'</p><a class="button primary" href="/profile?next=groups">'+ui('Sign in')+'</a>')+'</div></div>';
}
function renderGroupEntrance(){
  const entry=groupEntrance;
  return '<div class="group-shell"><header class="group-banner"><a href="/groups">'+ui('Groups')+'</a><h1>'+
    (entry?.name?h(entry.name):ui('Group lobby'))+'</h1></header>'+groupStatus()+
    (entry?'<div class="group-columns">'+(entry.invited?groupCard('Join this group','<form data-group-form="join" class="group-form">'+
      groupProfileFields(publicName||name,preferredAvatar)+groupSubmit('Join group')+'</form>'):
      groupCard('Join this group','<p>'+ui(groupInvite?'This invite is no longer valid.':'This link is for existing members.')+'</p>'+
        '<p>'+ui('Joining for the first time? Ask the host to send you an invite link.')+'</p>'))+
    groupCard('Rejoin as an existing member','<form data-group-form="rejoin" class="group-form"><label class="field">'+ui('Personal rejoin code')+
      '<input name="code" maxlength="25" autocomplete="off" autocapitalize="characters" spellcheck="false" required></label>'+
      groupSubmit('Rejoin group')+'</form>')+'</div>':'')+'</div>';
}
function groupSetupFields(key,setup={}){
  const definition=catalog[key];
  const rules=setup.rules??definition.defaults??{};
  return '<label class="field">'+ui('Seats')+'<select name="size">'+definition.sizes.map(count=>
    '<option'+(count===setup.size?' selected':'')+'>'+count+'</option>').join('')+'</select></label>'+
    (key==='zhabbu'?zhabbuVariant('group-variant',setup.multi).replace('<select','<select name="variant"'):'')+
    '<label class="field">'+ui('Bot level')+'<select name="difficulty">'+Object.entries(botLevels).map(([value,label])=>
      '<option value="'+value+'"'+((setup.difficulty??'medium')===value?' selected':'')+'>'+t(label)+'</option>').join('')+'</select></label>'+
    '<label class="inline-check"><input type="checkbox" name="autoFill"'+(setup.autoFill!==false?' checked':'')+'> '+ui('Fill empty seats with bots')+'</label>'+
    (Object.keys(definition.fields).length?'<fieldset class="group-rule-fields"><legend>'+ui('Game rules')+'</legend>'+
      groupRuleInputs(key,rules)+'</fieldset>':'');
}
function groupRuleInputs(key,rules){
  return Object.entries(catalog[key].fields).map(([field,definition])=>
    '<label class="field">'+ui(definition.label)+(typeof definition.value==='boolean'?
      '<input name="rule-'+field+'" type="checkbox"'+(rules[field]?' checked':'')+'>':
      '<input name="rule-'+field+'" type="number" min="'+definition.min+'" max="'+definition.max+'" step="1" value="'+
        h(rules[field]??definition.value)+'" required>')+'</label>').join('');
}
function ruleValues(form,key){
  return Object.fromEntries(Object.entries(catalog[key].fields).map(([field,definition])=>{
    const input=form.elements['rule-'+field];
    return [field,typeof definition.value==='boolean'?input.checked:input.valueAsNumber];
  }));
}
function groupStartForm(){
  const games=Object.entries(catalog).filter(([,definition])=>definition.available!==false);
  if(!games.length)return '<p>'+ui('No games are available.')+'</p>';
  const key=games[0][0];
  return '<details id="group-setup"><summary class="button primary">'+ui('Start table')+'</summary>'+
    '<form class="group-form" data-group-form="start"><label class="field">'+ui('Game')+
    '<select name="game" id="group-start-game">'+games.map(([game,def])=>'<option value="'+game+'">'+t(def.name)+'</option>').join('')+
    '</select></label><div id="group-start-fields">'+groupSetupFields(key)+'</div>'+groupSubmit('Open table')+'</form></details>';
}
function groupTableCard(){
  const {table,lastSetup}=groupData;
  const manage=table&&(groupManager()||table.host===groupData.member.id);
  if(table)return groupCard('Active table','<p><strong>'+groupGameName(table.game)+'</strong> · '+
    h(tr('{0} online',table.players))+' · '+table.size+' '+t('seats')+'</p><div class="actions">'+
    button('Join table','groupEnter','primary')+(table.playing?button('Watch table','groupWatch'):'')+
    (manage?button('Change game','groupSwitch')+button('Close table','groupClose','quiet'):'')+'</div>');
  return groupCard('Start a game','<div class="group-start-actions">'+groupStartForm()+(lastSetup?
    '<div>'+button('Play again','groupReplay')+'<small>'+groupGameName(lastSetup.game)+' · '+lastSetup.size+' '+t('seats')+'</small></div>':'')+'</div>');
}
function renderGroupMembers(){
  return '<ul class="room-roster group-members">'+groupData.members.map(member=>
    '<li><span class="roster-avatar" aria-hidden="true">'+h(avatarIcon(member))+'</span>'+
    (member.id===groupData.member.id?'<button class="group-edit-name" data-action="groupProfile">'+h(member.name)+'</button>':'<strong>'+h(member.name)+'</strong>')+
    '<small class="roster-role">'+t(groupRole(member.role))+'</small></li>').join('')+'</ul>';
}
const statKeys=['played','wins','losses','draws'];
function groupStats(member){
  const tally={played:0,wins:0,losses:0,draws:0,places:{}};
  for(const [game,entry] of Object.entries(member.stats)){
    if(groupGame!=='all'&&game!==groupGame)continue;
    for(const bucket of groupFilter==='human'?[entry.human]:[entry.human,entry.assisted]){
      for(const key of statKeys)tally[key]+=bucket?.[key]??0;
      for(const [key,count] of Object.entries(bucket?.places??{}))tally.places[key]=(tally.places[key]??0)+count;
    }
  }
  return tally;
}
function renderStandings(){
  const rows=groupData.members.map(member=>({...member,tally:groupStats(member)}))
    .filter(row=>row.tally.played).sort((a,b)=>b.tally.wins-a.tally.wins||
      b.tally.wins/b.tally.played-a.tally.wins/a.tally.played||a.name.localeCompare(b.name));
  return '<div class="group-filters"><label class="field">'+ui('Game')+'<select id="group-game-filter">'+
    [['all','All games'],...Object.keys(groupData.games).map(key=>[key,catalog[key]?.name??key])].map(([key,label])=>
      '<option value="'+key+'"'+(groupGame===key?' selected':'')+'>'+t(label)+'</option>').join('')+
    '</select></label><label class="field">'+ui('Matches')+'<select id="group-match-filter"><option value="human"'+
    (groupFilter==='human'?' selected':'')+'>'+t('Humans only')+'</option><option value="all"'+
    (groupFilter==='all'?' selected':'')+'>'+t('Include bot-assisted')+'</option></select></label></div>'+
    (rows.length?'<div class="group-stat-scroll"><table class="group-stats"><thead><tr>'+
      ['Player','Played','Wins','Losses','Draws','Win rate','Places'].map(label=>'<th scope="col">'+t(label)+'</th>').join('')+
      '</tr></thead><tbody>'+rows.map(({name,avatar,tally})=>'<tr><th scope="row"><span aria-hidden="true">'+h(avatarIcon({name,avatar}))+
      '</span> '+h(name)+'</th>'+statKeys.map(key=>'<td>'+tally[key]+'</td>').join('')+'<td>'+
      Math.round(tally.wins/tally.played*100)+'%</td><td>'+Object.entries(tally.places).map(([p,count])=>'#'+p+' × '+count).join(' · ')+'</td></tr>').join('')+
      '</tbody></table></div>':'<p>'+ui('No completed matches for these filters.')+'</p>');
}
function renderGroupHistory(){
  return (groupHistory.length?'<ul class="group-results">'+groupHistory.map(result=>{
    const winners=result.players.filter(row=>row.place===1);
    const names=[...new Set(winners.map(row=>row.teamName||row.name))].join(' · ');
    return '<li><button class="group-result-link" data-action="groupResult" data-match="'+h(result.id)+'"><strong>'+groupGameName(result.game)+
      '</strong><span>'+h(result.draw?say('Draw'):names)+'</span></button>'+
      '<small>'+new Intl.DateTimeFormat(language,{dateStyle:'medium'}).format(result.at)+' · '+
      t(result.assisted?'Bot-assisted':'Humans only')+'</small></li>';
  }).join('')+'</ul>':'<p>'+ui(groupHistoryLoaded?'No completed matches yet.':'Loading results…')+'</p>')+
    (groupHistoryNext?button('Load older matches','groupMore'):'');
}
function renderGroupLobby(){
  const member=groupData.member,mostPlayed=Object.entries(groupData.games).sort((a,b)=>b[1]-a[1])[0];
  const milestones=[10,25,50,100].filter(count=>groupData.completed>=count)
    .map(count=>tr('{0} completed matches',count));
  if(groupData.milestones.kot)milestones.push(say('First Kot'));
  if(groupData.milestones.bavani)milestones.push(say('First Bavani'));
  return '<div class="group-shell"><header class="group-banner"><div><a href="/groups">'+ui('Groups')+'</a><div class="group-title"><h1>'+h(groupData.name)+'</h1>'+
    (groupManager()?button('Edit group name','groupRename','quiet'):'')+'</div></div>'+
    '<div class="actions">'+(groupManager()?button('Invite friends','groupInviteFriends','primary'):'')+
    button('Edit my profile','groupProfile','quiet')+button('Copy member link','groupCopyLink','quiet')+
    (groupManager()?button('Group settings','groupSettings','quiet'):'')+
    musicDock()+'</div></header>'+groupStatus()+
    '<div class="group-columns">'+groupTableCard()+groupCard('Group overview','<div class="group-totals"><div><b>'+
    groupData.completed+'</b><span>'+t('Completed matches')+'</span></div><div><b>'+(mostPlayed?groupGameName(mostPlayed[0]):'–')+
    '</b><span>'+t('Most-played game')+'</span></div></div>'+
    (milestones.length?'<p class="group-milestones">'+milestones.map(h).join(' · ')+'</p>':'')+
    '<h3>'+ui('Members')+'</h3>'+renderGroupMembers())+'</div>'+
    groupCard('Group Scorebook','<div id="group-standings">'+renderStandings()+'</div>')+
    groupCard('Match history','<div id="group-history">'+renderGroupHistory()+'</div>')+'</div>';
}
function renderGroups(){
  if(!groupPage)return;
  app.innerHTML=!groupId?renderGroupDirectory():groupData?renderGroupLobby():renderGroupEntrance();
}
function updateGroup(out,{paint=true}={}){
  const prior=groupData;
  groupError='';
  groupList=out.groups?out:groupList;
  groupEntrance=out.entrance??null;
  groupData=out.group??null;
  if(groupData){
    groupId=groupData.id;rememberGroup();
    if(paint&&!room&&JSON.stringify(prior)!==JSON.stringify(groupData))render();
    if(!room&&groupHistoryCount!==groupData.completed)void loadGroupHistory();
  }else if(paint&&!room)render();
}
async function refreshGroup(paint=true){
  const id=groupId, invite=groupInvite;
  const out=id?await groupRequest('get',{invite}):await groupRequest('list',{known:knownGroupIds()});
  if(id===groupId&&invite===groupInvite)updateGroup(out,{paint});
}
async function loadGroupHistory(older=false){
  const revision=++groupViewVersion, completed=groupData.completed;
  try{
    const out=await groupRequest('history',older?{before:groupHistoryNext}:{});
    if(revision!==groupViewVersion)return;
    groupHistory=older?[...groupHistory,...out.history]:out.history;
    groupHistoryNext=out.next;groupHistoryLoaded=true;groupHistoryCount=completed;
    const element=document.getElementById('group-history');
    if(element)element.innerHTML=renderGroupHistory();
  }catch(error){groupOutput(error.message,true);}
}
async function enterGroupTable(code,watch=false,onJoin){
  sessionStorage.removeItem('patteGroupLobby:'+groupId);
  await joinPrivate(code,watch,onJoin);
}
function rememberGroupURL(){
  const params=new URL(location.href);
  params.pathname='/groups';params.search='?id='+groupId;params.hash='';
  history.replaceState(null,'',params);
  groupInvite=null;
}
function showGroupCode(code,reset=false){
  const dialog=roomDialog(reset?'One-time reset code':'Save your personal rejoin code','<p>'+
    ui(reset?'Share this code privately with the guest. It expires in 24 hours.':'Keep this code to rejoin from another device.')+
    '</p><code class="group-code">'+h(code)+'</code>'+button('Copy code','groupCopyCode','primary'));
  dialog.addEventListener('click',async event=>{
    if(!event.target.closest('[data-action="groupCopyCode"]'))return;
    try{await navigator.clipboard.writeText(code);dialog.querySelector('.change-error').textContent=say('Copied.');}
    catch{dialog.querySelector('.change-error').textContent=say('Select and copy the code above.');}
  });
  dialog.showModal();
}
async function handleGroupForm(form){
  const fields=new FormData(form), action=form.dataset.groupForm;
  const body={};
  if(['create','join','profile'].includes(action)){body.nickname=fields.get('nickname');body.avatar=fields.get('avatar');}
  if(action==='join')body.invite=groupInvite;
  if(['create','rename'].includes(action))body.name=fields.get('name');
  if(action==='rejoin')body.code=fields.get('code');
  if(action==='start'){
    const key=fields.get('game');
    body.setup={game:key,size:Number(fields.get('size')),multi:fields.get('variant')==='multi',
      difficulty:fields.get('difficulty'),autoFill:fields.has('autoFill'),rules:ruleValues(form,key)};
  }
  const out=await groupRequest(action,body);
  updateGroup(out);
  if(['create','join','rejoin'].includes(action))rememberGroupURL();
  if(out.table)await enterGroupTable(out.table);
  return out;
}
async function showGroupProfile(){
  if(!groupData)await refreshGroup(false);
  if(!groupData)return;
  const member=groupData.member;
  const dialog=roomDialog('Edit my profile','<form class="group-form" data-group-form="profile">'+
    groupProfileFields(member.name,member.avatar)+groupSubmit('Save profile')+'</form>');
  bindGroupDialog(dialog);
  dialog.showModal();
}
function bindGroupDialog(dialog,onSuccess){
  dialog.addEventListener('submit',event=>{
    event.preventDefault();
    void groupOperate(async()=>{
      await handleGroupForm(event.target);
      dialog.close();onSuccess?.();
      if(room)update(await api('get'));
    },dialog);
  });
}
async function groupOperate(fn,dialog){
  if(locked)return;
  locked=true;version++;
  try{await fn();}
  catch(error){
    if(dialog?.open)dialog.querySelector('.change-error').textContent=say(error.message);
    else groupOutput(error.message,true);
  }finally{locked=false;}
}
function groupInviteURL(){
  const url=new URL(groupPath(groupId),location.origin);
  url.hash='invite='+groupData.invite;
  return url.href;
}
function showGroupSettings(inviteOnly=false){
  const owner=groupData.member.role==='owner';
  const invite='<div class="group-invite"><p>'+ui('Send this link to friends so they can join without signing in.')+'</p>'+
    '<label class="field">'+ui('Invite link')+'<input class="group-invite-url" type="url" value="'+h(groupInviteURL())+'" readonly></label>'+
    '<div class="actions">'+button('Copy group invite','groupCopyInvite','primary')+
    (inviteOnly?'':button('Replace invite link','groupRotate'))+'</div><p class="group-message group-copy-feedback" role="status"></p></div>';
  const dialog=roomDialog(inviteOnly?'Invite friends':'Group settings',invite+
    (owner&&!inviteOnly?'<ul class="group-member-settings">'+groupData.members.filter(member=>member.id!==groupData.member.id).map(member=>
      '<li><strong>'+h(member.name)+'</strong><div class="actions">'+button(member.role==='cohost'?'Remove co-host':'Make co-host','groupCohost','',
        'data-member="'+member.id+'" data-enabled="'+(member.role!=='cohost')+'"')+
        (member.guest?button('Issue reset code','groupReset','quiet','data-member="'+member.id+'"'):'')+'</div></li>').join('')+'</ul>':''));
  dialog.addEventListener('click',event=>{
    const el=event.target.closest('[data-action]');
    if(!el)return;
    void groupOperate(async()=>{
      if(el.dataset.action==='groupCopyInvite'){
        const url=dialog.querySelector('.group-invite-url'), feedback=dialog.querySelector('.group-copy-feedback');
        try{await navigator.clipboard.writeText(url.value);feedback.textContent=say('Invite link copied.');}
        catch{
          url.focus();url.select();
          feedback.textContent=say('Copy the full link from the field above.');
        }
        return;
      }
      if(el.dataset.action==='groupRotate'){
        if(!confirm(say('Replace the invite link? Old invites will stop working.')))return;
        updateGroup(await groupRequest('rotateInvite'));
      }else if(el.dataset.action==='groupCohost'){
        updateGroup(await groupRequest('cohost',{member:el.dataset.member,enabled:el.dataset.enabled==='true'}));
      }else if(el.dataset.action==='groupReset'){
        const out=await groupRequest('reset',{member:el.dataset.member});
        dialog.close();showGroupCode(out.resetCode,true);return;
      }else return;
      dialog.close();showGroupSettings();
    },dialog);
  });
  dialog.showModal();
}
function showGroupRename(){
  const dialog=roomDialog('Edit group name','<form class="group-form" data-group-form="rename"><label class="field">'+ui('Group name')+
    '<input name="name" value="'+h(groupData.name)+'" maxlength="48" required></label>'+groupSubmit('Save name')+'</form>');
  bindGroupDialog(dialog);
  dialog.showModal();
}
function showGroupResult(match){
  const names=match.players.map(row=>{
    const person=groupData.members.find(member=>member.id===row.member);
    return person?.name??row.name;
  });
  const rounds=match.rounds??[];
  const dialog=roomDialog(catalog[match.game]?.name??match.game,
    '<p>'+t(match.assisted?'Bot-assisted':'Humans only')+(match.draw?' · '+t('Draw'):'')+'</p>'+
    '<ol class="group-match-places">'+match.players.map((row,i)=>({...row,name:names[i]})).sort((a,b)=>a.place-b.place).map(row=>
      '<li><strong>#'+row.place+' '+h(row.name)+'</strong>'+ (row.teamName?' · '+h(row.teamName):'')+' · '+row.points+'</li>').join('')+'</ol>'+
    (rounds.length?'<details><summary>'+ui('Round scores')+'</summary><ol class="group-rounds" start="'+Math.max(1,(match.roundCount??rounds.length)-rounds.length+1)+'">'+rounds.map(row=>
      '<li>'+h(row.delta.join(' / '))+(row.notice?' · '+h(row.notice):'')+'</li>').join('')+'</ol></details>':''));
  dialog.showModal();
}
function handleGroupAction(action,el){
  if(!groupPage||!action.startsWith('group'))return false;
  if(action==='groupInviteFriends'){showGroupSettings(true);return true;}
  if(action==='groupSettings'){showGroupSettings();return true;}
  if(action==='groupRename'){showGroupRename();return true;}
  if(action==='groupProfile'){
    void groupOperate(showGroupProfile);return true;
  }
  void groupOperate(async()=>{
    if(action==='groupEnter'||action==='groupWatch')await enterGroupTable(groupData.table.code,action==='groupWatch');
    else if(action==='groupSwitch')await enterGroupTable(groupData.table.code,true,showChangeGame);
    else if(action==='groupCopyLink'){
      const url=new URL(groupPath(groupId),location.origin).href;
      try{await navigator.clipboard.writeText(url);groupOutput('Member link copied. Use it to return to the group.');}
      catch{groupOutput(url);}
    }
    else if(action==='groupReplay'){
      const out=await groupRequest('playAgain');
      updateGroup(out);await enterGroupTable(out.table);
    }else if(action==='groupClose'){
      if(confirm(say('Close this table? Any unfinished match will be discarded.')))
        updateGroup(await groupRequest('close',{table:groupData.table.code}));
    }else if(action==='groupMore')await loadGroupHistory(true);
    else if(action==='groupResult')showGroupResult((await groupRequest('result',{match:el.dataset.match})).match);
    else if(action==='groupBack')returnToGroup();
  });
  return true;
}
function returnToGroup(){
  sessionStorage.removeItem(tableSession);
  if(room)sessionStorage.setItem('patteGroupLobby:'+groupId,'1');
  update({});
  app.classList.remove('connection-lost');
  void refreshGroup().catch(error=>groupOutput(error.message,true));
}
function groupChange(el){
  if(el.id==='group-start-game'){
    document.getElementById('group-start-fields').innerHTML=groupSetupFields(el.value);
  }else if(el.id==='group-game-filter'||el.id==='group-match-filter'){
    if(el.id==='group-game-filter')groupGame=el.value;
    else groupFilter=el.value;
    document.getElementById('group-standings').innerHTML=renderStandings();
    document.getElementById(el.id)?.focus();
  }else return false;
  return true;
}
async function bootGroups(){
  try{
    await refreshGroup();
    if(groupData){
      rememberGroupURL();
      const last=sessionStorage.getItem(tableSession);
      if(last&&last===groupData.table?.code&&!sessionStorage.getItem('patteGroupLobby:'+groupId)){
        try{update(await api('get',{code:last}));}catch{sessionStorage.removeItem(tableSession);}
      }
    }
  }catch(error){groupError=say(error.message);render();}
}
if(groupPage)window.addEventListener('hashchange',()=>{
  const invite=inviteFromHash();
  if(!groupId||groupData||invite===groupInvite)return;
  groupInvite=invite;
  return refreshGroup().catch(error=>groupOutput(error.message,true));
});
if(groupPage)setInterval(async()=>{
  if(!groupData||room||groupChecking||locked||document.hidden||document.activeElement?.closest('#group-setup'))return;
  groupChecking=true;
  const revision=version;
  try{
    const out=await groupRequest('get');
    if(!room&&!locked&&revision===version)updateGroup(out);
  }catch{}
  finally{groupChecking=false;}
},5500);
