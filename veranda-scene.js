/* The prototype scene uses Patte's regular room, controls, and translations. */
let verandaPractice=null, verandaDeckOpen=false, verandaJoinOpen=false;
let verandaWorld=null, verandaWalkChoice;
const verandaQuiet=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const verandaTouch=()=>window.matchMedia('(any-pointer: coarse)').matches;

function stopVerandaWalk(){
  verandaWorld?.dispose();
  verandaWorld=null;
}

function resetVerandaPanels(){
  verandaPractice=null;verandaDeckOpen=false;verandaJoinOpen=false;
}
function verandaSurface(){
  return '<div class="scene-surface" aria-hidden="true"></div>';
}

function verandaHome(){
  const invited=invite&&!suppressInvite;
  if(!invited&&(verandaWalkChoice??(!verandaQuiet()&&!verandaTouch()&&window.matchMedia('(pointer: fine)').matches))){
    verandaWalkPage();
    return;
  }
  app.innerHTML='<section class="scene-arrival" aria-labelledby="scene-title">'+
    '<picture class="scene-art"><source media="(max-width: 620px)" srcset="/monsoon-room-small-v2.11.0.webp"><img src="/monsoon-room-v2.11.0.webp" alt="" width="1440" height="960" fetchpriority="high" decoding="async"></picture>'+
    '<div class="scene-copy"><span class="scene-edition">Patte · '+t('Badaam Saat')+'</span><h1 id="scene-title" tabindex="-1">'+t('A seat on the veranda.')+'</h1>'+
    '<p>'+t('Settle in for a game of Badaam Saat.')+'</p>'+
    '<label class="field">'+ui('Your nickname')+'<input id="nickname" value="'+h(name)+'" placeholder="'+t('Enter a nickname')+'" maxlength="24" autocomplete="nickname"></label>'+
    '<div class="actions scene-entry-actions">'+
    (invited?button('Join invited table','invite','gold'):button('Take a seat','create','gold')+
      button('Explore in 3D','walkOpen','scene-button'))+
    (invited?'':button('Join with a code','verandaJoin','scene-button','id="scene-join-trigger"'))+
    '</div><form id="join-form" class="scene-join"'+(invited||verandaJoinOpen?'':' hidden')+'><label class="field">'+ui('Room code')+
    '<input id="join-code" value="'+(invited?h(invite):'')+'" maxlength="8" autocapitalize="characters" spellcheck="false" placeholder="'+t('8-character code')+'"></label>'+
    '<button class="button">'+ui('Join room')+'</button></form>'+avatarButton()+'</div>'+
    '<div class="scene-objects">'+verandaSurface()+
    button('Try one move','verandaPractice','scene-object scene-practice-object','id="scene-practice-trigger"')+
    button('Join with a code','verandaJoin','scene-object scene-invite-object')+
    (invited?button('Join invited table','invite','scene-chair'):button('Take a seat','create','scene-chair'))+
    '</div>'+verandaPracticePanel()+'</section>';
}

function verandaWalkPage(){
  const touch=verandaTouch();
  app.innerHTML='<section class="walk-arrival" aria-labelledby="scene-title"><header class="walk-heading">'+
    '<div><span class="scene-edition">Patte · '+t('Badaam Saat')+'</span><h1 id="scene-title">'+ui('The monsoon veranda')+'</h1></div>'+
    button('Simple view','walkClose','scene-button','id="walk-close"')+'</header>'+
    '<div class="walk-stage" id="walk-stage">'+
    '<canvas id="walk-canvas" tabindex="0" aria-label="'+t('Walkable veranda')+'" aria-describedby="walk-help"></canvas>'+
    '<span class="walk-loading" role="status">'+t('Opening the veranda…')+'</span>'+
    '<span id="walk-help" class="walk-help">'+(touch?t('Thumbstick to walk · Drag to look'):
      t('WASD or arrows to walk · Drag to look'))+'</span>'+
    '<div class="walk-joystick" aria-hidden="true"><span></span></div>'+
    '<div class="walk-contact"><span id="walk-direction" role="status">'+t('Follow the path to the card table.')+'</span>'+
    '<button type="button" class="button gold" id="walk-interact" data-action="walkInteract" hidden></button></div></div>'+
    '<div class="walk-entry"><label class="field">'+ui('Your nickname')+
    '<input id="nickname" value="'+h(name)+'" placeholder="'+t('Enter a nickname')+'" maxlength="24" autocomplete="nickname"></label>'+
    '<div class="actions">'+button('Go to the table','create','gold','id="walk-quick-seat"')+
    button('Join with a code','verandaJoin','scene-button')+'</div>'+
    '<form id="join-form" class="scene-join"'+(verandaJoinOpen?'':' hidden')+'><label class="field">'+ui('Room code')+
    '<input id="join-code" maxlength="8" autocapitalize="characters" spellcheck="false" placeholder="'+t('8-character code')+'"></label>'+
    '<button class="button">'+ui('Join room')+'</button></form>'+avatarButton()+'</div></section>';
  const stage=document.getElementById('walk-stage'), interaction=document.getElementById('walk-interact');
  const direction=document.getElementById('walk-direction');
  const interact=stop=>{
    if(stop==='seat')document.getElementById('walk-quick-seat')?.click();
    if(stop==='lookout'){
      verandaWorld?.lookOut();
      stage.querySelector('canvas').focus({preventScroll:true});
    }
  };
  const onUnavailable=()=>{
    if(!stage.isConnected)return;
    verandaWalkChoice=false;
    render();
    toast('3D is unavailable here. You can still join the table.');
  };
  void import('/veranda-world.mjs').then(({mountVerandaWorld})=>{
    if(!stage.isConnected)return;
    verandaWorld=mountVerandaWorld(stage,{coarse:touch,onInteract:interact,onUnavailable,onNearby:stop=>{
      interaction.hidden=!stop;
      interaction.dataset.stop=stop;
      interaction.textContent=say(stop==='seat'?'Sit down':'Look out');
      direction.textContent=say(stop==='seat'?'The Badaam Saat table':stop==='lookout'?'The hillside lookout':'Follow the path to the card table.');
    }});
    stage.querySelector('.walk-loading').hidden=true;
    if(!touch&&document.activeElement===document.body)stage.querySelector('canvas').focus({preventScroll:true});
  }).catch(error=>{console.warn('Veranda 3D:',error.message);onUnavailable();});
  interaction.addEventListener('click',()=>interact(interaction.dataset.stop));
}

function verandaPracticePanel(){
  const solved=verandaPractice==='success';
  return '<section id="scene-practice" class="scene-paper scene-practice" aria-labelledby="scene-practice-title"'+
    (verandaPractice===null?' hidden':'')+'><div class="scene-paper-head"><h2 id="scene-practice-title" tabindex="-1">'+t('Try one move')+'</h2>'+
    button('Close','verandaPracticeClose','scene-plain')+'</div><p>'+t('The seven of hearts is already down. Which card can you play next?')+'</p>'+
    '<div class="scene-practice-board">'+card('7♥')+(solved?card('8♥'):'<span class="scene-demo-slot">?</span>')+'</div>'+
    '<div class="scene-practice-hand">'+(solved?button('Try again','verandaPractice','primary'):
    card('8♥','verandaPracticeMove','8♥')+card('13♠','verandaPracticeMove','13♠'))+'</div>'+
    '<p id="scene-practice-result" role="status">'+(solved?t('Correct. The eight of hearts extends the hearts row.'):
    verandaPractice==='tryAgain'?t('The spades row needs its seven first. Try the other card.'):'')+'</p></section>';
}

function verandaSeat(index){
  const seated=room.seat===index, person=room.seats[index];
  const detail=seated?t('you'):person?.bot?t('Bot'):person?.away?t('Bot covering'):person?t('Seated'):'';
  const emblem=h(avatarIcon(person,person?.bot?'♣':person?undefined:'◇'));
  return '<div class="scene-seat'+(seated?' scene-seat-you':'')+(person?' club-seat occupied':'')+'" data-lobby-seat="'+index+'">'+
    '<span class="scene-avatar" aria-hidden="true">'+emblem+'</span><span><strong>'+h(person?.name??say('Open seat'))+'</strong>'+
    (detail?'<small>'+detail+'</small>':'')+'</span></div>';
}

function verandaLobby(){
  const playing=Boolean(room.game);
  const ready=playing&&room.seats.length===room.size;
  const seats=Array.from({length:playing?room.size:Math.max(3,room.seats.length)},(_,index)=>verandaSeat(index));
  const mine=room.seat;
  const otherSeats=opponentSeats(seats,mine);
  const deckButton=button(playing?'Badaam Saat':'Pick up the deck','verandaDeck','scene-deck',
    'id="scene-deck-trigger" aria-controls="scene-picker" aria-expanded="'+verandaDeckOpen+'"');
  const controls=mayManageRoom()&&playing?button('Deal cards','start','gold','id="scene-deal" '+(ready?'':'disabled')):'';
  const status=mayManageRoom()?(playing?t('Bots cover empty seats until friends join.'):t('Pick up the deck to choose a game.')):
    h(tr(playing?'Waiting for {0} to deal':'Waiting for {0} to choose a game',room.hostName));
  app.innerHTML='<div class="scene-room-head"><div><span class="scene-edition">'+t('Private room')+' · '+h(room.code)+'</span>'+
    '<h1 id="scene-title" tabindex="-1">'+t(playing?'Badaam Saat':'The veranda table')+'</h1></div><div class="actions">'+inviteCard()+
    avatarButton()+musicDock()+roomSettingsButton()+button('Leave table','leave','quiet')+'</div></div>'+
    '<section class="scene-lobby" aria-labelledby="scene-title" data-size="'+seats.length+'">'+verandaSurface()+
    '<div class="scene-other-seats">'+otherSeats+'</div>'+
    '<div class="scene-lobby-center">'+deckButton+'<p>'+status+'</p>'+controls+'</div>'+
    '<div class="scene-own-seat">'+(seats[mine]??'')+'</div>'+
    '<section id="scene-picker" class="scene-paper scene-picker" aria-labelledby="scene-picker-title"'+(verandaDeckOpen&&verandaPractice===null?'':' hidden')+'>'+
    '<div class="scene-paper-head"><h2 id="scene-picker-title" tabindex="-1">'+t('Pick a game')+'</h2>'+
    button('Close','verandaDeckClose','scene-plain')+'</div><div class="scene-picker-body">'+
    '<div class="scene-feature-card" aria-hidden="true"><span>7♥</span><strong>♥</strong><span>7♥</span></div>'+
    '<div><h3>'+t('Badaam Saat')+'</h3><p>'+t('3 players')+' · '+t('Sequences')+'</p>'+
    '<p>'+t('Start with the seven of hearts. Build each suit outward and be the first to empty your hand.')+'</p><div class="actions">'+
    (mayManageRoom()&&!playing?button('Put this game on the table','verandaPick','primary',catalog.badaam?.available===false?'disabled':''):'')+
    button('Try one move','verandaPractice','', 'id="scene-practice-trigger"')+'</div></div></div></section>'+
    verandaPracticePanel()+'</section><section class="scene-lobby-chat lobby-chat">'+chatPanel()+'</section>';
}

function verandaTableTools(g){
  const events=(g.recentPlays??[]).slice().reverse().map(({seat,card:value})=>'<li><strong>'+player(seat)+'</strong> '+
    (value?h(tr('played {0}',caption(value))):t('passed'))+'</li>').join('');
  return '<div class="scene-table-tools"><span id="scene-pending" role="status"></span>'+
    '<details class="table-detail" id="veranda-scorebook"><summary>'+ui('Scorebook')+'</summary>'+
    '<div class="scene-scorebook"><ol>'+(events||'<li>'+t('The hand has just started.')+'</li>')+'</ol>'+
    (g.phase==='result'?'<p>'+h(roundResult(g))+'</p>':'')+'</div></details>'+
    '<details class="table-detail" id="veranda-reactions"><summary>'+ui('React')+'</summary><div class="actions">'+
    ['Nice hand','Well played'].map(text=>button(text,'chatReaction','chat-control','data-text="'+text+'"')).join('')+
    '</div></details></div>';
}

function handleVerandaAction(action,el){
  if(action==='walkOpen'||action==='walkClose'){
    verandaWalkChoice=action==='walkOpen';
    render();
    document.getElementById(verandaWalkChoice?'walk-canvas':'scene-title')?.focus({preventScroll:true});
    return true;
  }
  if(action==='verandaJoin'){
    verandaJoinOpen=true;
    document.getElementById('join-form').hidden=false;
    document.getElementById('join-code').focus();
    return true;
  }
  if(action==='verandaDeck'||action==='verandaDeckClose'){
    const picker=document.getElementById('scene-picker'), open=action==='verandaDeck';
    verandaDeckOpen=open;
    picker.hidden=!open;
    const trigger=document.getElementById('scene-deck-trigger');
    trigger.setAttribute('aria-expanded',String(open));
    (open?document.getElementById('scene-picker-title'):trigger).focus({preventScroll:true});
    return true;
  }
  if(action==='verandaPick'){
    void operate(async()=>{
      el.disabled=true;
      try{
        const out=await api('settings',{game:'badaam',size:3});
        verandaDeckOpen=false;verandaPractice=null;
        update(out);document.getElementById('scene-deal')?.focus({preventScroll:true});
      }
      finally{el.disabled=false;}
    });
    return true;
  }
  if(['verandaPractice','verandaPracticeMove','verandaPracticeClose'].includes(action)){
    verandaPractice=action==='verandaPracticeClose'?null:action==='verandaPracticeMove'?
      (JSON.parse(el.dataset.value)==='8♥'?'success':'tryAgain'):'ready';
    render();
    document.getElementById(verandaPractice===null?'scene-practice-trigger':'scene-practice-title')?.focus({preventScroll:true});
    return true;
  }
  return false;
}

function verandaSceneBounds(){
  const surface=app.querySelector('.scene-surface');
  return surface&&!verandaQuiet()?surface.getBoundingClientRect():null;
}

function verandaTransition(before){
  const surface=app.querySelector('.scene-surface');
  if(!surface||!before.width)return;
  const after=surface.getBoundingClientRect();
  const transform='translate('+(before.left-after.left)+'px,'+(before.top-after.top)+'px) scale('+
    before.width/after.width+','+before.height/after.height+')';
  surface.animate([{transform,opacity:.72},{transform:'none',opacity:1}],
    {duration:430,easing:'cubic-bezier(.18,.75,.18,1)'});
  document.getElementById('scene-title')?.focus({preventScroll:true});
}

function verandaPending(el,value){
  const label=document.getElementById('scene-pending');
  if(label)label.textContent=el?tr('Sending {0}…',caption(value)):'';
  if(el)el.setAttribute('aria-busy','true');
}

function verandaReactions(oldChat){
  const message=room?.chat?.at(-1);
  if(chatMuted||!message?.reaction||oldChat?.at(-1)?.key===message.key)return;
  const seat=app.querySelector('[data-player-index="'+message.seat+'"]');
  if(!seat)return;
  const tag=document.createElement('span');
  document.querySelector('.scene-reaction-bubble')?.remove();
  tag.className='scene-reaction-bubble';tag.textContent=say(message.text);tag.setAttribute('aria-hidden','true');
  seat.append(tag);
  setTimeout(()=>tag.remove(),1550);
}
