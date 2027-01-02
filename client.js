const app=document.querySelector('#app'), feedback=document.querySelector('#feedback');
const verandaPrototype=location.pathname==='/veranda';
const groupsView=location.pathname==='/groups';
const signedPlayer=document.getElementById('site-player');
const publicName=signedPlayer?.dataset.name??'';
const tableSession=verandaPrototype?'patteVerandaTable':'patteTable';
const invite=new URLSearchParams(location.search).get('room')?.toUpperCase();
const rankedCode=new URLSearchParams(location.search).get('ranked')?.toUpperCase();
const suitClass={'♠':'spades','♥':'hearts','♦':'diamonds','♣':'clubs'};
let fourColorDeck=localStorage.patteDeck!=='classic';
function applyDeckPreference() {
  document.documentElement?.classList.toggle('four-color-deck',fourColorDeck);
  document.getElementById('deck-switch')?.setAttribute('aria-pressed',String(fourColorDeck));
}
applyDeckPreference();
const symbols=['♠','♥','♣','♦'];
const labelRank=n=>({0:'★',1:'A',11:'J',12:'Q',13:'K'}[n]||n);
const face=card=>card?.split(':')[0];
const sortCards=(a,b,aceLow=false)=>{
  const first=face(a),second=face(b);
  const rank=value=>{const n=Number(value.slice(0,-1));return n===1&&!aceLow?14:n;};
  return symbols.indexOf(first.slice(-1))-symbols.indexOf(second.slice(-1))||rank(first)-rank(second);
};
const caption=card=>{const c=face(card);return c?(c.startsWith('0')?'★':labelRank(Number(c.slice(0,-1)))+c.slice(-1)):'';};
const h=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const languagePicker=document.getElementById('language');
let language=['mr','hi'].includes(localStorage.patteLanguage)?localStorage.patteLanguage:'en';
const languageIndex=()=>language==='mr'?0:1;
const say=text=>language==='en'?text:(Object.hasOwn(patteWords,text)?patteWords[text][languageIndex()]:text);
const t=text=>h(say(text));
const fill=(text,values)=>text.replace(/\{(\d+)\}/g,(_,index)=>String(values[index]));
const tr=(text,...values)=>fill(say(text),values);
const seatName=i=>room.seats[i]?.name??tr('Seat {0}',i+1);
function bilingual(primary,english){
  return primary===english?h(primary):'<span class="ui-label"><span class="ui-primary">'+h(primary)+
    '</span><small class="ui-english" lang="en" aria-hidden="true">'+h(english)+'</small></span>';
}
const ui=text=>bilingual(say(text),text);
function buttonLabel(text){
  if(language==='en')return h(text);
  if(Object.hasOwn(patteWords,text))return ui(text);
  const dynamic=text.match(/^(Select|Hukum|Call|All-in|Stay · secure|Vakkhai|Discard|Declare with) (.+)$/);
  if(!dynamic)return h(text);
  const [,label,value]=dynamic;
  const translatedValue=label==='Select'?say(value):label==='Declare with'?value.replace(' as finish card',''):value;
  return bilingual(say(label)+' '+translatedValue,text);
}
function updateLanguageHeader(){
  if(document.documentElement)document.documentElement.lang=language;
  if(languagePicker)languagePicker.value=language;
  for(const [id,label] of Object.entries({'language-label':'Language','browse-label':'Game rules','credit-label':'Developed by Dhundi','nav-groups':'Groups'})){
    const el=document.getElementById(id);
    if(el)el.innerHTML=ui(label);
  }
  document.getElementById('game-links')?.setAttribute('aria-label',say('Game links'));
  const allGames=document.getElementById('scene-all-games');
  if(allGames)allGames.innerHTML=ui('All games');
}
languagePicker?.addEventListener('change',()=>{
  if(!['en','mr','hi'].includes(languagePicker.value))return;
  language=languagePicker.value;
  localStorage.patteLanguage=language;
  updateLanguageHeader();
  showTotals();
  if(Object.keys(catalog).length)render();
});
updateLanguageHeader();
let id=localStorage.patteId, name=publicName||localStorage.patteName||'', catalog={}, room=null, queue=null;
let characters={}, preferredAvatar=localStorage.patteAvatar||'';
let soloChoice, game='saat',size=2,catalogSeats=0,allowBots=false,locked=false,version=0,selected=[],claimRank=null;
let stacksInBB=localStorage.pattePokerUnits==='bb';
let tablePicks=null, multiZhabbu=null, zhabbuKeep=null;
let rummyGroups=[], groupPicked=[], arranging=false, classifyRummyGroup;
let suitStacksOn=localStorage.patteSuitStacks==='true';
const stackedSuits=new Set();
const mayManageRoom=()=>room?.canManage??room?.isHost;
const localCardActions=new Set(['select','arrangeCard','previewKeep']);
let soundOn=localStorage.patteSound!=='false',turnChime=localStorage.patteTurnChime!=='false',audioContext,audioBus;
const soundBuffers=new Map();
function unlockTableAudio(music=false){
  if((!soundOn&&!music)||document.hidden)return;
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio)return;
  try{
    if(!audioContext){
      audioContext=new Audio();
      audioBus=audioContext.createGain();
      audioBus.gain.value=soundOn ? .72 : 0;
      audioBus.connect(audioContext.destination);
    }
    return audioContext.state==='running'?Promise.resolve():audioContext.resume().catch(()=>{});
  }catch{}
}
document.addEventListener('click',event=>{
  if(audioContext?.state!=='running'&&event.isTrusted)unlockTableAudio();
},{capture:true});
function soundBuffer(kind){
  if(soundBuffers.has(kind))return soundBuffers.get(kind);
  const duration={card:.145,chip:.15,turn:.16,win:.45}[kind];
  const buffer=audioContext.createBuffer(1,Math.ceil(duration*audioContext.sampleRate),audioContext.sampleRate);
  const samples=buffer.getChannelData(0);
  let smooth=0;
  const note=(age,hz,decay)=>age>0?Math.min(1,age/.008)*Math.exp(-age*decay)*Math.sin(age*hz*2*Math.PI):0;
  for(let i=0;i<samples.length;i++){
    const time=i/audioContext.sampleRate;
    if(kind==='win'){
      samples[i]=.13*(note(time,523.25,13)+note(time-.075,659.25,13)+note(time-.15,783.99,12));
      continue;
    }
    if(kind==='turn'){
      samples[i]=.10*(note(time,523.25,21)+.45*note(time-.055,659.25,24));
      continue;
    }
    const noise=Math.random()*2-1;
    smooth+=.23*(noise-smooth);
    if(kind==='card'){
      const brush=Math.min(1,time/.012)*Math.exp(-time*31);
      samples[i]=brush*(.22*smooth+.10*(noise-smooth))+.23*note(time-.03,175,50);
    }else{
      const click=(age)=>age>0?.22*(noise-smooth)*Math.exp(-age*165)+
        .16*note(age,2050,115)+.10*note(age,1220,85):0;
      samples[i]=click(time)+.65*click(time-.041);
    }
  }
  soundBuffers.set(kind,buffer);
  return buffer;
}
function playSound(kind,delay=0){
  if(!soundOn||document.hidden||audioContext?.state!=='running')return;
  const source=audioContext.createBufferSource();
  source.buffer=soundBuffer(kind);
  source.connect(audioBus);
  source.start(audioContext.currentTime+delay);
  source.onended=()=>source.disconnect();
}
function tableSoundCues(previous,g,fresh,seat){
  if(!g)return [];
  if(g.key==='fasterFinger')return g.phase==='result'&&previous?.phase!=='result'?['win'].map(kind=>[kind,0]):g.phase==='answer'&&previous?.phase!=='answer'?[['turn',0]]:[];
  const deal=tableDealChanged(previous,g,fresh);
  if(!deal&&previous?.key!==g.key)return [];
  const cues=[];
  if(deal)cues.push(['card',0],['card',.085],['card',.173]);
  else if(g.key==='sixSafe'&&g.lastDraw&&g.lastDraw.serial!==previous.lastDraw?.serial){
    const count=g.lastDraw.serial-(previous.lastDraw?.serial??0);
    for(let i=0;i<Math.min(count,3);i++)cues.push(['card',i*.07]);
  }
  else if(g.key==='poker'?g.board.length>previous.board.length:g.cardSerial!==previous.cardSerial)cues.push(['card',0]);
  const paid=g.key==='poker'&&pokerChipPayments(previous,g).length;
  if(paid)cues.push(['chip',deal ? .115 : cues.length ? .045 : 0]);
  if(g.phase==='result'&&(deal||previous?.phase!=='result')){
    if(g.key==='poker'&&g.payouts.some(Boolean))cues.push(['chip',.29]);
    cues.push(['win',g.key==='poker' ? .39 : cues.length ? cues.at(-1)[1]+.11 : 0]);
  }else if(turnChime&&actionableTurn(g,seat)&&(deal||!actionableTurn(previous,seat))){
    cues.push(['turn',cues.length?cues.at(-1)[1]+.14:0]);
  }
  return cues;
}
function actionableTurn(g,seat){
  return Boolean(g&&seat>=0&&g.turn===seat&&!['result','challenge'].includes(g.phase)&&Object.keys(g.options??{}).length);
}
const tableTunes={
  veranda:['Veranda Waltz',.34,[60,64,67,72,67,64,62,65,69,74,69,65,59,62,67,71,67,62,60,64,67,76,72,67]],
  monsoon:['Monsoon Keys',.43,[57,60,64,67,64,60,53,57,60,64,60,57,55,59,62,67,62,59,57,60,64,69,67,64]],
  lantern:['Lantern Notes',.38,[62,69,65,69,74,69,60,67,64,67,72,67,58,65,62,65,70,65,57,64,60,64,69,64]]
};
let musicTrack='off',musicSource,musicGain,musicVolume=.25,musicMuted=false;
const musicBuffers=new Map();
async function playTableMusic(track){
  musicTrack=track;
  if(musicSource){musicSource.stop();musicSource.disconnect();musicSource=null;}
  if(track==='off')return;
  await unlockTableAudio(true);
  if(musicTrack!==track)return;
  if(audioContext?.state!=='running'){
    musicTrack='off';render();toast('Music is unavailable on this device.');return;
  }
  musicGain??=audioContext.createGain();
  if(!musicBuffers.size)musicGain.connect(audioContext.destination);
  musicGain.gain.value=musicMuted?0:musicVolume;
  if(!musicBuffers.has(track)){
    const [,beat,melody]=tableTunes[track],rate=audioContext.sampleRate;
    const frames=Math.round(beat*rate),buffer=audioContext.createBuffer(1,frames*melody.length,rate);
    const samples=buffer.getChannelData(0);
    melody.forEach((midi,index)=>{
      const pitch=440*2**((midi-69)/12), offset=index*frames;
      for(let i=0;i<frames;i++){
        const age=i/rate, phase=2*Math.PI*pitch*age;
        const envelope=Math.min(1,age/.02,(frames-i)/(rate*.05))*Math.exp(-age*6);
        samples[offset+i]=envelope*(.27*Math.sin(phase)+.04*Math.sin(phase*2));
      }
    });
    musicBuffers.set(track,buffer);
  }
  musicSource=audioContext.createBufferSource();
  musicSource.buffer=musicBuffers.get(track);musicSource.loop=true;
  musicSource.connect(musicGain);musicSource.start();
}
let messageTimer,resume=false,suppressInvite=false;
const button=(text,action,variant='',attributes='')=>{
  const toggle=['sound','turnChime','suitStacks','deck','tableMotion'].includes(action)&&attributes.includes('aria-pressed');
  return '<button type="button" class="button '+variant+(toggle?' club-toggle':'')+'" data-action="'+action+'" '+attributes+'>'+buttonLabel(text)+
    (toggle?'<span class="club-switch" aria-hidden="true"><span class="club-switch-knob"></span></span>':'')+'</button>';
};
const control=(text,action,value,variant='')=>button(text,'move',variant,'data-move="'+action+'"'+
  (value===undefined?'':' data-value="'+h(JSON.stringify(value))+'"'));
const teamGame=key=>['mendhi','ladis'].includes(key);
const teamName=(team,words=say)=>room.teamNames?.[team]||words('Team')+' '+(team+1);
const avatarIcon=(seat,fallback)=>characters[seat?.avatar]?.[1]??fallback??Array.from(seat?.name??'')[0]?.toUpperCase()??'';
function avatarButton(){
  const chosen=room?room.roster?.find(member=>member.you)?.avatar:preferredAvatar;
  const icon=characters[chosen]?.[1]??'☺';
  return button('Choose avatar','avatar','avatar-trigger','data-avatar-icon="'+icon+'"');
}
const player=i=>h(seatName(i));
const groupSeatName=i=>room.group&&i===room.seat?
  '<button type="button" class="group-edit-name" data-action="groupProfile" title="'+t('Edit my profile')+'">'+player(i)+'</button>':player(i);
const groupSeatStatus=seat=>seat?.leftTable?'Left table':seat?.offline?'Offline':'';
const botMark=seat=>seat?.bot?' <small class="bot-mark">('+t('bot')+' '+(seat.botNumber??1)+
  (seat.difficulty?' · '+t(botLevels[seat.difficulty]):'')+') <span aria-hidden="true">🤖</span></small>':'';
const sizeText=sizes=>sizes.length===1?sizes[0]+' '+t('players'):(sizes.every((n,i)=>i===0||n===sizes[i-1]+1)?sizes[0]+'–'+sizes.at(-1):sizes.join(' · '))+' '+t('players');
function toast(message,award=false){
  clearTimeout(messageTimer);
  feedback.toggleAttribute?.('data-mendhi-award',award);
  feedback.textContent=say(message);
  feedback.hidden=!message;
  if(message) messageTimer=setTimeout(()=>{feedback.hidden=true;},5500);
}
async function request(path,action,data={}){
  const controller=typeof AbortController==='function'?new AbortController():null;
  const timer=controller?setTimeout(()=>controller.abort(),12000):null;
  try{
    const response=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,id,...data}),...(controller?{signal:controller.signal}:{})});
    const body=await response.json();
    if(!response.ok) throw Object.assign(Error(body.error||'Could not connect.'),{status:response.status});
    return body;
  }catch(error){if(controller?.signal.aborted)throw Error('Connection timed out. Reconnecting; check the table before retrying.');throw error;}
  finally{if(timer!==null)clearTimeout(timer);}
}
const api=(action,data={})=>request('/api',action,{code:room?.code,...(groupsView?{group:groupId}:{}),...data});
function sizes(key,value,choices=catalog[key].sizes){
  return '<label class="field">'+ui('Seats')+'<select id="size">'+choices.map(n=>'<option '+(n===value?'selected':'')+'>'+n+'</option>').join('')+'</select></label>';
}
const gamesSelect=(key)=>'<label class="field">'+ui('Game')+'<select id="lobby-game">'+Object.entries(catalog).map(([k,g])=>'<option value="'+k+'" '+(k===key?'selected':'')+'>'+t(g.name)+'</option>').join('')+'</select></label>';
const cardPips={
  2:[1,19],3:[1,10,19],4:[0,2,18,20],5:[0,2,10,18,20],6:[0,2,9,11,18,20],
  7:[0,2,4,9,11,18,20],8:[0,2,4,9,11,16,18,20],9:[0,2,6,8,10,12,14,18,20],
  10:[0,2,4,6,8,12,14,16,18,20]
};
function printedFace(value){
  if(!value)return '<span aria-hidden="true">✦</span>';
  const printed=face(value), suit=h(printed.at(-1)), rank=Number(printed.slice(0,-1));
  const art=rank<=1?'<span class="mk-ace">'+suit+'</span>':rank>=11?
    '<span class="mk-court mk-court-'+rank+'"></span>':
    '<span class="mk-pips">'+cardPips[rank].map(n=>'<i data-x="'+n%3+'" data-y="'+Math.floor(n/3)+'">'+suit+'</i>').join('')+'</span>';
  const corner='<span class="mk-index">'+labelRank(rank)+'<i>'+suit+'</i></span>';
  return '<span aria-hidden="true">'+corner+art+corner.replace('mk-index','mk-index mk-index-bottom')+'</span>';
}
function card(value,action,moveValue,label,unavailable=false){
  const suit=value?face(value).at(-1):'';
  const color=suitClass[suit]?' suit-'+suitClass[suit]:'';
  const chosen=(action==='select'&&selected.includes(value))||
    (action==='arrangeCard'&&groupPicked.includes(value))||(action==='previewKeep'&&zhabbuKeep===value);
  const classes='playing-card mk-card'+(!value?' back mk-back':/[♥♦]/.test(suit)?' red':'')+color+
    (chosen?' selected':'')+(unavailable?' unavailable-card':'')+(action?' mk-playable':'');
  const dataFace=value?' data-face="'+h(value)+'"':'';
  const description=label??(value?caption(value):'Draw covered card '+(moveValue+1));
  const content=printedFace(value);
  if(!action)return '<span class="'+classes+'"'+dataFace+(value?' role="img" aria-label="'+h(description)+'"':' aria-hidden="true"')+
    (unavailable?' title="'+t('This card can’t be played now')+'"':'')+'>'+content+'</span>';
  const payload=moveValue??value;
  const data=payload!=null?' data-value="'+h(JSON.stringify(payload))+'"':'';
  const localId=localCardActions.has(action)||room?.game==='mendhi'?' id="card-'+h(action+'-'+value)+'"':'';
  return '<button type="button"'+localId+' class="'+classes+'"'+dataFace+' aria-label="'+h(description)+'"'+
    (action==='previewKeep'?' title="'+h(description)+'"':'')+(localCardActions.has(action)?' aria-pressed="'+chosen+'"':'')+' data-action="'+
    (localCardActions.has(action)?action:'move')+'" data-move="'+action+'"'+data+'>'+content+'</button>';
}
const gameGuides = {
  fasterFinger:[
    'Each question begins with a spelling clue. The hint-giver privately chooses one of three descriptive clues for the same answer.',
    'Contestants buzz to win the exclusive right to submit within ten seconds. Answers ignore case, spaces and hyphens. Valid singular/plural forms and curated alternatives are accepted; misspellings are not.',
    'All contestants must agree to another hint (maximum two released) or a pass. Votes can be changed while the buzzer is open.',
    'One hint: correct +2, incorrect or timeout −1 and hint-giver +1. Two hints: correct +1, incorrect or timeout −1 and hint-giver +2.',
    'Unanimous passes are unlimited and award no points. Rotate the hint-giver after every question. First to the chosen target (10–50 points) wins.',
    'Play with 2–25 seats. Pick genres, question difficulty and bot skill. Bots follow the same gameplay rules and may guess incorrectly. After a full rotation, the host may change genres and difficulty.'
  ],
  poker: [
    'Every player receives two private cards. The two blinds put chips into the pot before the first betting round. The dealer button moves after each hand.',
    'The shared cards arrive in stages: three on the flop, one on the turn and one on the river. Make the best five-card hand from any combination of your two cards and the five on the board.',
    'Check when nothing is owed, call to match the bet, raise to a new total for the street, or fold. No-limit means you can bet up to your whole stack. An all-in can create side pots for the players who contributed to them.',
    'The last player left wins immediately. Otherwise, the best hand wins at showdown and tied hands split the eligible pot. From highest to lowest: straight flush, four of a kind, full house, flush, straight, three of a kind, two pair, pair, high card. A royal flush is the highest straight flush.',
    'Patte plays Ace high only. 10–J–Q–K–A is a straight. A–2–3–4–5 counts as high card unless another hand category applies. Queue Check/Fold while waiting to check if possible or fold when facing a bet. Queue Call Any to check or call any legal bet, including an all-in call. Tap again to cancel.',
    'At showdown, each pot winner automatically reveals both cards at their seat, with the chips won. Uncalled bets are returned separately. If everyone folds, the winner may show either one or both cards or keep them private. The host can pause and resume the whole game with the time remaining unchanged. The next hand normally deals after five seconds.'
  ],
  fillFifteen: [
    'Start with fifteen empty slots and a random number from 1 to the chosen highest number (1,000 by default). Place it in a highlighted slot. Values must rise from left to right, leaving enough distinct integers for the blanks between them. On narrow screens, continue at the left of the next row.',
    'Passing offers the same number to the next player. If nobody takes it, discard it. A new draw starts one seat after the previous draw’s opener. If the number is already on your board or cannot fit, the game passes for you.',
    'When you play alone, you have two skips per round, including automatic skips. If the next number cannot fit after both skips are used, the round ends and you get zero points.',
    'The first to fill all fifteen ends the round and earns the chosen highest number minus their spread (highest placed number minus lowest). For example, with a range of 1,000 and a spread of 970, they get 30 points.',
    'Other players with a placed number use the same formula and divide by ten times the number of empty slots. An empty board earns zero. The match target is one fifth of the highest number. If several players pass it together, the highest total wins and exact ties share first place.'
  ],
  sixSafe: [
    'Start with one face-up number each. There are 62 cards: one 1, two 2s, and so on through ten 10s, plus one of each of the seven specials.',
    'Hit to draw, or Stay to skip just this turn. Any Hit resets the passes, so you’ll get another chance to draw. If you have no numbers left, you must draw before you can Stay. A duplicate busts you for zero unless you have Second Life.',
    'Flip 3 forces up to three draws and can target a player who has already stayed. Specials resolve as they appear. Stop if the target busts, is frozen, or reaches six unique numbers. Forced draws do not count as a regular turn.',
    'Freeze locks the target’s score for the whole round, even if they already stayed or have no cards. Second Life can protect an active or stayed player. It discards itself and the first duplicate. That draw still counts during Flip 3.',
    '2× or Half applies to an active player’s score for the round. The two effects cancel if placed on the same player. Steal takes one number from another active player. Help gives one of yours to another active player. Transfers must avoid duplicates. The player who draws a special chooses a legal target, or the special is discarded if none exists.',
    'Add the numbers and +4 for each consecutive pair. A row of 3, 4, 5 scores 20. Apply 2× or Half next and round down. Grey numbers are this round’s score. All round scores are added together when the round ends.',
    'Six different numbers end the round immediately for everyone, including during Flip 3 or a transfer. The player who reached six gets +6 after other modifiers. Others get their current score, and busted players get zero. Without six, end when all players still in play pass consecutively, or when the pile is empty. Finish resolving any pending cards first.',
    'The default match target is 150. The player with the highest total at or above the target wins. If the leaders are tied, play another full round.'
  ],
  saat: [
    'Two players play 15 tricks with a 30-card pack: A through 8 in each suit, plus 7♥ and 7♠. After five cards each, the non-dealer chooses Hukum (trump). Each seat then gets five face-up table cards, each covering one face-down card.',
    'The non-dealer leads. Play from your hand or exposed table cards, and follow suit if you can from either place. Highest trump wins; if no trump is played, highest card of the led suit wins. The winner leads next. A covered card turns face up when the card above it has been played and the trick ends.',
    'The dealer needs 7 tricks and the non-dealer needs 8. Each extra trick earns one match point. For example, 9 tricks on an 8-trick quota earns +1. Deal alternates. Under the default ranks, A is high and K♠ beats 7♠ in spades. The optional permanent-sevens rule makes 7♥ and 7♠ the top trumps.'
  ],
  pach: [
    'Three players use the same 30-card pack as Saat-Aath. The seats need 5, 3 and 2 tricks, with 2 assigned to the dealer. The 5-trick seat chooses Hukum after five cards and leads after the rest are dealt.',
    'Follow suit if possible. The highest trump wins, or the highest card of the led suit if no trump is played. The winner leads the next trick.',
    'After ten tricks, each trick above your quota earns a match point. Start the next hand with a fresh deal.'
  ],
  badaam: [
    'The holder of 7♥ opens. Lay the other sevens to start their suits, or extend an existing suit by one rank at either end. Ace is low and King is high.',
    'Play one legal card per turn. You may only pass if you cannot play. The first player out of cards ends the hand.',
    'Players left with cards score their ranks as penalties, with Ace worth 1 and King worth 13. When someone reaches the penalty limit, the lowest total wins.'
  ],
  rummy: [
    'You start with 13 cards. The cut card makes all cards of the same rank wild, and printed jokers are wild too. When the cut card is a printed joker, all aces are wild.',
    'Draw one card from the closed pile or take the open card, then discard one. You cannot immediately discard the exact open card you just picked up.',
    'Declare by choosing a finish card so the other 13 form valid groups. You need a pure same-suit sequence and at least one other sequence. Groups have at least three cards. Sets share a rank and cannot duplicate a suit. A wild card can count as its natural card in a pure sequence.',
    'With no pure sequence, all remaining cards count toward penalties. With a pure sequence, only ungrouped cards count. Face cards and aces are worth 10, jokers are zero and other cards count at face value. Penalties are capped at 80. An invalid declaration costs 80. Default early and later drops cost 20 and 40.'
  ],
  mendhi: [
    'Two teams sit in alternating seats. With four players, deal eight cards each using all cards from 7 to Ace. With six or eight players, use 48 cards by removing all the 2s. Deal eight to each of six players or six to each of eight players.',
    'The setter hides one of their first five cards and leads. If you cannot follow suit while Hukum is hidden, reveal the suit before playing. This applies to the setter too. The chosen card returns to the setter’s hand and its rank stays private until played. After the reveal, choose any legal card.',
    'Follow the first suit if you can. The highest Hukum played after the reveal wins the trick. If none is played, the highest card of the first suit wins. The winner leads the next trick. Ace is high.',
    'A 2–2 split gives neither team points. A 3–1 split gives one point to the team with three tens. Take all four tens for a Kot worth four points, or take all four tens and every trick for a Bavani worth five points.',
    'The team with more tens gets Hukum next. If tens split 2–2, use the trick count. An exact tie leaves Hukum with the same team. The setter rotates through teammates. Reach 16 points and lead to win, unless the target was changed.'
  ],
  bluff: [
    'The A♠ holder opens by claiming aces. On a turn, place one to four cards face down and claim the active rank, or pass when there is a pile. The actual cards can differ from the claim.',
    'Other players can challenge before the timer runs out. Reveal the most recent cards. If the claim was false the claimant takes the pile. If it was true the challenger takes the pile.',
    'If everyone else passes, clear the pile and the last claimant opens a new one. To win, empty your hand and survive the final challenge window.'
  ],
  bhikar: [
    'Keep your packet face down and flip one card at a time. A number card normally passes the turn. A Jack demands 1 card, a Queen 2, a King 3 and an Ace 4.',
    'The same player pays the required cards. If they flip a court card, that sets a new penalty for the next player. If they finish without one or run out first, the most recent court-card player collects the center pile.',
    'The last player with cards wins. If the move limit is reached, the largest packet wins instead.'
  ],
  zhabbu: [
    'The A♠ holder always opens with A♠. Follow the first suit if you can. When everyone follows suit, discard the trick and the highest card leads next. Ace is high.',
    'Single Zhabbu. When you cannot follow, give any one card of another suit. Gadderi Zhabbu (Group). Choose one card of another suit to keep and give all the other cards of that suit. You can give your sole card of a suit.',
    'The highest card of the first suit takes all cards in that trick, including the cards given. The giver leads the next trick. If the giver has no cards, the next player still holding cards leads.',
    'Go out when you have no cards at the end of a trick. If several players go out together, their order in the trick breaks the tie. With eight players, award 7 points to first out, 6 to second and so on down to 0 for the last player holding cards. If the last two players get stuck with no matching suits and cannot finish, the player with fewer cards finishes ahead. On equal counts, the next leader finishes ahead. After five rounds, the highest total wins the match.'
  ],
  gulam: [
    'One Jack remains unpaired. The standard Patte pack keeps J♠ and removes the other three Jacks. The optional 51-card pack removes only one Jack.',
    'Pairs of the same rank are discarded automatically. On your turn, draw one face-down card from your neighbour’s fan. Newly created pairs are discarded immediately.',
    'Players leave the rotation when their hands are empty. Whoever holds the final unmatched Jack loses and takes a penalty point.'
  ],
  ladis: [
    'Four players sit in two partnerships. After four cards each, the non-dealing side chooses Hukum. The remaining cards are dealt and there are eight tricks.',
    'Before the first trick, sides may raise the stake with Vakkhai to 4, 8 or 16 Kalya. Follow suit when you can. Highest trump wins, otherwise the highest card of the led suit wins.',
    'The dealing side reduces its Kalya debt with at least four tricks. If it falls short, the stake is added to its debt. After a counter-Vakkhai, a 4–4 tie leaves debt unchanged by default. Clearing the debt earns a clearance. Sixteen Kalya make one Ladoo.'
  ]
};

function ruleSteps(key) {
  return '<ol class="rule-steps">'+(language==='en'?gameGuides[key]:patteGuides[key]?.[languageIndex()]||gameGuides[key]).map(line=>'<li>'+h(line)+'</li>').join('')+'</ol>';
}
function rulebook() {
  return '<section id="rules" class="rulebook" aria-labelledby="rules-title"><div class="rulebook-heading"><h2 id="rules-title" class="section-title">'+ui('How to play')+'</h2><p>'+t('Setup, turns and scoring for each game on Patte.')+'</p></div>'+
    Object.entries(catalog).map(([key,entry])=>'<details id="game-'+key+'" class="rule-entry"><summary><span>'+ui(entry.name)+'</span><small>'+sizeText(entry.sizes)+'</small></summary><div class="rule-detail">'+ruleSteps(key)+
      button('Select '+entry.name,'game','','data-game="'+key+'"')+'</div></details>').join('')+'</section>';
}
function browseAnchor() {
  const match=location.hash?.match(/^#game-([A-Za-z]+)$/);
  return match&&catalog[match[1]]?match[1]:null;
}
function openRuleAnchor() {
  if(room)return;
  const key=browseAnchor();
  const section=key?'game-'+key:location.hash==='#rules'?'rules':null;
  if(!section)return;
  const target=document.getElementById(section);
  if(!target)return;
  if(key)target.open=true;
  target.scrollIntoView({block:'start'});
}
let navigationMode;
function renderGameLinks() {
  const nav=document.getElementById('game-links');
  const mode=Boolean(room), viewKey=mode+':'+language;
  if(!nav||navigationMode===viewKey)return;
  if(!Object.keys(catalog).length)return;
  navigationMode=viewKey;
  nav.innerHTML=Object.entries(catalog).map(([key,entry])=>'<a href="/#game-'+key+'"'+
    (mode?' target="_blank" rel="noopener"':'')+'>'+ui(entry.name)+'</a>').join('')+
    '<a class="all-game-link" href="/#rules"'+(mode?' target="_blank" rel="noopener"':'')+'>'+ui('All rules')+'</a>';
}
document.getElementById('game-nav')?.addEventListener('keydown',event=>{
  if(event.key!=='Escape')return;
  event.currentTarget.open=false;
  event.currentTarget.querySelector('summary')?.focus();
});
document.getElementById('game-links')?.addEventListener('click',event=>{
  if(!event.target.closest('a'))return;
  document.getElementById('game-nav').open=false;
});
document.addEventListener('click',event=>{
  const path=event.composedPath();
  for(const id of ['game-nav','room-invite','veranda-deck','table-tools']){
    const menu=document.getElementById(id);
    if(menu?.open&&!path.some(element=>element.id===id))menu.open=false;
  }
});
window.addEventListener('hashchange',openRuleAnchor);

const matchingGames=seats=>Object.entries(catalog).filter(([,entry])=>!seats||entry.sizes.includes(seats));
function playerFilters(count){
  const sizes=[...new Set(Object.values(catalog).flatMap(entry=>entry.sizes))].sort((a,b)=>a-b);
  const choices=[0,...sizes].map(n=>'<button type="button" id="filter-'+n+'" data-action="catalogSeats" data-count="'+n+
    '" aria-pressed="'+(catalogSeats===n)+'">'+(n?String(n):ui('Any size'))+'</button>').join('');
  return '<div class="catalog-toolbar"><div class="player-filter" role="group" aria-label="'+t('Filter by player count')+
    '"><span>'+ui('Players at your table')+'</span><div class="filter-counts">'+choices+'</div></div>'+
    '<span class="catalog-count" role="status">'+h(catalogSeats?tr(count===1?'{0} game':'{0} games',count):tr('{0} games · friends & bots',count))+'</span></div>';
}
const botLevels={easy:'Easy',medium:'Medium',pro:'Pro'};
let preferredBotLevel='medium';
let fillFifteenRangeDraft,quickSoloSeats,quizDraft;
function quizSetupFields(id,settings={},includeGoal=true){
  const fields=catalog.fasterFinger?.fields;
  if(!fields?.genreMask)return '';
  const genres=fields.genreMask.genres,wordMask=fields.genreMask.wordMask??fields.genreMask.value;
  const raw=settings?.genreMask??(settings?.category>0?1<<(settings.category-1):wordMask);
  const mask=settings?.genreSchema!==3&&(raw===131071||raw===31&&!settings?.genreSchema)?wordMask:raw;
  const level=(label,kind,value)=>'<label class="field">'+ui(label)+'<select data-quiz-'+kind+'>'+['Easy','Medium','Hard'].map((label,i)=>'<option value="'+i+'"'+(i===Number(value??1)?' selected':'')+'>'+ui(label)+'</option>').join('')+'</select></label>';
  const options=(everyday)=>genres.map((label,i)=>{
    const word=Boolean(wordMask&(1<<i));
    return word===everyday?'<label><input type="checkbox" data-quiz-genre'+(word?' data-quiz-word':' data-quiz-trivia')+' value="'+(1<<i)+'"'+(mask&(1<<i)?' checked':'')+'> '+h(label)+'</label>':'';
  }).join('');
  return '<fieldset id="'+id+'" class="quiz-setup" data-quiz-setup><legend>Game settings</legend><span class="quiz-setting-label">Everyday word themes</span><div class="quiz-genres quiz-word-genres"><label class="quiz-genre-general"><input type="checkbox" data-quiz-general'+(mask===wordMask?' checked':'')+'> General · all everyday themes</label>'+
    options(true)+'</div><details class="quiz-trivia-options"'+(mask&~wordMask?' open':'')+'><summary>Specialist trivia (optional)</summary><small>Fact recall, famous names and specific knowledge. Never included in General.</small><div class="quiz-genres">'+options(false)+'</div></details>'+
    '<small data-quiz-genre-count>'+genres.filter((_,i)=>mask&(1<<i)).length+' themes selected</small><div class="quiz-setting-levels">'+level('Clue difficulty','question',settings?.questionDifficulty)+level('Bot skill','bot',settings?.botSkill)+'</div><small>Wordplay always uses familiar English answers. Difficulty comes from the clues.</small>'+
    (includeGoal?'<label class="field quiz-goal-field">Winning points <output data-quiz-goal-value>'+h(settings?.goal??20)+'</output><input data-quiz-goal type="range" min="10" max="50" step="1" value="'+h(settings?.goal??20)+'"><span class="quiz-goal-scale"><span>10</span><span>50</span></span></label>':'<small>Winning target remains fixed for this match.</small>')+'</fieldset>';
}
function readQuizFields(id,root=document,fallback=quizDraft??room?.quizSettings??{}){
  const field=root.querySelector('#'+id);
  if(!field)return {...fallback};
  const inputs=[...field.querySelectorAll('[data-quiz-genre]:checked')];
  const genreMask=inputs.reduce((mask,input)=>mask|Number(input.value),0);
  if(!genreMask)throw Error('Choose at least one genre.');
  const goal=field.querySelector('[data-quiz-goal]');
  return {genreMask,genreSchema:3,questionDifficulty:Number(field.querySelector('[data-quiz-question]').value),botSkill:Number(field.querySelector('[data-quiz-bot]').value),...(goal?{goal:Number(goal.value)}:{})};
}
function syncQuizField(el){
  const field=el.closest?.('[data-quiz-setup]');
  if(!field)return false;
  const checkboxes=[...field.querySelectorAll('[data-quiz-genre]')],general=field.querySelector('[data-quiz-general]');
  const words=checkboxes.filter(box=>box.hasAttribute('data-quiz-word')),trivia=checkboxes.filter(box=>box.hasAttribute('data-quiz-trivia'));
  if(el===general){
    words.forEach(box=>box.checked=general.checked);
    if(general.checked)trivia.forEach(box=>box.checked=false);
  }else if(el.hasAttribute('data-quiz-trivia')&&el.checked&&words.every(box=>box.checked)&&trivia.filter(box=>box.checked).length===1){
    // Choosing a dedicated trivia category from General switches to it.
    // Players may explicitly reselect everyday themes to create a mixed game.
    words.forEach(box=>box.checked=false);
  }
  general.checked=words.every(box=>box.checked)&&!trivia.some(box=>box.checked);
  general.indeterminate=words.some(box=>box.checked)&&!general.checked;
  const count=field.querySelector('[data-quiz-genre-count]');if(count)count.textContent=checkboxes.filter(box=>box.checked).length+' themes selected';
  if(el.matches('[data-quiz-goal]'))field.querySelector('[data-quiz-goal-value]').textContent=el.value;
  if(['quiz-category','quick-quiz-category'].includes(field.id)&&checkboxes.some(box=>box.checked))
    quizDraft=readQuizFields(field.id,document,{});
  return true;
}
function quizSettings(key,id){return key==='fasterFinger'?readQuizFields(id):{};}
function fillFifteenField(id,value){
  const game=catalog.fillFifteen, range=game?.fields?.range;
  const initial=value??game?.defaults?.range??range?.value??1000;
  return '<label class="field">'+ui('Highest number')+'<input id="'+id+'" data-fill-range type="number" step="1" min="'+
    (range?.min??15)+'" max="'+(range?.max??1000000)+'" value="'+h(initial)+'" required></label>';
}
function fillBotLabel(seats){
  return seats===1?'Play solo':'Play with bots';
}
function fillBotSeats(seats){
  return seats>1?tr(seats===2?'You and {0} bot':'You and {0} bots',seats-1):say('Just you');
}
function fillFifteenSettings(key,inputId){
  if(key!=='fillFifteen')return {};
  const field=document.getElementById(inputId);
  if(!field?.reportValidity())throw Error('Check Highest number.');
  return {range:field.valueAsNumber};
}
function botLevelSelect(value,attributes){
  return '<select '+attributes+'>'+Object.entries(botLevels).map(([key,label])=>
    '<option value="'+key+'"'+(key===value?' selected':'')+'>'+t(label)+'</option>').join('')+'</select>';
}
function botLevelField(id){
  return '<label class="field">'+ui('Bot level')+
    botLevelSelect(preferredBotLevel,'id="'+id+'"')+'</label>';
}
function zhabbuVariant(id,multi=false){
  return '<label class="field">'+ui('Zhabbu variant')+'<select id="'+id+'">'+
    '<option value="single">'+t('Single')+'</option><option value="multi"'+(multi?' selected':'')+'>'+
    t('Gadderi Zhabbu (Group)')+'</option></select></label>';
}
function home(){
  const active=catalog[game];
  const invited=invite&&!suppressInvite;
  app.innerHTML=(signedPlayer?playerLobby(active,invited):clubHome(invited))+clubLibrary()+
    '<section id="selection" class="panel selection cabinet-selection club-selection" data-selected-game="'+game+'" tabindex="-1"><a class="club-back" href="#games">← '+ui('Browse games')+'</a><div class="craft-setup-head"><div><h2>'+ui(active.name)+'</h2><p class="subtle">'+(language==='en'?h(active.native):t(active.type))+' · '+sizeText(active.sizes)+'</p></div>'+clubCover(game)+'</div>'+
    '<p class="craft-setup-description">'+(language==='en'?h(active.rules):h(patteGuides[game]?.[languageIndex()]?.[0]??active.rules))+'</p><div class="actions">'+sizes(game,size)+
    (game==='zhabbu'?zhabbuVariant('zhabbu-variant',multiZhabbu??queue?.multi):'')+
    (game==='fillFifteen'?fillFifteenField('fill-range',fillFifteenRangeDraft):game==='fasterFinger'?quizSetupFields('quiz-category',quizDraft):'')+'</div><div class="actions craft-setup-actions">'+
    (active.timedBots?button('Create quiz room','createQuiz','primary')+button('Play with bots','solo'):
    (game==='fillFifteen'&&size===1?'':botLevelField('solo-bot-level'))+
    button(game==='fillFifteen'?fillBotLabel(size):'Play with bots','solo','primary')+
    (game==='fillFifteen'?'<span class="ff-bot-count">'+h(fillBotSeats(size))+'</span>':'')+
    (game==='fillFifteen'&&size===1?'':button('Find public table','queue')))+
    (active.privateOnly||active.rankedAvailable===false||game==='fillFifteen'?'':'<a class="button" href="/ranked?game='+game+'">Ranked play</a>')+
    '<a href="#game-'+game+'" class="selection-rules">'+ui('How to play')+'</a></div>'+
    (game==='fillFifteen'?'<p class="subtle ff-setup-hint">'+t('Choose 2–10 seats to play against bots.')+'</p>':'')+
    (active.privateOnly||game==='fillFifteen'&&size===1?'':'<label class="inline-check"><input type="checkbox" id="allow-bots" '+(allowBots?'checked':'')+'> '+ui('Allow bots to fill empty seats in public matches')+'</label>')+
    (queue?'<div class="queue" role="status"><p>'+t('Waiting for a table')+' · '+queue.count+'/'+queue.size+' '+t('players')+(queue.allowBots?' · '+t('bots can fill spare seats'):'')+'</p>'+button('Cancel search','cancel')+'</div>':'')+
    '</section><section id="social-deduction" class="club-mayasabha"><div><h2>Mayasabha</h2><p>Palace of Illusions · Social deduction · 4–25 seats</p><a class="button gold" href="/mayasabha">Open Mayasabha <span aria-hidden="true">↗</span></a></div><picture><img src="/mayasabha-palace-v2.37.3.webp" alt="" loading="lazy" decoding="async"></picture></section>'+rulebook();
}
function playerLobby(active,invited){
  const accessible=Object.entries(catalog).filter(([,entry])=>entry.available!==false);
  const chosen=active.available!==false?game:accessible[0]?.[0];
  const rankedGames=accessible.filter(([,entry])=>entry.rankedAvailable!==false);
  const preferred=localStorage.getItem('patte-ranked-game')||chosen;
  const rankedChoice=rankedGames.some(([key])=>key===preferred)?preferred:rankedGames[0]?.[0];
  const optionsFor=(current,entries=accessible)=>entries.map(([key,entry])=>'<option value="'+key+'"'+(key===current?' selected':'')+'>'+h(entry.name)+'</option>').join('');
  const soloGames=accessible;
  const soloGame=soloGames.some(([key])=>key===soloChoice)?soloChoice:soloGames.some(([key])=>key===chosen)?chosen:soloGames[0]?.[0];
  const sizes=catalog[soloGame]?.sizes??[];
  const soloSeats=sizes.includes(quickSoloSeats)?quickSoloSeats:sizes[0];
  const soloSizes=sizes.map(count=>'<option value="'+count+'"'+(count===soloSeats?' selected':'')+'>'+count+'</option>').join('');
  const rankedLink=publicName?'/ranked'+(rankedChoice?'?game='+rankedChoice+'&amp;play=1':''):'/profile';
  const rankedResume=/^[0-9A-F]{8}$/.test(signedPlayer.dataset.ranked??'')?
    '<a class="button player-gold" href="/?ranked='+signedPlayer.dataset.ranked+'">'+ui('Resume ranked match')+'</a>':'';
  const nameField=publicName?'':'<label class="field">'+ui('Your nickname')+
    '<input id="nickname" maxlength="24" autocomplete="nickname" value="'+h(name)+'"></label>';
  return '<section class="player-lobby club-player-lobby" aria-labelledby="player-lobby-title"><header class="player-welcome"><div>'+
    '<h1 id="player-lobby-title">'+(publicName?h(say('Welcome back'))+', '+h(publicName):ui('Play lobby'))+'</h1>'+
    '</div><a class="button craft-lobby-browse" href="#games">'+ui('Browse games')+' <span aria-hidden="true">↓</span></a></header>'+
    '<div class="player-lanes"><section class="player-lane player-ranked"><h2>'+ui('Ranked play')+'</h2>'+
    '<p>'+ui('Find an opponent and play for rating.')+'</p><label class="field">'+ui('Game')+
    '<select id="ranked-choice"'+(rankedChoice?'':' disabled')+'>'+optionsFor(rankedChoice,rankedGames)+'</select></label>'+
    '<a class="button player-gold" id="lobby-ranked" href="'+rankedLink+'">'+
    ui(publicName?(rankedChoice?'Find ranked table':'View rankings'):'Complete your profile')+'</a>'+
    rankedResume+'</section>'+
    '<section class="player-lane"><h2>'+ui('Play solo')+'</h2><p>'+ui('Practise with bots at your own pace.')+'</p>'+
    '<div class="player-solo-fields"><label class="field">'+ui('Game')+'<select id="solo-choice"'+(soloGame?'':' disabled')+'>'+
    optionsFor(soloGame,soloGames)+'</select></label><label class="field">'+ui('Seats')+'<select id="solo-size"'+(soloGame?'':' disabled')+'>'+
    soloSizes+'</select></label></div><div id="quick-zhabbu-variant"'+(soloGame==='zhabbu'?'':' hidden')+'>'+
    zhabbuVariant('quick-zhabbu-choice',multiZhabbu)+'</div><div id="quick-fill-range-field"'+(soloGame==='fillFifteen'?'':' hidden')+'>'+
    fillFifteenField('quick-fill-range',fillFifteenRangeDraft)+'<p class="subtle" id="quick-fill-bot-count">'+
    h(fillBotSeats(soloSeats))+'</p></div><div id="quick-quiz-category-field"'+(soloGame==='fasterFinger'?'':' hidden')+'>'+quizSetupFields('quick-quiz-category',quizDraft)+'</div><div id="quick-bot-level-field"'+(soloGame==='fasterFinger'?' hidden':'')+'>'+botLevelField('quick-bot-level')+'</div>'+
    button(soloGame==='fillFifteen'?fillBotLabel(soloSeats):'Play with bots','quickSolo','','id="quick-solo-button"'+(soloGame?'':' disabled'))+'</section>'+
    '<section class="player-lane player-friends"><h2>'+ui('Play with friends')+'</h2><p>'+ui('Create a private room or join with an invite code.')+'</p>'+
    nameField+(invited?button('Join invited table','invite','primary'):resume?button('Resume table','resume','primary'):'')+
    button('Create private room','create')+
    '<form id="join-form"><label class="field" for="join-code">'+ui('Room code')+
    '<input id="join-code" required maxlength="8" autocapitalize="characters" spellcheck="false" value="'+(invited?h(invite):'')+'" placeholder="'+t('8-character code')+'"></label>'+
    '<button class="button">'+ui('Join room')+'</button></form>'+avatarButton()+'</section></div></section>';
}
function inviteCard(){
  return '<details id="room-invite" class="room-invite"><summary class="button">'+ui('Invite friends')+'</summary>'+
    '<div class="invite-card"><span class="invite-suit" aria-hidden="true">♠</span><span>'+t('Room code')+'</span>'+
    '<strong>'+h(room.code)+'</strong>'+(room.passwordRequired?'<small>'+t('Password required')+'</small>':'')+
    '<div class="actions">'+button('Copy invite','copy','primary')+
    button('Copy room code','copyCode')+'</div></div></details>';
}
let tableFullscreen=false, nativeTableFullscreen=false, pageScrollBeforeFullscreen=0;
const fullscreenLabel=()=>tableFullscreen?'Exit full screen':'Full screen';
function fullscreenButton(inMenu=false){
  return button(fullscreenLabel(),'fullscreen',inMenu?'':'table-fullscreen-button',
    inMenu?'data-fullscreen-toggle':'id="table-fullscreen" data-fullscreen-toggle');
}
function setTableFullscreen(active){
  if(tableFullscreen===active)return;
  if(active)pageScrollBeforeFullscreen=window.scrollY;
  tableFullscreen=active;
  document.documentElement.classList.toggle('table-fullscreen',active);
  // Rebuild the presentation only: server state and the active turn do not change.
  if(room?.gameState&&!room.lobby)render();
  else placePokerHand(app.querySelector?.('.game-poker'),active);
  app.scrollTop=0;
  if(!active)window.scrollTo({top:pageScrollBeforeFullscreen,behavior:'instant'});
  const toggle=document.getElementById('table-fullscreen');
  document.querySelectorAll('[data-fullscreen-toggle]').forEach(el=>{el.innerHTML=ui(fullscreenLabel());});
  toggle?.focus({preventScroll:true});
}
function exitTableFullscreen(){
  if(document.fullscreenElement===document.documentElement)void document.exitFullscreen().catch(()=>setTableFullscreen(false));
  else setTableFullscreen(false);
}
function toggleTableFullscreen(){
  if(tableFullscreen){exitTableFullscreen();return;}
  const nativeRequest=document.fullscreenEnabled?document.documentElement.requestFullscreen():null;
  setTableFullscreen(true);
  void nativeRequest?.then(()=>{
    if(!tableFullscreen&&document.fullscreenElement===document.documentElement)void document.exitFullscreen().catch(()=>{});
  }).catch(()=>{}); // The viewport-filling table also works without native fullscreen.
}
document.addEventListener('fullscreenchange',()=>{
  const wasNative=nativeTableFullscreen;
  nativeTableFullscreen=document.fullscreenElement===document.documentElement;
  if(wasNative&&!nativeTableFullscreen)setTableFullscreen(false);
});
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!event.defaultPrevented&&tableFullscreen&&!nativeTableFullscreen&&!document.querySelector('dialog[open]')){
    setTableFullscreen(false);
  }
});
function tablePreferences(){
  return button(soundOn?'Sound on':'Sound off','sound','','aria-pressed="'+soundOn+'"')+
    button('Turn chime','turnChime','','aria-pressed="'+turnChime+'"')+
    (room?.gameState?.hand?.length&&room.game!=='poker'?button('Suit stacks','suitStacks','','aria-pressed="'+suitStacksOn+'"'):'')+
    button('4-colour deck','deck','deck-switch','id="deck-switch" aria-pressed="'+fourColorDeck+'"')+motionButton();
}
function musicControls(){
  return '<div class="table-music"><label class="field">'+ui('Music')+'<select id="table-music">'+
    [['off','Off'],...Object.entries(tableTunes).map(([key,[name]])=>[key,name])].map(([key,label])=>
      '<option value="'+key+'"'+(musicTrack===key?' selected':'')+'>'+t(label)+'</option>').join('')+
    '</select></label><label class="field">'+ui('Music volume')+'<input id="table-music-volume" type="range" min="0" max="100" value="'+
    Math.round(musicVolume*100)+'"></label></div>';
}
function musicDock(){
  return '<div class="music-dock">'+button(musicMuted?'Unmute music':'Mute music','musicMute','quiet',
    'aria-pressed="'+musicMuted+'" '+(musicTrack==='off'?'disabled':''))+
    '<details id="music-dock"><summary class="button">'+ui('Music')+'</summary><div class="music-dock-panel">'+musicControls()+'</div></details></div>';
}
const roomSettingsButton=()=>room.mode==='private'&&mayManageRoom()?button('Room settings','roomSettings'):'';
function tableMenuActions(){
  const teams=room.editableTeams?.length?button('Team names','teamNames'):'';
  const profile=room.group?button('Edit my profile','groupProfile'):avatarButton();
  return tablePreferences()+profile+teams+roomSettingsButton()+(!room.lobby?fullscreenButton(true):'')+
    (!room.ranked&&(!room.lobby||room.group)?button('Change game','changeGame'):'')+button('Report','report');
}
function tableTools(){
  return '<details id="table-tools" class="table-tools"><summary class="button">'+ui('Table menu')+'</summary>'+
    '<div class="table-tools-panel">'+tableMenuActions()+(!room.lobby?nextGamePanel()+nextSeatsPanel():'')+'</div></details>';
}
function rankedStatus(){
  const ranked=room?.ranked;
  if(!ranked)return '';
  const type=ranked.track==='bot'?'Bot Rating':'Player Rating';
  const results='/ranked?game='+encodeURIComponent(room.game)+'&amp;results='+ranked.track+'#personal';
  let content='';
  if(ranked.result){
    const value=n=>new Intl.NumberFormat(language,{maximumFractionDigits:2}).format(n);
    const {before,change,after}=ranked.result;
    content='<strong>'+type+' · '+value(before)+' → '+value(after)+' ('+(change>0?'+':'')+value(change)+')</strong>'+
      (ranked.forfeited?' <span>Forfeit</span>':'')+' <a href="'+results+'">View '+(ranked.track==='bot'?'bot':'player')+' results</a>';
  }else if(ranked.status==='pending')content=ranked.savingRetry?'Match complete · retrying the rating update…':'Match complete · saving your rating…';
  else if(ranked.status==='void')content='No contest · rating stays the same. <a href="/ranked?game='+room.game+'">Rankings</a>';
  else if(ranked.nextAt)content=(room.game==='sixSafe'?'Next ranked round':'Next ranked hand')+' in <span data-deadline="'+ranked.nextAt+'"></span>';
  else {
    content=ranked.track==='bot'?'Ranked vs bots · Level '+ranked.level:'Ranked vs players';
    if(room.game!=='poker'&&room.gameState?.phase!=='challenge'&&room.gameState?.turn===room.seat&&ranked.turnUntil){
      content+=' · Your turn <span data-deadline="'+ranked.turnUntil+'"></span>';
    }
  }
  return '<p class="ranked-status" role="status">'+content+'</p>';
}
function tableTarget(state){
  const target=state?.target;
  if(!Number.isInteger(target?.value)||target.value<=0)return '';
  return ' · <strong class="match-target">'+h(tr(target.label,new Intl.NumberFormat(language).format(target.value)))+'</strong>';
}
function roomHead(){
  const invite=room.group?button('Back to group','groupBack'):room.mode==='private'?(room.lobby?inviteCard():button('Copy invite','copy')):'';
  return '<div class="room-head"><div class="room-identity"><h1 class="room-title">'+ui(catalog[room.game]?.name||'Private room')+'</h1><p class="subtle">'+
    (room.mode==='private'?(room.game?t('Private room')+' ':t('Room code')+' ')+room.code:room.mode==='solo'?t(room.game==='fillFifteen'&&room.size===1?'Play solo':'Playing with bots'):room.ranked?'Ranked table':t('Public table'))+
    ' · '+room.seats.length+(room.game?'/'+room.size+' '+t('players'):' '+t(room.seats.length===1?'player joined':'players joined'))+
    (room.game==='zhabbu'?' · '+t(room.multi?'Gadderi Zhabbu (Group)':'Single Zhabbu'):'')+
    (room.gameState?.roundLimit?' · '+h(tr('Round {0} of {1}',room.gameState.history.length+
      (room.gameState.phase==='result'?0:1),room.gameState.roundLimit)):'')+
    tableTarget(room.gameState??room.spectatorState)+'</p>'+rankedStatus()+'</div><div class="actions room-actions">'+invite+sessionButton()+musicDock()+tableTools()+(!room.lobby?fullscreenButton():'')+button('Leave table','leave','table-leave')+'</div></div>';
}

function roomRoster(){
  const people=room.roster||[];
  if(!people.length)return '';
  return '<ul class="room-roster" aria-label="'+t('People in this room')+'">'+people.map(member=>{
    const flag=groupSeatStatus(member)||(member.away?'Away':member.seated?(room.roomLobby||room.handFinished?'Seated':'Playing'):'Waiting');
    return '<li><span class="roster-avatar" aria-hidden="true">'+h(avatarIcon(member))+'</span>'+
      '<strong>'+h(member.name)+'</strong>'+(member.you?'<span>'+t('you')+'</span>':'')+
      (member.host||member.coHost?'<span class="roster-role">'+t(member.host?'Host':'Co-host')+'</span>':'')+
      '<span class="roster-status '+(member.away||member.offline?'away':member.seated?'seated':'')+'">'+t(flag)+'</span></li>';
  }).join('')+'</ul>';
}
function selectedPlayers(){
  const roster=room.roster||[];
  const picks=tablePicks??roster.filter(p=>p.seated).map(p=>p.pick);
  const present=picks.filter(pick=>roster.some(p=>p.pick===pick));
  return (tablePicks===null&&!present.length?roster.filter(p=>p.you).map(p=>p.pick):present).slice(0,size||room.size);
}
function gamePicker(showCards=false){
  const eligible=Object.entries(catalog).filter(([,entry])=>entry.available!==false);
  const chosen=eligible.find(([key])=>key===game)?.[1];
  const picks=selectedPlayers();
  const waiting='<small>'+h(tr('{0} of {1} human seats selected',picks.length,size))+'</small>';
  const members=chosen?'<fieldset class="lineup-picker"><legend>'+ui('Who’s playing?')+'</legend>'+waiting+
    '<div class="lineup-options">'+room.roster.map(member=>'<label><input type="checkbox" name="lineup" value="'+h(member.pick)+'"'+
      (picks.includes(member.pick)?' checked':'')+'><span>'+h(member.name)+'</span></label>').join('')+'</div></fieldset>':'';
  const variant=game==='zhabbu'?zhabbuVariant('zhabbu-variant',multiZhabbu??room.multi):
    game==='fillFifteen'?fillFifteenField('fill-range',fillFifteenRangeDraft??room.fillFifteenRange):game==='fasterFinger'?(room.game==='fasterFinger'&&!room.quizGoalEditable?'':quizSetupFields('quiz-category',quizDraft??room.quizSettings)):'';
  const cards=showCards?'<details id="lobby-game-cards" class="lobby-game-cards"><summary>'+ui('Browse games')+'</summary>'+
    '<div class="lobby-card-options">'+eligible.map(([key,entry])=>'<button type="button" class="lobby-game-card" data-action="chooseLobbyGame" data-game="'+key+'" id="lobby-choice-'+key+
    '" aria-pressed="'+(key===game)+'"><strong>'+t(entry.name)+'</strong><small>'+sizeText(entry.sizes)+'</small></button>').join('')+'</div></details>':'';
  const fields='<div class="lobby-picker actions"><label class="field">'+ui('Game')+'<select id="lobby-game">'+
    '<option value="">'+t('Choose a game')+'</option>'+eligible.map(([key,entry])=>'<option value="'+key+'"'+(game===key?' selected':'')+'>'+t(entry.name)+'</option>').join('')+
    '</select></label>'+(chosen?sizes(game,size):'')+variant+'</div>';
  const disabled=chosen&&picks.length?'':'disabled';
  const actions=room.handInProgress?button('Queue for after this hand','queueGame','primary',disabled)+button('End hand and switch','switchGame','',disabled):
    button(room.roomLobby?'Set game':'Open game lobby','settings','primary',disabled);
  return '<div class="room-picker">'+fields+cards+members+'<div class="actions">'+actions+'</div></div>';
}
function nextGamePanel(){
  if(!room.nextGame)return '';
  const name=catalog[room.nextGame.game]?.name;
  return '<div class="next-game"><p>'+t('Up next')+' <strong>'+t(name)+'</strong> · '+room.nextGame.size+' '+t('seats')+'</p>'+
    (room.nextGame.afterMatch&&room.matchInProgress?'<p>'+t('Switches after this match')+'</p>':'')+
    (mayManageRoom()?'<div class="actions">'+(nextGameReady()?button('Open next game','openNext','primary'):'')+
      button('Cancel queued game','cancelNext')+'</div>':'')+'</div>';
}
const nextGameReady=()=>room.nextGame&&!room.handInProgress&&(!room.nextGame.afterMatch||!room.matchInProgress);
function nextSeatsPanel(){
  const plan=room.nextSeats;
  if(!plan||!mayManageRoom())return '';
  const names=room.roster.filter(p=>plan.players.includes(p.pick)).map(p=>p.name).join(', ');
  return '<div class="next-game"><p>'+t(plan.afterHand?'New match after this hand':'Seats queued for the next match')+
    ' · <strong>'+h(names)+'</strong> · '+plan.size+' '+t('seats')+'</p>'+
    '<div class="actions">'+button('Cancel queued seats','cancelSeats')+'</div></div>';
}
const newMatchLabel=g=>g.matchWinners.length||room.nextSeats?.afterHand?'New match':
  g.key==='fasterFinger'?'Next question':['sixSafe','fillFifteen','zhabbu'].includes(g.key)?'Next round':g.key==='poker'?'Deal next hand':'Next hand';
function roomControls(showNext=true){
  if(room.mode!=='private')return '';
  return '<details id="room-controls" class="panel room-controls"><summary>'+ui('Room and games')+'</summary>'+
    roomRoster()+(showNext?nextGamePanel():'')+(mayManageRoom()&&!room.group?gamePicker():'')+'</details>';
}
function lobbyTable(ready){
  const count=room.game?room.size:Math.max(room.seats.length,2);
  const seats=Array.from({length:count},(_,index)=>{
    const seat=room.seats[index], own=index===room.seat;
    const detail=groupSeatStatus(seat)||(seat?.away?'Away':own?'you':seat?.bot?'bot':null);
    return '<div class="club-seat'+(seat?' occupied':'')+(own?' own':'')+'" data-lobby-seat="'+index+'">'+
      '<span class="club-seat-mark" aria-hidden="true">'+h(avatarIcon(seat,seat?.bot?'🤖':seat?undefined:'◇'))+'</span>'+
      '<span class="club-seat-name"><strong>'+h(seat?.name??say('Open seat'))+'</strong>'+
      (detail?'<small>'+t(detail)+(seat?.bot?' '+seat.botNumber:'')+'</small>':'')+
      (seat&&teamGame(room.game)?'<small>'+h(teamName(index%2))+'</small>':'')+'</span></div>';
  });
  const current=room.game?catalog[room.game].name:'Choose a game';
  const inset='<div class="club-table-center"><div class="club-deck-mark" aria-hidden="true">♠</div>'+
    (room.game?'<strong>'+t(current)+'</strong>':'')+
    (mayManageRoom()?'<div class="actions">'+
      (room.game?button('Start hand','start','gold',ready?'':'disabled'):'')+
      button(room.game?'Change game':'Choose a game',room.group?'changeGame':'focusLobbyGame',room.game?'club-secondary':'gold')+'</div>':
      '<span>'+h(tr(room.game?'Waiting for {0} to start the hand':'Waiting for {0} to choose a game',room.hostName))+'</span>')+'</div>';
  const own=Math.max(0,room.seat);
  return '<section class="club-table" aria-label="'+t('Room lobby')+'">'+opponentSeats(seats,own)+inset+
    '<div class="club-self">'+seats[own]+'</div></section>';
}
function lobby(){
  const host=mayManageRoom();
  const club=room.mode==='private'&&room.roomLobby;
  const seatsToShow=room.game?room.size:room.seats.length;
  const slots=Array.from({length:seatsToShow},(_,i)=>{
    const seat=room.seats[i];
    const changes=host&&room.roomLobby&&!room.seatingLocked&&seat&&room.game?(seat.bot?button('Remove bot','removeBot','','data-index="'+i+'"'):'')+
      (seat.bot&&!catalog[room.game]?.fixedBotLevel&&!catalog[room.game]?.quizBotLevels?botLevelSelect(seat.difficulty??'medium',
        'data-bot-level-seat="'+i+'" aria-label="'+h(tr('Bot level for {0}',seat.name))+'"'):'')+
      (i<room.seats.length-1?button('Swap down','swap','','data-index="'+i+'"'):''):'';
    return '<div class="lobby-seat"><span>'+(seat?h(seat.name):t('Open seat'))+
      botMark(seat)+(i===room.seat?' ('+t('you')+')':'')+(teamGame(room.game)?' · '+h(teamName(i%2)):'')+'</span><div class="actions">'+changes+'</div></div>';
  }).join('');
  const ready=room.game&&room.seats.length===room.size;
  const startControls=room.game&&room.roomLobby?'<div class="actions hand">'+(club?'':button('Start hand','start','primary',ready?'':'disabled'))+
    (!room.seatingLocked?(!ready&&!catalog[room.game]?.fixedBotLevel&&!catalog[room.game]?.quizBotLevels?botLevelField('add-bot-level'):'')+button('Add bot','addBot','',ready?'disabled':'')+
      '<label class="auto-fill"><input type="checkbox" id="auto-fill" '+(room.autoFill?'checked':'')+'>'+ui('Fill empty seats with bots')+'</label>':'')+'</div>':'';
  const boards=Object.entries(room.scorecards).map(([k,p])=>h(catalog[k].name)+' · '+p.join(' / ')).join(' | ');
  const instruction=room.seatingLocked&&room.roomLobby?'The current match keeps its seats. Use Room settings to queue waiting players.':!room.roomLobby?'You’re in the room. The host can seat you for the next match.':room.game?tr('{0} of {1} seats filled',room.seats.length,room.size):
    'Share the invite or pick a game when you’re ready.';
  const waiting=room.game?tr('Waiting for {0} to start the hand',room.hostName):
    tr('Waiting for {0} to choose a game',room.hostName);
  const seatList='<div class="lobby-seats">'+slots+'</div>';
  app.innerHTML=roomHead()+'<section class="panel private-lobby'+(club?' club-lobby':'')+'">'+
    '<div class="craft-lobby-heading"><div><h2>'+t('Room lobby')+'</h2><p class="subtle">'+t(instruction)+'</p></div>'+
    (club&&room.game?'<div class="craft-capacity"><strong>'+room.seats.length+' / '+room.size+'</strong><progress aria-label="'+h(tr('{0} of {1} seats filled',room.seats.length,room.size))+'" max="'+room.size+'" value="'+room.seats.length+'"></progress></div>':'')+'</div>'+
    (club?lobbyTable(ready):'')+roomRoster()+(room.spectatorState?spectatorPanel(room.spectatorState):'')+
    nextGamePanel()+nextSeatsPanel()+(host&&!room.group?gamePicker(club):'')+
    (room.roomLobby?(club?(host&&room.game&&!room.seatingLocked?'<details id="lobby-seating" class="club-seating"><summary>'+ui('Manage seats')+'</summary>'+seatList+'</details>':''):seatList):'')+
    (boards?'<p class="subtle">'+boards+'</p>':'')+(host?startControls+(room.game==='fasterFinger'&&room.quizEditable?button('Quiz settings','quizConfig','primary'):''):room.roomLobby&&!club?'<p>'+h(waiting)+'</p>':'')+
    '</section>'+(room.mode==='private'?'<section class="lobby-chat">'+chatPanel()+'</section>':'')+pokerSettings()+(room.game==='fasterFinger'?quizRulesPanel():'');
}
function spectatorPanel(g){
  if(room.game==='fasterFinger')return '<details id="watch-match" class="spectator-panel"><summary class="button">'+ui('Watch ongoing match')+'</summary><div class="quiz-public">'+quizPublic(g)+quizScores(g)+'</div></details>';
  const result=g.phase==='result', poker=room.game==='poker';
  const winners=g.matchWinners?.length?g.matchWinners:g.handWinners;
  const status=result?(winners?.length?tr('Won by {0}',winners.map(seatName).join(' · ')):say('Hand complete')):
    g.phase==='hukum'?tr('{0} is setting Hukum',seatName(g.turn)):
      g.phase==='challenge'?say('Challenge window open'):tr('{0}’s turn',seatName(g.turn));
  const faces=cards=>'<div class="cards spectator-cards">'+cards.map(value=>card(value)).join('')+'</div>';
  const trick=g.center?.length?g.center:g.lastTrick?.plays;
  const plays=trick?.length?'<div class="spectator-plays">'+trick.map(({seat,card:value})=>
    '<div>'+card(value)+'<small>'+player(seat)+'</small></div>').join('')+'</div>':'';
  const board=g.boards?(!result?'<p>'+t('Drawn number')+' · <strong>'+h(g.number)+'</strong></p>':'')+fillFifteenActivity(g):g.board?'<p>'+t('Total pot')+' · '+g.pot+'</p>'+faces(g.board):
    g.layout?sequenceBoard({layout:g.layout,options:{}}):g.discard?'<p>'+t('Discard pile')+'</p>'+faces([g.discard]):
    g.pileCount?'<p>'+h(tr('{0} cards',g.pileCount))+' · '+t('Cards on the table')+'</p>':plays;
  const seats=room.seats.map((seat,i)=>{
    const score=g.points[teamGame(room.game)?i%2:i], extra=room.game==='mendhi'?' · '+g.tens[i%2]+' '+t('tens'):'';
    return '<li'+(!result&&i===g.turn?' class="spectator-turn"':'')+'><strong>'+
      (seat.avatar?'<span aria-hidden="true">'+h(avatarIcon(seat))+'</span> ':'')+player(i)+'</strong>'+botMark(seat)+
      (teamGame(room.game)?'<small>'+h(teamName(i%2))+'</small>':'')+
      '<span>'+(g.boards?fillPoints(score):score)+' '+t(poker?'chips':penaltyGames.has(room.game)?'Lost lives':'pts')+extra+'</span>'+
      (poker&&result?(g.revealed?.[i]?.length?faces(g.revealed[i]):'')+pokerAward(g,i):g.boards?fillFifteenBoard(g.boards[i]):g.covered?.[i]?.length?faces(g.covered[i]):g.lines?'<div class="cards">'+g.lines[i].map(value=>numberCard(value)).join('')+'</div>':
        Number.isInteger(g.counts?.[i])?'<small>'+h(tr('{0} cards',g.counts[i]))+'</small>':'')+'</li>';
  }).join('');
  return '<details id="watch-match" class="spectator-panel"><summary class="button">'+ui('Watch ongoing match')+'</summary>'+
    '<div class="spectator-board"><header><strong>'+h(status)+'</strong><small>'+t('Watching · public cards only')+' · '+
    t('Round')+' '+g.round+(g.trump?' · '+t('Hukum')+' '+g.trump:'')+'</small></header>'+board+'<ul>'+seats+'</ul></div></details>';
}
const penaltyGames=new Set(['badaam','rummy','gulam']);
function penaltyClass(amount, totals){
  return amount>0?(amount===Math.max(...totals)?'loss-high':'loss-score'):'';
}
const trickGames = new Set(['saat', 'pach', 'mendhi', 'ladis', 'zhabbu']);
const emptyCardSlot=()=>'<span class="card-slot empty-card-slot" aria-hidden="true"></span>';
function tableStatus(status){
  return '<p class="table-board-status" aria-hidden="true">'+status+'</p>';
}
function previewSlot(visible,until){
  return '<span class="preview-slot" data-preview-until="'+until+'">'+emptyCardSlot()+
    '<span class="preview-face">'+visible+'</span></span>';
}
function settledCards(game){
  if(game.key==='sixSafe')return game.lastDraw?[numberCard(game.lastDraw.card)]:[];
  if(game.key==='badaam')return (game.recentPlays??[]).filter(play=>play.card).slice(-2).map(play=>card(play.card));
  if(game.key==='rummy')return game.discard?[card(game.discard)]:[];
  if(game.key==='bhikar')return (game.last?.cards??[]).slice(0,2).map(value=>card(value));
  if(game.key==='bluff')return (game.challengeResult?.cards??[]).slice(0,2).map(value=>card(value));
  return [];
}
function clearedBoard(status,game){
  const preview=game?.recapUntil>Date.now()?settledCards(game):[];
  const slots=Array.from({length:2},(_,index)=>preview[index]?previewSlot(preview[index],game.recapUntil):emptyCardSlot());
  return '<div class="board-reset" data-board-cleared><div class="board-slot-row">'+slots.join('')+'</div>'+tableStatus(status)+'</div>';
}
function tableau(slots, label, action = () => null, guide = false) {
  if (!slots?.length) return '';
  const cards=slots.map((slot,index)=>{
    if(!slot.back)return '<span class="tableau-slot spent-slot" aria-label="'+t('Empty card slot')+'"></span>';
    const move=slot.card?action(slot.card):null;
    return '<span class="tableau-slot '+(slot.under?'covered-stack':'')+'" data-tableau-slot="'+index+'">'+
      card(slot.card,move,null,null,guide&&Boolean(slot.card)&&!move)+'</span>';
  });
  return '<div class="tableau"><span class="eyebrow">'+label+'</span><div class="cards">'+cards.join('')+'</div></div>';
}
function lastTrickDetail(g) {
  const trick = g.lastTrick;
  if (!trick) return '';
  const cards=trick.plays.map(({seat,card:value})=>
    '<div class="trick-play'+(seat===trick.winner?' winning-play':'')+'">'+card(value)+'<small>'+player(seat)+'</small></div>').join('');
  const summary=seatName(trick.winner)+' · '+say(trick.pickedUp?'Collected trick':'Won trick')+' · '+say(trick.reason);
  return tableDetail(g.phase==='result'?'Final trick':'Last trick',
    '<div class="trick-cards history-cards">'+cards+'</div><p>'+h(summary)+'</p>',summary,'table-last-trick');
}
function trickSlots(g,mendhi=false){
  const live=g.phase==='result'?[]:g.center;
  const pickup=g.key==='zhabbu'&&g.lastTrick?.pickedUp&&tableMotionEnabled();
  const trick=!pickup&&!live.length&&g.lastTrick?.previewUntil>Date.now()?g.lastTrick:null;
  const slots=Array.from({length:room.size},(_,relative)=>{
    const seat=(room.seat+relative)%room.size;
    const play=live.find(entry=>entry.seat===seat);
    const last=trick?.plays.find(entry=>entry.seat===seat);
    return '<div class="trick-play'+(mendhi?' mk-trick-slot':'')+'" data-trick-seat="'+seat+'" data-relative="'+relative+'">'+
      (play?card(play.card):last?previewSlot(card(last.card),trick.previewUntil):emptyCardSlot())+'<small title="'+player(seat)+'">'+player(seat)+'</small></div>';
  });
  return '<div class="board-slot-row '+(mendhi?'mk-trick':'trick-cards')+'" data-count="'+room.size+'"'+
    (g.phase==='result'?' data-board-cleared':'')+' aria-label="'+t('Current trick')+'">'+slots.join('')+'</div>';
}
const suitNames = {'♠':'Spades','♥':'Hearts','♦':'Diamonds','♣':'Clubs'};
function sequenceBoard(game) {
  const rows=symbols.map(suit=>{
    const ranks=game.layout.filter(value=>face(value).endsWith(suit)).map(value=>Number(value.slice(0,-1)));
    const ends=ranks.length?[Math.min(...ranks)-1,Math.max(...ranks)+1]:[7];
    return '<div class="row" aria-label="'+t(suitNames[suit])+'">'+Array.from({length:13},(_,index)=>{
      const rank=index+1,value=rank+suit;
      if(game.layout.includes(value))return verandaPrototype?
        '<span class="veranda-card-slot" data-veranda-card="'+h(value)+'">'+card(value)+'</span>':card(value);
      const open=ends.includes(rank);
      const legal=game.options.play?.includes(value);
      return '<span class="blank '+(rank===7?'sequence-root ':'')+(open?'sequence-end ':'')+(legal?'sequence-legal':'')+
        '"'+(legal?' aria-label="'+h(tr('You can play {0}',caption(value)))+'"':' aria-hidden="true"')+'>'+(rank===7?suit:labelRank(rank))+'</span>';
    }).join('')+'</div>';
  });
  return '<div class="sequence-board" aria-label="'+t('Suit layout')+'">'+rows.join('')+'</div>';
}

function pile(front, caption, stacked = false) {
  return '<div class="card-pile"><div class="pile-card'+(stacked?' stacked':'')+'">'+front+
    '</div><small>'+caption+'</small></div>';
}
function rummyTable(game) {
  const canDraw=value=>game.options.draw?.includes(value);
  return '<div class="table-piles">'+
    pile(card(null,canDraw('stock')?'draw':null,'stock',''+t('Draw from')+' the closed pile'),t('Closed pile')+' · '+game.stockCount,game.stockCount>1)+
    pile(game.discard?card(game.discard,canDraw('open')?'draw':null,'open','Take '+caption(game.discard)+' from the open pile'):emptyCardSlot(),t('Open pile'))+
    pile(card(game.cut),t('Cut joker'))+'</div>';
}
function bluffTable(game) {
  const claim=game.claim&&game.pileCount?'<p class="claim-cue">'+player(game.claim.seat)+' · '+t('Claimed')+' <b>'+game.claim.count+' × '+labelRank(game.claim.rank)+'</b>'+
    (game.deadline?'<span class="turn-clock" data-deadline="'+game.deadline+'">'+t('Challenge window open')+'</span>':'')+'</p>':'';
  return '<div class="table-piles">'+pile(game.pileCount?card(null):emptyCardSlot(),
    t('Claim pile')+' · '+game.pileCount,game.pileCount>1)+'</div>'+claim+challengeReveal(game.challengeResult);
}
function challengeReveal(result,settled=false) {
  if(!result||result.until<=Date.now())return '';
  return '<section class="challenge-outcome'+(settled?' settled-challenge':'')+'" data-expire="'+result.until+'" aria-label="'+t('Challenged cards')+'">'+
    '<p>'+player(result.seat)+' · '+t('Claimed')+' '+result.cards.length+' × '+labelRank(result.claim)+'</p>'+
    '<div class="cards">'+result.cards.map(value=>card(value)).join('')+'</div>'+
    '<strong>'+h(tr('{0} takes the pile',seatName(result.recipient)))+'</strong></section>';
}
function gulamTable(game) {
  return '<div class="tableau"><span class="eyebrow">'+t('Last pair')+(game.last?' · '+player(game.last.seat):'')+
    '</span><div class="board-slot-row">'+(game.last?game.last.cards.map(value=>card(value)).join(''):emptyCardSlot().repeat(2))+'</div></div>';
}
function bhikarTable(game) {
  const top=game.center.at(-1)?.card;
  const current=pile(top?card(top):emptyCardSlot(),t('Center pile')+' · '+game.pileCount,game.pileCount>1);
  return '<div class="table-piles">'+current+'</div>'+
    (game.penalty?'<p class="table-note">'+game.penalty+' '+t('cards to pay')+'</p>':'');
}
function nextHukum(g){
  const next=g.hukumNext;
  if(!next||g.matchWinners.length)return '';
  const why=next.reason==='tie'?say('Tens and tricks tied · same team keeps Hukum'):
    next.reason==='tricks'?tr('Two tens each · {0} won more tricks',teamName(next.team)):
      tr('{0} captured more tens',teamName(next.team));
  return '<p class="hukum-next">'+h(why)+' · '+h(tr('{0} sets Hukum next',seatName(next.seat)))+'</p>';
}
function quotaProgress(g,i){
  const won=g.won[i],quota=g.quotas[i];
  if(won<quota)return tr('{0} won · {1} more to quota',won,quota-won);
  return won===quota?tr('{0} won · quota met',won):tr('{0} won · +{1} so far',won,won-quota);
}
function visibleTable(g,status){
  if(trickGames.has(g.key)){
    const debt=g.debts?'<p class="table-note">'+t('Kalya debt')+' · '+g.debts.map(n=>n>=16?Math.floor(n/16)+' Ladoo + '+n%16:n).join(' / ')+' · '+t('Hand value')+' '+g.stake+'</p>':'';
    return '<section class="trick-display"><span class="eyebrow">'+t('Current trick')+'</span>'+trickSlots(g)+
      tableStatus(status)+'</section>'+debt;
  }
  if(g.phase==='result')return clearedBoard(status,g);
  if(g.key==='fillFifteen')return fillFifteenTurn(g);
  const board={badaam:sequenceBoard,rummy:rummyTable,bluff:bluffTable,gulam:gulamTable,bhikar:bhikarTable,sixSafe:numberTable};
  return board[g.key](g)+tableStatus(status);
}
function numberTable(game) {
  const special=game.lastSpecial;
  const saved=game.lastSaved?.until>Date.now()?'<p class="six-special-note" data-expire="'+game.lastSaved.until+'" role="status">'+
    h(tr('Second Life saved {0} from a duplicate {1}',seatName(game.lastSaved.seat),game.lastSaved.card))+'</p>':'';
  const specialNote=special?.until>Date.now()?'<p class="six-special-note" data-expire="'+special.until+'" role="status">'+t(special.special)+' · '+player(special.seat)+' → '+player(special.target)+
    (special.card?' · '+special.card:'')+'</p>':'';
  const round=game.history.length+1;
  const draw=game.options.hit ? card(null,'hit',null,say('Draw a card')) : card(null);
  const deck=pile(game.stockCount?draw:emptyCardSlot(),t('Draw pile')+' · '+game.stockCount,game.stockCount>1);
  const last=pile(game.lastDraw?numberCard(game.lastDraw.card):emptyCardSlot(),t('Last draw')+(game.lastDraw?' · '+player(game.lastDraw.seat):''));
  return '<span class="eyebrow">'+t('Round')+' '+round+' · '+t('first to')+' '+game.goal+'</span><div class="table-piles">'+deck+last+'</div>'+(specialNote||saved?'<div class="six-pop">'+specialNote+saved+'</div>':'');
}
function pokerControls(g){
  const o=g.options, blind=g.settings.bigBlind;
  if(g.paused)return '<p class="poker-paused-message" role="status">'+t('Game paused · waiting for the host to resume')+'</p>';
  if(!o.fold) return g.canCheckFold?'<div class="actions poker-wait">'+
    button('Check/Fold','move','quiet','data-move="checkFold" data-value="'+(!g.checkFold)+'" aria-pressed="'+g.checkFold+'"')+
    button('Call Any','move','quiet','data-move="callAny" data-value="'+(!g.callAny)+'" aria-pressed="'+g.callAny+'" title="Check if possible or call any legal bet, including all-in"')+
    (g.checkFold?'<small>'+t('Check/Fold queued')+'</small>':g.callAny?'<small>'+t('Call Any queued')+'</small>':'')+'</div>':'';
  const actions=control('Fold','fold',undefined,'quiet')+
    (o.check?control('Check','check',undefined,'primary'):control('Call '+o.call,'call',undefined,'primary'));
  if(!o.bet)return '<div class="actions poker-decisions">'+actions+'</div>';
  const min=Math.min(o.bet.min,o.bet.max), max=o.bet.max;
  const toCall=Math.max(...g.bets)-g.bets[room.seat];
  const candidates=g.street===0?[[2,'2 BB'],[2.5,'2.5 BB'],[3,'3 BB']].map(([multiple,label])=>[Math.ceil(blind*multiple),label]):
    [[.5,'½ pot'],[.75,'¾ pot'],[1,'Pot']].map(([fraction,label])=>
      [Math.max(...g.bets)+Math.ceil((g.pot+toCall)*fraction),label]);
  const suggested=candidates.filter(([amount],index)=>amount>=min&&amount<max&&candidates.findIndex(([v])=>v===amount)===index);
  const presets=suggested.map(([amount,label])=>button(label,'pokerSuggest','quiet','data-amount="'+amount+'"')).join('');
  const limits=' min="'+min+'" max="'+max+'" step="1" value="'+min+'"';
  return '<div class="poker-decisions"><div class="actions poker-quick">'+actions+control('All-in · '+max,'bet',max,'quiet')+'</div>'+
    '<div class="poker-bet-box"><div class="bet-tools">'+
    '<label class="field">'+ui(g.bets.every(v=>v===0)?'Bet to':'Raise to')+'<input id="bet-amount" type="number" inputmode="numeric"'+limits+'></label>'+
    '<div class="bet-range"><label for="bet-slider">'+t('Bet size')+' <output id="bet-bb" for="bet-amount">'+bigBlinds(min,blind)+' BB</output></label>'+
    '<input id="bet-slider" type="range"'+limits+(min===max?' disabled':'')+'></div>'+
    button('Confirm bet','pokerBet','primary')+'</div>'+(presets?'<div class="actions poker-presets">'+presets+'</div>':'')+'</div></div>';
}
function playControls(g){
  const o=g.options;
  if(g.key==='poker')return pokerControls(g);
  let html='';
  if(o.special){
    const verb=o.special==='Steal'?'Take {0} from {1}':o.special==='Help'?'Give {0} to {1}':null;
    html='<strong class="choose-special">'+t(o.special)+'</strong>'+o.targets.map(choice=>
      control(verb?tr(verb,choice.card,seatName(choice.seat)):seatName(choice.seat), 'special',choice,'primary')).join('');
  }
  if(o.hit)html+=control(g.key==='sixSafe'?'Hit':'Draw a card','hit',undefined,'primary');
  if(o.stay)html+=control('Stay','stay');
  if(o.hukum)return '<fieldset class="hukum-picker"><legend>'+ui('Choose the trump suit')+'</legend><div class="actions">'+
    o.hukum.map(suit=>'<button type="button" class="button hukum-choice suit-'+suitClass[suit]+
      '" data-action="move" data-move="hukum" data-value="'+h(JSON.stringify(suit))+'"><span aria-hidden="true">'+suit+
      '</span>'+ui(suitNames[suit])+'</button>').join('')+'</div></fieldset>';
  if(o.pass&&g.key!=='badaam') html+=control('Pass','pass');
  if(o.challenge) html+=control('Challenge!','challenge',undefined,'primary');
  if(o.raise) html+=o.raise.map(n=>control('Vakkhai · '+n,'raise',n)).join('');
  if(o.continue) html+=control('Continue','continue',undefined,'primary');
  if(o.drop) html+=control('Drop hand','drop');
  if(o.claim){
    const chosen=o.claim.includes(claimRank)?claimRank:o.claim[0];
    html+='<label class="field">'+ui('Claim')+'<select id="claim-rank">'+o.claim.map(n=>'<option value="'+n+'" '+(n===chosen?'selected':'')+'>'+labelRank(n)+'</option>').join('')+'</select></label>'+
      button('Play selected cards','claim','primary',selected.length?'':'disabled');
  }
  if(o.discard&&selected.length){
    html+=control('Discard '+caption(selected[0]),'discard',selected[0],'primary')+
      control('Declare with '+caption(selected[0])+' as finish card','show',selected[0]);
  }
  return '<div class="actions">'+html+'</div>';
}
function numberCard(value) {
  const color=typeof value==='number'?' number-'+value:' special-card';
  return '<span class="flip-card number'+color+'" data-number-card="'+h(value)+'">'+
    (typeof value==='number'?h(value):t(value))+'</span>';
}
const chipAmount = amount => amount.toLocaleString('en-IN');
const bigBlinds=(chips,blind)=>(chips/blind).toLocaleString('en-IN',{maximumFractionDigits:2});
function syncBet(value, fromSlider=false){
  const amount=document.getElementById('bet-amount'), slider=document.getElementById('bet-slider'), output=document.getElementById('bet-bb');
  if(!amount||!slider||!output)return;
  if(fromSlider)amount.value=value;
  else if(value!=='')slider.value=value;
  output.textContent=value===''?'— BB':bigBlinds(Number(value),room.gameState.settings.bigBlind)+' BB';
}
const chipValues=[1000000,500000,100000,25000,5000,1000,500,100,25,5,1];
function chipDenominations(amount){
  const stacks=[];
  for(const value of chipValues){
    const count=Math.floor(amount/value);
    if(!count)continue;
    stacks.push({value,count});
    amount-=count*value;
  }
  return stacks;
}
function chipStack(amount){
  const stacks=chipDenominations(amount);
  return stacks.length?'<span class="chip-rack" aria-hidden="true">'+stacks.map(({value,count})=>{
    const layers=count>2?3:count;
    const face=value===1000000?'1M':value>=1000?(value/1000)+'K':value;
    return '<span class="chip-group" data-chip="'+value+'" title="'+chipAmount(value)+' × '+count+'">'+
      '<span class="chip-discs" data-layers="'+layers+'"><span class="chip-face">'+face+'</span></span>'+
      (count>1?'<span class="chip-count">×'+count+'</span>':'')+'</span>';
  }).join('')+'</span>':'';
}
function pokerChipPayments(previous,current){
  if(current.key!=='poker'||!current.contributed)return [];
  const before=previous&&previous.dealId===current.dealId?previous.contributed:null;
  return current.contributed.flatMap((value,seat)=>{
    const amount=value-(before?.[seat]??0);
    return amount>0?[{seat,amount}]:[];
  });
}
function pokerBoard(game,status) {
  const settled = game.phase === 'result';
  const total = settled ? game.pots.filter(pot=>!pot.refund).reduce((sum,pot)=>sum+pot.amount,0) : game.pot;
  const board = Array.from({length:5}, (_,index) =>
    '<span class="community-slot">'+(game.board[index]?
      card(game.board[index]):
      emptyCardSlot())+'</span>').join('');
  const street = ['Pre-flop','Flop','Turn','River'][game.street];
  return '<div class="poker-pot '+(settled?'settled':'')+'" aria-label="'+t(settled?'Pot awarded':'Total pot')+
    '"><span class="eyebrow">'+ui(settled?'Pot awarded':'Total pot')+'</span><div class="pot-value">'+
    '<strong>'+chipAmount(total)+'</strong><span class="pot-unit">'+t('chips')+'</span></div>'+
    '<div class="pot-chips">'+chipStack(total)+'</div></div>'+
    '<div class="community cards" aria-label="'+t('Community cards')+'">'+board+'</div>'+
    '<p class="table-note">'+t(street)+' <span aria-hidden="true">·</span> '+t('Blinds')+' '+
    chipAmount(game.settings.smallBlind)+' / '+chipAmount(game.settings.bigBlind)+'</p>'+
    '<div class="poker-callout"'+(settled?' aria-hidden="true"':' role="status"')+'>'+
    (settled?status:h(latestPokerAction(game)||say('Blinds posted')))+'</div>';
}
function pokerSidePots(g){
  const awards=g.phase==='result'?g.pots.filter(pot=>!pot.refund):[];
  return awards.length>1?'<div class="pot-breakdown">'+awards.map((pot,i)=>
    '<span>'+t(i?'Side pot':'Main pot')+(i?' '+i:'')+' <b>'+chipAmount(pot.amount)+'</b> · '+pot.winners.map(player).join(' & ')+'</span>').join('')+'</div>':'';
}
function pokerFan(game, hand, seat) {
  const folded=game.phase!=='result'&&game.folded[seat];
  const balance=game.stacks[seat];
  const cards=hand.length?'<div class="cards">'+hand.map(value=>card(folded?null:value)).join('')+
    '</div><span class="eyebrow poker-pocket-label">'+ui(folded?'Folded':game.revealed?.[seat]?.length?'Cards shown at table':'Your private cards')+'</span>':'';
  const stack='<div class="poker-pocket-stack" role="group" aria-label="'+t('Your stack')+' · '+chipAmount(balance)+' '+t('chips')+
    '"><span class="eyebrow" aria-hidden="true">'+ui('Your stack')+'</span>'+
    (balance?chipStack(balance):'<span class="poker-empty-stack" aria-hidden="true">0 '+t('chips')+'</span>')+'</div>';
  return '<div class="poker-player-cards">'+cards+stack+'</div>';
}
function pokerRevealControls(g){
  if(!g.canShow||g.paused)return '';
  const action=(label,choice)=>button(label,'pokerShow','quiet',
    'data-choice="'+choice+'" data-deal="'+h(g.dealId)+'"');
  return '<div class="poker-reveal-controls" role="group" aria-label="Show cards (optional)"><strong>'+t('Won by folds · show cards?')+'</strong>'+
    '<div class="actions">'+action(tr('Show left · {0}',caption(g.hand[0])),0)+action(tr('Show right · {0}',caption(g.hand[1])),1)+
    action('Show both','both')+action('Don’t show','muck')+'</div></div>';
}
function pokerAward(g,i){
  const won=g.wonPots?.[i]??0, refund=g.refunds?.[i]??0, rank=g.winningRanks?.[i];
  return (won?'<span class="payout poker-winnings">'+h(tr('Won {0} chips',chipAmount(won)))+'</span>':'')+
    (refund?'<small class="poker-refund">'+h(tr('Returned {0}',chipAmount(refund)))+'</small>':'')+
    (rank?'<small class="poker-winning-rank">'+t(rank)+'</small>':'');
}
function lastPokerHand(g){
  const pots=g.phase==='result'?g.pots:g.lastPots;
  if(!pots?.length)return '';
  let count=0;
  const lines=pots.map(pot=>{
    const label=pot.refund?t('Uncalled return'):count++===0?t('Main pot'):t('Side pot')+' '+(count-1);
    return '<li><span>'+label+' · '+pot.winners.map(player).join(' & ')+'</span><b>'+chipAmount(pot.amount)+'</b></li>';
  }).join('');
  const board=g.phase==='result'?g.board:g.lastBoard;
  const cards=board?.length?'<div class="cards history-cards" aria-label="'+t('Community cards')+'">'+board.map(value=>card(value)).join('')+'</div>':'';
  return tableDetail('Last hand',cards+'<ul class="last-pots">'+lines+'</ul>');
}
function pokerDealControls(g){
  const host=mayManageRoom()&&!room.ranked;
  const finished=g.phase==='result'&&g.matchWinners.length;
  const pause=host&&(!finished||g.paused)?button(g.paused?'Resume game':'Pause game','pokerPause',g.paused?'primary':'quiet','aria-pressed="'+Boolean(g.paused)+'"'):'';
  if(g.paused)return '<div class="deal-controls poker-game-paused">'+(g.pausedDealMs!=null?'<small>'+h(tr('Next hand paused · {0}s left',Math.ceil(g.pausedDealMs/1000)))+'</small>':'<small>'+t('Game paused')+'</small>')+pause+'</div>';
  if(finished||room.nextGame&&g.phase==='result')return pause;
  const status=room.pokerPaused?'<small>'+t('Auto-deal paused')+'</small>':
    room.dealAt?'<small class="deal-countdown">'+t('Next hand in')+' <span data-deadline="'+room.dealAt+'">5s</span></small>':'';
  const toggle=mayManageRoom()?button(room.pokerPaused?'Resume auto-deal':'Pause auto-deal','pokerAuto','quiet','aria-pressed="'+Boolean(room.pokerPaused)+'"'):'';
  return status||toggle||pause?'<div class="deal-controls">'+status+pause+toggle+'</div>':'';
}
function fastForwardControl(g){
  if(!room.fastForward)return '';
  const running=room.fastForward==='running';
  const label=running?'Stop fast forward':g.key==='poker'?'Fast forward match':'Fast forward round';
  return '<div class="actions">'+button(label,'fastForward',running?'quiet':'primary',
    'id="fast-forward" data-enabled="'+!running+'" data-deal="'+h(g.tableDeal.id)+'"')+'</div>';
}
function pokerActionSlots(g,next){
  const running=room.fastForward==='running';
  return '<div class="poker-action-slot">'+fastForwardControl(g)+(running?'':pokerControls(g)+(g.paused?'':next))+'</div>'+
    '<div class="poker-deal-slot">'+(running?'':pokerDealControls(g))+'</div>'+
    '<div class="poker-reveal-slot">'+pokerRevealControls(g)+pokerSidePots(g)+'</div>';
}
function pokerBreakdown(g, entry, isLatest){
  const seat=room.seat;
  let chips=entry.chips?.[seat];
  if(!chips&&isLatest&&g.phase==='result'){
    const received=g.payouts[seat];
    const refund=g.pots.filter(pot=>pot.refund&&pot.winners.includes(seat)).reduce((sum,pot)=>sum+pot.amount,0);
    chips=[received-refund,received-entry.delta[seat],refund];
  }
  if(!chips)return '';
  const [won, invested, refund]=chips;
  const items=[['You won',won],['You put in',invested],
    ...(refund?[['Uncalled return',refund]]:[]),['Net change',entry.delta[seat]]];
  return '<dl class="poker-settlement" aria-label="'+t('Your chip breakdown')+'">'+
    items.map(([label,amount])=>'<div><dt>'+t(label)+'</dt><dd>'+
      (label==='Net change'?signed(amount):chipAmount(amount))+'</dd></div>').join('')+'</dl>';
}
const signed=n=>(n>0?'+':'')+chipAmount(n);

function scoreBreakdown(g, entry, isLatest){
  if(g.key==='poker')return pokerBreakdown(g,entry,isLatest);
  const tricks=entry.tricks||(isLatest&&g.phase==='result'&&g.quotas?g.won.map((count,i)=>[count,g.quotas[i]]):null);
  if(tricks)return '<ul class="score-lines">'+tricks.map(([won,quota],i)=>
    '<li>'+player(i)+' <span>'+h(tr(won<quota?'{0} tricks · Needed {1} · 0 points':'{0} tricks − {1} needed = {2}',
      won,quota,signed(entry.delta[i])))+'</span></li>').join('')+'</ul>';
  if(entry.yourRanks?.length){
    const ranks=entry.yourRanks.map(labelRank).join(' + ');
    return '<p>'+h(tr('{0} = {1} lives lost',ranks,entry.delta[room.seat]))+'</p>';
  }
  return '';
}
function scoreHistory(g){
  if(!g.history.length)return '';
  const penalty=penaltyGames.has(g.key);
  const headers=teamGame(g.key)?[0,1].map(team=>h(teamName(team))):room.seats.map((_,i)=>player(i));
  const rows=g.history.map((entry,i)=>{
    const detail=scoreBreakdown(g,entry,i===g.history.length-1);
    const label=t(['sixSafe','fillFifteen','fasterFinger'].includes(g.key)?'Round':'Hand')+' '+(i+1);
    return '<tr><th scope="row">'+(detail?'<details id="score-hand-'+i+'"><summary>'+label+'</summary>'+detail+'</details>':label)+
      '</th>'+entry.delta.map(amount=>'<td class="'+(penalty?penaltyClass(amount,entry.delta):'')+'">'+signed(amount)+'</td>').join('')+'</tr>';
  }).join('');
  return '<details id="score-history" class="panel history scorebook"><summary>'+ui(g.key==='poker'?'Chip history':penalty?'Lost lives':'Scorecard')+
    '</summary><table><thead><tr><th>'+t(['sixSafe','fillFifteen','fasterFinger'].includes(g.key)?'Round':'Hand')+'</th>'+headers.map(label=>'<th>'+label+'</th>').join('')+
    '</tr></thead><tbody>'+rows+'</tbody></table>'+(penalty?'<p class="subtle">'+t('Fewest lost lives wins')+'</p>':'')+'</details>';
}
function pokerSettings(){
  if(room.game!=='poker')return '';
  const c=room.pokerSettings,host=mayManageRoom();
  if(!host)return '<p class="table-note">'+t('Blinds')+' '+c.smallBlind+' / '+c.bigBlind+' · '+c.seconds+'s · '+t('play chips')+'</p>';
  return '<details id="poker-settings" class="panel settings-panel"><summary>'+ui('Table settings')+' <span>'+t('Host controls')+'</span></summary><p>'+t('Blinds, timer and hand limit apply next hand. Starting chips apply to a new match. Change seat count from the lobby after the hand.')+'</p><form id="poker-form"><div class="settings-fields">'+
    [['chips','Starting chips',100,1000000],['smallBlind','Small blind',1,100000],['bigBlind','Big blind',2,200000],['seconds','Seconds per turn',10,120],['hands','Hand limit · 0 = no limit',0,500]].map(([key,label,min,max])=>'<label class="field">'+ui(label)+'<input id="poker-'+key+'" data-poker="'+key+'" type="number" min="'+min+'" max="'+max+'" step="1" value="'+c[key]+'" required></label>').join('')+'</div><button class="button primary">'+ui('Save table settings')+'</button></form></details>';
}
function turnCue(g,words=say){
  const line=(text,...values)=>fill(words(text),values);
  const o=g.options;
  if(g.phase==='challenge')return words('Challenge window open');
  if(g.turn!==room.seat)return line('{0}’s turn',seatName(g.turn));
  let cue='';
  if(o.hukum||o.hide)cue=words(o.hide?'Choose your secret Hukum card':'Choose Hukum');
  else if(o.revealHukum)cue=words('Reveal Hukum');
  else if(o.return)cue=words('Return a different card');
  else if(o.continue)cue=words('Set the stake or continue');
  else if(o.draw)cue=words('Draw a card');
  else if(o.discard)cue=words(selected.length?'Discard or declare':'Choose a card to discard');
  else if(o.take)cue=line('Take a card from {0}',seatName(o.from));
  else if(o.flip)cue=words('Flip top card');
  else if(o.special)cue=line('Choose a target for {0}',words(o.special));
  else if(o.keep?.length)cue=words('Choose one card to keep · give the rest of its suit');
  else if(o.hit)cue=words(o.stay?'Draw or stay':'Draw a card');
  else if(o.claim)cue=words('Choose cards to play face down');
  else if(o.call)cue=line('{0} to call',o.call);
  else if(o.check)cue=words(o.bet?'Check or bet':'Check');
  else if(o.play&&trickGames.has(g.key)&&g.center.length){
    const led=face(g.center[0].card).slice(-1);
    if(o.play.length&&o.play.every(value=>face(value).endsWith(led)))cue=line('Follow {0}',led);
    else if(g.trump&&o.play.length&&o.play.every(value=>face(value).endsWith(g.trump)))cue=line('Play {0}',g.trump);
  }
  if(!cue&&o.play?.length)cue=words('Play a highlighted card');
  if(!cue&&o.pass)cue=words('No card fits · Pass');
  return cue?line('Your turn · {0}',cue):words('Your turn');
}

function latestPokerAction(g){
  const action=g.log.at(-1);
  if(!action)return '';
  const amount=action.text.match(/^(Call|Bet|Raise to|All-in) (\d+)$/);
  const label=amount?tr(amount[1]+' {0}',amount[2]):say(action.text);
  return seatName(action.seat)+' · '+label;
}

function matchDraw(g){
  return new Set(g.matchWinners.map(seat=>teamGame(g.key)?seat%2:seat)).size>1;
}
function roundResult(g,words=say){
  const line=(text,...values)=>fill(words(text),values);
  if(g.key==='sixSafe'&&!g.matchWinners.length){
    const six=g.history.at(-1)?.six;
    return six==null?words('Round complete · scores banked'):line('{0} reached six · scores banked',seatName(six));
  }
  if(g.key==='fillFifteen'&&!g.matchWinners.length)
    return g.handWinners.length?line('{0} filled all 15 slots',seatName(g.handWinners[0])):words(g.notice);
  const seats=g.matchWinners.length?g.matchWinners:g.handWinners;
  if(!seats.length)return g.loser!=null?line('{0} lost a life',seatName(g.loser)):words('Round complete');
  const names=teamGame(g.key)&&!matchDraw(g)&&room.teamNames?.[seats[0]%2]?
    teamName(seats[0]%2,words):seats.map(seatName).join(' & ');
  if(g.matchWinners.length)return matchDraw(g)?words('Match tied'):line('Match winner · {0}',names);
  if(g.key==='poker'&&seats.length===1){
    const pot=g.pots.filter(item=>!item.refund).reduce((sum,item)=>sum+item.amount,0);
    return line('{0} won {1} chips',names,chipAmount(pot));
  }
  const entry=g.history.at(-1);
  const amounts=seats.map(i=>entry?.delta[teamGame(g.key)?i%2:i]);
  if(g.key!=='poker'&&amounts[0]>0&&amounts.every(amount=>amount===amounts[0]))
    return line('{0} won · {1} {2}',names,signed(amounts[0]),words(amounts[0]===1?'point':'points'));
  return line(g.key==='poker'?'Pot won by {0}':'Hand won by {0}',names);
}

function tableDetail(label,body,preview='',id=label==='Scoring'?'table-scoring':label==='Last hand'?'table-last-hand':'table-last-move'){
  if(!body)return '';
  return '<details id="'+id+'" class="table-detail"><summary id="'+id+'-toggle"'+
    (preview?' title="'+h(preview)+'"':'')+'>'+ui(label)+'</summary><div class="table-detail-body">'+body+'</div></details>';
}
let chatSeen=null, chatMuted=false, chatSending=false, totals=null;
function chatPanel(){
  if(room.mode==='solo')return '';
  const composer=room.mode==='public'?'<div class="actions chat-reactions">'+
    ['Nice hand','One sec','Well played'].map(text=>button(text,'chatReaction','chat-control','data-text="'+text+'"')).join('')+'</div>':
    '<form id="chat-form"><input id="chat-input" type="text" autocomplete="off" required maxlength="240" '+
    'aria-label="'+t('Message')+'" placeholder="'+t('Message')+'"><button id="chat-send" class="button gold"'+
    (chatSending?' disabled':'')+'>'+ui('Send')+'</button></form>';
  return '<details id="table-chat" class="table-chat"><summary id="chat-toggle">'+ui('Chat')+
    '<span id="chat-unread" class="chat-dot" hidden aria-label="'+t('New messages')+'"></span></summary>'+
    '<div class="chat-drawer"><div class="chat-top"><strong>'+t('Table chat')+'</strong>'+
    button(chatMuted?'Unmute chat':'Mute chat','chatMute','chat-control','id="chat-mute"')+
    button('Close chat','chatClose','chat-control')+'</div>'+
    '<ol id="chat-messages" class="chat-messages" aria-live="polite" aria-label="'+t('Table chat')+'"></ol>'+
    composer+'</div></details>';
}
function syncChat(scrollToEnd=false){
  const drawer=document.getElementById('table-chat');
  if(!drawer)return;
  const messages=room.chat||[], latest=messages.at(-1)?.key??null;
  const unread=document.getElementById('chat-unread');
  const list=document.getElementById('chat-messages');
  unread.hidden=chatMuted||drawer.open||latest===chatSeen;
  if(drawer.open)chatSeen=latest;
  if(!drawer.open||(!scrollToEnd&&list.dataset.latest===(latest??'')))return;
  const atEnd=list.scrollHeight-list.scrollTop-list.clientHeight<32;
  list.dataset.latest=latest??'';
  list.innerHTML=messages.length?messages.map(entry=>'<li><b>'+h(entry.sender)+'</b> '+(room.mode==='public'?t(entry.text):h(entry.text))+'</li>').join(''):
    '<li>'+t('No messages yet')+'</li>';
  if(atEnd||scrollToEnd)list.scrollTop=list.scrollHeight;
}
app.addEventListener('toggle',event=>{
  if(event.target.id==='table-chat')syncChat(event.target.open);
  if(event.target.open&&['mk-last','mk-menu'].includes(event.target.id)){
    document.getElementById(event.target.id==='mk-last'?'mk-menu':'mk-last')?.removeAttribute('open');
  }
},true);

let cardPress=null,cardPressAt=0;
function releaseCard(event){
  if(cardPress!==event.pointerId)return;
  if(event.type==='pointercancel')cardPress=null;
  else setTimeout(()=>{if(cardPress===event.pointerId)cardPress=null;},0);
}
app.addEventListener('pointerdown',event=>{
  if(event.isPrimary&&event.target.closest('button.playing-card[data-action], button[data-action="pokerShow"]')){cardPress=event.pointerId;cardPressAt=Date.now();}
});
window.addEventListener('pointerup',releaseCard);
window.addEventListener('pointercancel',releaseCard);
window.addEventListener('blur',()=>{cardPress=null;});
document.addEventListener('visibilitychange',()=>{cardPress=null;});
app.addEventListener('lostpointercapture',releaseCard);

function showTotals(){
  const footer=document.getElementById('site-totals');
  if(!footer||!totals)return;
  footer.hidden=false;
  footer.textContent=tr('{0} site hits · {1} games completed',chipAmount(totals.hits),chipAmount(totals.games));
}
function zhabbuPreview(g, hand){
  if(!zhabbuKeep)return g.options.keep?.length?'<small class="zhabbu-keep-tip">'+
    t('Choose the card to keep. Give the rest of that suit.')+'</small>':'';
  const kept=face(zhabbuKeep), sameSuit=hand.filter(value=>face(value).endsWith(kept.slice(-1)));
  const keep=g.options.keep?.includes(zhabbuKeep);
  const give=keep?sameSuit.filter(value=>value!==zhabbuKeep):[zhabbuKeep];
  const led=g.center[0]?.card.slice(-1);
  const order=value=>Number(value.slice(0,-1))===1?14:Number(value.slice(0,-1));
  const recipient=g.center.filter(play=>play.card.endsWith(led)).reduce((high,play)=>!high||order(play.card)>order(high.card)?play:high,null)?.seat;
  if(recipient===undefined)return '';
  return '<div class="zhabbu-preview"><p>'+(keep?'<strong>'+t('Keep')+'</strong> '+caption(kept)+' · ':'')+
    '<strong>'+t('Give')+'</strong> '+give.map(caption).join(' ')+
    '</p><small>'+h(tr('{0} takes these cards and the pile',seatName(recipient)))+'</small><div class="actions">'+
    control('Give cards',keep?'keep':'play',zhabbuKeep,'primary')+button('Cancel','cancelKeep','quiet')+'</div></div>';
}
function rummyHand(g,hand,clickCard,guide){
  const renderCard=value=>card(value,arranging?'arrangeCard':clickCard(value),null,null,!arranging&&guide&&!clickCard(value));
  const grouped=new Set(rummyGroups.flat());
  const labels=['Set','Sequence','Pure sequence'];
  const types=rummyGroups.map(group=>classifyRummyGroup?.(group,g.cut)??-1);
  const rows=rummyGroups.map((group,i)=>'<div class="rummy-group '+(types[i]<0?'needs-review':'')+'"><div class="rummy-group-head">'+
    '<small>'+t(labels[types[i]]??'Check this group')+'</small>'+
    (arranging?button('Ungroup','ungroup','quiet','data-index="'+i+'"'):'')+'</div>'+
    '<div class="cards">'+group.map(renderCard).join('')+'</div></div>').join('');
  const loose=hand.filter(value=>!grouped.has(value));
  return '<div class="your-cards rummy-rack"><span class="eyebrow">'+ui('Your hand')+' · '+hand.length+'</span>'+
    (room.gameState.rummyOut?'':button(arranging?'Done arranging':'Arrange cards','arrange','quiet','id="arrange-rummy" aria-pressed="'+arranging+'"'))+
    '<div class="rummy-rows">'+rows+(loose.length?handSuits(loose,renderCard,'cards',!arranging,clickCard):'')+'</div>'+
    (arranging||rummyGroups.length?rummyChecklist(types):'')+
    (arranging?button('Group selected','groupCards','primary',groupPicked.length>=3?'':'disabled'):'')+'</div>';
}
function handSuits(hand,renderCard,base,enabled=true,canPlay,attrs=''){
  const row=cards=>'<div class="'+base+'"'+attrs+'>'+cards.map(renderCard).join('')+'</div>';
  if(!enabled||!suitStacksOn)return row(hand);
  const groups=new Map();
  for(const value of hand){
    const suit=face(value).slice(-1);
    if(!groups.has(suit))groups.set(suit,[]);
    groups.get(suit).push(value);
  }
  return '<div class="suit-groups">'+[...groups].map(([suit,cards])=>{
    if(!suitNames[suit])return row(cards);
    const stacked=stackedSuits.has(suit), action=stacked?'Expand {0}':'Stack {0}';
    const highlight=stacked&&cards.some(value=>canPlay?.(value));
    return '<div class="suit-group">'+
      '<button type="button" id="suit-stack-'+suitClass[suit]+'" class="button suit-stack-toggle'+(highlight?' has-play':'')+
      '" data-action="stackSuit" data-suit="'+suit+'" aria-expanded="'+!stacked+'" aria-label="'+
      h(tr(action,say(suitNames[suit]))+' · '+tr('{0} cards',cards.length))+'">'+suit+' '+cards.length+
      '<span aria-hidden="true">'+(stacked?'＋':'−')+'</span></button>'+
      (stacked?'':row(cards))+'</div>';
  }).join('')+'</div>';
}
function rummyChecklist(types){
  const valid=rummyGroups.reduce((count,group,i)=>count+(types[i]>=0?group.length:0),0);
  const checks=[['Pure sequence',types.includes(2)],['Second sequence',types.filter(type=>type>0).length>=2],
    ['All 13 cards grouped',valid===13&&types.every(type=>type>=0)]];
  return '<ul class="rummy-checklist" aria-label="'+t('Declaration checklist')+'">'+checks.map(([label,done])=>
    '<li class="'+(done?'complete':'')+'"><span aria-hidden="true">'+(done?'✓':'○')+'</span> '+t(label)+
    '<span class="visually-hidden"> · '+t(done?'Complete':'Pending')+'</span></li>').join('')+'</ul>';
}
function opponentSeats(seats, own){
  const ordered=seats.slice(own+1).concat(seats.slice(0,own));
  const sides=ordered.length<2?0:ordered.length>=6?2:1;
  const group=(name,panels)=>panels.length?'<div class="seat-group seats-'+name+'">'+panels.join('')+'</div>':'';
  return '<div class="opponent-seats">'+group('left',ordered.slice(0,sides))+
    group('top',ordered.slice(sides,ordered.length-sides))+group('right',ordered.slice(ordered.length-sides))+'</div>';
}
function sixStatus(state){
  return {active:'In play',stayed:'Passed this cycle',frozen:'Frozen',safe:'Six unique',bust:'Busted · +0'}[state];
}
function mendhiSeat(g,i) {
  const seat=room.seats[i], active=g.phase!=='result'&&g.turn===i;
  const count=g.counts[i];
  const champion=g.phase==='result'&&!matchDraw(g)&&g.matchWinners.includes(i);
  const handWinner=g.phase==='result'&&g.hukumNext?.reason!=='tie'&&g.handWinners.includes(i);
  const award=champion?'Won match':handWinner?'Won hand':'';
  const bot=seat.bot||seat.away;
  const presence=groupSeatStatus(seat);
  const mark=(presence?' · '+t(presence):'')+
    (seat.away?' · '+t('Bot covering'):seat.bot?' · '+(seat.difficulty?t(botLevels[seat.difficulty]):t('bot')+' '+(seat.botNumber??1)):'');
  return '<div class="mk-seat'+(active?' mk-active':'')+(award?' match-winner':'')+'" data-mk-seat="'+i+'" data-player-index="'+i+'" data-team="'+i%2+'">'+
    '<div class="mk-seat-label"><span class="mk-avatar'+(seat.avatar?' has-character':'')+'" aria-hidden="true">'+h(avatarIcon(seat,bot?'◇':undefined))+'</span>'+
    '<span><b title="'+player(i)+'">'+player(i)+'</b><small>'+h(teamName(i%2))+mark+'</small></span></div>'+
    (award?'<span class="mk-winner-tag">'+t(award)+'</span>':'')+
    '<div class="mk-seat-hand" aria-label="'+h(tr('{0} cards',count))+'"><div class="mk-mini-fan">'+
      Array.from({length:Math.min(count,5)},()=>card(null)).join('')+'</div><span>'+count+'</span></div></div>';
}
function mendhiScores(g) {
  return '<div class="mk-score" aria-label="'+t('Scores')+'">'+g.points.map((points,team)=>{
    const faces=g.capturedTens?.[team]??[];
    const tens=g.tens?.[team]??faces.length;
    const tricks=g.won.reduce((sum,count,seat)=>seat%2===team?sum+count:sum,0);
    return '<div class="mk-team" data-team="'+team+'"><span class="mk-team-name'+(room.teamNames?.[team]?' has-team-name':'')+'" title="'+h(teamName(team))+'">'+h(teamName(team))+
      (team===room.seat%2?' <small>'+t('you')+'</small>':'')+'</span>'+
      '<span class="mk-match-points" title="'+t('Match points')+'"><b>'+points+'</b> '+t('pts')+'</span>'+
      '<span class="mk-achievements">'+t('Kot')+' <b>'+(g.achievements?.[team]?.kot??0)+'</b> · '+t('Bavani')+' <b>'+
      (g.achievements?.[team]?.bavani??0)+'</b></span>'+
      '<span class="mk-hand-count"><b>'+tens+'</b> '+t(tens===1?'ten':'tens')+' <span aria-hidden="true">·</span> <b>'+tricks+'</b> '+t(tricks===1?'trick':'tricks')+'</span>'+
      '<span class="mk-team-tens" aria-label="'+h(tr('{0} tens captured',tens))+'">'+
      faces.map(value=>'<span class="mk-ten suit-'+suitClass[value.at(-1)]+(/[♥♦]/.test(value.at(-1))?' red':'')+'">'+caption(value)+'</span>').join('')+
      '</span></div>';
  }).join('<span class="mk-score-divider" aria-hidden="true"></span>')+'</div>';
}
function mendhiBoard(g,finished,status) {
  const trick=g.won.reduce((sum,value)=>sum+value,0);
  const trickNumber=g.phase==='hukum'?t('Opening deal'):
    t(finished?'Final trick':'Trick')+' '+Math.min(trick+(finished?0:1),g.maxTricks)+' <span> / '+(g.maxTricks??'–')+'</span>';
  const hukum=g.trump?'<span class="mk-hukum-public" role="status"><b aria-hidden="true" class="mk-hukum-revealed suit-'+
    suitClass[g.trump]+'">'+h(g.trump)+'</b>'+t('Hukum')+' · '+t(suitNames[g.trump])+'</span>':
    g.options.revealHukum?control('Reveal Hukum','revealHukum',undefined,'primary mk-reveal-button'):
      '<span class="mk-hukum">'+(g.phase==='hukum'?h(tr('{0} is setting Hukum',seatName(g.turn))):t('Hukum hidden'))+'</span>';
  return '<div class="mk-board"><div class="mk-board-head"><span>'+trickNumber+'</span>'+
    hukum+'</div>'+
    (g.phase==='hukum'?'<div class="mk-stock-frame"><div class="mk-stock">'+card(null)+'</div>'+
      '<span>'+t('Five cards each to choose Hukum')+'</span></div>':
      trickSlots(g,true))+tableStatus(status)+
    '<span class="mk-deal-origin" aria-hidden="true"></span></div>';
}
function mendhiMenu(g) {
  const invite=room.group?button('Back to group','groupBack'):room.mode==='private'?button('Copy invite','copy'):'';
  return '<details class="mk-menu" id="mk-menu"><summary>'+ui('Table menu')+'</summary><div class="mk-drawer">'+
    '<div class="mk-menu-actions">'+invite+tableMenuActions()+button('Leave table','leave')+
    '<label class="mk-language">'+ui('Language')+' <select id="table-language">'+
    [['en','English'],['mr','मराठी'],['hi','हिन्दी']].map(([code,name])=>'<option lang="'+code+'" value="'+code+'"'+
      (language===code?' selected':'')+'>'+name+'</option>').join('')+'</select></label></div>'+nextGamePanel()+nextSeatsPanel()+roomControls(false)+scoreHistory(g)+
    '<details id="game-help" class="panel"><summary>'+ui('How to play')+'</summary>'+ruleSteps(g.key)+'</details></div></details>';
}
function mendhiResult(g) {
  const entry=g.history.at(-1);
  const match=g.matchWinners.length>0;
  const tied=match?matchDraw(g):g.hukumNext?.reason==='tie';
  const winnerLabel=match?(tied?'Match tied':'Match winner'):(tied?'Hand tied':'Hand winner');
  const winners=match?g.matchWinners:g.handWinners;
  const result='<div class="mk-result-board'+(match?' mk-match-board':'')+'">'+
    (tied?'<strong>'+ui(winnerLabel)+'</strong>':'<small>'+ui(winnerLabel)+'</small><strong>'+
      (room.teamNames?.[winners[0]%2]?h(teamName(winners[0]%2)):winners.map(player).join(' · '))+'</strong>')+'</div>';
  const controls=mayManageRoom()?'<div class="actions">'+
    (nextGameReady()?button('Open next game','openNext','primary'):button(newMatchLabel(g),'start','primary'))+
    (room.mode==='private'?button('Back to lobby','lobby'):'')+'</div>':
    '<small>'+h(tr('Waiting for {0} to start the next hand',room.hostName))+'</small>';
  const award=entry?.award?'<p class="mk-award-result">'+ui(entry.award==='bavani'?'Bavani!':'Kot!')+' · '+
    h(tr('Congratulations, {0}!',teamName(entry.winners[0]%2)))+'</p>':'';
  return '<div class="mk-settlement">'+award+result+
    (entry?'<span>'+g.points.map((_,i)=>h(teamName(i))+' <b>'+signed(entry.delta[i])+'</b>').join(' &nbsp; · &nbsp; ')+'</span>':'')+
    nextHukum(g)+controls+'</div>';
}
function mendhiTable(g) {
  const finished=g.phase==='result', mine=g.turn===room.seat&&!finished;
  const round=g.history.length+(finished?0:1);
  const hand=[...g.hand].sort(sortCards);
  const allowed=g.options.hide??g.options.play??[];
  const action=g.options.hide?'hide':'play';
  const seats=room.seats.map((_,i)=>mendhiSeat(g,i));
  const last=g.lastTrick;
  const lastDetail='<details class="mk-last" id="mk-last"'+(last?'':' data-empty')+'><summary>'+ui('Last trick')+'</summary>'+
    (last?'<div class="mk-drawer">'+
    '<strong>'+player(last.winner)+' · '+t('Won trick')+'</strong><p>'+t(last.reason)+'</p><div class="mk-last-cards">'+
    last.plays.map(p=>'<div>'+card(p.card)+'<small>'+player(p.seat)+'</small></div>').join('')+'</div></div>':'')+'</details>';
  const describe=finished?roundResult:turnCue;
  const localStatus=describe(g);
  const status=finished&&!g.matchWinners.length&&g.hukumNext?.reason==='tie'?ui('Hand tied'):
    bilingual(localStatus,language==='en'?localStatus:describe(g,text=>text));
  const ownWinner=finished&&(g.matchWinners.length?!matchDraw(g)&&g.matchWinners.includes(room.seat):
    g.hukumNext?.reason!=='tie'&&g.handWinners.includes(room.seat));
  const label=room.mode==='private'?t('Room code')+' '+room.code:t(room.mode==='solo'?'Playing with bots':'Public table');
  const html='<section class="table-stage game-mendhi mk-table" data-size="'+room.size+'" data-layout="'+h(room.code+':mendhi:'+language)+
    '" aria-label="'+t('Game table')+'"><div class="mk-content"><header class="mk-top"><div class="mk-heading">'+
    '<span class="mk-emblem" aria-hidden="true">♣</span><div><h1>'+ui('Mendhikot')+'</h1><small>'+t('Hand')+' '+round+' · '+label+tableTarget(g)+'</small></div></div>'+
    '<div class="mk-scorecard">'+mendhiScores(g)+sessionButton(true)+rankedStatus()+'</div><div class="mk-tools">'+musicDock()+lastDetail+mendhiMenu(g)+fullscreenButton()+'</div></header>'+
    '<div class="mk-felt">'+opponentSeats(seats,room.seat)+mendhiBoard(g,finished,status)+
    '<div class="mk-bottom">'+
    (g.options.hide?'<p class="hukum-tip">'+ui('Select one card to set Hukum. Its suit stays hidden.')+'</p>':'')+
    (finished?'':handSuits(hand,value=>'<div class="mk-hand-card"'+(mine&&!allowed.includes(value)?' data-unavailable':'')+'>'+
        card(value,allowed.includes(value)?action:null)+'</div>','mk-hand',true,value=>allowed.includes(value),
        ' data-cards="'+hand.length+'" aria-label="'+t('Your hand')+'"'))+
    '<div class="mk-own'+(mine?' mk-active':'')+(ownWinner?' match-winner':'')+'" data-player-index="'+room.seat+'"><div class="mk-own-name"><b>'+(room.seats[room.seat].avatar?'<span class="own-cartoon" aria-hidden="true">'+h(avatarIcon(room.seats[room.seat]))+'</span> ':'')+groupSeatName(room.seat)+
    '</b><span>'+h(teamName(room.seat%2))+' · '+t('you')+'</span></div>'+
    '<div class="mk-turn" role="status"><span class="mk-turn-dot"></span><strong>'+status+'</strong>'+
    '<span class="reconnect-label">'+t('Reconnecting…')+'</span></div></div>'+
    (finished?mendhiResult(g):g.trumpCard&&!g.trump?'<small class="mk-secret">'+t('Your hidden Hukum')+' · '+caption(g.trumpCard)+'</small>':'')+
    '</div></div></div>'+chatPanel()+'<div class="table-motion" aria-hidden="true"></div></section>';
  mountTable(html,room.code+':mendhi:'+language);
  app.querySelectorAll?.('.mk-hand-card').forEach((element,index)=>{
    const offset=index-(hand.length-1)/2;
    element.style.setProperty('--tilt', (offset*1.05)+'deg');
    element.style.setProperty('--lift', (Math.abs(offset)*1.4)+'px');
  });
}

function fillFifteenBoard(board,legal=[],number=null,turnId=''){
  const forced=legal.length===1;
  return '<ol class="ff-board" tabindex="0" aria-label="'+t('Number slots')+'">'+board.map((value,index)=>{
    const slot='<small>'+(index+1)+'</small><b>'+(value===null?'·':h(value))+'</b>';
    const playable=legal.includes(index);
    return '<li data-ff-slot="'+index+'">'+(playable?
      '<button type="button" class="ff-slot ff-legal'+(forced?' ff-only':'')+'" data-action="move" data-move="placeNumber" data-value="'+index+
        '" data-turn-id="'+h(turnId)+'" aria-label="'+h(tr('Place {0} in slot {1}',number,index+1))+'">'+slot+'</button>':
      '<span class="ff-slot'+(value===null?'':' ff-filled')+'">'+slot+'</span>')+'</li>';
  }).join('')+'</ol>';
}
const fillPoints=value=>(Math.floor(value*1000+1e-7)/1000).toLocaleString('en-IN',{maximumFractionDigits:3});
function fillFifteenScoring(g){
  const entry=g.history.at(-1);
  if(!entry)return '';
  return '<div class="ff-round-scores">'+entry.scores.map(({spread,free,divisor},i)=>{
    const formula=!entry.winners.length||spread===null?'':divisor===1?g.range+' − '+spread:
      '('+g.range+' − '+spread+') ÷ '+divisor;
    return '<div><span>'+player(i)+'</span><small>'+h(formula||tr('{0} open slots',free))+'</small><strong>+'+fillPoints(entry.delta[i])+' '+t('pts')+'</strong></div>';
  }).join('')+'</div>';
}
function fillFifteenTurn(g){
  const mine=g.turn===room.seat;
  return '<div class="ff-draw"><span class="eyebrow">'+t('Drawn number')+'</span><strong data-fill-draw data-number-card="'+g.number+'">'+h(g.number)+'</strong></div>'+
    '<div class="turn-status '+(mine?'your-turn':'')+'" role="status"><span class="turn-dot"></span><strong>'+
    h(mine?say('Your turn'):tr('{0}’s turn',seatName(g.turn)))+'</strong></div>';
}
function fillFifteenActivity(g){
  const notes=[];
  if(g.repeatedDraw!==null&&g.repeatedDraw!==undefined){
    notes.push(tr('{0} already on your board · forced pass',g.repeatedDraw));
  }
  const repeats=g.repeatPasses??[];
  if(repeats.length)notes.push(tr('Repeat number · {0} must pass',repeats.map(seatName).join(', ')));
  const blocked=g.forced?.filter(seat=>!repeats.includes(seat))??[];
  if(blocked.length)notes.push(tr('Forced pass · {0}',blocked.map(seatName).join(', ')));
  if(g.skippedDraws>0)notes.push(tr(room.size===1?'Skipped draws · {0}':'{0} numbers skipped by everyone',g.skippedDraws));
  const action=g.lastAction;
  if(room.size>1&&g.phase!=='result'&&action&&action.slot===undefined)
    notes.push(action.discarded?tr('Everyone passed on {0}',action.number):tr('{0} passed on {1}',seatName(action.seat),action.number));
  return notes.length?'<p class="ff-activity" role="status">'+notes.map(h).join(' · ')+'</p>':'';
}
function fillFifteenTable(g){
  const ended=g.phase==='result', mine=g.turn===room.seat, legal=g.options.placeNumber??[];
  const title=ended?(g.handWinners.length?roundResult(g):say(g.notice)):
    mine?say(legal.length===1?'Only one slot fits':'Choose a highlighted slot'):say('Numbers rise from left to right');
  const boards=room.seats.map((seat,i)=>{
    if(i===room.seat)return '';
    return '<details class="ff-opponent" id="ff-seat-'+i+'"><summary'+(g.turn===i?' class="ff-current"':'')+'>'+
      '<strong>'+player(i)+botMark(seat)+'</strong><span>'+g.counts[i]+'/15</span><b>'+fillPoints(g.points[i])+' '+t('pts')+'</b></summary>'+
      fillFifteenBoard(g.boards[i])+'</details>';
  }).join('');
  const next=ended?(mayManageRoom()?button(nextGameReady()?'Open next game':newMatchLabel(g),nextGameReady()?'openNext':'start','primary'):
    '<p>'+h(tr('Waiting for {0} to start the next round',room.hostName))+'</p>'):'';
  const skip=mine&&g.options.passNumber?button('Pass number','move','',
    'data-move="passNumber" data-turn-id="'+h(g.turnId)+'"'):'';
  const solo=g.skipsLeft!==null&&!ended?'<span class="ff-skips">'+h(tr('Skips left · {0}',g.skipsLeft))+'</span>':'';
  const own='<section class="ff-own" data-player-index="'+room.seat+'"><header><div><span class="eyebrow">'+t('Your board')+' · '+g.counts[room.seat]+'/15</span>'+
    '<strong>'+h(title)+'</strong></div><div class="ff-own-total">'+fillPoints(g.points[room.seat])+' <small>'+t('pts')+'</small></div></header>'+
    fillFifteenBoard(g.boards[room.seat],legal,g.number,g.turnId)+
    '<div class="actions ff-actions">'+skip+solo+next+'</div><small class="ff-order">'+t('Read each row left to right, then move down.')+'</small></section>';
  const tableKey=room.code+':'+g.key+':'+language;
  mountTable(roomHead()+roomControls()+'<section class="table-stage game-fillFifteen" data-layout="'+h(tableKey)+
    '" data-size="'+room.size+'" aria-label="Game table"><div class="ff-felt"><div class="ff-round"><span class="eyebrow">'+
    t('Round')+' '+(g.history.length+(ended?0:1))+' · 1–'+fillPoints(g.range)+'</span>'+
    (ended?'<h2>'+h(title)+'</h2>'+fillFifteenActivity(g)+fillFifteenScoring(g):fillFifteenTurn(g)+fillFifteenActivity(g))+'</div>'+
    own+(boards?'<div class="ff-opponents">'+boards+'</div>':'')+'</div>'+chatPanel()+
    '<div class="table-motion" aria-hidden="true"></div></section>'+scoreHistory(g)+
    '<details id="game-help" class="panel"><summary>'+ui('How to play')+'</summary>'+ruleSteps(g.key)+'</details>',tableKey);
}

function quizRulesContent(){
  return ruleSteps('fasterFinger')+'<div class="quiz-rule-table"><table><thead><tr><th>Result</th><th>Contestant</th><th>Hint-giver</th></tr></thead><tbody>'+
    '<tr><td>Correct · 1 hint</td><td>+2</td><td>0</td></tr><tr><td>Wrong / timeout · 1 hint</td><td>−1</td><td>+1</td></tr>'+
    '<tr><td>Correct · 2 hints</td><td>+1</td><td>0</td></tr><tr><td>Wrong / timeout · 2 hints</td><td>−1</td><td>+2</td></tr>'+
    '<tr><td>Unanimous pass</td><td>0</td><td>0</td></tr></tbody></table></div>';
}
function quizRulesPanel(open=false){
  return '<details id="game-help" class="panel quiz-rules"'+(open?' open':'')+'><summary>'+ui('How to play')+' · '+ui('Faster Finger First')+'</summary>'+quizRulesContent()+'</details>';
}
function quizMoveButton(label,action,g,variant='',value,pressed=false){
  const attrs='data-quiz-move="'+action+'" data-round-id="'+h(g.roundId)+'" data-stage-id="'+g.stageId+'"'+
    (value===undefined?'':' data-value="'+h(JSON.stringify(value))+'"')+
    (action==='voteHint'||action==='votePass'||action==='clearVote'?' aria-pressed="'+pressed+'"':'');
  return button(label,'quizMove','quiz-button '+variant,attrs);
}
// Seat IDs still identify players and turns; rank is presentation only.
function quizRanks(points){
  let rank=0,previous;
  return points.map((score,seat)=>({score,seat})).sort((a,b)=>b.score-a.score||a.seat-b.seat).map((entry,index)=>{
    if(index===0||entry.score!==previous)rank=index+1;
    previous=entry.score;
    return {...entry,rank};
  });
}
function quizScores(g){
  const goal=g.goal??20;
  return '<section class="quiz-scores" aria-label="Scores"><header><strong>Leaderboard</strong><span>Race to '+goal+'</span></header><ol>'+
    quizRanks(g.points).map(({score,seat:i,rank})=>{
      const seat=room.seats[i],winner=g.matchWinners.includes(i),giver=i===g.giver,answering=g.phase==='answer'&&g.buzzSeat===i;
      const change=g.outcome?.delta?.[i]??0,vote=g.seatVotes?.[i],leading=rank===1&&score>0;
      return '<li class="quiz-score'+(giver?' quiz-giver':'')+(i===room.seat?' quiz-self':'')+(winner?' quiz-winner':'')+'" data-quiz-seat="'+i+'" data-quiz-rank="'+rank+'"><span class="quiz-rank" aria-label="Rank '+rank+'">'+rank+'</span><div class="quiz-score-name"><strong>'+h(seat?.name??seatName(i))+(seat?.bot?' · Bot':'')+(i===room.seat?' · '+t('you'):'')+'</strong><small>'+
        (winner?'Match winner':answering?'Answering':giver?'Hint-giver':seat?.away?'Offline':vote==='hint'?'Wants hint':vote==='pass'?'Voted pass':leading?'Leading':'Contestant')+'</small></div><div class="quiz-number">'+score+(change?' <small class="'+(change>0?'quiz-positive':'quiz-negative')+'">'+signed(change)+'</small>':'')+'</div>'+
        '<progress class="quiz-progress" max="'+goal+'" value="'+Math.max(0,Math.min(goal,score))+'" aria-label="Points toward target"></progress></li>';
    }).join('')+'</ol></section>';
}
function quizPublic(g){
  const giver=room.seat===g.giver,selfBuzz=room.seat===g.buzzSeat;
  const title=g.phase==='hint'?(giver?'Choose your first hint':seatName(g.giver)+' is choosing a hint'):
    g.phase==='extra'?(giver?'Release a second hint':seatName(g.giver)+' is choosing a second hint'):
    g.phase==='answer'?(selfBuzz?'Your turn to answer':seatName(g.buzzSeat)+' won the buzz'):
    g.phase==='result'?g.notice:giver?'The contestants are guessing':'Know the answer? Buzz first.';
  const clock=g.phase==='answer'?'<span class="quiz-clock" data-deadline="'+g.deadline+'">10s</span>':
    g.phase!=='result'&&g.clueAt?'<span class="quiz-clock" data-elapsed="'+g.clueAt+'">0s</span>':'';
  const subtitle=g.phase==='answer'?(selfBuzz?'Type your answer before the timer runs out.':'Only the fastest player may answer.'):
    g.phase==='hint'||g.phase==='extra'?(giver?'Only you can see the answer and unreleased hints.':'The clue will appear here.'):
    g.phase==='buzz'?(giver?'Wait for a buzz or vote.':'Buzz to answer, or vote together.'):'';
  const deck=Array.from({length:2},(_,i)=>{
    const clue=g.clues[i],revealed=clue!==undefined;
    return '<article class="quiz-card-slot'+(revealed?' quiz-card-open':'')+'" data-quiz-card="'+h(g.roundId)+':'+i+'" aria-label="Hint '+(i+1)+(revealed?' revealed':' hidden')+'"><div class="quiz-card-face">'+
      (revealed?'<span class="quiz-card-label">Hint '+(i+1)+'</span><p>'+h(clue)+'</p>':'<span class="quiz-card-label">Hint '+(i+1)+'</span><span class="quiz-card-mark" aria-hidden="true">?</span><span>'+(i===0?'Waiting for release':'Unanimous vote to unlock')+'</span>')+'</div></article>';
  }).join('');
  return '<div class="quiz-public"><header class="quiz-status"><div><span class="quiz-round-label">'+h(g.category)+' · '+h(g.questionBand??'Medium')+' · Rotation '+(g.rotation??1)+' · '+(g.rotationQuestion??1)+'/'+g.n+'</span><strong>'+h(title)+'</strong><small>'+h(subtitle)+'</small></div>'+
    (clock?'<div class="quiz-timer"><small>'+(g.phase==='answer'?'Time left':'Elapsed')+'</small>'+clock+'</div>':'')+'</header>'+
    '<div class="quiz-opening"><small>Opening clue · question '+g.round+'</small><strong>'+h(g.opening)+'</strong></div>'+
    '<div class="quiz-clue-deck'+(giver&&g.phase!=='result'?' quiz-deck-giver':'')+(g.phase==='result'?' quiz-deck-result':'')+'">'+deck+'</div>'+
    '<div class="quiz-result-slot">'+(g.phase==='result'?'<div class="quiz-result"><small>Correct answer</small><strong>'+h(g.outcome?.answer??'')+'</strong>'+
      (g.outcome?.guess?'<span>'+h(seatName(g.outcome.seat))+' answered “'+h(g.outcome.guess)+'”</span>':'')+'</div>':'')+'</div></div>';
}
function showQuizConfig(){
  if(!mayManageRoom()||!room.quizEditable)return;
  const code=room.code,roundId=room.quizRoundId??room.gameState?.roundId;
  const dialog=roomDialog('Quiz settings', '<form id="quiz-config-form" class="quiz-config-form">'+
    quizSetupFields('quiz-config-fields',room.quizSettings??room.gameState,room.quizGoalEditable)+
    '<p>Changes apply to the next question. Your current scores stay unchanged.</p><button class="button primary" type="submit">Save settings</button></form>');
  dialog.addEventListener('change',event=>syncQuizField(event.target));
  dialog.addEventListener('input',event=>{if(event.target.matches('[data-quiz-goal]'))syncQuizField(event.target);});
  dialog.querySelector('form').addEventListener('submit',event=>{
    event.preventDefault();
    const error=dialog.querySelector('.change-error');
    if(room?.code!==code){error.textContent='The table changed. Reopen quiz settings.';return;}
    let settings;try{settings=readQuizFields('quiz-config-fields',dialog,{});}catch(failure){error.textContent=failure.message;return;}
    void operate(async()=>{try{const out=await api('quizSettings',{roundId,settings});quizDraft=out.quizSettings;update(out);dialog.close();}catch(failure){error.textContent=failure.message;}});
  });
  dialog.showModal();
}
function quizTable(g){
  const o=g.options??{},giver=room.seat===g.giver,result=g.phase==='result',second=g.clues.length===2,goal=g.goal??20;
  const vote=(kind,allowed)=>{
    const own=g.myVote===kind, verb=kind==='hint'?'Another hint':'Pass';
    return allowed?quizMoveButton(verb+' · '+g.votes[kind]+'/'+g.votes.total+(own?' (voted)':''),own?'clearVote':kind==='hint'?'voteHint':'votePass',g,own?'quiz-voted':'',undefined,own):'';
  };
  const checkpoint=g.rotationEnded||g.poolExhausted;
  let controls='';
  if(result){
    controls='<div class="quiz-settlement" role="status">'+
      (g.matchWinners.length?'<h2>Winner · '+h(seatName(g.matchWinners[0]))+'</h2>':
        g.exhausted?'<h2>Question pool exhausted</h2>':g.poolExhausted?'<h2>Selected question pool exhausted</h2><p>Choose more genres or a different difficulty to continue without repeating a question.</p>':g.rotationEnded?'<h2>Full rotation complete</h2><p>Everyone has given a hint. The host may change genres, clue difficulty or bot skill.</p>':'')+
      (!g.matchWinners.length&&!g.exhausted?'<p>Next hint-giver: <b>'+h(seatName((g.giver+1)%g.n))+'</b></p>':'')+
      (mayManageRoom()?(room.quizEditable?button('Quiz settings','quizConfig',''):'')+
        button(nextGameReady()?'Open next game':g.matchWinners.length||g.exhausted?'New match':checkpoint?'Start next rotation':'Next question',nextGameReady()?'openNext':'start','gold')+
        (room.mode==='private'?button('Back to lobby','lobby'):''):'')+
      (!g.matchWinners.length&&!g.exhausted&&!nextGameReady()?'<small>'+(checkpoint?'Waiting for the host to continue.':'Next question starts automatically when all human players are connected.')+'</small>':'')+'</div>';
  }else if(giver){
    controls='<section class="quiz-private"><h3>Your private answer: '+h(g.privateAnswer)+'</h3>'+
      (o.release?.length?'<p>Select '+(g.phase==='extra'?'one remaining hint':'the first hint')+' to release.</p>':'<p>Wait while the contestants decide.</p>')+
      '<div class="quiz-private-grid">'+(g.choices??[]).map(choice=>'<div class="quiz-choice'+(choice.released?' released':'')+'"><small>'+(choice.released?'Released':'Private hint '+(choice.index+1))+'</small><p>'+h(choice.text)+'</p>'+
        (o.release?.includes(choice.index)?quizMoveButton('Release hint','release',g,'gold',choice.index):'')+'</div>').join('')+'</div></section>';
  }else if(o.answer){
    controls='<form id="quiz-answer-form" class="quiz-answer" data-round="'+h(g.roundId)+'"><h3>You won the buzz!</h3><label for="quiz-answer">Your answer</label><input id="quiz-answer" name="answer" maxlength="160" required autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="send"><button type="submit" class="button gold">Submit answer</button></form>';
  }else if(o.buzz){
    controls='<div class="quiz-actions">'+quizMoveButton('BUZZ','buzz',g,'quiz-buzz')+'<div class="quiz-votes">'+vote('hint',o.voteHint)+vote('pass',o.votePass)+'</div>'+
      '<small>All contestants must agree. Tap your vote again to withdraw.</small></div>';
  }else controls='<p class="quiz-wait">'+h(g.phase==='answer'?'Only '+seatName(g.buzzSeat)+' can answer.':'Wait for the hint-giver to release a clue.')+'</p>';
  const meta='<div class="quiz-meta"><div><small>Playing as</small><strong>'+(giver?'Hint-giver':'Contestant')+'</strong></div><div><small>First to</small><strong>'+goal+' pts</strong></div><div><small>Hints</small><strong>'+g.clues.length+'/2</strong></div></div>';
  const tableKey=room.code+':'+g.key+':'+language;
  mountTable(roomHead()+roomControls()+'<section class="table-stage game-fasterFinger" data-layout="'+h(tableKey)+'" data-size="'+room.size+'" aria-label="Game table"><div class="quiz-felt" data-quiz-phase="'+h(g.phase)+'" data-quiz-round="'+h(g.roundId)+'"><div class="quiz-main"><div class="quiz-toolbar">'+meta+'<div class="quiz-rules-link">'+button('How to play','quizRules')+'</div></div>'+quizPublic(g)+
    '<div class="quiz-stakes-slot">'+(!result?'<div class="quiz-stakes"><span>Correct +'+(second?1:2)+'</span><span>Wrong −1 · hint-giver +'+(second?2:1)+'</span></div>':'')+'</div>'+
    '<div class="quiz-controls-slot">'+controls+'</div></div>'+quizScores(g)+'</div>'+chatPanel()+'<div class="table-motion" aria-hidden="true"></div></section>'+
    scoreHistory(g)+quizRulesPanel(result&&(g.matchWinners.length>0||g.exhausted)),tableKey);
}

function patchQuizFelt(oldFelt,newFelt){
  const oldMain=oldFelt.querySelector('.quiz-main'),newMain=newFelt.querySelector('.quiz-main');
  const oldScores=oldFelt.querySelector('.quiz-scores'),newScores=newFelt.querySelector('.quiz-scores');
  if(!oldMain||!newMain||!oldScores||!newScores){oldFelt.replaceWith(newFelt);return;}
  const samePhase=oldFelt.dataset.quizPhase===newFelt.dataset.quizPhase&&oldFelt.dataset.quizRound===newFelt.dataset.quizRound;
  const scroll=samePhase?['.quiz-public','.quiz-controls-slot'].map(selector=>[selector,oldMain.querySelector(selector)?.scrollTop??0]):[];
  oldFelt.dataset.quizPhase=newFelt.dataset.quizPhase;oldFelt.dataset.quizRound=newFelt.dataset.quizRound;
  const oldParts=[...oldMain.children],newParts=[...newMain.children];
  if(oldParts.length!==newParts.length){oldFelt.replaceWith(newFelt);return;}
  const patch=(oldPart,newPart)=>{
    if(oldPart.isEqualNode(newPart))return;
    const oldForm=oldPart.querySelector('#quiz-answer-form'),newForm=newPart.querySelector('#quiz-answer-form');
    if(oldForm&&newForm&&oldForm.dataset.round===newForm.dataset.round)return;
    if(oldPart.classList.contains('quiz-status')){
      const oldClock=oldPart.querySelector('.quiz-clock'),newClock=newPart.querySelector('.quiz-clock');
      if(oldClock&&newClock&&oldClock.dataset.deadline===newClock.dataset.deadline&&oldClock.dataset.elapsed===newClock.dataset.elapsed){
        newClock.textContent=oldClock.textContent;newClock.className=oldClock.className;
      }
    }
    if(oldPart.classList.contains('quiz-public')||oldPart.classList.contains('quiz-clue-deck')){
      const a=[...oldPart.children],b=[...newPart.children];
      if(a.length===b.length&&a.every((node,i)=>node.className===b[i].className||node.dataset.quizCard&&b[i].dataset.quizCard)){
        a.forEach((node,i)=>patch(node,b[i]));return;
      }
    }
    if(!oldPart.isEqualNode(newPart))oldPart.replaceWith(newPart);
  };
  oldParts.forEach((part,i)=>patch(part,newParts[i]));
  patchQuizLeaderboard(oldScores,newScores);
  for(const [selector,top] of scroll){const element=oldMain.querySelector(selector);if(element)element.scrollTop=top;}
}

function patchQuizLeaderboard(oldScores,newScores){
  if(oldScores.isEqualNode(newScores))return;
  const list=oldScores.querySelector('ol'),updated=newScores.querySelector('ol');
  const scroll=list?.scrollTop??0,left=list?.scrollLeft??0;
  const oldRows=[...(list?.children??[])],newRows=[...(updated?.children??[])];
  const reordered=oldRows.length===newRows.length&&oldRows.some((row,i)=>row.dataset.quizSeat!==newRows[i].dataset.quizSeat);
  const animate=reordered&&tableMotionEnabled();
  // Animate actual rank changes only, while keeping the list's scroll position.
  const positions=animate?new Map(oldRows.map(row=>[row.dataset.quizSeat,row.getBoundingClientRect().top])):null;
  oldScores.replaceWith(newScores);
  if(updated){updated.scrollTop=scroll;updated.scrollLeft=left;}
  if(positions)for(const row of newRows){
    const previous=positions.get(row.dataset.quizSeat);
    if(previous===undefined)continue;
    const offset=previous-row.getBoundingClientRect().top;
    if(Math.abs(offset)>1)row.animate?.([{transform:'translateY('+offset+'px)'},{transform:'translateY(0)'}],{duration:250,easing:'cubic-bezier(.2,.7,.2,1)'});
  }
}

function table(){
  if(room.gameState.key==='fasterFinger')return quizTable(room.gameState);
  if(room.gameState.key==='fillFifteen')return fillFifteenTable(room.gameState);
  if(room.gameState.key==='mendhi')return mendhiTable(room.gameState);
  const g=room.gameState,o=g.options,mine=g.turn===room.seat,flip=g.key==='sixSafe',poker=g.key==='poker';
  const penalty=penaltyGames.has(g.key);
  const result=g.phase==='result';
  const veranda=verandaPrototype&&g.key==='badaam';
  const scoreUnit=poker?'chips':penalty?'Lost lives':'pts';
  const winners=g.handWinners||[];
  const fastForwarding=room.fastForward==='running';
  const describe=fastForwarding?(_game,translate=say)=>translate(poker?'Fast-forwarding match…':'Fast-forwarding round…'):result?roundResult:turnCue;
  const primaryStatus=describe(g);
  const status=bilingual(primaryStatus,language==='en'?primaryStatus:describe(g,text=>text));
  const score=i=>{
    const value=g.points[teamGame(g.key)?i%2:i];
    if(poker){
      const bb=bigBlinds(value,g.settings.bigBlind)+' BB';
      return stacksInBB?'<b class="score-amount bb-primary">'+bb+'</b><small>'+chipAmount(value)+' '+t('chips')+'</small>':
        '<span class="match-score"><b class="score-amount">'+chipAmount(value)+'</b><span>'+t('chips')+'</span></span><small class="bb-primary">'+bb+'</small>';
    }
    return '<span class="match-score"><b class="score-amount'+(penalty?' penalty-total '+penaltyClass(value,g.points):'')+'">'+
      chipAmount(value)+'</b><span>'+t(scoreUnit)+'</span></span>'+
      (flip&&!result?'<span class="live-score"> +'+g.live[i]+' '+t('this round')+'</span>':'');
  };
  const scoreboard='<div class="score-ribbon" aria-label="Scores">'+room.seats.map((_,i)=>'<div class="ribbon-player '+(i===room.seat?'you':'')+'"><span>'+player(i)+(i===room.seat?' · '+t('you'):'')+'</span><div>'+score(i)+'</div></div>').join('')+'</div>';
  const seatViews=room.seats.map((seat,i)=>{
    const isTurn=g.turn===i&&!result&&g.phase!=='challenge';
    const champion=result&&!matchDraw(g)&&g.matchWinners.includes(i);
    const wonHand=result&&winners.includes(i);
    const tookTrick=!result&&g.lastTrick?.winner===i&&!g.center.length;
    const award=champion?'Won match':wonHand?(poker?'Won pot':flip?'Six unique · +6':'Won hand'):null;
    let detail=seat.bot?'Bot':seat.away?'Bot covering':'Online';
    detail=say(detail);
    if(teamGame(g.key))detail+=' · '+teamName(i%2);
    if(g.quotas)detail=quotaProgress(g,i)+(seat.away?' · '+say('Bot covering'):'');
    if(poker){
      const action=g.actions[i]?.match(/^(Call|Bet|Raise to|All-in)( \d+)?$/);
      detail=g.folded[i]?say(g.stacks[i]?'Folded':'Out'):
        action?say(action[1])+(action[2]||''):say(g.actions[i])||detail;
    }
    if(seat.away&&!g.quotas)detail=say('Bot covering');
    if(g.key==='zhabbu'&&g.exitOrder?.includes(i))detail=tr('Finished {0}',g.exitOrder.indexOf(i)+1);
    if(flip)detail=say(sixStatus(g.states[i]))+
      (seat.away?' · '+say('Bot covering'):'');
    const presence=groupSeatStatus(seat);
    if(presence)detail=say(presence)+(seat.away?' · '+say('Bot covering'):'');
    const effect=flip&&g.powers?.[i]?'<span class="six-effect">'+(g.powers[i]>0?'2×':'½')+'</span>':'';
    const badges=poker?(i===g.dealer?'<span class="dealer-button">D</span>':'')+(i===g.smallSeat?'<span class="blind-tag">SB</span>':'')+(i===g.bigSeat?'<span class="blind-tag">BB</span>':''):'';
    let fan='';
    if(flip&&i!==room.seat)fan='<div class="seat-cards public-line">'+g.lines[i].map(c=>numberCard(c)).join('')+'</div>';
    else if(poker&&i!==room.seat&&g.counts[i])fan='<div class="seat-cards poker-hole-cards" aria-label="'+t(g.revealed[i]?.length?'Cards shown':'Hidden cards')+'">'+
      Array.from({length:g.counts[i]},(_,slot)=>{const face=g.revealed[i]?.[slot];return '<span class="poker-hole-slot'+(face?' poker-hole-revealed':'')+'" data-hole-slot="'+slot+'">'+card(face??null)+'</span>';}).join('')+'</div>';
    else if(!result&&g.key==='gulam'&&o.take?.length&&o.from===i)fan='<div class="seat-draw"><span class="eyebrow">'+t('Draw from')+' '+player(i)+
      '</span><div class="draw-fan">'+o.take.map(index=>card(null,'take',index,tr('Draw covered card {0}',index+1))).join('')+'</div></div>';
    else if(i!==room.seat&&g.counts[i])fan='<div class="seat-cards card-fan" aria-label="'+g.counts[i]+' hidden cards">'+Array.from({length:Math.min(g.counts[i],3)},()=>card(null)).join('')+'<small>×'+g.counts[i]+'</small></div>';
    const pokerResult=poker&&result?pokerAward(g,i):'';
    const placement=i===room.seat?'self':'opponent';
    const progress=flip?'<span class="six-progress" aria-label="'+h(tr('{0} of 6 unique numbers',new Set(g.lines[i]).size))+'">'+
      new Set(g.lines[i]).size+' / 6</span>':'';
    const life=flip&&g.lives?.[i]&&g.states[i]!=='bust'?'<span class="six-life">'+t('Second Life')+'</span>':'';
    const amount=poker&&g.phase!=='result'?g.bets[i]:0;
    const wager=poker?'<span class="seat-bet"'+(amount?' title="Bet this street"':'')+'>'+
      (amount?'<span class="poker-wager-rack">'+chipStack(amount)+'</span><span>'+
      (stacksInBB?bigBlinds(amount,g.settings.bigBlind)+' BB':chipAmount(amount))+'</span>':'')+'</span>':'';
    const position=i===room.seat?'':' data-seat="'+i+'"';
    const lost=result&&g.loser===i&&penalty;
    const awardLabel=award?'<span class="seat-award">'+t(award)+'</span>':lost?'<span class="seat-award">'+t('Lost a life')+'</span>':'';
    const extras=poker&&placement==='opponent'?'<div class="poker-seat-cards">'+fan+'</div><div class="poker-seat-stakes">'+
      (result?awardLabel+pokerResult:wager)+'</div>':life+awardLabel+fan+pokerResult+wager;
    const panel='<div class="table-seat '+placement+' '+(isTurn?'active ':'')+(award||tookTrick?'won-seat ':'')+(champion?'match-winner ':'')+(lost?'lost-seat ':'')+(poker&&g.folded[i]?'folded ':'')+'"'+position+' data-player-index="'+i+'" data-turn-label="'+t('TURN')+'"><div class="seat-name"><span class="avatar" aria-hidden="true">'+h(avatarIcon(seat))+'</span><strong>'+groupSeatName(i)+(i===room.seat?' <small>'+t('you')+'</small>':'')+botMark(seat)+'</strong>'+badges+effect+'</div><div class="seat-score">'+score(i)+progress+'</div><small class="seat-detail">'+h(detail)+'</small>'+extras+'</div>';
    const covered=g.key==='saat'&&i!==room.seat&&!result?tableau(g.covered[i],t('Opponent’s table cards')):'';
    return covered?'<div class="saat-opponent">'+panel+covered+'</div>':panel;
  });
  const opponents=opponentSeats(seatViews,room.seat);
  const center=poker?pokerBoard(g,status):visibleTable(g,status);
  const hand=[...g.hand].sort((a,b)=>sortCards(a,b,g.key==='badaam'));
  const needsPreview=c=>g.key==='zhabbu'&&g.multi&&g.center.length&&
    (o.keep?.includes(c)||o.play?.includes(c)&&!face(c).endsWith(face(g.center[0].card).slice(-1)));
  const clickCard=c=>needsPreview(c)?'previewKeep':o.play?.includes(c)?'play':o.hide?.includes(c)?'hide':o.return?.includes(c)?'return':o.claim||o.discard?.includes(c)?'select':null;
  const guide=mine&&!result&&Boolean(o.play||o.keep||o.discard||o.hide||o.return);
  const cards=flip?'<div class="your-cards number-hand"><span class="eyebrow">'+t('Your round')+' · '+t(sixStatus(g.states[room.seat]))+
    '</span><div class="cards">'+g.lines[room.seat].map(value=>numberCard(value)).join('')+'</div></div>':
    g.key==='rummy'&&!result&&hand.length?rummyHand(g,hand,clickCard,guide):
    !poker&&!result&&hand.length?'<div class="your-cards"><span class="eyebrow">'+ui('Your hand')+' · '+hand.length+
    '</span>'+handSuits(hand,value=>card(value,clickCard(value),null,o.keep?.includes(value)?tr('Keep {0} and give the other cards of this suit',caption(value)):null,guide&&!clickCard(value)),
      'cards',true,clickCard)+
    (g.key==='badaam'&&o.pass?'<div class="pass-cue"><span>'+t('No legal card')+
      (g.passAt?' · '+t('Auto-pass in')+' <span data-deadline="'+g.passAt+'">3s</span>':'')+'</span>'+
      control('Pass turn','pass',undefined,'primary pass-turn')+'</div>':'')+
    (g.key==='badaam'&&g.playAt&&o.play?.length===1?'<div class="pass-cue"><span>'+t('Only legal card · Auto-play in')+
      ' <span data-deadline="'+g.playAt+'">3s</span></span></div>':'')+
    (g.key==='zhabbu'?zhabbuPreview(g,hand):'')+'</div>':'';
  const own=g.key==='saat'&&g.phase!=='result'?tableau(g.covered[room.seat],t('Your table cards'),clickCard,guide):'';
  const packet=g.key==='bhikar'&&g.counts[room.seat]&&g.phase!=='result'?
    pile(card(null,o.flip?'flip':null,null,say('Flip top card')),t('Your packet')+' · '+g.counts[room.seat],g.counts[room.seat]>1):'';
  const manualDeal=poker&&!g.matchWinners.length;
  const next=room.ranked?'':result&&mayManageRoom()?'<div class="actions">'+(nextGameReady()?button('Open next game','openNext','primary'):
    manualDeal&&room.dealAt?'':button(newMatchLabel(g),'start','primary'))+
    (room.mode==='private'?button('Back to lobby','lobby'):'')+
    (manualDeal?button('Reset match chips','resetPoker','quiet'):'')+'</div>':result&&!room.dealAt?
    '<p class="subtle">'+h(tr((flip||g.key==='zhabbu')?'Waiting for {0} to start the next round':'Waiting for {0} to start the next hand',room.hostName))+'</p>':'';
  const trump=g.trump?'<span class="trump-badge">'+t('Hukum')+' '+g.trump+(g.topSeven?' · '+t('Top sevens'):'')+'</span>':'';
  const clock=poker&&g.paused&&g.remainingMs!=null?'<span class="turn-clock frozen">'+Math.ceil(g.remainingMs/1000)+'s</span>':g.deadline&&g.key!=='bluff'?'<span class="turn-clock" data-deadline="'+g.deadline+'"></span>':'';
  const turn='<div role="status" class="turn-status '+(result?'hand-result':mine?'your-turn':'')+'"><span class="turn-dot"></span><strong>'+(poker&&g.paused?t('Game paused')+' · '+status:status)+'</strong><span class="reconnect-label">'+t('Reconnecting…')+'</span>'+trump+clock+'</div>';
  const invalid=g.notice?.match(/^Invalid Show\. Seat (\d+) receives 80 points\.$/);
  const notice=invalid?t('Invalid declaration · 80 lost lives')+' · '+player(Number(invalid[1])-1):
    g.notice?.startsWith('Zhabbu: seat ')?'':t(g.notice);

  const exchange=g.pulled?'<p class="notice">'+t('You pulled')+' '+caption(g.pulled)+'. '+t('Return a different card')+'.</p>':'';

  const declared=g.declared?'<div class="declared-groups">'+g.declared.map(group=>'<div class="cards">'+group.map(c=>card(c)).join('')+'</div>').join('')+'</div>':'';
  const entry=result?g.history.at(-1):null;
  const lastMove=!result&&poker?latestPokerAction(g):'';
  const scoring=entry?scoreBreakdown(g,entry,true):'';
  const changes=entry&&!poker?'<div class="settlement">'+(penalty?'<span class="settlement-label">'+t('Lost lives')+'</span>':'')+
    entry.delta.map((amount,i)=>'<span>'+(teamGame(g.key)?h(teamName(i)):player(i))+
      ' <b class="'+(penalty?penaltyClass(amount,entry.delta):'')+'">'+signed(amount)+'</b></span>').join('')+'</div>':'';
  const showNotice=notice&&(result||g.key==='rummy'||flip);
  const note=showNotice?'<p class="notice">'+notice+'</p>':'';
  const bonus=flip&&entry?.six!=null?'<p class="six-bonus">'+player(entry.six)+' · '+t('+6 for six unique numbers')+'</p>':'';
  const detail=result?tableDetail('Scoring',note+scoring+bonus+changes):veranda?'':
    tableDetail('Last move',lastMove?'<p>'+h(lastMove)+'</p>':'',lastMove);
  const played=trickGames.has(g.key)?lastTrickDetail(g):
    g.key==='badaam'&&result?tableDetail('Suit layout',sequenceBoard(g),'','table-final-layout'):
    g.key==='bhikar'&&g.last?.cards.length?tableDetail('Last flip','<div class="history-cards">'+
      card(g.last.cards[0])+'<p>'+player(g.last.seat)+'</p></div>','', 'table-last-flip'):'';
  const settledChallenge=result&&g.key==='bluff'?challengeReveal(g.challengeResult,true):'';
  const units=poker?button(stacksInBB?'Show chips':'Show BB','pokerUnits','quiet','id="poker-units" aria-pressed="'+stacksInBB+'"'):'';
  const banked=flip&&result&&entry?'<ul class="six-banked" aria-label="'+t('Points banked this round')+'">'+
    entry.delta.map((amount,i)=>'<li'+(amount>0?' class="positive"':'')+'><span>'+player(i)+'</span><b>'+signed(amount)+'</b></li>').join('')+'</ul>':'';
  const rail='<div class="play-rail"><div class="rail-ident">'+seatViews[room.seat]+turn+units+detail+played+(poker?lastPokerHand(g):'')+'</div>'+
    (veranda?verandaTableTools(g):'')+
    (poker?pokerActionSlots(g,next):fastForwardControl(g)+playControls(g)+(result?'':note)+banked+bonus+exchange+settledChallenge+next)+'</div>';
  const feltHand=own+cards+packet+declared;
  const handArea=feltHand?'<div class="felt-hand" aria-label="'+t('Your cards on the table')+'">'+feltHand+'</div>':'';
  const html=roomHead()+(veranda?'':roomControls())+(flip?scoreboard:'')+'<section data-size="'+room.size+'" data-layout="'+h(room.code+':'+g.key+':'+language)+'" class="table-stage game-'+g.key+
    (veranda?' veranda-live':'')+'" aria-label="Game table"><div class="table-arena">'+(veranda?verandaSurface():'')+'<div class="table-center">'+center+'</div>'+opponents+
    (poker?pokerFan(g,hand,room.seat):'')+'</div>'+handArea+rail+chatPanel()+'<div class="table-motion" aria-hidden="true"></div></section>'+pokerSettings()+scoreHistory(g)+
    '<details id="game-help" class="panel"><summary>'+ui('How to play')+'</summary>'+(language==='en'?'<p>'+h(g.help)+'</p>':'')+ruleSteps(g.key)+'</details>';
  mountTable(html,room.code+':'+g.key+':'+language);
}
function placePokerHand(stage,fullscreen){
  const pocket=stage?.querySelector('.poker-player-cards');
  const arena=stage?.querySelector('.table-arena');
  if(!pocket||!arena)return;
  if(fullscreen)arena.after(pocket);
  else arena.append(pocket);
}
// Fullscreen has one exit control above the table. Move the existing, authoritative
// game panels into a reachable companion drawer, rather than hiding them or cloning
// forms. The same markup and delegated handlers continue to serve normal mode.
function prepareFullscreenTable(root){
  const stage=root.querySelector('.table-stage');
  if(!stage||!room?.gameState)return;
  const g=room.gameState;
  const companion=document.createElement('footer');
  companion.className='fullscreen-companion';
  const title=catalog[g.key]?.name??g.key;
  companion.innerHTML='<div class="fullscreen-context"><strong>'+ui(title)+'</strong><span>'+tableTarget(g).replace(/^ · /,'')+'</span></div>'+
    '<details id="fullscreen-game-info" class="fullscreen-game-info"><summary class="button" id="fullscreen-info-toggle"><span>'+ui('Game info')+'</span><span class="fullscreen-info-chevron" aria-hidden="true">⌃</span></summary><div class="fullscreen-info-panel" aria-label="'+t('Game information')+'"><div class="fullscreen-info-heading"><strong>'+ui(title)+'</strong><span>'+t('Scores, rules and table options')+'</span></div></div></details>';
  const panel=companion.querySelector('.fullscreen-info-panel');
  const context=companion.querySelector('.fullscreen-context');
  const ranked=root.querySelector('.ranked-status');
  if(ranked)context.append(ranked);
  // A short, always-visible score reference for tables whose opponents may need
  // their own scroll area on a small device. Full scores remain in the drawer.
  const scores=document.createElement('section');
  scores.className='fullscreen-score-list';
  const team=teamGame(g.key), penalty=penaltyGames.has(g.key), poker=g.key==='poker';
  const unit=poker?t('chips'):penalty?t('Lost lives'):t('pts');
  const totals=g.points.map((value,i)=>({value,name:team?teamName(i):seatName(i),i}));
  const own=totals[team?room.seat%2:room.seat];
  if(own&&!['mendhi','fasterFinger'].includes(g.key)){
    const status=document.createElement('span');
    status.className='fullscreen-live-total';
    status.textContent=t('You')+' '+chipAmount(own.value)+' '+unit;
    context.append(status);
  }
  const settled=g.phase==='result'?g.history.at(-1):null;
  scores.innerHTML='<h3>'+ui('Scores')+'</h3><ul>'+totals.map(({value,name,i})=>'<li><span>'+h(name)+(i===(team?room.seat%2:room.seat)?' · '+t('you'):'')+'</span><b>'+chipAmount(value)+' '+unit+(settled?' · '+signed(settled.delta[i]):'')+'</b></li>').join('')+'</ul>';
  if(poker&&g.phase==='result'){
    const payouts=g.handWinners.map(seat=>{const refund=g.pots.filter(pot=>pot.refund&&pot.winners.includes(seat)).reduce((sum,pot)=>sum+pot.amount,0);return seatName(seat)+' +'+chipAmount(g.payouts[seat]-refund);});
    if(payouts.length){const won=document.createElement('span');won.className='fullscreen-payout';won.textContent=t('Pot awarded')+' · '+payouts.join(' · ');context.append(won);}
  }
  panel.append(scores);
  // Preserve full round/ranked context and score history, along with settings and
  // existing room actions. The single top exit remains in its original location.
  const identity=root.querySelector('.room-identity,.mk-heading');
  if(identity)panel.append(identity);
  const scorecard=stage.querySelector('.mk-scorecard');
  if(scorecard){
    const felt=stage.querySelector('.mk-felt');
    const live=document.createElement('div');
    live.className='mk-live-score';
    felt.before(live);
    live.append(scorecard);
    // Keep the hand and result actions out of the scrolling opponent/board area.
    const bottom=felt.querySelector('.mk-bottom');
    if(bottom)felt.after(bottom);
  }
  const ribbon=root.querySelector('.score-ribbon');
  if(ribbon)panel.append(ribbon);
  for(const selector of ['#mk-last','#mk-menu','#table-tools','.music-dock','.room-actions [data-action="sessionRecap"]']){
    const item=root.querySelector(selector);
    if(item){
      item.querySelectorAll('[data-fullscreen-toggle]').forEach(button=>button.remove());
      panel.append(item);
    }
  }
  // The normal table keeps these panels as siblings. In fullscreen they use the
  // same IDs, forms, links and event delegation; no hidden duplicate controls.
  for(const item of [...root.children]){
    if(item!==stage&&!item.matches('.room-head'))panel.append(item);
  }
  // Keep high-value references above optional preferences.
  for(const id of ['#score-history','#poker-settings','#game-help','#quiz-rules']){const item=panel.querySelector(id);if(item&&item.parentElement===panel)panel.insertBefore(item,panel.querySelector('#table-tools,.music-dock'));}
  root.append(companion);
}
function mountTable(html,layout){
  const current=app.querySelector?.('.table-stage');
  const chat=current?.querySelector('#table-chat');
  const motion=current?.querySelector('.table-motion');
  if((chat||motion)&&current.dataset.layout===layout){
    const template=document.createElement('template');
    template.innerHTML=html;
    const next=template.content.querySelector('.table-stage');
    if(tableFullscreen){placePokerHand(next,true);prepareFullscreenTable(template.content);}
    const scrollPositions=[];
    const scrolling=tableFullscreen?['.table-arena','.felt-hand','.play-rail','.mk-felt','.mk-content > .mk-bottom']:[];
    if(current.classList.contains('game-fillFifteen')){
      if(tableFullscreen)scrolling.push('.ff-felt');
      for(const details of current.querySelectorAll('.ff-opponent[open]')){
        const replacement=next.querySelector('#'+details.id);
        if(replacement)replacement.open=true;
      }
    }
    if(current.classList.contains('game-fasterFinger')&&tableFullscreen)scrolling.push('.quiz-felt');
    if(current.classList.contains('game-gulam'))scrolling.push('.seat-draw .draw-fan');
    if(tableFullscreen&&current.matches('.game-sixSafe,.game-mendhi'))scrolling.push('.opponent-seats');
    if(tableFullscreen&&current.classList.contains('game-poker'))
      scrolling.push('.opponent-seats','.poker-action-slot','.poker-reveal-slot');
    for(const selector of scrolling){
      const element=current.querySelector(selector);
      if(element&&(element.scrollLeft||element.scrollTop)){
        scrollPositions.push([next.querySelector(selector),element.scrollLeft,element.scrollTop]);
      }
    }
    const panels=[...template.content.children];
    const index=panels.indexOf(next);
    const existing=[...app.children], active=existing.indexOf(current);
    replaceTablePanels(existing.slice(0,active),panels.slice(0,index),current);
    replaceTablePanels(existing.slice(active+1),panels.slice(index+1),null);
    const oldParts=[...current.children].filter(child=>child!==chat&&child!==motion&&!child.matches('.match-sparks,.zhabbu-finish-announcements'));
    if(chat)next.querySelector('#table-chat')?.remove();
    if(motion)next.querySelector('.table-motion')?.remove();
    if(current.matches('.game-badaam,.game-fasterFinger')){
      const nextParts=[...next.children];
      if(nextParts.length===oldParts.length&&oldParts.every((part,i)=>part.className===nextParts[i].className)){
        for(const [i,part] of oldParts.entries()){
          const replacement=nextParts[i];
          if(part.isEqualNode(replacement))continue;
          if(part.classList.contains('table-arena')&&current.classList.contains('game-badaam')&&!verandaPrototype){
            patchBadaamArena(part,replacement);
          }else if(current.classList.contains('game-fasterFinger')&&part.classList.contains('quiz-felt')){
            patchQuizFelt(part,replacement);
          }else part.replaceWith(replacement);
        }
      }else{current.prepend(...nextParts);for(const part of oldParts)part.remove();}
    }else if(current.classList.contains('game-poker')){
      const alreadyShown=new Set([...current.querySelectorAll('.poker-hole-revealed')].map(slot=>slot.closest('[data-player-index]').dataset.playerIndex+':'+slot.dataset.holeSlot));
      const nextParts=[...next.children];
      current.prepend(...nextParts);for(const part of oldParts)part.remove();
      if(tableMotionEnabled())for(const slot of current.querySelectorAll('.poker-hole-revealed')){
        const id=slot.closest('[data-player-index]').dataset.playerIndex+':'+slot.dataset.holeSlot;
        if(!alreadyShown.has(id))slot.animate?.([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration:260,easing:'ease-out'});
      }
    }else{current.prepend(...next.children);for(const part of oldParts)part.remove();}
    for(const [element,left,top] of scrollPositions)if(element?.isConnected)element.scrollTo({left,top,behavior:'instant'});
    current.dataset.size=next.dataset.size;
  }else{
    app.innerHTML=html;
    if(tableFullscreen){placePokerHand(app.querySelector?.('.game-poker'),true);prepareFullscreenTable(app);}
  }
  updateClock();
}
function patchBadaamArena(current,next){
  const oldBoard=current.querySelector('.sequence-board'),newBoard=next.querySelector('.sequence-board');
  const oldCenter=current.querySelector('.table-center'),newCenter=next.querySelector('.table-center');
  if(!oldBoard||!newBoard||!oldCenter||!newCenter||oldBoard.parentElement!==oldCenter||newBoard.parentElement!==newCenter){
    current.replaceWith(next);return;
  }
  const oldRows=[...oldBoard.children],newRows=[...newBoard.children];
  if(oldRows.length!==newRows.length||oldRows.some((row,i)=>row.children.length!==newRows[i].children.length)||oldCenter.children.length!==newCenter.children.length||current.children.length!==next.children.length||[...oldCenter.children].indexOf(oldBoard)!==[...newCenter.children].indexOf(newBoard)||[...current.children].indexOf(oldCenter)!==[...next.children].indexOf(newCenter)){current.replaceWith(next);return;}
  for(const [i,row] of oldRows.entries()){
    const oldSlots=[...row.children],newSlots=[...newRows[i].children];
    if(oldSlots.length!==newSlots.length){row.replaceWith(newRows[i]);continue;}
    oldSlots.forEach((slot,j)=>{if(!slot.isEqualNode(newSlots[j]))slot.replaceWith(newSlots[j]);});
  }
  // Carry over other center and arena children without re-creating the sequence grid.
  const sync=(before,after,keep,nextKeep)=>{
    const oldChildren=[...before.children],newChildren=[...after.children];
    if(oldChildren.length!==newChildren.length||oldChildren.indexOf(keep)!==newChildren.indexOf(nextKeep))return false;
    oldChildren.forEach((child,i)=>{if(child!==keep&&!child.isEqualNode(newChildren[i]))child.replaceWith(newChildren[i]);});
    return true;
  };
  if(!sync(oldCenter,newCenter,oldBoard,newBoard)||!sync(current,next,oldCenter,newCenter)){
    current.replaceWith(next);
  }
}
function replaceTablePanels(current,next,before){
  for(const [index,panel] of next.entries()){
    const previous=current[index];
    if(!previous)app.insertBefore(panel,before);
    else {
      const oldInfo=previous.querySelector?.('.fullscreen-info-panel');
      const newInfo=panel.querySelector?.('.fullscreen-info-panel');
      if(oldInfo&&newInfo){
        // Native disclosure state is UI state, not a server change. Carry it
        // across before comparing trees so idle polling does not replace an
        // open drawer (or restart focus/animation) every time.
        const openIds=new Set([...previous.querySelectorAll('details[open][id]')].map(node=>node.id));
        for(const detail of panel.querySelectorAll('details[id]'))if(openIds.has(detail.id))detail.open=true;
      }
      if(previous.isEqualNode(panel))continue;
      const scroll=oldInfo?.scrollTop??0;
      previous.replaceWith(panel);
      if(newInfo&&oldInfo)newInfo.scrollTop=scroll;
    }
  }
  for(const panel of current.slice(next.length))panel.remove();
}
function updateClock(){
  const now=Date.now();
  document.querySelectorAll('[data-preview-until]').forEach(slot=>{
    if(Number(slot.dataset.previewUntil)<=now){
      slot.querySelector('.preview-face')?.remove();
      slot.removeAttribute('data-preview-until');
    }
  });
  document.querySelectorAll('[data-expire]').forEach(el=>{if(Number(el.dataset.expire)<=Date.now())el.remove();});
  document.querySelectorAll('[data-deadline]').forEach(el=>{const seconds=Math.max(0,Math.ceil((Number(el.dataset.deadline)-now)/1000));const value=seconds+'s';if(el.textContent!==value)el.textContent=value;el.classList.toggle('urgent',seconds<=5);});
  document.querySelectorAll('[data-elapsed]').forEach(el=>{const value=Math.max(0,Math.floor((now-Number(el.dataset.elapsed))/1000))+'s';if(el.textContent!==value)el.textContent=value;});
}
setInterval(updateClock,250);
let renderedContext='',renderedDeadline=null,renderedQuizRound='';
function render(){
  if(verandaPrototype)stopVerandaWalk();
  if(changeDialog?.open&&(!room||room.code!==changeDraft.code||!changeDraft.fromLobby&&room.lobby))changeDialog.close();
  if(tableFullscreen&&(!room||room.lobby)){
    setTableFullscreen(false);
    if(nativeTableFullscreen)void document.exitFullscreen().catch(()=>{});
  }
  const context=room?room.code+':'+(room.game||'')+(room.lobby?':lobby':':table'):'home';
  const sameContext=context===renderedContext;
  const wasLoading=Boolean(app.querySelector?.('.club-loading'));
  document.body?.classList?.toggle('club-discovery-page',Boolean(!room&&!groupsView&&(!verandaPrototype||signedPlayer)));
  const opened=[...document.querySelectorAll('details[open][id]')].map(el=>el.id);
  const focused=sameContext?document.activeElement?.id:null;
  const drafts=Object.fromEntries([...document.querySelectorAll('#poker-form input, #bet-amount, #join-code, #chat-input, #quiz-answer')].map(el=>[el.id,el.value]));
  const notice=document.getElementById('site-announcement');
  if(notice)notice.hidden=Boolean(room);
  if(!room) groupsView?renderGroups():verandaPrototype&&!signedPlayer?verandaHome():home();
  else if(room.lobby) verandaPrototype&&room.roomLobby&&(!room.game||room.game==='badaam')?verandaLobby():lobby();
  else table();
  renderGameLinks();
  if(!sameContext)for(const key of Object.keys(drafts))delete drafts[key];
  if(renderedDeadline!==room?.gameState?.deadline)delete drafts['bet-amount'];
  if(renderedQuizRound!==room?.gameState?.roundId)delete drafts['quiz-answer'];
  renderedContext=context;renderedDeadline=room?.gameState?.deadline;renderedQuizRound=room?.gameState?.roundId;
  for(const key of (sameContext?opened:[])){const el=document.getElementById(key);if(el)el.open=true;}
  for(const [key,value] of Object.entries(drafts)){const el=document.getElementById(key);if(el)el.value=value;}
  if(drafts['bet-amount']!==undefined)syncBet(drafts['bet-amount']);
  syncChat();
  if(focused&&document.activeElement?.id!==focused)document.getElementById(focused)?.focus({preventScroll:true});
  if(wasLoading&&!room&&!groupsView&&!verandaPrototype)clubAnimate(app.firstElementChild,[{opacity:.8},{opacity:1}],{duration:170});
}
function winnerTransfers(previous, current){
  if(!previous||!current||previous.key!==current.key)return [];
  const settled=current.phase==='result'&&previous.phase!=='result';
  if(current.key==='poker'){
    if(!settled)return [];
    return current.handWinners.map(seat=>{
      const refund=current.pots.filter(pot=>pot.refund&&pot.winners.includes(seat))
        .reduce((sum,pot)=>sum+pot.amount,0);
      return {seat,kind:'chips',amount:current.payouts[seat]-refund};
    }).filter(transfer=>transfer.amount>0);
  }
  if(current.lastTrick&&current.won.some((count,seat)=>count>(previous.won?.[seat]??0))){
    const tens=current.lastTrick.tens;
    return [{seat:current.lastTrick.winner,kind:tens?.length?'tens':'trick'}];
  }
  if(!settled)return [];
  return current.handWinners.map(seat=>({seat,kind:current.key==='sixSafe'?'numbers':'cards'}));
}

function celebrateMatch(previous,g){
  if(!previous||previous.phase==='result'||g?.phase!=='result'||!g.matchWinners.length||matchDraw(g)||!tableMotionEnabled())return;
  const stage=app.querySelector('.table-stage');
  if(!stage)return;
  const sparks=document.createElement('div');
  sparks.className='match-sparks';
  sparks.setAttribute('aria-hidden','true');
  const symbols=['✧','·','✦','◇'];
  for(let i=0;i<14;i++){
    const spark=document.createElement('i');
    spark.textContent=symbols[i%symbols.length];
    spark.style.setProperty('--x',14+i*5.4+'%');
    spark.style.setProperty('--y',22+(i*31)%43+'%');
    spark.style.setProperty('--delay',i%5*28+'ms');
    spark.style.setProperty('--size',12+i%4*5+'px');
    sparks.append(spark);
  }
  stage.append(sparks);
  setTimeout(()=>sparks.remove(),1050);
}

function update(out,{newSolo=false}={}){
  const priorRoom=room;
  const skipping=priorRoom?.code===out.code&&(out.fastForward==='running'||priorRoom?.fastForward==='running');
  const freshTable=newSolo||Boolean(queue)||Boolean(priorRoom?.code===out.code&&priorRoom.lobby);
  const sceneChanging=verandaPrototype&&out.code&&(!priorRoom||priorRoom.lobby!==out.lobby);
  const beforeScene=sceneChanging?verandaSceneBounds():null;
  const previous = room?.code===out.code ? room?.gameState : null;
  if(out.code){
    const first=room?.code!==out.code;
    if(first){chatSeen=out.chat?.at(-1)?.key??null;chatMuted=false;if(verandaPrototype)resetVerandaPanels();}
    if(!first&&JSON.stringify({...room,chat:undefined})===JSON.stringify({...out,chat:undefined})){
      if(room.chat?.at(-1)?.key!==out.chat?.at(-1)?.key){
        const oldChat=room.chat;
        room.chat=out.chat;syncChat();
        if(verandaPrototype)verandaReactions(oldChat);
      }
      return;
    }
    if(skipping||out.gameState?.phase!==room?.gameState?.phase||out.gameState?.turn!==room?.gameState?.turn){selected=[];zhabbuKeep=null;}
    if(out.gameState?.key==='rummy'){
      const hand=out.gameState.hand;
      if(!previous||previous.key!=='rummy'||out.gameState.phase==='result'){
        rummyGroups=[];groupPicked=[];arranging=false;
      } else {
        rummyGroups=rummyGroups.map(group=>group.filter(value=>hand.includes(value))).filter(group=>group.length);
        groupPicked=groupPicked.filter(value=>hand.includes(value));
      }
    } else {rummyGroups=[];groupPicked=[];arranging=false;}
    const chosenChanged=first||out.game!==room?.game||out.size!==room?.size;
    const oldLobby=room?.roomLobby;
    room=out;queue=null;resume=false;
    sessionStorage.setItem(tableSession,out.code);
    if(chosenChanged){game=out.game||'';size=out.game?out.size:0;quizDraft=out.quizSettings;tablePicks=null;multiZhabbu=null;stackedSuits.clear();}
    if(!first&&out.roomLobby!==oldLobby){tablePicks=null;multiZhabbu=null;}
    if(first)window.scrollTo(0,0);
  }else{
    if(JSON.stringify(queue)===JSON.stringify(out.queued?out:null)&&!room) return;
    room=null;queue=out.queued?out:null;
    if(!groupsView&&musicTrack!=='off')void playTableMusic('off');
    if(verandaPrototype)resetVerandaPanels();
    if(!catalog[game]){game='saat';size=catalog.saat?.sizes[0]||2;}
  }
  const oldCards=!skipping&&previous&&out.gameState&&out.gameState.key!=='fasterFinger'?captureTableMotion():null;
  render();
  if(out.gameState?.key==='mendhi'&&!previous){
    window.scrollTo(0,0);
  }else if(!previous&&out.gameState&&!verandaPrototype){
    document.querySelector('.room-head, .table-stage')?.scrollIntoView({block:'start',behavior:'instant'});
    if(priorRoom?.code===out.code&&priorRoom.roomLobby)document.querySelector('.table-arena')?.classList.add('table-arrival');
  }
  else if(previous&&!out.gameState)window.scrollTo(0,0);
  if(out.roomLobby&&priorRoom?.roomLobby&&priorRoom.code===out.code&&priorRoom.game===out.game){
    for(const el of app.querySelectorAll('.club-seat.occupied')){
      const index=Number(el.dataset.lobbySeat), before=priorRoom.seats[index], after=out.seats[index];
      if(before?.name!==after.name||before?.bot!==after.bot)el.classList.add('seat-arrival');
    }
  }
  if(previous?.phase!=='result'&&out.gameState?.key==='sixSafe'&&out.gameState.phase==='result'){
    app.querySelector('.six-banked')?.classList.add('points-arrival');
  }
  if(verandaPrototype){
    if(beforeScene)verandaTransition(beforeScene);
    if(out.code&&priorRoom?.code===out.code){
      verandaReactions(priorRoom.chat);
    }
  }
  if(!skipping){
    animateTablePresentation(previous,out.gameState);
    if(out.gameState?.key!=='fasterFinger')animateTable(previous,out,oldCards,freshTable);
    showZhabbuFinishes(previous,out.gameState);
    if(soundOn)for(const [kind,time] of tableSoundCues(previous,out.gameState,freshTable,out.seat))playSound(kind,time);
    celebrateMatch(previous,out.gameState);
  }
  const current=out.gameState;
  syncFillFifteenResult(current);
  if(current?.key==='mendhi'&&previous?.tableDeal?.id===current.tableDeal?.id&&previous?.key===current.key){
    if(previous.phase!=='result'&&current.phase==='result'){
      const entry=current.history.at(-1);
      if(entry?.award)toast(say(entry.award==='bavani'?'Bavani!':'Kot!')+' '+tr('Congratulations, {0}!',teamName(entry.winners[0]%2)),true);
    }
  }
  if(out.group&&priorRoom?.code===out.code){
    const seen=new Set(priorRoom.presence?.map(event=>event.id));
    const notices=out.presence?.filter(event=>!seen.has(event.id));
    if(notices?.length)toast(notices.map(({name,kind})=>tr(kind==='left'?'{0} left the table':'{0} went offline',name)).join(' · '));
  }
}
async function signGuest(){
  if(!name.trim()){
    document.querySelector('#nickname')?.focus();throw Error('Enter a nickname first.');
  }
  const guest=await api('guest',{name,avatar:Object.hasOwn(characters,preferredAvatar)?preferredAvatar:''});
  id=guest.id;name=guest.name;
  localStorage.setItem('patteId',id);localStorage.setItem('patteName',name);
}
async function operate(fn,source,entryAction){
  if(locked) return;
  locked=true;version++;
  let finish=()=>{};
  try{
    if(source)try{finish=room?.lobby&&['start','settings','addBot','removeBot','swap','openNext'].includes(entryAction)?(globalThis.PatteCraft?.pending(source)??(()=>{})):beginClubPending(source,entryAction);}catch{/* decorative feedback only */}
    await fn();
  }catch(error){toast(error.message);}
  finally{locked=false;try{finish();}catch{/* never leave a request locked */}}
}
function roomDialog(title,html){
  const dialog=document.createElement('dialog');
  dialog.className='change-game-dialog room-dialog';
  dialog.setAttribute('aria-label',say(title));
  dialog.innerHTML='<header class="change-game-head"><h2>'+ui(title)+'</h2>'+
    '<button type="button" class="button" data-close aria-label="'+t('Close')+'">×</button></header>'+
    '<div class="change-game-body">'+html+'<p class="change-error" role="alert"></p></div>';
  dialog.querySelector('[data-close]').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  document.body.append(dialog);
  return dialog;
}
let fillResultDialog,shownFillRound;
function syncFillFifteenResult(g){
  if(g?.key!=='fillFifteen'||g.phase!=='result'){
    if(fillResultDialog?.open)fillResultDialog.close();
    return;
  }
  if(shownFillRound===g.roundId||document.querySelector('dialog[open]'))return;
  shownFillRound=g.roundId;
  const summary='<p>'+h(roundResult(g))+'</p>'+fillFifteenActivity(g)+fillFifteenScoring(g);
  const queued=nextGameReady();
  const controls=mayManageRoom()?'<button type="button" class="button primary" data-fill-next>'+
    ui(queued?'Open next game':newMatchLabel(g))+'</button>':
    '<p>'+h(tr('Waiting for {0} to start the next round',room.hostName))+'</p>';
  const dialog=roomDialog(g.matchWinners.length?'Match complete':'Round complete',summary+controls);
  fillResultDialog=dialog;
  dialog.classList?.add('ff-result-dialog');
  dialog.querySelector('[data-fill-next]')?.addEventListener('click',event=>{
    if(room?.gameState?.roundId!==g.roundId||locked)return;
    const start=event.currentTarget;
    start.disabled=true;
    void operate(async()=>{
      try{
        const out=await api(queued?'openNext':'start',{roundId:g.roundId});
        dialog.close();
        update(out);
      }catch(error){
        dialog.querySelector('.change-error').textContent=say(error.message);
        start.disabled=false;
      }
    });
  });
  dialog.showModal();
}
function showAvatarPicker(){
  const code=room?.code;
  const picked=room?room.roster?.find(member=>member.you)?.avatar:preferredAvatar;
  const options=[['',['Initial','☺']],...Object.entries(characters)];
  const dialog=roomDialog('Choose avatar','<div class="avatar-options">'+options.map(([key,[label,icon]])=>
    '<button type="button" class="button avatar-choice" data-character="'+key+'" aria-pressed="'+(key===(picked??''))+'">'+
    '<span aria-hidden="true">'+icon+'</span>'+ui(label)+'</button>').join('')+'</div>');
  dialog.addEventListener('click',async event=>{
    const choice=event.target.closest('[data-character]');
    if(!choice||locked||room?.code!==code)return;
    const avatar=choice.dataset.character;
    locked=true;version++;
    try{
      if(code)update(await api('changeAvatar',{avatar}));
      preferredAvatar=avatar;localStorage.patteAvatar=avatar;
      dialog.close();
      if(!code)render();
    }catch(error){dialog.querySelector('.change-error').textContent=say(error.message);}
    finally{locked=false;}
  });
  dialog.showModal();
}
function showTeamNames(){
  if(!room?.editableTeams?.length)return;
  const {code,game,editableTeams}=room;
  const dialog=roomDialog('Team names',editableTeams.map(team=>
    '<form data-team-edit="'+team+'"><label class="field">'+h(say('Team')+' '+(team+1))+
    '<input name="teamName" maxlength="24" placeholder="'+h(say('Team')+' '+(team+1))+'" value="'+
    h(room.teamNames?.[team]??'')+'"></label><button class="button">'+ui('Save name')+'</button></form>').join(''));
  dialog.addEventListener('submit',async event=>{
    event.preventDefault();
    if(locked)return;
    if(room?.code!==code||room.game!==game){dialog.close();return;}
    const form=event.target, input=form.elements.teamName;
    const team=Number(form.dataset.teamEdit);
    const message=dialog.querySelector('.change-error');
    locked=true;version++;
    try{
      update(await api('renameTeam',{game,team,name:input.value}));
      input.value=room.teamNames[team];
      message.textContent=say('Team name saved.');
    }catch(error){message.textContent=say(error.message);}
    finally{locked=false;}
  });
  dialog.showModal();
}
async function joinPrivate(code,watch=false,onJoin){
  function joined(out){
    update(out);
    onJoin?.();
  }
  try{joined(await api('join',{code,watch}));}
  catch(error){
    if(error.status!==401||error.message!=='Enter this room’s password.')throw error;
    const dialog=roomDialog('Password required','<form data-room-form="join"><label class="field">'+ui('Room password')+
      '<input name="password" type="password" minlength="4" maxlength="64" autocomplete="off" required autofocus></label>'+
      '<button class="button primary">'+ui('Join room')+'</button></form>');
    dialog.addEventListener('submit',event=>{
      event.preventDefault();
      const submit=event.target.querySelector('button');
      if(submit.disabled)return;
      submit.disabled=true;
      const password=event.target.elements.password.value;
      void api('join',{code,password,watch}).then(out=>{
        dialog.close();joined(out);
      }).catch(error=>{
        dialog.querySelector('.change-error').textContent=say(error.message);
        event.target.elements.password.focus();event.target.elements.password.select();
      }).finally(()=>{submit.disabled=false;});
    });
    dialog.showModal();
  }
}
function roomSettingsContent(){
  const owner=room.isOwner?'<section><h3>'+ui('Room password')+'</h3><p>'+
    ui(room.passwordRequired?'Password required':'Anyone with the room code can join.')+'</p>'+
    '<form data-room-form="roomPassword"><label class="field">'+ui('New room password')+
    '<input name="password" type="password" minlength="4" maxlength="64" autocomplete="new-password" required></label>'+
    '<div class="actions"><button class="button primary">'+ui('Save password')+'</button>'+
    (room.passwordRequired?'<button type="button" class="button" data-room-command="removePassword">'+ui('Remove password')+'</button>':'')+
    '</div></form></section><section><h3>'+ui('Co-host')+'</h3><form data-room-form="coHost">'+
    '<label class="field">'+ui('Co-host')+'<select name="player"><option value="">'+t('None')+'</option>'+
    room.roster.filter(member=>!member.you).map(member=>'<option value="'+h(member.pick)+'"'+
      (member.coHost?' selected':'')+'>'+h(member.name)+'</option>').join('')+'</select></label>'+
    '<button class="button">'+ui('Save co-host')+'</button></form></section>':'';
  const waiting=room.roster.filter(member=>!member.seated);
  const humans=room.roster.filter(member=>member.seated).length;
  const roomSizes=(catalog[room.game]?.sizes??[]).filter(count=>count>=humans+1);
  const plan=room.nextSeats;
  const size=plan?.size??roomSizes.find(count=>count>=room.size)??roomSizes[0];
  const seating=room.game?'<section><h3>'+ui('Add players to this game')+'</h3>'+(
    !waiting.length?'<p>'+ui('Players waiting to join this game will appear here.')+'</p>':
    !roomSizes.length?'<p>'+ui('This game has no more seats for players.')+'</p>':
    '<form data-room-form="addPlayers"><fieldset class="lineup-picker"><legend>'+ui('Waiting players')+'</legend>'+
    '<div class="lineup-options">'+waiting.map(member=>'<label><input type="checkbox" name="players" value="'+h(member.pick)+'"'+
      (plan?.players.includes(member.pick)?' checked':'')+'>'+h(member.name)+'</label>').join('')+'</div></fieldset>'+
    '<label class="field">'+ui('Seats')+'<select name="size">'+roomSizes.map(count=>'<option'+(size===count?' selected':'')+'>'+count+'</option>').join('')+'</select></label>'+
    (room.roomLobby&&!room.seatingLocked?'<button class="button primary">'+ui('Add selected players')+'</button>':
      '<p>'+ui('Keep the current match, or start a new match with the extra players after this hand.')+'</p>'+
      '<div class="actions"><button class="button primary" value="next">'+ui('Queue for next match')+'</button>'+
      '<button class="button" value="afterHand">'+ui('New match after this hand')+'</button></div>')+
    '</form>')+(plan?'<button type="button" class="button" data-room-command="cancelSeats">'+ui('Cancel queued seats')+'</button>':'')+'</section>':'';
  return owner+seating;
}
function showRoomSettings(){
  if(!mayManageRoom()||room.mode!=='private')return;
  const code=room.code;
  const dialog=roomDialog('Room settings',roomSettingsContent());
  const refresh=()=>{dialog.querySelector('.change-game-body').innerHTML=roomSettingsContent()+'<p class="change-error" role="alert"></p>';};
  const saveSettings=async(action,fields)=>{
    if(locked||room?.code!==code)return;
    locked=true;version++;
    const message=dialog.querySelector('.change-error');
    message.textContent='';
    try{
      update(await api(action,fields));
      refresh();
      dialog.querySelector('.change-error').textContent=say('Room settings saved.');
    }catch(error){message.textContent=say(error.message);}
    finally{locked=false;}
  };
  dialog.addEventListener('submit',event=>{
    event.preventDefault();
    const form=event.target, action=form.dataset.roomForm, fields=new FormData(form);
    if(action==='roomPassword')void saveSettings(action,{password:fields.get('password')});
    if(action==='coHost')void saveSettings(action,{player:fields.get('player')||null});
    if(action==='addPlayers'){
      const afterHand=event.submitter?.value==='afterHand';
      if(afterHand&&!confirm(say('Start a new match after this hand? The match scores will reset.')))return;
      void saveSettings(action,{size:Number(fields.get('size')),players:fields.getAll('players'),afterHand});
    }
  });
  dialog.addEventListener('click',event=>{
    const action=event.target.closest('[data-room-command]')?.dataset.roomCommand;
    if(action==='removePassword')void saveSettings('roomPassword',{password:''});
    if(action==='cancelSeats')void saveSettings(action,{});
  });
  dialog.showModal();
}
function chooseLobbyGame(key){
  game=key;
  size=game?(catalog[game].sizes.find(n=>n>=selectedPlayers().length)??catalog[game].sizes.at(-1)):0;
  render();
}
let changeDialog,changeDraft;
const changeButton=(label,action,style='')=>'<button type="button" class="button '+style+
  '" data-change="'+action+'">'+ui(label)+'</button>';
function renderChangeGame(focus='switch-game'){
  const {games,key,size,players,multi,review}=changeDraft;
  const queued=room.mode==='private'&&(room.group?room.matchInProgress:room.handInProgress);
  const title='<header class="change-game-head"><h2 id="change-title">'+ui('Change game')+'</h2>'+
    '<button type="button" class="button" data-change="cancel" aria-label="'+t('Close')+'">×</button></header>';
  const options=(entries,selected)=>entries.map(([value,label])=>'<option value="'+h(value)+'"'+
    (value===selected?' selected':'')+'>'+h(label)+'</option>').join('');
  if(review){
    const warning=room.group&&room.matchInProgress?'Switch now? The unfinished match will be discarded.':
      room.handInProgress?'End this hand? It won’t count toward the match.':
      room.mode==='solo'?'Start the selected game at this table?':'Open the selected game lobby for this room?';
    changeDialog.innerHTML=title+'<div class="change-game-body"><strong>'+t(catalog[key].name)+'</strong><p>'+t(warning)+'</p>'+
      '<p class="change-error" role="alert"></p><div class="actions">'+changeButton('Back','back')+
      changeButton('Confirm switch','confirm','primary')+'</div></div>';
    changeDialog.querySelector('[data-change="confirm"]').focus({preventScroll:true});
    return;
  }
  const privateRoom=room.mode==='private';
  const lineup=privateRoom?'<fieldset class="lineup-picker"><legend>'+ui('Who’s playing?')+'</legend><p>'+t('Unselected players stay in the room as guests.')+'</p><div class="lineup-options">'+
    room.roster.map(member=>'<label><input type="checkbox" name="switch-player" value="'+h(member.pick)+'"'+
      (players.includes(member.pick)?' checked':'')+'>'+h(member.name)+'</label>').join('')+'</div></fieldset>':'';
  changeDialog.innerHTML=title+'<div class="change-game-body"><div class="actions switch-fields">'+
    '<label class="field">'+ui('Game')+'<select id="switch-game">'+options(games.map(k=>[k,say(catalog[k].name)]),key)+'</select></label>'+
    '<label class="field">'+ui('Seats')+'<select id="switch-size">'+options(catalog[key].sizes.map(n=>[n,n]),size)+'</select></label>'+
    (key==='zhabbu'?zhabbuVariant('switch-variant',multi):'')+
    (!room.group&&key==='fillFifteen'?fillFifteenField('switch-fill-range',changeDraft.rules.range):!room.group&&key==='fasterFinger'?quizSetupFields('switch-quiz-category',changeDraft.rules):'')+
    '</div>'+(room.group&&Object.keys(catalog[key].fields).length?
      '<fieldset class="group-rule-fields"><legend>'+ui('Game rules')+'</legend>'+groupRuleInputs(key,changeDraft.rules)+'</fieldset>':'')+
    lineup+(queued&&!room.group?'<p>'+t('Keep playing and queue the next game, or switch now.')+'</p>':'')+
    '<p class="change-error" role="alert"></p><div class="actions">'+
    (queued?changeButton(room.group?'Switch after this match':'Queue for after this hand','queue','primary'):'')+
    changeButton(room.group&&queued?'Switch now':room.handInProgress?'End hand and switch':'Continue','review',queued?'':'primary')+'</div></div>';
  if(changeDialog.open)changeDialog.querySelector('#'+focus)?.focus({preventScroll:true});
}
function showChangeGame(){
  if(room.mode==='public'){showSessionRecap(true);return;}
  if(!mayManageRoom()){toast('Only the host can change the game.');return;}
  const games=Object.keys(catalog).filter(key=>(room.group||key!==room.game)&&catalog[key].available!==false);
  if(!games.length){toast('No other games are available.');return;}
  const key=room.group&&games.includes(room.game)?room.game:games[0],sizes=catalog[key].sizes;
  const seats=sizes.find(n=>n>=room.size)??sizes.at(-1);
  const lineup=room.roster.filter(member=>member.seated&&!member.you);
  changeDraft={code:room.code,games,key,size:seats,multi:key===room.game&&room.multi,review:false,fromLobby:room.lobby,
    rules:{...room.rules?.[key]},
    players:[...room.roster.filter(member=>member.you),...lineup].slice(0,seats).map(member=>member.pick)};
  if(!changeDialog){
    changeDialog=document.createElement('dialog');
    changeDialog.className='change-game-dialog';
    changeDialog.setAttribute('aria-labelledby','change-title');
    changeDialog.addEventListener('change',event=>{
      const el=event.target, draft=changeDraft;
      if(el.id==='switch-game'){
        draft.key=el.value;
        draft.rules={...room.rules?.[el.value]};
        draft.multi=el.value===room.game&&room.multi;
        const sizes=catalog[el.value].sizes;
        draft.size=sizes.find(n=>n>=draft.size)??sizes.at(-1);
        renderChangeGame();
      }else if(el.id==='switch-size')draft.size=Number(el.value);
      else if(el.id==='switch-variant')draft.multi=el.value==='multi';
      else if(syncQuizField(el)){try{Object.assign(draft.rules,readQuizFields(room.group?'group-quiz-settings':'switch-quiz-category',changeDialog,{}));}catch{}}
      else if(el.name?.startsWith('rule-'))draft.rules[el.name.slice(5)]=el.type==='checkbox'?el.checked:el.tagName==='SELECT'?Number(el.value):el.valueAsNumber;
      else if(el.name==='switch-player'){
        draft.players=[...changeDialog.querySelectorAll('input[name="switch-player"]:checked')].map(input=>input.value);
      }
    });
    changeDialog.addEventListener('input',event=>{if(event.target.matches('[data-quiz-goal]'))syncQuizField(event.target);});
    changeDialog.addEventListener('click',event=>{
      const action=event.target.closest('[data-change]')?.dataset.change;
      if(action)handleChangeGame(action);
    });
    changeDialog.addEventListener('close',()=>{
      document.querySelector('#table-tools > summary, #mk-menu > summary')?.focus({preventScroll:true});
    });
    document.body.append(changeDialog);
  }
  renderChangeGame();
  changeDialog.showModal();
  changeDialog.querySelector('#switch-game').focus({preventScroll:true});
}
function handleChangeGame(action){
  if(action==='cancel'){changeDialog.close();return;}
  if(locked)return;
  const draft=changeDraft;
  const error=changeDialog.querySelector('.change-error');
  if(action==='back'){draft.review=false;renderChangeGame();return;}
  if([...changeDialog.querySelectorAll('input[name^="rule-"]')].some(input=>!input.reportValidity()))return;
  if(draft.key==='fillFifteen'&&!room.group&&action==='review'){
    const input=changeDialog.querySelector('#switch-fill-range');
    if(!input.reportValidity())return;
    draft.rules.range=input.valueAsNumber;
  }
  if(draft.key==='fasterFinger'&&!draft.review){try{Object.assign(draft.rules,readQuizFields(room.group?'group-quiz-settings':'switch-quiz-category',changeDialog,{}));}catch(failure){error.textContent=failure.message;return;}}
  if(!draft.players.length||draft.players.length>draft.size){error.textContent=say('Choose one or more people for the available seats.');return;}
  if(action==='review'){
    draft.review=true;
    draft.expectedDeal=room.gameState?.tableDeal?.id;
    renderChangeGame();
    return;
  }
  void operate(async()=>{
    try{
      const out=await api(action==='queue'?'queueGame':'switchGame',{
        game:draft.key,size:draft.size,players:draft.players,multi:draft.multi,expectedDeal:draft.expectedDeal,
        ...(room.group?{rules:draft.rules}:draft.key==='fasterFinger'?{...draft.rules}:draft.key==='fillFifteen'?{range:draft.rules.range}:{})
      });
      changeDialog.close();
      update(out);
      if(action==='queue')toast('Next game queued.');
    }catch(failure){error.textContent=say(failure.message);}
  });
}
app.addEventListener('keydown',event=>{
  if(event.key!=='Escape')return;
  if(verandaPrototype&&event.target.closest('#scene-practice:not([hidden]), #scene-picker:not([hidden])')){
    handleVerandaAction(event.target.closest('#scene-practice')?'verandaPracticeClose':'verandaDeckClose');
    return;
  }
  const details=event.target.closest('#room-invite[open], #veranda-deck[open], #mk-last[open], #mk-menu[open], #table-tools[open]');
  if(!details)return;
  event.preventDefault();
  details.open=false;
  details.querySelector('summary').focus();
});
app.addEventListener('change',event=>{
  const el=event.target;
  if(syncQuizField(el))return;
  if(groupsView&&groupChange(el))return;
  if(el.id==='table-music'&&(el.value==='off'||Object.hasOwn(tableTunes,el.value))){
    if(el.value!=='off')musicMuted=false;
    void playTableMusic(el.value);render();return;
  }
  if(el.id==='table-language'&&languagePicker){
    languagePicker.value=el.value;
    languagePicker.dispatchEvent(new Event('change'));
    return;
  }
  const levelFields='#quick-bot-level, #solo-bot-level, #add-bot-level';
  if(el.matches(levelFields)){
    preferredBotLevel=el.value;
    for(const field of app.querySelectorAll(levelFields))field.value=preferredBotLevel;
  }
  if(el.dataset.botLevelSeat!==undefined){
    void operate(async()=>{
      try{update(await api('botDifficulty',{index:Number(el.dataset.botLevelSeat),difficulty:el.value}));}
      catch(error){render();throw error;}
    });
    return;
  }
  if(el.id==='solo-choice'&&catalog[el.value]){
    soloChoice=el.value;
    const seats=document.getElementById('solo-size');
    if(seats)seats.replaceChildren(...catalog[soloChoice].sizes.map(count=>new Option(count,count)));
    document.getElementById('quick-zhabbu-variant').hidden=soloChoice!=='zhabbu';
    const rangeField=document.getElementById('quick-fill-range-field');
    if(rangeField)rangeField.hidden=soloChoice!=='fillFifteen';
    const quizField=document.getElementById('quick-quiz-category-field'),levelField=document.getElementById('quick-bot-level-field');
    if(quizField)quizField.hidden=soloChoice!=='fasterFinger';if(levelField)levelField.hidden=soloChoice==='fasterFinger';
    quickSoloSeats=Number(seats?.value);
  }
  if(el.id==='solo-size')quickSoloSeats=Number(el.value);
  if(el.id==='solo-choice'||el.id==='solo-size'){
    const chosen=document.getElementById('solo-choice')?.value;
    const play=document.getElementById('quick-solo-button');
    if(play)play.innerHTML=ui(chosen==='fillFifteen'?fillBotLabel(quickSoloSeats):'Play with bots');
    const count=document.getElementById('quick-fill-bot-count');
    if(count&&chosen==='fillFifteen')count.textContent=fillBotSeats(quickSoloSeats);
  }
  if(el.id==='ranked-choice'){
    try{localStorage.setItem('patte-ranked-game',el.value);}catch{}
    const link=document.getElementById('lobby-ranked');
    if(publicName&&link)link.href='/ranked?game='+encodeURIComponent(el.value)+'&play=1';
  }
  if(el.id==='size'){size=Number(el.value);if(room||game==='fillFifteen')render();}
  if(el.id==='zhabbu-variant'||el.id==='quick-zhabbu-choice'){
    multiZhabbu=el.value==='multi';
    for(const field of app.querySelectorAll('#zhabbu-variant, #quick-zhabbu-choice'))field.value=el.value;
  }
  if(el.id==='auto-fill'){
    void operate(async()=>{
      try{update(await api('autoFill',{enabled:el.checked}));}
      catch(error){render();throw error;}
    });
  }
  if(el.name==='lineup'){
    const picks=[...app.querySelectorAll('input[name="lineup"]:checked')].map(input=>input.value);
    if(picks.length>size){el.checked=false;toast('Increase the seat count or unselect another player.');return;}
    tablePicks=picks;
    render();
  }
  if(el.id==='allow-bots') allowBots=el.checked;
  if(el.id==='claim-rank') claimRank=Number(el.value);
  if(el.id==='lobby-game')chooseLobbyGame(el.value);
});
app.addEventListener('input',event=>{
  const el=event.target;
  if(el.matches('[data-quiz-goal]')){syncQuizField(el);return;}
  if(el.id==='table-music-volume'){
    musicVolume=Number(el.value)/100;
    if(musicGain)musicGain.gain.value=musicMuted?0:musicVolume;
  }
  if(el.id==='nickname')name=el.value;
  if(el.dataset.fillRange!==undefined)fillFifteenRangeDraft=el.value;
  if(el.id==='bet-slider'||el.id==='bet-amount')syncBet(el.value,el.id==='bet-slider');
});
app.addEventListener('submit',event=>{
  event.preventDefault();
  if(groupsView&&event.target.dataset.groupForm){
    void groupOperate(async()=>{
      const out=await handleGroupForm(event.target);
      if(out.rejoinCode)showGroupCode(out.rejoinCode);
    },null,event.submitter);
    return;
  }
  if(event.target.id==='chat-form'){void sendChat();return;}
  if(event.target.id==='quiz-answer-form'){
    const value=document.getElementById('quiz-answer')?.value;
    if(value?.trim())void operate(async()=>update(await api('move',{move:'answer',value,roundId:room.gameState.roundId,stageId:room.gameState.stageId})));
    return;
  }
  operate(async()=>{
    if(event.target.id==='poker-form'){
      const settings=Object.fromEntries([...event.target.querySelectorAll('[data-poker]')].map(input=>[input.dataset.poker,Number(input.value)]));
      update(await api('pokerSettings',{settings}));toast('Settings saved. Blinds and timer apply next hand; starting chips apply next match.');
    }else if(event.target.id==='join-form'){
      const code=document.querySelector('#join-code').value.trim().toUpperCase();
      await signGuest();await joinPrivate(code);
    }
  },event.target.id==='join-form'?event.submitter??event.target.querySelector('button[type="submit"],button'):null,'join');
});
async function sendChat(reaction){
  if(chatSending||!room)return;
  const code=room.code,input=document.getElementById('chat-input');
  const text=reaction??input?.value.trim();
  if(!text)return;
  chatSending=true;
  const send=document.getElementById('chat-send');
  if(send)send.disabled=true;
  try{
    await api('chat',{text,...(verandaPrototype&&reaction?{reaction:true}:{})});
    const current=document.getElementById('chat-input');
    if(room?.code===code&&current?.value.trim()===text)current.value='';
  }catch(error){toast(error.message);}
  finally{
    chatSending=false;
    const send=document.getElementById('chat-send');
    if(send)send.disabled=false;
  }
}
app.addEventListener('click',event=>{
  const el=event.target.closest('[data-action]');
  if(!el||el.disabled)return;
  const action=el.dataset.action;
  if(groupsView&&handleGroupAction(action,el))return;
  if(action==='quizConfig'){showQuizConfig();return;}
  if(action==='quizRules'){roomDialog('Faster Finger First · How to play',quizRulesContent()).showModal();return;}
  if(action==='chatClose'){
    document.getElementById('table-chat').open=false;
    document.getElementById('chat-toggle').focus();
    return;
  }
  if(action==='chatReaction'){void sendChat(el.dataset.text);return;}
  if(action==='chatMute'){
    chatMuted=!chatMuted;
    el.innerHTML=ui(chatMuted?'Unmute chat':'Mute chat');
    syncChat();return;
  }
  if(action==='fullscreen'){
    const menu=el.closest('details');
    if(menu)menu.open=false;
    toggleTableFullscreen();return;
  }
  if(action==='changeGame'){showChangeGame();return;}
  if(action==='roomSettings'){showRoomSettings();return;}
  if(action==='avatar'){showAvatarPicker();return;}
  if(action==='teamNames'){showTeamNames();return;}
  if(locked){
    if(el.matches('.playing-card'))toast(say('Sending your previous move…'));
    return;
  }
  if(action==='tableMotion'){toggleTableMotion();render();return;}
  if(action==='musicMute'){
    musicMuted=!musicMuted;
    if(musicGain)musicGain.gain.value=musicMuted?0:musicVolume;
    render();return;
  }
  if(action==='turnChime'){
    turnChime=!turnChime;localStorage.patteTurnChime=String(turnChime);
    if(turnChime)playSound('turn');
    render();return;
  }
  if(action==='suitStacks'){
    suitStacksOn=!suitStacksOn;localStorage.patteSuitStacks=String(suitStacksOn);
    render();return;
  }
  if(action==='stackSuit'){
    const suit=el.dataset.suit;
    if(stackedSuits.has(suit))stackedSuits.delete(suit);
    else stackedSuits.add(suit);
    render();return;
  }
  if(action==='leave'||action==='sessionRecap'){showSessionRecap(action==='leave');return;}
  if(verandaPrototype&&handleVerandaAction(el.dataset.move==='verandaPracticeMove'?'verandaPracticeMove':action,el))return;
  if(action==='deck'){
    fourColorDeck=!fourColorDeck;
    localStorage.patteDeck=fourColorDeck?'four':'classic';
    applyDeckPreference();
    return;
  }
  if(action==='pokerSuggest'){syncBet(el.dataset.amount,true);document.getElementById('bet-slider').value=el.dataset.amount;return;}
  if(action==='pokerUnits'){stacksInBB=!stacksInBB;localStorage.pattePokerUnits=stacksInBB?'bb':'chips';render();return;}
  if(action==='sound'){
    soundOn=!soundOn;
    localStorage.patteSound=String(soundOn);
    if(audioBus)audioBus.gain.value=soundOn ? .72 : 0;
    if(soundOn){unlockTableAudio();playSound('card');}
    render();return;
  }
  if(action==='catalogSeats'&&!room){
    catalogSeats=Number(el.dataset.count);
    if(catalogSeats){
      if(!catalog[game].sizes.includes(catalogSeats))game=matchingGames(catalogSeats)[0][0];
      size=catalogSeats;
    }
    render();
    document.getElementById('filter-'+catalogSeats)?.focus({preventScroll:true});
    return;
  }
  if(action==='game'){
    const deck=document.getElementById('veranda-deck');
    if(deck)deck.open=false;
    game=el.dataset.game;
    const sizes=catalog[game].sizes;
    if(!sizes.includes(catalogSeats))catalogSeats=0;
    size=catalogSeats||(game==='fillFifteen'?1:sizes.includes(4)?4:sizes[0]);
    render();
    const selection=document.querySelector('#selection');
    selection.focus({preventScroll:true});
    selection.scrollIntoView({block:'nearest'});return;
  }
  if(action==='focusLobbyGame'){
    const cards=document.getElementById('lobby-game-cards');
    if(cards){cards.open=true;cards.querySelector('summary').focus();}
    return;
  }
  if(action==='chooseLobbyGame'){chooseLobbyGame(el.dataset.game);return;}
  if(action==='previewKeep'||action==='cancelKeep'){
    zhabbuKeep=action==='previewKeep'?JSON.parse(el.dataset.value):null;
    render();return;
  }
  if(action==='arrange'){
    arranging=!arranging;groupPicked=[];selected=[];render();return;
  }
  if(action==='arrangeCard'){
    const value=JSON.parse(el.dataset.value);
    groupPicked=groupPicked.includes(value)?groupPicked.filter(card=>card!==value):[...groupPicked,value];
    render();return;
  }
  if(action==='groupCards'){
    const picked=new Set(groupPicked);
    rummyGroups=rummyGroups.map(group=>group.filter(value=>!picked.has(value))).filter(group=>group.length);
    rummyGroups.push(groupPicked);groupPicked=[];render();return;
  }
  if(action==='ungroup'){
    rummyGroups.splice(Number(el.dataset.index),1);groupPicked=[];render();return;
  }
  if(action==='select'){
    const value=JSON.parse(el.dataset.value), multiple=Boolean(room.gameState.options.claim);
    selected=selected.includes(value)?selected.filter(c=>c!==value):multiple?[...selected,value].slice(-4):[value];
    render();return;
  }
  operate(async()=>{
    if(action==='quizMove'){
      const value=el.dataset.value===undefined?undefined:JSON.parse(el.dataset.value);
      update(await api('move',{move:el.dataset.quizMove,value,roundId:el.dataset.roundId,stageId:Number(el.dataset.stageId)}));return;
    }
    if(action==='createQuiz'){
      await signGuest();update(await api('create',{game:'fasterFinger',size,...quizSettings('fasterFinger','quiz-category')}));return;
    }
    if(action==='copy'||action==='copyCode'){
      const url=new URL(verandaPrototype?'/veranda':'/',location.origin);
      url.searchParams.set('room',room.code);
      const copyCode=action==='copyCode';
      const value=copyCode?room.code:url.href;
      try{await navigator.clipboard.writeText(value);toast(copyCode?'Room code copied.':'Invite link copied.');}
      catch{prompt(say(copyCode?'Copy room code':'Copy this invite link'),value);}
      return;
    }
    if(action==='report'){
      const reason=prompt('What happened at this table?');
      if(reason?.trim()){await api('report',{reason});toast('Report sent.');}
      return;
    }
    if(action==='resetPoker'&&!confirm('Start a new poker match? This resets every player’s chips and the poker scorecard.'))return;
    let out;
    if(action==='quickSolo'){
      const selectedGame=document.getElementById('solo-choice').value;
      const seats=Number(document.getElementById('solo-size').value);
      const multi=selectedGame==='zhabbu'&&document.getElementById('quick-zhabbu-choice').value==='multi';
      const settings={...fillFifteenSettings(selectedGame,'quick-fill-range'),...quizSettings(selectedGame,'quick-quiz-category')};
      await signGuest();out=await api('solo',{game:selectedGame,size:seats,difficulty:preferredBotLevel,multi,...settings});
    }else if(['solo','create','queue','invite'].includes(action)){
      await signGuest();
      if(action==='invite'){await joinPrivate(invite);return;}
      out=action==='create'?await api('create'):await api(action,{game,size,allowBots,difficulty:preferredBotLevel,multi:multiZhabbu===true,...fillFifteenSettings(game,'fill-range'),...quizSettings(game,'quiz-category')});
    }else if(action==='start'&&room.gameState?.key==='fasterFinger'){
      out=await api('start',{roundId:room.gameState.roundId});
    }else if(action==='addBot'){
      out=await api('addBot',{difficulty:preferredBotLevel});
    }else if(action==='resume'){
      out=await api('get',{code:sessionStorage.getItem(tableSession)});
    }else if(action==='start'&&room.gameState?.recapUntil>Date.now()){
      toast('The last hand is still on the table. Try again in a moment.');
      return;
    }else if(action==='move'){
      const value=el.dataset.value===undefined?undefined:JSON.parse(el.dataset.value);
      if(el.dataset.move==='show'&&!confirm(say('Declare this hand? An invalid declaration costs 80 lost lives.'))) return;
      const isCard=el.classList.contains('playing-card');
      if(isCard)el.classList.add('sending-card');
      const verandaPlay=verandaPrototype&&room.game==='badaam'&&el.dataset.move==='play';
      if(verandaPlay)verandaPending(el,value);
      try{
        out=await api('move',{move:el.dataset.move,value,
          ...(room.game==='badaam'?{turnId:room.gameState?.turnId}:room.game==='fillFifteen'?{turnId:el.dataset.turnId}:room.game==='poker'?{dealId:room.gameState.dealId}:{})});selected=[];zhabbuKeep=null;
        if(verandaPlay){update(out);return;}
      }finally{
        if(isCard)el.classList.remove('sending-card');
        if(verandaPlay)verandaPending(null);
      }
    }else if(['settings','queueGame','switchGame'].includes(action)){
      if(action==='switchGame'&&!confirm(say('End this hand? It won’t count toward the match.')))return;
      out=await api(action,{game,size,players:selectedPlayers(),multi:multiZhabbu??room.multi,...fillFifteenSettings(game,'fill-range'),...quizSettings(game,'quiz-category')});
      if(action!=='queueGame')tablePicks=null;
    }else if(action==='pokerPause'){
      out=await api('pokerPause',{paused:!room.gameState.paused});
    }else if(action==='pokerAuto'){
      out=await api('pokerAuto',{paused:!room.pokerPaused});
    }else if(action==='fastForward'){
      out=await api('fastForward',{enabled:el.dataset.enabled==='true',deal:el.dataset.deal});
    }else if(action==='pokerShow'){
      const cardIndex=el.dataset.choice;
      const choice=cardIndex==='0'||cardIndex==='1'?Number(cardIndex):cardIndex;
      out=await api('pokerShow',{choice,dealId:el.dataset.deal});
      toast(choice==='muck'?'Cards kept private':'Cards shown');
    }else if(action==='pokerBet'){
      out=await api('move',{move:'bet',dealId:room.gameState.dealId,value:Number(document.querySelector('#bet-amount').value)});
    }else if(action==='claim'){
      out=await api('move',{move:'claim',value:{rank:Number(document.querySelector('#claim-rank').value),cards:selected}});selected=[];
    }else{
      const index=Number(el.dataset.index);
      out=await api(action,{game,size,index,other:index+1});
    }
    update(out,{newSolo:action==='solo'});
  },(!room&&['create','createQuiz','solo','quickSolo','queue','invite','resume'].includes(action)||room?.lobby&&['start','settings','addBot','removeBot','swap','openNext'].includes(action))?el:null,action);
});
let checking=false;
setInterval(async()=>{
  if(cardPress!==null&&Date.now()-cardPressAt>2000)cardPress=null;
  if(locked||checking||cardPress!==null||(!room&&!queue)||(!id&&!room?.ranked&&!room?.group)) return;
  checking=true;
  const revision=version;
  try{
    const out=await api(room?'get':'status');
    app.classList.remove('connection-lost');
    if(revision===version&&!locked&&cardPress===null)update(out);
  }catch(error){
    if(revision===version&&!locked){
      if(room?.group&&(error.status===403||error.status===404)){returnToGroup();return;}
      if(room?.ranked&&(error.status===401||error.status===404)){location.replace('/ranked?resume=1');return;}
      if(error.message==='Table not found.'){toast(error.message);update({});}
      else app.classList.add('connection-lost');
    }
  }finally{checking=false;}
},420);
async function boot(){
  try{
    const [definitions, groups, avatars]=await Promise.all([request('/api/catalog','get'),import('/rummy-group.mjs'),import('/characters.mjs')]);
    catalog=definitions;
    characters=avatars.characters;
    if(signedPlayer){
      const last=localStorage.getItem('patte-ranked-game');
      if(Object.hasOwn(catalog,last)&&catalog[last].available!==false){game=last;size=catalog[last].sizes[0];}
    }
    classifyRummyGroup=groups.classifyRummyGroup;
    if(groupsView){await bootGroups();return;}
    if(rankedCode&&/^[0-9A-F]{8}$/.test(rankedCode)){
      try{update(await api('get',{code:rankedCode}));}
      catch{location.replace('/ranked?resume=1');return;}
    }else if(id&&!browseAnchor()&&location.hash!=='#rules'){
      const last=invite||sessionStorage.getItem(tableSession);
      if(last) try{update(await api('get',{code:last}));}catch{resume=false;}
    }
    render();
    openRuleAnchor();
    void fetch('/api/stats').then(response=>response.json()).then(data=>{
      if(Number.isSafeInteger(data?.hits)&&Number.isSafeInteger(data?.games)){totals=data;showTotals();}
    }).catch(()=>{});
  }catch(error){
    if(app.querySelector?.('.club-loading'))app.innerHTML='<p class="club-load-error" role="alert">'+ui('Could not load Patte.')+' <a href="">'+ui('Try again')+'</a></p>';
    toast(error.message);
  }
}
if(typeof initClubExperience==='function')initClubExperience();
boot();
