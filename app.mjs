import {makeStats} from './stats.mjs';
import http from 'node:http';
import {pokerConfig,pokerShow,canShowPoker,shownPokerCards} from './poker.mjs';
import {randomUUID,randomBytes,randomInt,timingSafeEqual,createHash} from 'node:crypto';
import {readFileSync,writeFileSync,renameSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {catalog,defaults,isTeam,newGame,gameView,botMove,move,tick} from './games.mjs';
import {settlePokerSession} from './poker-session.mjs';

const root=fileURLToPath(new URL('./',import.meta.url));
const assets=new Map([
  ['/','site.html','text/html; charset=utf-8'],['/style.css','style.css','text/css; charset=utf-8'],
  ['/table-session.js','table-session.js','text/javascript; charset=utf-8'],
  ['/table-session.css','table-session.css','text/css; charset=utf-8'],
  ['/table-motion.css','table-motion.css','text/css; charset=utf-8'],
  ['/table-motion.js','table-motion.js','text/javascript; charset=utf-8'],
  ['/mendhi.css','mendhi.css','text/css; charset=utf-8'],
  ['/mendhi-courts.webp','mendhi-courts.webp','image/webp'],
  ['/locales.js','locales.js','text/javascript; charset=utf-8'],
  ['/client.js','client.js','text/javascript; charset=utf-8'],
  ['/veranda','veranda.html','text/html; charset=utf-8'],
  ['/veranda-scene.js','veranda-scene.js','text/javascript; charset=utf-8'],
  ['/veranda-scene.css','veranda-scene.css','text/css; charset=utf-8'],
  ['/veranda-world.mjs','veranda-world.mjs','text/javascript; charset=utf-8'],
  ['/monsoon-room-v2.11.0.webp','monsoon-room-v2.11.0.webp','image/webp'],
  ['/monsoon-room-small-v2.11.0.webp','monsoon-room-small-v2.11.0.webp','image/webp'],
  ['/veranda-v2.10.0.webp','veranda-v2.10.0.webp','image/webp'],
  ['/veranda-small-v2.10.0.webp','veranda-small-v2.10.0.webp','image/webp'],
  ['/rummy-group.mjs','rummy-group.mjs','text/javascript; charset=utf-8']
].map(([route,file,type])=>[route,{data:readFileSync(join(root,file)),type}]));
const dataDir=process.env.PATTE_DATA||join(root,'.patte-data');
mkdirSync(dataDir,{recursive:true,mode:0o700});
const dataFile=join(dataDir,'state.json');
let saved={};
try {saved=JSON.parse(readFileSync(dataFile,'utf8'));}
catch(error){if(error.code!=='ENOENT') throw error;}
const rooms=new Map(saved.rooms||[]), guests=new Map(saved.guests||[]);
const ruleHistory=saved.ruleHistory||{};
const availability=saved.availability||{};
const reports=saved.reports||[];
const queues=new Map(), admins=new Map(), attempts=new Map();
const adminPassword=process.env.PATTE_ADMIN_PASSWORD;
const stats=makeStats({url:process.env.UPSTASH_REDIS_REST_URL,token:process.env.UPSTASH_REDIS_REST_TOKEN});
const completed=game=>game.phase==='result'&&game.matchWinners.length>0;
function finishSessionMatch(room,game){
  stats.game();
  const session=room.session??={games:{},players:{}};
  const title=session.games[game.key]??={matches:0,draws:0};
  title.matches++;
  const sides=new Set(game.matchWinners.map(seat=>isTeam(game.key)?seat%2:seat));
  const draw=sides.size>1;
  if(draw)title.draws++;
  room.seats.forEach((seat,index)=>{
    const key=sessionPlayer(seat);
    const person=session.players[key]??={name:seatName(seat,index),bot:Boolean(seat.bot),games:{}};
    const record=person.games[game.key]??={played:0,wins:0};
    record.played++;
    if(!draw&&game.matchWinners.includes(index))record.wins++;
  });
}
function sessionView(room,member){
  const session=room.session;
  if(!session)return {matches:0,draws:0,games:[],players:[]};
  const games=Object.entries(session.games).map(([key,record])=>({key,...record}));
  const playerKey=sessionPlayer(member);
  const players=Object.entries(session.players).map(([key,person])=>{
    const total=Object.values(person.games);
    return {...person,you:key===playerKey,wins:total.reduce((sum,record)=>sum+record.wins,0),
      played:total.reduce((sum,record)=>sum+record.played,0)};
  }).sort((a,b)=>b.wins-a.wins||b.played-a.played||a.name.localeCompare(b.name));
  return {matches:games.reduce((sum,game)=>sum+game.matches,0),draws:games.reduce((sum,game)=>sum+game.draws,0),games,players,
    ...(session.poker?{pokerHands:session.poker.hands}:{})};
}
function pokerSession(room,legacy=false){
  const session=room.session??={games:{},players:{}};
  return session.poker??={hands:0,showdowns:0,legacy,players:{}};
}
function recordPokerHand(room,game){
  settlePokerSession(pokerSession(room),game,room.seats.map((seat,i)=>({
    key:sessionPlayer(seat),name:seatName(seat,i),bot:Boolean(seat.bot)
  })));
}
function pokerSessionView(room,member){
  const report=room.session?.poker;
  if(!report)return null;
  const own=sessionPlayer(member);
  const players=Object.entries(report.players).map(([key,player])=>({...player,you:key===own}));
  players.sort((a,b)=>b.net-a.net||b.counts.hands-a.counts.hands||a.name.localeCompare(b.name));
  return {...report,players};
}
function trackResult(room,game,action){
  const before=game.phase;
  const result=action();
  if(before!=='result'&&game.phase==='result'){
    if(game.key==='poker')recordPokerHand(room,game);
    if(completed(game))finishSessionMatch(room,game);
  }
  return result;
}
const cardActions=new Set(['play','hide','return','keep','draw','discard','show','claim','challenge','flip','take','hit']);
function applyMove(room,game,seat,action,value) {
  trackResult(room,game,()=>move(game,seat,action,value));
  if(cardActions.has(action))game.cardSerial=(game.cardSerial??0)+1;
  return game.key === 'bhikar' ? 470 : 650;
}

const awayAfter=20000;
function save(){
  writeFileSync(dataFile+'.tmp',JSON.stringify({rooms:[...rooms],guests:[...guests],ruleHistory,availability,reports}),{mode:0o600});
  renameSync(dataFile+'.tmp',dataFile);
}
const fail=(message,status=400)=>{throw Object.assign(Error(message),{status});};
const rulesFor=game=>({...defaults(game),...ruleHistory[game]?.at(-1)?.rules});
const access=game=>availability[game]||{enabled:true,public:true};
const seatName=(seat,i=0)=>seat?.name||'Seat '+(i+1);
const botNames=['Aloo','Bunty','Chikki','Doodle','Elaichi','Fizz','Gappu','Halwa','Imli','Jaadu','Kaju','Ladoo','Momo','Nimbu','Oreo','Piku','Quack','Rascal','Samosa','Toffee','Ullu','Vada','Waffle','Xylo','Yoyo','Zuzu'];
function addBot(room,automatic=false){
  room.botStart??=randomInt(botNames.length-7);
  room.botCount??=room.seats.filter(seat=>seat.bot).length;
  const number=++room.botCount;
  const name=botNames[(room.botStart+number-1)%botNames.length];
  room.seats.push({bot:true,name,botNumber:number,automatic,pick:randomUUID()});
}
function fillBots(room){
  while(room.seats.length<room.size)addBot(room,true);
}
const openSeating=room=>room.lobby&&!room.seatingLocked;
const autoFill=room=>room.autoFill!==false;
const person=(id,name)=>({id,name,seen:Date.now(),pick:randomUUID()});
const names=room=>room.seats.map(seatName);
const current=room=>room.matches[room.game];
const pokerDealDelay=5000;
function syncDeal(room,g=current(room),now=Date.now()){
  const ready=room.game==='poker'&&!room.lobby&&g?.phase==='result'&&!completed(g)&&
    !room.pokerPaused&&!room.nextGame&&access('poker').enabled&&people(room).some(p=>!actingBot(p,now));
  return room.dealAt=ready?(room.dealAt??now+pokerDealDelay):null;
}
function checkGame(game,size){
  if(!Object.hasOwn(catalog,game)||!catalog[game].sizes.includes(size)) fail('Choose a game and a valid table size.');
  if(!access(game).enabled) fail('This game is temporarily paused.',503);
}
function makeRoom(game,size,seats,mode){
  let code;
  do{code=randomBytes(4).toString('hex').toUpperCase();}while(rooms.has(code));
  const room={code,game,size,seats,mode,matches:{},waiting:[],owner:seats[0]?.id,lobby:true,updated:Date.now(),nextBot:0};
  rooms.set(code,room);
  return room;
}
function actingBot(seat,now=Date.now()){
  return seat.bot||now-(seat.seen||0)>=awayAfter;
}
const people=room=>[...room.seats.filter(p=>!p.bot&&!p.left),...(room.waiting||[])];
const selectionId=p=>p.pick??=randomUUID();
const sessionPlayer=seat=>seat.bot?'bot:'+selectionId(seat):'player:'+seat.id;
const lineup=room=>room.seats.map(selectionId).join(',');
function hostPerson(room){
  const humans=people(room);
  return humans.find(p=>p.id===room.owner&&!actingBot(p))||
    humans.find(p=>!actingBot(p))||humans.find(p=>p.id===room.owner)||humans[0];
}
function previousPokerReveal(room,hand,now){
  const previous=room.previousRound;
  return hand?.key==='poker'&&hand.phase==='play'&&previous?.key==='poker'&&room.pokerShowUntil>now?previous:null;
}
function roomGameState(room,hand,seat,now){
  const state={...gameView(hand,seat),cardSerial:hand.cardSerial??0};
  const previous=previousPokerReveal(room,hand,now);
  if(!previous)return state;
  state.previousRevealed=shownPokerCards(previous,now);
  if(canShowPoker(previous,seat)){
    state.previousReveal={dealId:previous.dealId,hand:previous.hands[seat],until:room.pokerShowUntil};
  }
  return state;
}
function view(room,id){
  const seat=room.seats.findIndex(s=>s.id===id&&!s.left);
  const member=room.seats[seat]||room.waiting?.find(p=>p.id===id);
  if(!member) fail('Join the table first.',403);
  const now=Date.now();
  member.seen=now;
  room.updated=now;
  room.owner??=people(room)[0]?.id;
  const owner=hostPerson(room), hand=current(room);
  syncDeal(room,hand);
  const lobby=room.lobby||seat<0;
  return {code:room.code,game:room.game,size:room.size,mode:room.mode,lobby,roomLobby:room.lobby,handFinished:hand?.phase==='result',seat,
    isHost:member===owner,hostName:owner?.name,adminSeat:room.seats.indexOf(owner),
    pokerSettings:{...rulesFor('poker'),...room.pokerSettings},dealAt:room.dealAt,pokerPaused:Boolean(room.pokerPaused),
    autoFill:autoFill(room),seatingLocked:Boolean(room.seatingLocked),multi:Boolean(room.multi),
    nextGame:room.nextGame&&{game:room.nextGame.game,size:room.nextGame.size},
    handInProgress:!room.lobby&&hand?.phase!=='result',seats:room.seats.map((p,i)=>({name:seatName(p,i),bot:Boolean(p.bot),botNumber:p.botNumber??(p.bot?room.seats.slice(0,i+1).filter(s=>s.bot).length:undefined),
      away:!p.bot&&actingBot(p)})),
    roster:people(room).map(p=>({pick:selectionId(p),name:p.name,you:p===member,host:p===owner,
      seated:room.seats.includes(p),away:actingBot(p)})),
    gameState:lobby?null:roomGameState(room,hand,seat,now),
    chat:(room.chat||[]).map(({sender,text,key,reaction,seat})=>({sender,text,key,...(reaction?{reaction,seat}:{})})),
    sessionScore:sessionView(room,member),
    scorecards:Object.fromEntries(Object.entries(room.matches).map(([key,g])=>[key,g.points]))};
}
for(const room of rooms.values()){
  const hand=current(room);
  if(hand)hand.lineup??=lineup(room);
  if(hand?.key==='poker')hand.dealId??=randomUUID();
  if(!room.session?.poker&&(room.matches.poker||room.session?.games.poker))pokerSession(room,true);
}
function tableSelection(room,body){
  const {game,size}=body;
  checkGame(game,size);
  const roster=people(room);
  const picks=body.players??roster.slice(0,size).map(selectionId);
  if(!Array.isArray(picks)||!picks.length||picks.length>size||new Set(picks).size!==picks.length||
    !picks.every(pick=>roster.some(p=>selectionId(p)===pick))) fail('Choose one or more people for the available seats.');
  const bots=room.seats.filter(p=>p.bot).slice(0,size-picks.length).map(selectionId);
  return {game,size,players:picks,bots,multi:game==='zhabbu'&&body.multi===true};
}
function seatWaiting(room,replaceBots=false){
  while(room.waiting?.length){
    if(room.seats.length<room.size)room.seats.push(room.waiting.shift());
    else {
      const bot=replaceBots?room.seats.findLastIndex(p=>p.bot):-1;
      if(bot<0)break;
      room.seats[bot]=room.waiting.shift();
    }
  }
  if(autoFill(room)&&room.game)fillBots(room);
}
function applySelection(room,selection){
  const roster=people(room), previous=[...room.seats,...(room.waiting||[])];
  const players=roster.filter(p=>selection.players.includes(selectionId(p)));
  const bots=room.seats.filter(p=>p.bot&&selection.bots.includes(selectionId(p)));
  room.seats=previous.filter(p=>players.includes(p)||bots.includes(p));
  room.waiting=roster.filter(p=>!players.includes(p));
  room.game=selection.game;room.size=selection.size;room.multi=selection.multi;
  room.nextGame=null;room.lobby=true;room.seatingLocked=false;
  if(autoFill(room))fillBots(room);
}
function start(room){
  if(!room.game) fail('Choose a game before starting.');
  if(room.seats.length!==room.size) fail('Fill the empty seats with friends or bots first.');
  const last=current(room), seated=lineup(room);
  if(!room.lobby&&last&&last.phase!=='result') fail('A hand is already in progress.');
  if(room.mode==='private'&&!room.seats.some(p=>!p.bot&&!p.left)) fail('Choose at least one person to play.');
  const sameSeats=last?.lineup===undefined?last?.n===room.size:last.lineup===seated;
  const sameVariant=room.game!=='zhabbu'||Boolean(last?.config?.multi)===Boolean(room.multi);
  const updatedRules=room.game!=='mendhi'||Boolean(last?.maxTricks);
  const previous=last?.phase==='result'&&sameSeats&&sameVariant&&updatedRules?last:undefined;
  const config=previous&&!previous.matchWinners.length?{...defaults(room.game),...previous.config}:rulesFor(room.game);
  room.previousRound=previous&&!previous.matchWinners.length?previous:null;
  room.pokerShowUntil=room.game==='poker'&&room.previousRound?Date.now()+8000:null;
  room.matches[room.game]=newGame(room.game,room.size,room.game==='poker'?{...config,...room.pokerSettings}:
    room.game==='zhabbu'?{...config,multi:Boolean(room.multi)}:config,previous);
  current(room).lineup=seated;
  if(room.game==='poker'){
    pokerSession(room);
    if(current(room).phase==='result')recordPokerHand(room,current(room));
  }
  if(completed(current(room)))finishSessionMatch(room,current(room));
  room.lobby=false;room.dealAt=null;room.nextBot=Date.now()+650;room.checkedClaim=null;
}
function matchQueue(id){
  const entry=queues.get(id);
  if(!entry){
    const room=[...rooms.values()].find(r=>r.mode==='public'&&r.seats.some(p=>p.id===id)&&Date.now()-r.updated<90000);
    return room?view(room,id):{};
  }
  const now=Date.now();
  entry.seen=now;
  const group=[...queues.entries()].filter(([,q])=>q.game===entry.game&&q.size===entry.size&&now-q.seen<15000).slice(0,entry.size);
  const fill=group.length<entry.size&&group.every(([,q])=>q.allowBots&&now-q.since>=20000);
  if(group.length===entry.size||fill){
    const seats=group.map(([guest])=>person(guest,guests.get(guest).name));
    const room=makeRoom(entry.game,entry.size,seats,'public');
    fillBots(room);
    group.forEach(([guest])=>queues.delete(guest));
    start(room);save();
    return view(room,id);
  }
  return {queued:true,count:group.length,size:entry.size,allowBots:entry.allowBots};
}
function gameAPI(body){
  const {id,action,game,size,code}=body;
  if(action==='guest'){
    const name=typeof body.name==='string'?body.name.trim().slice(0,24):'';
    if(!name) fail('Enter a nickname.');
    const key=guests.has(id)?id:randomUUID();
    guests.set(key,{name,seen:Date.now()});save();
    return {id:key,name};
  }
  const guest=guests.get(id);
  if(!guest) fail('Enter your nickname first.',401);
  guest.seen=Date.now();
  if(action==='queue'){
    checkGame(game,size);
    if(!access(game).public) fail('Public matching for this game is paused.',503);
    queues.set(id,{game,size,allowBots:body.allowBots===true,since:Date.now(),seen:Date.now()});
    return matchQueue(id);
  }
  if(action==='status') return matchQueue(id);
  if(action==='cancel'){queues.delete(id);return {};}
  if(action==='create'||action==='solo'){
    const pending=action==='create'&&game==null&&size==null;
    if(!pending) checkGame(game,size);
    queues.delete(id);
    const room=makeRoom(pending?null:game,pending?8:size,[person(id,guest.name)],action==='solo'?'solo':'private');
    if(!pending)fillBots(room);
    if(action==='solo')start(room);
    save();return view(room,id);
  }
  const room=rooms.get(code);
  if(!room) fail('Table not found.',404);
  const seat=room.seats.findIndex(p=>p.id===id);
  let member=room.seats[seat]||room.waiting?.find(p=>p.id===id);
  if(action==='join'){
    if(!member||member.left){
      if(room.mode!=='private'&&!member)fail('This table is private to its players.');
      queues.delete(id);
      if(member)delete member.left;
      else {
        member=person(id,guest.name);
        const bot=openSeating(room)?room.seats.findLastIndex(p=>p.bot):-1;
        if(openSeating(room)&&room.seats.length<room.size)room.seats.push(member);
        else if(bot>=0)room.seats[bot]=member;
        else (room.waiting??=[]).push(member);
      }
      save();
    }
    return view(room,id);
  }
  if(!member||member.left) fail('Join the table first.',403);
  if(action==='get') return view(room,id);
  if(action==='pokerSession') return {poker:pokerSessionView(room,member)};
  if(action==='chat'){
    const message=typeof body.text==='string'?body.text.trim():'';
    if(room.mode!=='private'&&(room.mode!=='public'||!['Nice hand','One sec','Well played'].includes(message)))
      fail('Only quick reactions are available at public tables.',403);
    if(!message||message.length>240)fail('Enter a message of up to 240 characters.');
    const now=Date.now();
    if(now-(member.lastChat||0)<1000)fail('Wait a second before sending another message.',429);
    member.lastChat=now;
    const entry={key:randomUUID(),sender:seatName(member,seat),text:message};
    if(room.mode==='private'&&room.game==='badaam'&&seat>=0&&body.reaction===true&&['Nice hand','Well played'].includes(message)){
      entry.reaction=true;entry.seat=seat;
    }
    (room.chat??=[]).push(entry);
    if(room.chat.length>30)room.chat.shift();
    return {message:entry};
  }
  if(action==='report'){
    const reason=typeof body.reason==='string'?body.reason.trim().slice(0,350):'';
    if(!reason) fail('Enter a short description.');
    if(reports.some(report=>report.by===id&&Date.now()-report.at<30000)) fail('Wait before sending another report.',429);
    reports.push({key:randomUUID(),code,by:id,reason,at:Date.now()});
    if(reports.length>100) reports.shift();
    save();return {ok:true};
  }
  member.seen=Date.now();
  room.updated=Date.now();
  if(action==='leave'){
    if(room.mode==='solo') rooms.delete(code);
    else if(seat<0) room.waiting=room.waiting.filter(p=>p!==member);
    else if(openSeating(room)) {
      room.seats.splice(seat,1);
      if(people(room).length)seatWaiting(room);
    }else {
      member.seen=0;
      if(room.mode==='private')member.left=true;
    }
    if(room.mode==='private'&&openSeating(room)&&!people(room).length)rooms.delete(code);
    save();return {};
  }
  const g=current(room);
  if(action==='pokerShow'){
    const hand=g?.dealId===body.dealId?g:previousPokerReveal(room,g,Date.now());
    if(seat<0||member.bot||room.lobby||hand?.key!=='poker'||hand.dealId!==body.dealId)
      fail('Card reveal is unavailable.');
    pokerShow(hand,seat,body.choice);
  }else if(action==='move'){
    if(seat<0||room.lobby||!g) fail('You need a seat in the current hand.');
    if(trackResult(room,g,()=>tick(g))) {syncDeal(room,g);save();fail('The turn expired. Please use the current controls.');}
    const delay=applyMove(room,g,seat,body.move,body.value);
    if(body.move!=='checkFold')room.nextBot=Date.now()+delay;
  }else{
    if(member!==hostPerson(room)) fail('Only the host can do that.',403);
    if(action==='pokerAuto'){
      if(room.game!=='poker'||typeof body.paused!=='boolean')fail('Choose a poker dealing preference.');
      if(Boolean(room.pokerPaused)!==body.paused)room.dealAt=null;
      room.pokerPaused=body.paused;
    }else if(action==='pokerSettings'){
      if(room.game!=='poker')fail('Choose poker first.');
      const config={...rulesFor('poker'),...room.pokerSettings};
      for(const key of ['chips','smallBlind','bigBlind','seconds','hands']){
        if(Object.hasOwn(body.settings||{},key))config[key]=body.settings[key];
      }
      pokerConfig(config);room.pokerSettings=config;
    }else if(action==='resetPoker'){
      if(room.game!=='poker'||g?.phase!=='result')fail('Finish the current poker hand first.');
      delete room.matches.poker;start(room);
    }else if(action==='start') {
      if(!room.lobby&&room.nextGame)fail('Open or cancel the queued game first.');
      start(room);
    }
    else if(action==='lobby'){
      if(room.mode!=='private'||(!room.lobby&&g?.phase!=='result')) fail('Finish the current hand first.');
      room.lobby=true;
      room.seatingLocked=Boolean(g&&!completed(g));
      if(!room.seatingLocked&&room.game){
        room.seats=room.seats.filter(p=>!p.left);
        seatWaiting(room,true);
      }
    }else if(['settings','queueGame','openNext','switchGame','cancelNext'].includes(action)){
      const soloSwitch=room.mode==='solo'&&action==='switchGame';
      if(room.mode!=='private'&&!soloSwitch)fail('Choose games in a private room.');
      const playing=!room.lobby&&g?.phase!=='result';
      if(action==='cancelNext') room.nextGame=null;
      else if(action==='openNext'){
        if(playing||!room.nextGame)fail('Finish the current hand and queue the next game first.');
        checkGame(room.nextGame.game,room.nextGame.size);
        applySelection(room,room.nextGame);
      }else{
        if(playing&&action==='switchGame'&&Object.hasOwn(body,'expectedDeal')&&g?.tableDeal?.id!==body.expectedDeal)
          fail('A new hand has started. Reopen Change game to confirm.',409);
        const selection=tableSelection(room,body);
        if(action==='queueGame')room.nextGame=selection;
        else {
          if(playing&&action!=='switchGame')fail('Queue the game or confirm ending this hand.');
          if(playing){
            if(room.previousRound)room.matches[room.game]=room.previousRound;
            else delete room.matches[room.game];
            room.previousRound=null;
          }
          applySelection(room,selection);
          if(soloSwitch)start(room);
        }
      }
    }else{
      if(!openSeating(room)||room.mode!=='private') fail('Change seats before a new match starts.');
      if(action==='autoFill'){
        if(typeof body.enabled!=='boolean')fail('Choose a bot fill preference.');
        room.autoFill=body.enabled;
        if(room.game&&body.enabled)fillBots(room);
        else if(!body.enabled)room.seats=room.seats.filter(p=>!p.automatic);
      }else if(action==='addBot'){
        if(!room.game) fail('Choose a game before adding bots.');
        if(room.seats.length===room.size) fail('The table is full.');
        addBot(room);
      }else if(action==='removeBot'){
        if(!room.seats[body.index]?.bot) fail('Choose a bot.');
        room.seats.splice(body.index,1);
        room.autoFill=false;
      }else if(action==='swap'){
        const {index,other}=body;
        if(!Number.isInteger(index)||!Number.isInteger(other)||!room.seats[index]||!room.seats[other]) fail('Choose two occupied seats.');
        [room.seats[index],room.seats[other]]=[room.seats[other],room.seats[index]];
      }else fail('Unknown action.');
    }
  }
  syncDeal(room);
  save();return view(room,id);
}
const digest=text=>createHash('sha256').update(text).digest();
const adminCookie=req=>req.headers.cookie?.match(/(?:^|;\s*)patte_admin=([a-f0-9]{64})(?:;|$)/)?.[1];
function adminAPI(req,res,body){
  if(body.action==='login'){
    if(!adminPassword) fail('Set PATTE_ADMIN_PASSWORD on the server to enable admin.',503);
    const ip=req.socket.remoteAddress, now=Date.now();
    const recent=(attempts.get(ip)||[]).filter(at=>now-at<60000);
    if(recent.length>=8) fail('Too many attempts. Wait one minute.',429);
    attempts.set(ip,[...recent,now]);
    if(typeof body.password!=='string'||!timingSafeEqual(digest(body.password),digest(adminPassword))) fail('Incorrect password.',401);
    const token=randomBytes(32).toString('hex');
    admins.set(token,now+8*3600000);
    const secure=process.env.NODE_ENV==='production'?'; Secure':'';
    res.setHeader('Set-Cookie','patte_admin='+token+'; HttpOnly; SameSite=Strict; Path=/api/admin'+secure);
    attempts.delete(ip);
    return {ok:true};
  }
  const token=adminCookie(req);
  if((admins.get(token)||0)<Date.now()) fail('Sign in as admin.',401);
  if(body.action==='logout'){admins.delete(token);return {};}
  if(body.action==='close'){
    if(!rooms.delete(body.code)) fail('Table not found.',404);
    save();return {};
  }
  if(body.action==='get') return {rules:Object.fromEntries(Object.keys(catalog).map(k=>[k,rulesFor(k)])),
    availability:Object.fromEntries(Object.keys(catalog).map(k=>[k,access(k)])),
    reports:reports.map(({key,code,reason})=>({key,code,reason})).reverse(),
    history:Object.fromEntries(Object.entries(ruleHistory).map(([k,v])=>[k,v.length])),
    rooms:[...rooms.values()].map(r=>({code:r.code,game:r.game,players:names(r).length,mode:r.mode,lobby:r.lobby}))};
  const game=body.game;
  if(body.action==='dismiss'){
    const index=reports.findIndex(report=>report.key===body.key);
    if(index>=0) reports.splice(index,1);
    save();return {};
  }
  if(!Object.hasOwn(catalog,game)) fail('Choose a game.');
  if(body.action==='availability'){
    if(typeof body.enabled!=='boolean'||typeof body.public!=='boolean') fail('Choose valid settings.');
    availability[game]={enabled:body.enabled,public:body.public};
    if(!body.enabled||!body.public) for(const [id,entry] of queues) if(entry.game===game) queues.delete(id);
    save();return {};
  }
  if(body.action==='restore'){
    ruleHistory[game]?.pop();save();return {rules:rulesFor(game)};
  }
  if(body.action!=='save') fail('Unknown admin action.');
  const help=typeof body.rules?.help==='string'?body.rules.help.trim():'';
  if(!help||help.length>2500) fail('Rulebook text must be 1 to 2,500 characters.');
  const next={help};
  for(const [key,field] of Object.entries(catalog[game].fields)){
    const value=body.rules[key];
    if(typeof field.value==='boolean'?typeof value!=='boolean':!Number.isInteger(value)||value<field.min||value>field.max) fail('Check '+field.label+'.');
    next[key]=value;
  }
  if(game==='poker')pokerConfig(next);
  (ruleHistory[game]??=[]).push({rules:next,at:Date.now()});
  save();return {rules:next};
}
setInterval(()=>{
  const now=Date.now();
  let changed=false;
  for(const [code,room] of rooms){
    if(now-room.updated>4*3600000){rooms.delete(code);changed=true;continue;}
    if(room.lobby)continue;
    const g=current(room);
    if(!g)continue;
    if(g.key==='poker'&&g.phase==='result'){
      const before=room.dealAt;
      const nextDeal=syncDeal(room,g,now);
      if(before!==nextDeal)changed=true;
      if(nextDeal&&now>=nextDeal){
        try{start(room);changed=true;}
        catch(error){room.pokerPaused=true;room.dealAt=null;changed=true;console.error('Poker auto-deal stopped',error.message);}
      }
      continue;
    }
    if(g.phase==='result'||room.nextBot>now)continue;
    if(trackResult(room,g,()=>tick(g,now))){syncDeal(room,g,now);changed=true;room.nextBot=now+500;continue;}
    let seat=g.turn;
    try{
      if(g.phase==='challenge'){
        if(room.checkedClaim===g.moves) continue;
        room.checkedClaim=g.moves;
        seat=room.seats.findIndex((p,i)=>i!==g.lastClaim.seat&&actingBot(p,now)&&botMove(g,i));
        if(seat>=0){applyMove(room,g,seat,'challenge');changed=true;room.nextBot=now+600;}
      }else if(actingBot(room.seats[seat],now)){
        const bot=botMove(g,seat);
        if(bot){room.nextBot=now+applyMove(room,g,seat,...bot);syncDeal(room,g,now);changed=true;}
      }
    }catch(error){
      console.error('Bot error in room',code,error.message);
      room.nextBot=now+5000;
    }
  }
  for(const [id,q] of queues) if(now-q.seen>15000) queues.delete(id);
  for(const [token,expiry] of admins) if(expiry<now) admins.delete(token);
  if(changed) save();
},250).unref();
const security={
  'Content-Security-Policy':"default-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin'
};
function send(res,status,body,type='application/json; charset=utf-8',cache='no-store'){
  res.writeHead(status,{...security,'Content-Type':type,'Cache-Control':cache});
  res.end(type.startsWith('application/json')?JSON.stringify(body):body);
}
const server=http.createServer(async(req,res)=>{
  try{
    const path=new URL(req.url,'http://localhost').pathname;
    if(req.method==='GET'){
      if(path==='/api/stats'){send(res,200,stats.snapshot());return;}
      if(path==='/'&&req.headers.accept?.includes('text/html')&&
        !/prefetch|prerender/i.test(req.headers['sec-purpose']||req.headers.purpose||''))stats.hit();
      const asset=assets.get(path==='/admin'?'/':path);
      if(!asset) fail('Not found.',404);
      send(res,200,asset.data,asset.type,asset.type==='image/webp'?'public, max-age=31536000, immutable':undefined);return;
    }
    if(req.method!=='POST'||!['/api','/api/catalog','/api/admin'].includes(path)) fail('Not found.',404);
    if(!req.headers['content-type']?.startsWith('application/json')) fail('Use JSON.',415);
    if(req.headers['sec-fetch-site']==='cross-site') fail('Cross-site request denied.',403);
    let data='';
    for await(const chunk of req){data+=chunk;if(data.length>14000) fail('Request too large.',413);}
    let body;
    try{body=JSON.parse(data);}catch{fail('Invalid JSON.');}
    if(!body||typeof body!=='object'||Array.isArray(body)) fail('Invalid request.');
    const result=path==='/api/catalog'?Object.fromEntries(Object.entries(catalog).map(([key,g])=>[key,{...g,rules:rulesFor(key).help,available:access(key).enabled}])):
      path==='/api/admin'?adminAPI(req,res,body):gameAPI(body);
    send(res,200,result);
  }catch(error){
    if(!error.status) console.error(error.message);
    send(res,error.status||400,{error:error.message});
  }
}).listen(Number(process.env.PORT||(process.argv.includes('--port')?process.argv[process.argv.indexOf('--port')+1]:3000)),'0.0.0.0',()=>console.log('Patte is ready. Open http://localhost:'+server.address().port));

if(process.env.UPSTASH_REDIS_REST_URL&&process.env.UPSTASH_REDIS_REST_TOKEN){
  process.once('SIGTERM',()=>{
    server.close();
    void stats.drain().finally(()=>process.exit(0));
  });
}
