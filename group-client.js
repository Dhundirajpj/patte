const groupPage=location.pathname==='/groups';
const groupQuery=groupPage?new URLSearchParams(location.search):null;
let groupId=groupQuery?.get('id')??'';
const inviteFromHash=()=>new URLSearchParams(location.hash.slice(1)).get('invite');
let groupInvite=groupPage?inviteFromHash():null;
let groupData=null, groupEntrance=null, groupList=null, groupError='';
let groupHistory=[], groupHistoryNext=null, groupHistoryLoaded=false, groupFilter='human', groupGame='all';
let groupPlayer='', groupRival='', groupSort='wins';
let groupChecking=false, groupHistoryCount=-1, groupViewVersion=0;
const activitySelection={view:'day',range:'all',game:'all',player:'',offset:0,drill:null};
let activityData=null, activityRevision=0, activityCompleted=-1, activityError=false;
let activityPending=false;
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
const groupGameName=key=>key==='kootneeti'?'Mayasabha · Palace of Illusions':t(catalog[key]?.name??key);
function groupOutput(message,error=false){
  const output=document.getElementById('group-feedback');
  if(output){output.textContent=say(message);output.classList.toggle('group-error',error);}
}
function groupStatus(){
  return '<p id="group-feedback" class="group-message" role="status">'+h(groupError)+'</p>';
}
function groupCard(title,content,extra=''){
  const kind=['Active table','Start a game'].includes(title)?' craft-group-table':title==='Group overview'?' craft-group-overview':['Group Stats','Group Scorebook'].includes(title)?' craft-group-scorebook':'';
  return '<section class="panel group-card'+kind+'"><h2>'+ui(title)+'</h2>'+content+extra+'</section>';
}
function renderGroupDirectory(){
  const groups=groupList?.groups??[];
  const cards=groups.length?'<ul class="group-directory">'+groups.map(row=>'<li><a href="'+groupPath(row.id)+'">'+
    h(row.name)+'</a><small>'+t(groupRole(row.role))+'</small></li>').join('')+'</ul>':
    groupList?'<p>'+ui('Open a group invite to join your friends.')+'</p>':'<div class="craft-skeleton" role="status"><span aria-hidden="true"></span><span aria-hidden="true"></span><p>'+ui('Loading groups…')+'</p></div>';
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
    ((definition.fixedBotLevel||definition.quizBotLevels)?'':'<label class="field">'+ui('Bot level')+'<select name="difficulty">'+Object.entries(botLevels).map(([value,label])=>
      '<option value="'+value+'"'+((setup.difficulty??'medium')===value?' selected':'')+'>'+t(label)+'</option>').join('')+'</select></label>')+
    '<label class="inline-check"><input type="checkbox" name="autoFill"'+((setup.autoFill??!(definition.fixedBotLevel||definition.quizBotLevels))?' checked':'')+'> '+ui('Fill empty seats with bots')+'</label>'+
    (Object.keys(definition.fields).length?'<fieldset class="group-rule-fields"><legend>'+ui('Game rules')+'</legend>'+
      groupRuleInputs(key,rules)+'</fieldset>':'');
}
function groupRuleInputs(key,rules){
  if(key==='fasterFinger')return quizSetupFields('group-quiz-settings',rules);
  return Object.entries(catalog[key].fields).map(([field,definition])=>
    '<label class="field">'+ui(definition.label)+(typeof definition.value==='boolean'?
      '<input name="rule-'+field+'" type="checkbox"'+(rules[field]?' checked':'')+'>':
      definition.choices?'<select name="rule-'+field+'">'+definition.choices.map((label,i)=>'<option value="'+i+'"'+(i===Number(rules[field]??definition.value)?' selected':'')+'>'+h(label)+'</option>').join('')+'</select>':
      '<input name="rule-'+field+'" type="number" min="'+definition.min+'" max="'+definition.max+'" step="1" value="'+
        h(rules[field]??definition.value)+'" required>')+'</label>').join('');
}
function ruleValues(form,key){
  if(key==='fasterFinger')return readQuizFields('group-quiz-settings',form,{});
  return Object.fromEntries(Object.entries(catalog[key].fields).map(([field,definition])=>{
    const input=form.elements['rule-'+field];
    return [field,typeof definition.value==='boolean'?input.checked:definition.choices?Number(input.value):input.valueAsNumber];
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
    (manage?(table.game==='kootneeti'?'':button('Change game','groupSwitch'))+button('Close table','groupClose','quiet'):'')+'</div>');
  return groupCard('Start a game','<div class="group-start-actions">'+groupStartForm()+'<a class="button" href="/mayasabha?group='+encodeURIComponent(groupId)+'">Open Mayasabha</a>'+(lastSetup?
    '<div>'+button('Play again','groupReplay')+'<small>'+groupGameName(lastSetup.game)+' · '+lastSetup.size+' '+t('seats')+'</small></div>':'')+'</div>');
}
function renderGroupMembers(){
  return '<ul class="room-roster group-members">'+groupData.members.map(member=>
    '<li><span class="roster-avatar" aria-hidden="true">'+h(avatarIcon(member))+'</span>'+
    (member.id===groupData.member.id?'<button class="group-edit-name" data-action="groupProfile">'+h(member.name)+'</button>':'<strong>'+h(member.name)+'</strong>')+
    '<small class="roster-role">'+t(groupRole(member.role))+'</small></li>').join('')+'</ul>';
}
const groupStatsColumns=['Player','Sessions tracked','Matches played','Wins','Draws','Losses','Win rate','First-place finishes','Avg. finish','Places'];
const groupScoreKeys=['played','wins','draws','losses'];
function groupStats(member,game=groupGame){
  const tally={played:0,wins:0,draws:0,losses:0,places:{}};
  for(const [key,entry] of Object.entries(member.stats)){
    if(game!=='all'&&game!==key)continue;
    for(const track of groupFilter==='all'?['human','assisted']:[groupFilter]){
      const bucket=entry[track];
      for(const field of groupScoreKeys)tally[field]+=bucket?.[field]??0;
      for(const [place,count] of Object.entries(bucket?.places??{}))tally.places[place]=(tally.places[place]??0)+count;
    }
  }
  const sessions=member.sessions?.[game]?.[groupFilter]??0;
  const rate=tally.played?tally.wins/tally.played:0;
  const average=tally.played?Object.entries(tally.places).reduce((sum,[place,count])=>sum+Number(place)*count,0)/tally.played:0;
  return {...tally,sessions,rate,average};
}
function groupStandingRows(){
  return groupData.members.filter(member=>!groupPlayer||member.id===groupPlayer)
    .map(member=>({...member,tally:groupStats(member)})).filter(row=>row.tally.played)
    .sort((a,b)=>b.tally[groupSort]-a.tally[groupSort]||b.tally.rate-a.tally.rate||
      b.tally.wins-a.tally.wins||a.name.localeCompare(b.name));
}
const groupFormat=(number,options)=>new Intl.NumberFormat(language,options).format(number);
function groupStatValues(tally){
  return [tally.sessions||'–',...groupScoreKeys.map(key=>tally[key]),groupFormat(tally.rate,{style:'percent',maximumFractionDigits:1}),
    tally.places[1]??0,groupFormat(tally.average,{maximumFractionDigits:2}),
    Object.entries(tally.places).map(([place,count])=>'#'+place+' × '+count).join(' · ')];
}
function groupSelect(id,label,options,value){
  return '<label class="field">'+ui(label)+'<select id="'+id+'">'+options.map(([key,text])=>
    '<option value="'+h(key)+'"'+(value===key?' selected':'')+'>'+h(text)+'</option>').join('')+'</select></label>';
}
const groupPlayerOptions=()=>groupData.members.map(member=>[member.id,member.name]);
function renderGroupFilters(){
  return '<div class="group-filters">'+
    groupSelect('group-game-filter','Game',[['all',say('All games')],...Object.keys(groupData.games)
      .map(key=>[key,say(groupGameName(key))])],groupGame)+
    groupSelect('group-match-filter','Matches',[['human',say('Humans only')],['all',say('Include bot-assisted')],
      ['assisted',say('Bot-assisted only')]],groupFilter)+
    groupSelect('group-player-filter','Player',[['',say('All players')],...groupPlayerOptions()],groupPlayer)+
    groupSelect('group-sort','Sort by',[['wins',say('Wins')],['rate',say('Win rate')],['played',say('Matches played')],
      ['sessions',say('Sessions tracked')]],groupSort)+'</div>';
}
function groupGrid(label,columns,body){
  return '<div class="group-stat-scroll" tabindex="0" role="region" aria-label="'+h(say(label))+'"><table class="group-stats"><thead><tr>'+
    columns.map(column=>'<th scope="col">'+h(column)+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table></div>';
}
function groupValueCells(values){
  return values.map(value=>'<td>'+h(value)+'</td>').join('');
}
function renderStandings(){
  const rows=groupStandingRows();
  if(!rows.length){
    // Reuse the all-time player totals, even when bot matches are older than the visible history page.
    const hasBotMatches=groupData.members.some(member=>(!groupPlayer||member.id===groupPlayer)&&
      Object.entries(member.stats).some(([key,entry])=>(groupGame==='all'||key===groupGame)&&entry.assisted?.played));
    return '<p>'+ui('No completed matches for these filters.')+'</p>'+
      (groupFilter==='human'&&hasBotMatches?button('Show bot-assisted results','groupShowBots','primary'):'');
  }
  return groupGrid('Overall standings',groupStatsColumns.map(say),rows.map(({id,name,avatar,tally})=>
    '<tr><th scope="row"><button class="group-edit-name" data-action="groupSelectPlayer" data-member="'+h(id)+'">'+
    '<span aria-hidden="true">'+h(avatarIcon({name,avatar}))+'</span> '+h(name)+'</button></th>'+
    groupValueCells(groupStatValues(tally))+'</tr>').join(''))+
    '<p class="group-score-note">'+ui('Earlier matches count in standings. Sessions are counted from when tracking began.')+'</p>'+
    '<a class="button" download="patte-group-standings.csv" href="'+h(groupStandingsCSV(rows))+'">'+ui('Download standings CSV')+'</a>';
}
const groupMatchGame=match=>groupGame==='all'||match.game===groupGame;
const groupMatchTrack=match=>groupFilter==='all'||match.assisted===(groupFilter==='assisted');
const groupMatchScope=match=>groupMatchGame(match)&&groupMatchTrack(match);
const groupPlayerLabel=player=>groupData.members.find(member=>member.id===player.member)?.name??player.name;
const groupOutcome=(player,match)=>player.place!==1?'Loss':match.draw?'Draw':'Win';
const groupDate=at=>new Intl.DateTimeFormat(language,{dateStyle:'medium'}).format(at);
const groupSessionDate=at=>new Intl.DateTimeFormat(language,{dateStyle:'medium',timeStyle:'short'}).format(at);
const groupScoreLabel=game=>({poker:'Chips',badaam:'Lost lives',rummy:'Penalty points',gulam:'Penalty points',
  ladis:'Clearances',bluff:'Hands won',bhikar:'Hands won'})[game]??'Points';
function groupPlayerAwards(player){
  if(!player.awards)return '';
  const {kot,bavani}=player.awards;
  return [kot&&tr('Kot × {0}',kot),bavani&&tr('Bavani × {0}',bavani)].filter(Boolean).join(' · ');
}
function renderPlayerSummary(){
  const member=groupData.members.find(row=>row.id===groupPlayer);
  if(!member)return '';
  const matches=groupHistory.filter(groupMatchScope).flatMap(match=>{
    const player=match.players.find(row=>row.member===member.id);
    return player?[{match,player}]:[];
  });
  const recent=matches.slice(0,5).map(({match,player})=>groupOutcome(player,match));
  const streak=matches.findIndex(({match,player})=>groupOutcome(player,match)!==recent[0]);
  const streakSize=streak===-1?matches.length:streak;
  const games=Object.keys(member.stats).filter(game=>groupMatchGame({game}))
    .map(game=>[game,groupStats(member,game)]).filter(([,tally])=>tally.played);
  const penalties=['badaam','rummy','gulam'].includes(groupGame);
  const score=matches.reduce((best,{player})=>penalties?Math.min(best,player.points):Math.max(best,player.points),
    penalties?Infinity:-Infinity);
  const awards=matches.map(({player})=>groupPlayerAwards(player)).filter(Boolean);
  const gameNotes=groupGame!=='all'&&matches.length?'<p>'+h(tr('Best final score shown: {0}',groupFormat(score)+' '+say(groupScoreLabel(groupGame))))+
    (awards.length?' · '+h(tr('{0} matches shown with a Kot or Bavani',awards.length)):'')+'</p>':'';
  let comparison='';
  if(groupRival){
    const counts={ahead:0,level:0,behind:0};
    for(const {match,player} of matches){
      const other=match.players.find(row=>row.member===groupRival);
      if(!other||(player.team!==undefined&&player.team===other.team))continue;
      counts[player.place<other.place?'ahead':player.place>other.place?'behind':'level']++;
    }
    comparison='<p>'+h(tr('Finished ahead {0} · Tied {1} · Finished behind {2}',counts.ahead,counts.level,counts.behind))+'</p>';
  }
  return '<section class="group-player-summary"><h3>'+h(tr('{0} by game',member.name))+'</h3>'+
    (games.length?groupGrid('Player stats by game',[say('Game'),...groupStatsColumns.slice(1).map(say)],games.map(([game,tally])=>
      '<tr><th scope="row">'+groupGameName(game)+'</th>'+groupValueCells(groupStatValues(tally))+'</tr>').join('')):'')+
    gameNotes+
    '<div class="group-score-tools"><div><h4>'+ui('Recent form')+'</h4>'+
    (recent.length?'<p class="group-form-chips">'+recent.map(outcome=>'<span class="group-outcome group-'+outcome.toLowerCase()+'">'+
      ui(outcome)+'</span>').join(' ')+'</p><p>'+h(tr('Current streak: {0} × {1}',streakSize+(streak===-1&&groupHistoryNext?'+':''),say(recent[0])))+'</p>':
      '<p>'+ui('No matching results shown.')+'</p>')+
    '<small>'+ui('Newest first, based on matches loaded below.')+'</small></div><div><h4>'+ui('Head to head')+'</h4>'+
    groupSelect('group-rival','Compare with',[['',say('Choose a player')],...groupPlayerOptions().filter(([id])=>id!==member.id)],groupRival)+
    comparison+'<small>'+ui('Uses loaded matches where you played on opposing sides.')+'</small></div></div></section>';
}
function groupMatchCell(player,match){
  if(!player)return '<td>–</td>';
  const outcome=groupOutcome(player,match), awards=groupPlayerAwards(player);
  return '<td><strong class="group-outcome group-'+outcome.toLowerCase()+'">'+ui(outcome)+' · #'+player.place+'</strong>'+
    '<small>'+h(groupFormat(player.points)+' '+say(groupScoreLabel(match.game)))+'</small>'+
    (player.teamName?'<small>'+h(player.teamName)+'</small>':'')+(awards?'<small>'+h(awards)+'</small>':'')+'</td>';
}
function renderSessionMatches(session,matches){
  const ids=new Set(matches.flatMap(match=>match.players.map(player=>player.member)));
  const members=groupData.members.filter(member=>ids.has(member.id));
  return '<section class="group-session"><h3>'+h(session?groupSessionDate(session.startedAt):say('Earlier matches'))+'</h3>'+
    groupGrid('Match scorecard',[say('Match'),...members.map(member=>member.name)],matches.map(match=>{
      const playersById=new Map(match.players.map(player=>[player.member,player]));
      const variant=match.game==='zhabbu'?(match.setup?.multi?'Gadderi Zhabbu (Group)':'Single Zhabbu'):'';
      return '<tr><th scope="row"><button class="group-result-link" data-action="groupResult" data-match="'+h(match.id)+'"><strong>'+
        groupGameName(match.game)+'</strong><small>'+h([groupDate(match.at),say(match.assisted?'Bot-assisted':'Humans only'),
          variant&&say(variant)].filter(Boolean).join(' · '))+'</small></button></th>'+
        members.map(member=>groupMatchCell(playersById.get(member.id),match)).join('')+'</tr>';
    }).join(''))+'</section>';
}
function renderGroupHistory(){
  const sessions=new Map();
  for(const match of groupHistory){
    if(!groupMatchScope(match)||groupPlayer&&!match.players.some(player=>player.member===groupPlayer))continue;
    const key=match.session?.id??'earlier';
    if(!sessions.has(key))sessions.set(key,[]);
    sessions.get(key).push(match);
  }
  return (sessions.size?[...sessions.values()].map(matches=>renderSessionMatches(matches[0].session,matches)).join(''):
    '<p>'+ui(groupHistoryLoaded?'No matching results shown.':'Loading results…')+'</p>')+
    (groupHistoryNext?button('Load older matches','groupMore'):'');
}
function paintGroupScores(){
  for(const [id,content] of [['group-filters',renderGroupFilters],['group-standings',renderStandings],
    ['group-player-stats',renderPlayerSummary],['group-history',renderGroupHistory]]){
    const element=document.getElementById(id);
    if(element)element.innerHTML=content();
  }
}
function groupStandingsCSV(rows){
  // Preserve player names as text when the CSV is opened in a spreadsheet.
  const cell=value=>{
    const text=String(value);
    return '"'+(/^[\s]*[=+@-]/.test(text)?"'"+text:text).replaceAll('"','""')+'"';
  };
  const records=rows.map(({name,tally})=>[name,...groupStatValues(tally)]);
  const csv=[groupStatsColumns.map(say),...records].map(row=>row.map(cell).join(',')).join('\r\n');
  return 'data:text/csv;charset=utf-8,'+encodeURIComponent('\uFEFF'+csv);
}
const activityViews={day:'By day',game:'By game',table:'By table',matches:'Completed matches'};
const activityDay=at=>new Intl.DateTimeFormat(language,{dateStyle:'medium',timeZone:'Asia/Kolkata'}).format(at);
const activityTimestamp=at=>new Intl.DateTimeFormat(language,{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'}).format(at);
const shortTableId=id=>tr('Table {0}',id.slice(0,8));
function activityLabel(view,key,at){
  if(view==='day')return activityDay(at);
  if(view==='game')return say(groupGameName(key));
  return key==='earlier'?say('Earlier matches'):shortTableId(key);
}
function activityControls(){
  return '<div class="group-filters">'+
    groupSelect('activity-range','Period',[['all',say('All time')],['7',say('Last 7 days')],
      ['30',say('Last 30 days')],['90',say('Last 90 days')]],activitySelection.range)+
    groupSelect('activity-game','Game',[['all',say('All games')],...Object.keys(groupData.games)
      .map(key=>[key,say(groupGameName(key))])],activitySelection.game)+
    groupSelect('activity-player','Player',[['',say('All players')],...groupPlayerOptions()],activitySelection.player)+'</div>'+
    '<div id="craft-group-segment" class="actions group-activity-views craft-segment" role="group" style="--craft-count:4;--craft-index:'+Object.keys(activityViews).indexOf(activitySelection.view)+'" aria-label="'+t('Group stats view')+'"><span aria-hidden="true" class="craft-segment-pill"></span>'+
    Object.entries(activityViews).map(([view,label])=>button(label,'groupActivityView',view===activitySelection.view?'primary':'',
      'data-view="'+view+'" aria-pressed="'+(view===activitySelection.view)+'"')).join('')+'</div>';
}
function activityGroupTable(rows){
  const {view}=activitySelection;
  const first={day:'Play date',game:'Game',table:'Table session'}[view];
  const columns=[first,'Players',view==='game'?'Outright results':'Games played','Matches completed','Draws','Bot-assisted'];
  const names=new Map(groupData.members.map(member=>[member.id,member.name]));
  return groupGrid(activityViews[view],columns.map(say),rows.map(row=>{
    const title=activityLabel(view,row.key,row.at);
    const extra=view==='table'&&row.startedAt?activityTimestamp(row.startedAt):'';
    const standings=view==='game'?'<button class="group-edit-name" data-action="groupActivityStandings" data-key="'+h(row.key)+'">'+
      ui('Player standings')+'</button>':'';
    const winners=view==='game'?groupFormat(row.completed-row.draws):row.games.map(key=>say(groupGameName(key))).join(' · ');
    return '<tr><th scope="row"><button class="group-result-link" data-action="groupActivityDrill" data-key="'+h(row.key)+
      '" data-at="'+h(row.at)+'"><strong>'+h(title)+'</strong>'+(extra?'<small>'+h(extra)+'</small>':'')+'</button>'+standings+'</th>'+
      groupValueCells([row.players.map(id=>names.get(id)).filter(Boolean).join(' · '),winners,row.completed,row.draws,row.assisted])+'</tr>';
  }).join(''));
}
function activityMatchTable(rows){
  const columns=['Match','Completed','Table session','Winner','Final scores'];
  return groupGrid('Completed matches',columns.map(say),rows.map(match=>{
    const label=match.session?.id?shortTableId(match.session.id):say('Earlier matches');
    const winner=match.draw?say('Draw'):[...new Set(match.players.filter(player=>player.place===1)
      .map(player=>player.teamName||groupPlayerLabel(player)))].join(' · ');
    const scores=match.players.map(player=>'<small>'+h(groupPlayerLabel(player)+(player.bot?' ('+say('Bot')+')':'')+
      ' · '+groupFormat(player.points)+' '+say(groupScoreLabel(match.game)))+'</small>').join('');
    return '<tr><th scope="row"><button class="group-result-link" data-action="groupResult" data-match="'+h(match.id)+'"><strong>'+
      groupGameName(match.game)+'</strong><small>'+t(match.assisted?'Bot-assisted':'Humans only')+'</small></button></th>'+
      groupValueCells([activityTimestamp(match.at),label,winner])+'<td>'+scores+'</td></tr>';
  }).join(''));
}
function renderGroupActivity(){
  if(activityError)return '<p role="status">'+ui('Could not load group stats.')+'</p>'+button('Retry','groupActivityRetry');
  if(!activityData)return '<div class="craft-skeleton" role="status"><span aria-hidden="true"></span><span aria-hidden="true"></span><p>'+ui('Loading group stats…')+'</p></div>';
  const {totals,rows,next,size,offset}=activityData,{drill,view}=activitySelection;
  const counters=[['Days played',totals.days],['Table sessions',totals.tables],
    ['Games played',totals.games.length],['Matches completed',totals.completed]];
  return '<dl class="group-activity-totals">'+counters.map(([label,value])=>'<div><dt>'+ui(label)+
    '</dt><dd>'+h(groupFormat(value))+'</dd></div>').join('')+'</dl>'+
    '<p class="group-score-note">'+ui('Dates use India Standard Time.')+' '+
    (totals.untracked?h(tr('{0} matches have no saved table session.',totals.untracked)):'')+'</p>'+
    (drill?'<div class="actions group-activity-drill">'+button('Back to summary','groupActivityBack')+
      '<h3>'+h(activityLabel(drill.view,drill.key,drill.at))+'</h3></div>':'')+
    (rows.length?(view==='matches'?activityMatchTable(rows):activityGroupTable(rows)):
      '<p>'+ui('No completed matches for these filters.')+'</p>')+
    (size>rows.length?'<div class="actions group-activity-pages">'+
      (offset>0?button('Previous','groupActivityPage','','data-offset="'+Math.max(0,offset-20)+'"'):'')+
      '<small>'+h(tr('{0}–{1} of {2}',offset+1,offset+rows.length,size))+'</small>'+
      (next!==null?button('Next','groupActivityPage','','data-offset="'+next+'"'):'')+'</div>':'');
}
async function loadGroupActivity({reset=false}={}){
  const revision=++activityRevision;
  activityError=false;
  activityPending=true;
  if(reset)activityData=null;
  paintGroupActivity();
  try{
    const {activity,completed}=await groupRequest('activity',activitySelection);
    if(revision!==activityRevision)return;
    activityData=activity;activityCompleted=completed;
  }catch{
    if(revision!==activityRevision)return;
    activityError=true;
  }
  activityPending=false;
  paintGroupActivity();
}
function paintGroupActivity(){
  const panel=document.getElementById('group-activity-results');
  if(panel)panel.innerHTML=renderGroupActivity();
}
function refreshActivityControls(){
  const controls=document.getElementById('group-activity-controls');
  if(controls)controls.innerHTML=activityControls();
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
    groupCard('Group Stats','<div id="group-activity-controls">'+activityControls()+'</div><div id="group-activity-results" aria-live="polite">'+
      renderGroupActivity()+'</div>')+
    groupCard('Group Scorebook','<div id="group-filters">'+renderGroupFilters()+'</div><div id="group-standings">'+
    renderStandings()+'</div><div id="group-player-stats">'+renderPlayerSummary()+'</div>')+
    '<details class="panel group-card"><summary>'+ui('Player scorecards by table')+'</summary><div id="group-history">'+
    renderGroupHistory()+'</div></details></div>';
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
    if(!room&&!activityError&&!activityPending&&activityCompleted<groupData.completed)void loadGroupActivity();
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
    // Keep the filter controls mounted as results arrive.
    const history=document.getElementById('group-history'), player=document.getElementById('group-player-stats');
    if(history)history.innerHTML=renderGroupHistory();
    if(player)player.innerHTML=renderPlayerSummary();
  }catch(error){groupOutput(error.message,true);}
}
async function enterGroupTable(code,watch=false,onJoin){
  sessionStorage.removeItem('patteGroupLobby:'+groupId);
  if(/^K[0-9A-F]{8}$/.test(code)){
    location.assign('/mayasabha?group='+encodeURIComponent(groupId)+'&room='+encodeURIComponent(code)+(watch?'&watch=1':''));return;
  }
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
      difficulty:fields.get('difficulty')??'medium',autoFill:fields.has('autoFill'),rules:ruleValues(form,key)};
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
    },dialog,event.submitter);
  });
}
async function groupOperate(fn,dialog,source){
  if(locked)return;
  locked=true;version++;
  let finish=()=>{};
  try{if(source)try{finish=globalThis.PatteCraft?.pending(source)??finish;}catch{/* optional */}await fn();}
  catch(error){
    if(dialog?.open)dialog.querySelector('.change-error').textContent=say(error.message);
    else groupOutput(error.message,true);
  }finally{locked=false;try{finish();}catch{/* optional */}}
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
  const names=match.players.map(groupPlayerLabel);
  const rounds=match.rounds??[];
  const roundLabels=match.players[0]?.team===undefined?names:[0,1].map(team=>
    match.players.find(row=>row.team===team)?.teamName||tr('Team {0}',team+1));
  const summary=match.players.map((row,i)=>({...row,name:names[i]})).sort((a,b)=>a.place-b.place);
  const dialog=roomDialog(groupGameName(match.game),
    '<p>'+t(match.assisted?'Bot-assisted':'Humans only')+(match.draw?' · '+t('Draw'):'')+'</p>'+
    groupGrid('Match scorecard',[say('Player'),say('Result'),say(groupScoreLabel(match.game))],summary.map(row=>
      '<tr><th scope="row">'+h(row.name)+(row.bot?' · '+t('Bot'):'')+'</th>'+groupValueCells([
        say(groupOutcome(row,match))+' · #'+row.place+(row.teamName?' · '+row.teamName:''),
        groupFormat(row.points)+(groupPlayerAwards(row)?' · '+groupPlayerAwards(row):'')])+'</tr>').join(''))+
    (rounds.length?'<details class="group-round-details"><summary>'+ui('Round scores')+'</summary>'+
      groupGrid('Round scores',[say('Round'),...roundLabels,say('Notes')],rounds.map((row,i)=>
        '<tr><th scope="row">'+((match.roundCount??rounds.length)-rounds.length+i+1)+'</th>'+
        groupValueCells([...row.delta,row.notice?say(row.notice):''])+'</tr>').join(''))+'</details>':''));
  dialog.showModal();
}
function handleGroupAction(action,el){
  if(!groupPage||!action.startsWith('group'))return false;
  if(action.startsWith('groupActivity')){
    if(action==='groupActivityStandings'){
      groupGame=el.dataset.key;
      groupPlayer=activitySelection.player;groupRival='';
      paintGroupScores();document.getElementById('group-game-filter')?.focus();
      return true;
    }
    const priorView=activitySelection.view;
    if(action==='groupActivityView'){
      activitySelection.view=el.dataset.view;
      activitySelection.drill=null;
    }else if(action==='groupActivityDrill'){
      activitySelection.drill={view:activitySelection.view,key:el.dataset.key,at:Number(el.dataset.at)};
      activitySelection.view='matches';
    }else if(action==='groupActivityBack'){
      activitySelection.view=activitySelection.drill.view;
      activitySelection.drill=null;
    }
    activitySelection.offset=action==='groupActivityPage'?Number(el.dataset.offset):0;
    refreshActivityControls();
    globalThis.PatteCraft?.segment(document.getElementById('craft-group-segment'),Object.keys(activityViews).indexOf(activitySelection.view),Object.keys(activityViews).indexOf(priorView));
    const tab=()=>app.querySelector('[data-action="groupActivityView"][aria-pressed="true"]');
    tab()?.focus({preventScroll:true});
    void loadGroupActivity({reset:true}).then(()=>{
      if(action==='groupActivityDrill')app.querySelector('[data-action="groupActivityBack"]')?.focus({preventScroll:true});
      if(action==='groupActivityPage')app.querySelector('#group-activity-results .group-stat-scroll')?.focus();
    });
    return true;
  }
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
    }else if(action==='groupMore'){
      await loadGroupHistory(true);
      (app.querySelector('[data-action="groupMore"]')??app.querySelector('#group-history .group-stat-scroll:last-of-type'))?.focus();
    }else if(action==='groupShowBots'){
      groupFilter='all';paintGroupScores();document.getElementById('group-match-filter')?.focus();
    }else if(action==='groupSelectPlayer'){
      groupPlayer=el.dataset.member;groupRival='';paintGroupScores();document.getElementById('group-player-filter')?.focus();
    }else if(action==='groupResult')showGroupResult((await groupRequest('result',{match:el.dataset.match})).match);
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
  }else if(['activity-range','activity-game','activity-player'].includes(el.id)){
    activitySelection[el.id.slice('activity-'.length)]=el.value;
    activitySelection.offset=0;activitySelection.drill=null;
    void loadGroupActivity({reset:true});
  }else if(['group-game-filter','group-match-filter','group-player-filter','group-sort','group-rival'].includes(el.id)){
    if(el.id==='group-game-filter')groupGame=el.value;
    if(el.id==='group-match-filter')groupFilter=el.value;
    if(el.id==='group-player-filter'){groupPlayer=el.value;groupRival='';}
    if(el.id==='group-sort')groupSort=el.value;
    if(el.id==='group-rival')groupRival=el.value;
    paintGroupScores();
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
