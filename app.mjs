import {makeStats} from './stats.mjs';
import http from 'node:http';
import {pokerConfig,pokerShow,pausePoker} from './poker.mjs';
import {randomUUID,randomBytes,randomInt,scrypt,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import {readFileSync,writeFileSync,renameSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {catalog,defaults,isTeam,newGame,gameView,spectatorView,botMove,move,tick,badaamTurnId} from './games.mjs';
import {settlePokerSession} from './poker-session.mjs';
import {createRanked} from './ranked.mjs';
import {firebaseConfiguration,firestore,verifyFirebaseToken} from './ranked-store.mjs';
import {finishingGroups,formats,rankedRules} from './ranked-rating.mjs';
import {casualBotLevels,rankedBotMove} from './ranked-bots.mjs';
import {createMonetization,monetizationConfig,rememberBillingAccount} from './monetization.mjs';
import {adminAuth} from './admin-auth.mjs';
import {adminControls,expiresOf,ruleLimit,switches} from './admin-controls.mjs';
import {characters} from './characters.mjs';
import {createGroups,localGroupStore} from './groups.mjs';
import {makeKootneeti} from './kootneeti.mjs';
import {fillFifteenTurnId} from './fill-fifteen.mjs';
import {fffBotTurn} from './faster-finger-bots.mjs';
import {normalizeQuizSettings,genreMaskForCategory,FFF_GENRE_MASK,FFF_GENRE_SCHEMA,fffRotationEnded,fffBotSkill} from './faster-finger-settings.mjs';
import {botNames} from './bot-names.mjs';

const root=fileURLToPath(new URL('./',import.meta.url));
const assets=new Map([
  ['/kootneeti','kootneeti.html','text/html; charset=utf-8'],
  ['/gudhasabha','kootneeti.html','text/html; charset=utf-8'],
  ['/mayasabha','kootneeti.html','text/html; charset=utf-8'],
  ['/gudhasabha-guide','mayasabha-guide.html','text/html; charset=utf-8'],
  ['/mayasabha-guide','mayasabha-guide.html','text/html; charset=utf-8'],
  ['/Mayasabha-Rulebook-v2.37.6.pdf','Mayasabha-Rulebook-English.pdf','application/pdf'],
  ['/Mayasabha-Rulebook-English.pdf','Mayasabha-Rulebook-English.pdf','application/pdf'],
  ['/Mayasabha-Rulebook-Hindi.pdf','Mayasabha-Rulebook-Hindi.pdf','application/pdf'],
  ['/Mayasabha-Rulebook-Marathi.pdf','Mayasabha-Rulebook-Marathi.pdf','application/pdf'],
  ['/Mayasabha-Rulebook-Sanskrit.pdf','Mayasabha-Rulebook-Sanskrit.pdf','application/pdf'],
  ['/gudhasabha-guide.mjs','mayasabha-guide.mjs','text/javascript; charset=utf-8'],
  ['/mayasabha-guide.mjs','mayasabha-guide.mjs','text/javascript; charset=utf-8'],
  ['/gudhasabha-rulebook.md','Mayasabha-Guide.md','text/markdown; charset=utf-8'],
  ['/mayasabha-rulebook.md','Mayasabha-Guide.md','text/markdown; charset=utf-8'],
  ['/mayasabha-guide/mr','mayasabha-guide.mr.html','text/html; charset=utf-8'],
  ['/mayasabha-rulebook-mr.md','Mayasabha-Guide.mr.md','text/markdown; charset=utf-8'],
  ['/mayasabha-guide/hi','mayasabha-guide.hi.html','text/html; charset=utf-8'],
  ['/mayasabha-rulebook-hi.md','Mayasabha-Guide.hi.md','text/markdown; charset=utf-8'],
  ['/mayasabha-guide/sa','mayasabha-guide.sa.html','text/html; charset=utf-8'],
  ['/mayasabha-rulebook-sa.md','Mayasabha-Guide.sa.md','text/markdown; charset=utf-8'],
  ['/mayasabha-language.mjs','mayasabha-language.mjs','text/javascript; charset=utf-8'],
  ['/mayasabha-palace-v2.37.3.webp','mayasabha-palace-v2.37.3.webp','image/webp'],
  ['/mayasabha-independents-v2.37.5.webp','mayasabha-independents-v2.37.5.webp','image/webp'],
  ['/gudhasabha-portraits-v2.37.0.webp','gudhasabha-portraits-v2.37.0.webp','image/webp'],
  ['/kootneeti-court-v2.34.0.webp','kootneeti-court-v2.34.0.webp','image/webp'],
  ['/kootneeti-portraits-v2.34.0.webp','kootneeti-portraits-v2.34.0.webp','image/webp'],
  ['/kootneeti-portraits-v2.35.0.webp','kootneeti-portraits-v2.35.0.webp','image/webp'],
  ['/kootneeti.css','kootneeti.css','text/css; charset=utf-8'],
  ['/kootneeti-client.mjs','kootneeti-client.mjs','text/javascript; charset=utf-8'],
  ['/mayasabha-stage.mjs','mayasabha-stage.mjs','text/javascript; charset=utf-8'],
  ['/kootneeti-roles.mjs','kootneeti-roles.mjs','text/javascript; charset=utf-8'],
  ['/gudhasabha-cards.mjs','mayasabha-cards.mjs','text/javascript; charset=utf-8'],
  ['/mayasabha-cards.mjs','mayasabha-cards.mjs','text/javascript; charset=utf-8'],
  ['/mayasabha-card-copy.mjs','mayasabha-card-copy.mjs','text/javascript; charset=utf-8'],
  ['/groups','site.html','text/html; charset=utf-8'],
  ['/group-client.js','group-client.js','text/javascript; charset=utf-8'],
  ['/groups.css','groups.css','text/css; charset=utf-8'],
  ['/characters.mjs','characters.mjs','text/javascript; charset=utf-8'],
  ['/favicon.svg','favicon.svg','image/svg+xml'],
  ['/','site.html','text/html; charset=utf-8'],['/style.css','style.css','text/css; charset=utf-8'],
  ['/table-session.js','table-session.js','text/javascript; charset=utf-8'],
  ['/table-session.css','table-session.css','text/css; charset=utf-8'],
  ['/table-motion.css','table-motion.css','text/css; charset=utf-8'],
  ['/design-polish.css','design-polish.css','text/css; charset=utf-8'],
  ['/club-craft.css','club-craft.css','text/css; charset=utf-8'],
  ['/club-craft.js','club-craft.js','text/javascript; charset=utf-8'],
  ['/club-experience.css','club-experience.css','text/css; charset=utf-8'],
  ['/club-experience.js','club-experience.js','text/javascript; charset=utf-8'],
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
  ['/rummy-group.mjs','rummy-group.mjs','text/javascript; charset=utf-8'],
  ['/profile','profile.html','text/html; charset=utf-8'],
  ['/profile-client.mjs','profile-client.mjs','text/javascript; charset=utf-8'],
  ['/account.css','account.css','text/css; charset=utf-8'],
  ['/regions.mjs','regions.mjs','text/javascript; charset=utf-8'],
  ['/ranked','ranked.html','text/html; charset=utf-8'],
  ['/ranked-client.mjs','ranked-client.mjs','text/javascript; charset=utf-8'],
  ['/ranked.css','ranked.css','text/css; charset=utf-8'],
  ['/learn','learn.html','text/html; charset=utf-8'],
  ['/premium','premium.html','text/html; charset=utf-8'],
  ['/privacy','privacy.html','text/html; charset=utf-8'],
  ['/membership.css','membership.css','text/css; charset=utf-8'],
  ['/premium-client.mjs','premium-client.mjs','text/javascript; charset=utf-8'],
  ['/learn-ads.mjs','learn-ads.mjs','text/javascript; charset=utf-8']
].map(([route,file,type])=>[route,{data:readFileSync(join(root,file)),type}]));
const dataDir=process.env.PATTE_DATA||join(root,'.patte-data');
mkdirSync(dataDir,{recursive:true,mode:0o700});
const dataFile=join(dataDir,'state.json');
let saved={};
try {saved=JSON.parse(readFileSync(dataFile,'utf8'));}
catch(error){if(error.code!=='ENOENT') throw error;}
const rooms=new Map(saved.rooms||[]), guests=new Map(saved.guests||[]);
const groupResults=new Map(saved.groupResults||[]);
const reports=saved.reports||[];
const queues=new Map();
const fastForwardSeats=new WeakMap();
const passwordAttempts=new Map();
const derivePassword=promisify(scrypt);
const version=JSON.parse(readFileSync(join(root,'package.json'),'utf8')).version;
const stats=makeStats({url:process.env.UPSTASH_REDIS_REST_URL,token:process.env.UPSTASH_REDIS_REST_TOKEN});
let firebase;
try{firebase=firebaseConfiguration(process.env);}
catch(error){console.error('Ranked setup:',error.message);}
const durableStore=firebase?firestore(firebase.config.projectId,firebase.credentials):null;
const admin=adminAuth({env:process.env,verifyGoogle:firebase?token=>verifyFirebaseToken(firebase.config,token):null});
const controls=adminControls({saved:saved.controls??{ruleHistory:saved.ruleHistory,availability:saved.availability},store:durableStore,onChange:()=>{
  for(const [id,entry] of queues)if(!publicEnabled(entry.game))queues.delete(id);
  ranked.clearPaused();
  save();
}});
const adminAssets=admin.routes?new Map([
  [admin.routes.page,'admin.html','text/html; charset=utf-8'],[admin.routes.script,'admin-client.mjs','text/javascript; charset=utf-8'],
  [admin.routes.style,'admin.css','text/css; charset=utf-8']
].map(([route,file,type])=>[route,{data:readFileSync(join(root,file),'utf8'),type}])):null;
const commerceConfig=monetizationConfig(process.env,durableStore);
const ranked=createRanked({
  config:firebase?.config??null,
  store:durableStore,
  verify:token=>verifyFirebaseToken(firebase.config,token),
  rooms,makeTable:makeRankedTable,
  isEnabled:game=>controls.allowed('rankedMatching')&&access(game).enabled&&access(game).ranked
});
const commerce=createMonetization({config:commerceConfig,store:durableStore,user:ranked.user,
  allowed:key=>controls.storage==='connected'&&controls.allowed(key)});
const groups=createGroups({store:durableStore??localGroupStore(join(dataDir,'groups.json')),user:ranked.user,
  tableInfo:groupTableInfo,reserveTable:reserveGroupTable,closeTable:closeGroupTable,renamePlayer:refreshGroupTable});
const kootneeti=makeKootneeti({memberFor:groups.resolve,record:(group,result)=>{
  groupResults.set(result.id,{group,result});save();
},canOpen:()=>controls.allowed('privateRooms')});
const completed=game=>game.phase==='result'&&game.matchWinners.length>0;
function sessionRecords(room,game){
  const session=room.session??={games:{},players:{}};
  const title=session.games[game.key]??={matches:0,draws:0};
  const participants=room.seats.map((seat,index)=>{
    const key=sessionPlayer(seat);
    const person=session.players[key]??={name:seatName(seat,index),bot:Boolean(seat.bot),games:{}};
    return person.games[game.key]??={played:0,wins:0};
  });
  return {title,participants};
}
function finishSessionMatch(room,game){
  if(room.groupId)queueGroupResult(room,game);
  if(room.ranked)ranked.finish(room,game);
  stats.game();
  const {title,participants}=sessionRecords(room,game);
  title.matches++;
  const sides=new Set(game.matchWinners.map(seat=>isTeam(game.key)?seat%2:seat));
  const draw=sides.size>1;
  if(draw)title.draws++;
  participants.forEach((record,index)=>{
    record.played++;
    if(!draw&&game.matchWinners.includes(index))record.wins++;
  });
}
function finishSessionHand(room,game){
  const {title,participants}=sessionRecords(room,game);
  title.hands=(title.hands??0)+1;
  participants.forEach((record,index)=>{
    record.hands=(record.hands??0)+1;
    record.handsWon=(record.handsWon??0)+Number(game.handWinners.includes(index));
  });
  if(game.key==='poker')recordPokerHand(room,game);
  if(completed(game))finishSessionMatch(room,game);
}
function sessionView(room,member){
  const session=room.session;
  if(!session)return {matches:0,draws:0,hands:0,games:[],players:[]};
  const games=Object.entries(session.games).map(([key,record])=>({key,...record}));
  const playerKey=sessionPlayer(member);
  const players=Object.entries(session.players).map(([key,person])=>{
    const total=Object.values(person.games);
    return {...person,you:key===playerKey,wins:total.reduce((sum,record)=>sum+record.wins,0),
      played:total.reduce((sum,record)=>sum+record.played,0)};
  }).sort((a,b)=>b.wins-a.wins||b.played-a.played||a.name.localeCompare(b.name));
  return {matches:games.reduce((sum,game)=>sum+game.matches,0),draws:games.reduce((sum,game)=>sum+game.draws,0),
    hands:games.reduce((sum,game)=>sum+(game.hands??0),0),games,players,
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
const handPreviewDuration=1200;
const trickPreviewDuration=1700;
function trackResult(room,game,action){
  const before=game.phase, trick=game.lastTrick;
  const result=action();
  if(game.lastTrick&&game.lastTrick!==trick)game.lastTrick.previewUntil=Date.now()+trickPreviewDuration;
  if(before!=='result'&&game.phase==='result'){
    game.recapUntil=game.key==='fillFifteen'?0:game.lastTrick!==trick&&game.lastTrick?game.lastTrick.previewUntil:Date.now()+handPreviewDuration;
    finishSessionHand(room,game);
  }
  return result;
}
const cardActions=new Set(['play','hide','return','keep','draw','discard','show','claim','challenge','flip','take','hit','placeNumber']);
function applyMove(room,game,seat,action,value) {
  trackResult(room,game,()=>move(game,seat,action,value));
  if(cardActions.has(action))game.cardSerial=(game.cardSerial??0)+1;
  return game.key === 'bhikar' ? 470 : 650;
}
function applyBotMove(room,game,seat,action){
  if(room.groupId)game.groupAssisted=true;
  return applyMove(room,game,seat,...action);
}
function tickRoom(room,game,now=Date.now()){
  const cards=game.key==='badaam'?game.layout.length:null;
  const advanced=trackResult(room,game,()=>{
    if(room.groupId&&game.key==='poker'&&game.pausedAt==null&&game.phase!=='result'&&now>=game.deadline)game.groupAssisted=true;
    return tick(game,now,cards===null||!actingBot(room.seats[game.turn],now));
  });
  if(cards!==null&&game.layout.length>cards)game.cardSerial=(game.cardSerial??0)+1;
  return advanced;
}

const awayAfter=20000;
function save(){
  const {ruleHistory,availability}=controls.current;
  writeFileSync(dataFile+'.tmp',JSON.stringify({rooms:[...rooms],guests:[...guests],groupResults:[...groupResults],ruleHistory,availability,reports,controls:controls.current}),{mode:0o600});
  renameSync(dataFile+'.tmp',dataFile);
}
const fail=(message,status=400)=>{throw Object.assign(Error(message),{status});};
const validRoomPassword=value=>typeof value==='string'&&value.length>=4&&value.length<=64&&Boolean(value.trim());
async function protectRoom(room,password,id){
  const currentPassword=room.password;
  if(!currentPassword)return;
  if(!validRoomPassword(password))fail('Enter this room’s password.',401);
  const now=Date.now();
  for(const key of ['room:'+room.code,'guest:'+id]){
    const limit=key.startsWith('room:')?60:8;
    const window=passwordAttempts.get(key);
    if(window?.until>now&&window.count>=limit)fail('Too many password attempts. Try again in a minute.',429);
  }
  for(const key of ['room:'+room.code,'guest:'+id]){
    const window=passwordAttempts.get(key);
    if(window?.until>now)window.count++;
    else passwordAttempts.set(key,{until:now+60000,count:1});
  }
  const [salt,hash]=currentPassword.split(':');
  const candidate=await derivePassword(password,salt,32);
  if(room.password!==currentPassword)fail('Enter this room’s password.',401);
  if(!timingSafeEqual(candidate,Buffer.from(hash,'hex')))fail('Incorrect room password.',401);
}
const rulesFor=game=>({...defaults(game),...controls.current.ruleHistory[game]?.at(-1)?.rules});
const access=game=>{
  const row=controls.current.availability[game];
  return {enabled:row?.enabled??true,public:row?.public??true,ranked:row?.ranked??row?.public??true};
};
function quizConfig(room){
  if(!room||room.game!=='fasterFinger')return normalizeQuizSettings(rulesFor('fasterFinger'));
  return normalizeQuizSettings(room.quizConfig??{...room.matches?.fasterFinger?.config,...room.groupRules,
    category:room.quizCategory??room.groupRules?.category??room.matches?.fasterFinger?.config?.category??0});
}
function readQuizSettings(input={},base=quizConfig(null)){
  const next={...base};
  for(const [key,min,max] of [['genreMask',1,FFF_GENRE_MASK],['questionDifficulty',0,2],['botSkill',0,2],['goal',10,50]]){
    if(!Object.hasOwn(input,key))continue;
    if(!Number.isInteger(input[key])||input[key]<min||input[key]>max)fail('Check '+catalog.fasterFinger.fields[key].label+'.');
    next[key]=input[key];
  }
  if(Object.hasOwn(input,'genreMask')){next.category=0;next.genreSchema=FFF_GENRE_SCHEMA;}
  else if(Object.hasOwn(input,'category')){
    if(!Number.isInteger(input.category)||input.category<0||input.category>catalog.fasterFinger.fields.genreMask.genres.length)fail('Choose a question genre.');
    next.category=input.category;next.genreMask=genreMaskForCategory(input.category);
  }
  const {genreMask,genreSchema,category,questionDifficulty,botSkill,goal}=normalizeQuizSettings(next);
  return {genreMask,genreSchema,category,questionDifficulty,botSkill,goal};
}
function setQuizConfig(room,settings){
  room.quizConfig=readQuizSettings(settings);room.quizCategory=room.quizConfig.category;
  room.botDifficulty=fffBotSkill(room.quizConfig);
  for(const bot of room.seats.filter(p=>p.bot))bot.difficulty=room.botDifficulty;
  if(room.groupRules)Object.assign(room.groupRules,room.quizConfig);
}
const quizActive=g=>Boolean(g&&!completed(g)&&!g.exhausted);
const quizEditable=g=>!quizActive(g)||fffRotationEnded(g)||g.poolExhausted;
function fillFifteenRange(value=rulesFor('fillFifteen').range){
  const {min,max,label}=catalog.fillFifteen.fields.range;
  if(!Number.isInteger(value)||value<min||value>max)fail('Check '+label+'.');
  return value;
}
const quizGame=game=>game==='fasterFinger';
const publicEnabled=game=>!catalog[game]?.privateOnly&&controls.allowed('publicMatching')&&access(game).enabled&&access(game).public;
const seatName=(seat,i=0)=>seat?.name||'Seat '+(i+1);
const selectableBots=room=>room.mode==='private'||room.mode==='solo';
function botDifficulty(value='medium'){
  if(typeof value!=='string'||!Object.hasOwn(casualBotLevels,value))fail('Choose Easy, Medium or Pro.');
  return value;
}
function addBot(room,automatic=false,difficulty=room.botDifficulty??room.mendhiDifficulty??'medium'){
  if(quizGame(room.game))difficulty=fffBotSkill(quizConfig(room));
  room.botStart??=randomInt(botNames.length-7);
  room.botCount??=room.seats.filter(seat=>seat.bot).length;
  const number=++room.botCount;
  const name=botNames[(room.botStart+number-1)%botNames.length];
  room.seats.push({bot:true,name,botNumber:number,automatic,pick:randomUUID(),
    ...(selectableBots(room)?{difficulty}:{})});
}
function fillBots(room){
  while(room.seats.length<room.size)addBot(room,true);
}
function tableBotMove(room,game,seat){
  const player=room.seats[seat];
  const level=room.ranked?.level??(selectableBots(room)&&player.bot?casualBotLevels[player.difficulty??'medium']:null);
  return level?rankedBotMove(game,seat,level):botMove(game,seat);
}
const openSeating=room=>room.lobby&&!room.seatingLocked;
const autoFill=room=>room.autoFill??!quizGame(room.game);
const person=(id,name,avatar)=>({id,name,avatar,seen:Date.now(),pick:randomUUID()});
const current=room=>room.matches[room.game];
const pokerDealDelay=5000;
function syncDeal(room,g=current(room),now=Date.now()){
  const ready=(!room.ranked||room.ranked.status==='playing')&&room.game==='poker'&&!room.lobby&&g?.phase==='result'&&!completed(g)&&
    !room.pokerPaused&&g.pausedAt==null&&!switchReady(room,g)&&!room.nextSeats?.afterHand&&!fastForwardSeats.has(room)&&people(room).some(p=>!actingBot(p,now));
  return room.dealAt=ready?(room.dealAt??now+pokerDealDelay):null;
}
function checkGame(game,size){
  if(!Object.hasOwn(catalog,game)||!catalog[game].sizes.includes(size)) fail('Choose a game and a valid table size.');
  if(!access(game).enabled) fail('This game is temporarily paused.',503);
}
function makeRoom(game,size,seats,mode){
  let code;
  do{code=randomBytes(4).toString('hex').toUpperCase();}while(rooms.has(code));
  const createdAt=Date.now();
  const room={code,game,size,seats,mode,matches:{},waiting:[],owner:seats[0]?.id,lobby:true,createdAt,updated:createdAt,nextBot:0};
  rooms.set(code,room);
  return room;
}
const groupSeat=id=>'group:'+id;
const groupMemberId=seat=>seat.id?.startsWith('group:')?seat.id.slice(6):null;
function groupTableInfo(group){
  if(group.active?.startsWith('K'))return kootneeti.table(group);
  const room=rooms.get(group.active);
  if(room?.groupId!==group.id)return null;
  return {code:room.code,game:room.game,size:room.size,playing:!room.lobby&&current(room)?.phase!=='result',
    players:people(room).filter(p=>!actingBot(p)).length,host:room.owner?.startsWith('group:')?room.owner.slice(6):null};
}
function groupSetup(input){
  const {game,size,multi,autoFill,difficulty,rules}=input??{};
  checkGame(game,size);
  if(autoFill!==undefined&&typeof autoFill!=='boolean')fail('Choose a bot fill preference.');
  const config=quizGame(game)?readQuizSettings(rules??{}):null;
  return {game,size,multi:game==='zhabbu'&&multi===true,autoFill:quizGame(game)?autoFill===true:autoFill!==false,difficulty:config?fffBotSkill(config):botDifficulty(difficulty??'medium'),
    rules:validatedRules(game,{...rulesFor(game),...rules,...config,help:rulesFor(game).help})};
}
function reserveGroupTable(group,member,input){
  if(input?.game==='kootneeti')return kootneeti.reserve(group,member,input);
  if(!controls.allowed('privateRooms'))fail('New rooms of this type are temporarily paused.',503);
  const setup=groupSetup(input);
  const room=makeRoom(setup.game,setup.size,[person(groupSeat(member.id),member.name,member.avatar)],'private');
  room.groupId=group.id;
  room.groupName=group.name;
  applyGroupSetup(room,setup);
  refreshGroupTable({...group,active:room.code});
  if(setup.autoFill)fillBots(room);
  save();return room;
}
function applyGroupSetup(room,setup){
  room.multi=setup.multi;
  room.autoFill=setup.autoFill;
  room.botDifficulty=setup.difficulty;
  room.groupRules=setup.rules;
  if(setup.game==='fillFifteen')room.fillFifteenRange=setup.rules.range;
  if(setup.game==='fasterFinger')setQuizConfig(room,setup.rules);
  if(setup.game==='poker')room.pokerSettings=Object.fromEntries(Object.keys(catalog.poker.fields).map(key=>[key,setup.rules[key]]));
}
function closeGroupTable(code){
  if(code.startsWith('K')){kootneeti.close(code);return;}
  if(rooms.get(code)?.groupId){rooms.delete(code);save();}
}
function refreshGroupTable(group){
  if(group.active?.startsWith('K')){kootneeti.refresh(group);return;}
  const room=rooms.get(group.active);
  if(room?.groupId!==group.id)return;
  room.groupName=group.name;
  room.groupManagers=[group.owner,...group.cohosts].map(groupSeat);
  for(const seat of [...room.seats,...room.waiting]){
    const member=group.members[groupMemberId(seat)];
    if(!member)continue;
    seat.name=member.name;seat.avatar=member.avatar;
    const record=room.session?.players[sessionPlayer(seat)];
    if(record)record.name=member.name;
  }
  save();
}
function queueGroupResult(room,game){
  const id=game.groupMatch??=randomUUID();
  if(groupResults.has(id))return;
  const names=room.teamNames?.[game.key];
  const places=finishingGroups(game);
  const session=room.groupSession??={id:randomUUID(),startedAt:room.createdAt??Date.now()};
  const awards=[...new Set(game.history.map(row=>row.award).filter(Boolean))];
  const mendhiAwards=awards.length&&game.key==='mendhi'?[0,1].map(team=>({
    kot:game.history.filter(row=>row.award==='kot'&&row.winners[0]%2===team).length,
    bavani:game.history.filter(row=>row.award==='bavani'&&row.winners[0]%2===team).length
  })):null;
  const players=room.seats.map((seat,i)=>({member:groupMemberId(seat),name:seatName(seat,i),bot:Boolean(seat.bot),
    place:places.find(row=>row.seats.includes(i)).place,points:game.points[isTeam(game.key)?i%2:i],
    ...(isTeam(game.key)?{team:i%2,teamName:names?.[i%2]??''}:{}),
    ...(mendhiAwards?{awards:mendhiAwards[i%2]}:{})}));
  const setup={game:game.key,size:room.size,multi:Boolean(game.config.multi),autoFill:autoFill(room),
    difficulty:room.botDifficulty??'medium',rules:Object.fromEntries(Object.keys(catalog[game.key].fields).map(key=>[key,game.config[key]]))};
  groupResults.set(id,{group:room.groupId,result:{id,game:game.key,at:Date.now(),session,setup,players,
    assisted:Boolean(game.groupAssisted||room.seats.some(p=>p.bot)),draw:places.filter(row=>row.place===1).length>1,
    awards,
    roundCount:game.history.length,
    rounds:game.history.slice(-500).map(({delta,winners,notice=''})=>({delta,winners,notice}))}});
}
const recordingGroups=new Set();
const groupRetryAt=new Map();
function flushGroupResults(now){
  const checkedGroups=new Set(recordingGroups);
  for(const [id,entry] of groupResults){
    if(checkedGroups.has(entry.group))continue;
    checkedGroups.add(entry.group);
    if((groupRetryAt.get(id)??0)>now)continue;
    recordingGroups.add(entry.group);
    void groups.record(entry.group,entry.result).then(()=>{
      groupResults.delete(id);groupRetryAt.delete(id);save();
    }).catch(error=>{
      if(!groupRetryAt.has(id))console.error('Group result save paused',error.status??error.message);
      groupRetryAt.set(id,Date.now()+15000);
    }).finally(()=>recordingGroups.delete(entry.group));
  }
}
function makeRankedTable(game,track,entries,level){
  const seats=entries.map(({uid,name})=>({...person('rank:'+uid,name),uid}));
  const room=makeRoom(game,formats[game].size,seats,'ranked');
  room.ranked={id:randomUUID(),status:'playing',track,level,seedRatings:Object.fromEntries(entries.map(row=>[row.uid,row.rating]))};
  if(track==='bot'){
    fillBots(room);
    room.seats.sort((a,b)=>a.bot===b.bot?0:a.bot?1:-1);
    const offset=randomInt(room.size);
    room.seats.push(...room.seats.splice(0,offset));
  }
  start(room);
  save();
  return room;
}
function actingBot(seat,now=Date.now()){
  return seat.bot||now-(seat.seen||0)>=awayAfter;
}
const groupOfflineAfter=15000;
const groupPresence=new WeakMap();
const groupSeatOffline=(seat,now)=>!seat.bot&&!seat.left&&now-(seat.seen||0)>=groupOfflineAfter;
function updateGroupPresence(room,now){
  if(!room.groupId)return;
  const state=groupPresence.get(room)??{offline:new Set(),events:[]};
  groupPresence.set(room,state);
  const offline=new Set();
  for(const seat of people(room)){
    if(!groupSeatOffline(seat,now))continue;
    if(state.offline.has(seat.id))offline.add(seat.id);
    else if(!room.lobby&&room.seats.includes(seat)){
      offline.add(seat.id);
      addGroupPresence(state,seat,'offline',now);
    }
  }
  state.offline=offline;
  state.events=state.events.filter(event=>now-event.at<30000);
  return state;
}
function addGroupPresence(state,seat,kind,now){
  state.events.push({id:randomUUID(),person:seat.id,name:seat.name,kind,at:now});
  if(state.events.length>16)state.events.shift();
}
const people=room=>[...room.seats.filter(p=>!p.bot&&!p.left),...(room.waiting||[])];
function canFastForward(room,game,seat){
  const player=room.seats[seat];
  if(!player||player.bot||player.left||room.lobby||!game||
     (room.ranked&&room.ranked.status!=='playing')||
     room.seats.some((p,i)=>i!==seat&&!p.bot)||room.waiting?.length)return false;
  if(game.key==='zhabbu')return game.phase!=='result';
  if(game.key!=='poker'||game.pausedAt!=null||switchReady(room,game)||completed(game))return false;
  // A stack can reach zero while the player still has a live all-in hand.
  return (game.phase==='result'?game.stacks:game.initial)[seat]===0;
}
const selectionId=p=>p.pick??=randomUUID();
const sessionPlayer=seat=>seat.bot?'bot:'+selectionId(seat):'player:'+seat.id;
const lineup=room=>room.seats.map(selectionId).join(',');
function hostPerson(room){
  const humans=people(room);
  return humans.find(p=>p.id===room.owner&&!actingBot(p))||
    humans.find(p=>p.id===room.coHost&&!actingBot(p))||
    humans.find(p=>!actingBot(p))||humans.find(p=>p.id===room.owner)||humans[0];
}
const canManage=(room,member,host=hostPerson(room))=>!room.ranked&&
  (member===host||room.mode==='private'&&(member.id===room.owner||member.id===room.coHost||room.groupManagers?.includes(member.id)));
function editableTeams(room,member,seat,host){
  if(!isTeam(room.game)||!['private','solo'].includes(room.mode))return [];
  if(canManage(room,member,host))return [0,1];
  return seat>=0?[seat%2]:[];
}
function validateAvatar(avatar){
  if(avatar!==''&&!(typeof avatar==='string'&&Object.hasOwn(characters,avatar)))fail('Choose an available avatar.');
  return avatar;
}
function roomGameState(room,hand,seat,now){
  const state={...gameView(hand,seat),cardSerial:hand.cardSerial??0,recapUntil:hand.recapUntil};
  if(fastForwardSeats.get(room)===seat||room.ranked&&room.ranked.status!=='playing')state.options={};
  return state;
}
function view(room,id){
  const seat=room.seats.findIndex(s=>s.id===id&&!s.left);
  const member=room.seats[seat]||room.waiting?.find(p=>p.id===id);
  if(!member) fail('Join the table first.',403);
  const now=Date.now();
  member.seen=now;
  const presence=updateGroupPresence(room,now);
  room.updated=now;
  room.owner??=people(room)[0]?.id;
  const owner=hostPerson(room), hand=current(room);
  syncDeal(room,hand);
  const lobby=room.lobby||seat<0;
  return {code:room.code,game:room.game,size:room.size,mode:room.mode,lobby,roomLobby:room.lobby,handFinished:hand?.phase==='result',seat,
    ...(room.groupId?{group:{id:room.groupId,name:room.groupName},matchInProgress:Boolean(hand&&!completed(hand)),
      presence:presence.events.filter(event=>event.person!==id).map(({id,name,kind})=>({id,name,kind})),
      rules:Object.fromEntries(Object.entries(catalog).map(([key,{fields}])=>[key,Object.fromEntries(Object.keys(fields).map(field=>[field,
        (key===room.game?{...rulesFor(key),...room.groupRules,...(key==='poker'?room.pokerSettings:{})}:rulesFor(key))[field]]))])),
      botDifficulty:room.botDifficulty}:{}),
    ...(isTeam(room.game)?{teamNames:room.teamNames?.[room.game]??['',''],editableTeams:editableTeams(room,member,seat,owner)}:{}),
    ...(canFastForward(room,hand,seat)?{fastForward:fastForwardSeats.has(room)?'running':'ready'}:{}),
    isHost:!room.ranked&&member===owner,hostName:owner?.name,adminSeat:room.seats.indexOf(owner),
    ...(room.mode==='private'?{isOwner:member.id===room.owner,isCoHost:member.id===room.coHost,
      canManage:canManage(room,member,owner),passwordRequired:Boolean(room.password),
      nextSeats:room.nextSeats&&{size:room.nextSeats.size,players:room.nextSeats.players,afterHand:room.nextSeats.afterHand},
      ...(seat<0&&!room.lobby&&hand?{spectatorState:spectatorView(hand)}:{})}:{}),
    ...(room.ranked?{ranked:{status:room.ranked.status,track:room.ranked.track,level:room.ranked.level,
      nextAt:room.ranked.nextAt??null,turnUntil:room.ranked.turnUntil??null,
      forfeited:room.ranked.forfeit??false,savingRetry:Boolean(room.ranked.savingRetry),
      result:room.ranked.changes?.filter(row=>row.uid===member.uid).map(({before,change,after,place,result})=>({before,change,after,place,result}))[0]??null}}:{}),
    ...(room.game==='fasterFinger'?{quizCategory:quizConfig(room).category,quizSettings:quizConfig(room),quizRoundId:hand?.roundId,quizEditable:quizEditable(hand),quizGoalEditable:!quizActive(hand)}:{}),
    ...(room.game==='fillFifteen'?{fillFifteenRange:room.fillFifteenRange??rulesFor('fillFifteen').range}:{}),
    pokerSettings:{...(room.ranked?rankedRules('poker'):rulesFor('poker')),...room.pokerSettings},dealAt:room.dealAt,pokerPaused:Boolean(room.pokerPaused),
    autoFill:autoFill(room),seatingLocked:Boolean(room.seatingLocked),multi:Boolean(room.multi),
    nextGame:room.nextGame&&{game:room.nextGame.game,size:room.nextGame.size,...(room.nextGame.afterMatch?{afterMatch:true}:{})},
    handInProgress:!room.lobby&&hand?.phase!=='result',seats:room.seats.map((p,i)=>({name:seatName(p,i),avatar:p.avatar||'',bot:Boolean(p.bot),botNumber:p.botNumber??(p.bot?room.seats.slice(0,i+1).filter(s=>s.bot).length:undefined),
      ...(selectableBots(room)&&p.bot?{difficulty:p.difficulty??'medium'}:{}),
      away:!p.bot&&actingBot(p),
      ...(room.groupId&&!room.lobby&&p.left?{leftTable:true}:{}),
      ...(room.groupId&&!room.lobby&&groupSeatOffline(p,now)?{offline:true}:{})})),
    roster:people(room).map(p=>({pick:selectionId(p),name:p.name,avatar:p.avatar||'',you:p===member,
      host:room.mode==='private'?p.id===room.owner:p===owner,coHost:p.id===room.coHost,
      seated:room.seats.includes(p),away:actingBot(p),
      ...(room.groupId&&!room.lobby&&room.seats.includes(p)&&groupSeatOffline(p,now)?{offline:true}:{})})),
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
  return {game,size,players:picks,bots,...(game==='fasterFinger'?{quizConfig:readQuizSettings(body,quizConfig(room))}:{}),multi:game==='zhabbu'&&body.multi===true,
    ...(game==='fillFifteen'?{range:fillFifteenRange(body.range??(room.game===game?room.fillFifteenRange:undefined))}:{})};
}
const switchReady=(room,g)=>Boolean(room.nextGame&&(!room.nextGame.afterMatch||!g||completed(g)));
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
  fastForwardSeats.delete(room);
  const roster=people(room), previous=[...room.seats,...(room.waiting||[])];
  const players=roster.filter(p=>selection.players.includes(selectionId(p)));
  const bots=room.seats.filter(p=>p.bot&&selection.bots.includes(selectionId(p)));
  room.seats=previous.filter(p=>players.includes(p)||bots.includes(p));
  room.waiting=roster.filter(p=>!players.includes(p));
  const switchingQuiz=room.game!==selection.game&&quizGame(selection.game);
  room.game=selection.game;room.size=selection.size;room.multi=selection.multi;
  if(switchingQuiz)room.autoFill=room.mode==='solo';
  if(selection.game==='fillFifteen')room.fillFifteenRange=selection.range;
  if(selection.game==='fasterFinger')setQuizConfig(room,selection.quizConfig??{category:selection.category??0});
  room.nextGame=null;room.nextSeats=null;room.groupSwitchAt=null;room.lobby=true;room.seatingLocked=false;
  if(selection.setup)applyGroupSetup(room,selection.setup);
  if(autoFill(room))fillBots(room);
}
function start(room,{fastForward=false,includeWaiting=false}={}){
  if(!room.game) fail('Choose a game before starting.');
  const last=current(room);
  if(last?.key==='poker'&&last.pausedAt!=null)fail('Resume poker first.',409);
  if(!room.lobby&&last&&last.phase!=='result') fail('A hand is already in progress.');
  if(!fastForward&&last?.recapUntil>Date.now())fail('The last hand is still on the table. Try again in a moment.',409);
  if(room.nextSeats&&last?.phase==='result'&&(includeWaiting||completed(last)||room.nextSeats.afterHand)){
    const selection=nextSeatSelection(room,room.nextSeats);
    if(!access(room.game).enabled)fail('New matches for this game are temporarily paused.',503);
    if(!autoFill(room)&&selection.players.length+selection.bots.length<selection.size)
      fail('Fill the empty seats with friends or bots first.');
    applySelection(room,selection);
  }
  if(quizGame(room.game)&&room.seats.some(p=>p.left))fail('A player has left. Return to the lobby before starting a new question.');
  if(room.seats.length!==room.size) fail('Fill the empty seats with friends or bots first.');
  const seated=lineup(room);
  if(room.mode==='private'&&!room.seats.some(p=>!p.bot&&!p.left)) fail('Choose at least one person to play.');
  const sameSeats=last?.lineup===undefined?last?.n===room.size:last.lineup===seated;
  const range=room.game==='fillFifteen'?room.fillFifteenRange??last?.range??rulesFor('fillFifteen').range:null;
  const sameVariant=room.game==='fillFifteen'?last?.range===range:
    room.game==='fasterFinger'?true:
    room.game!=='zhabbu'||Boolean(last?.config?.multi)===Boolean(room.multi);
  const updatedRules=room.game!=='mendhi'||Boolean(last?.maxTricks);
  const previous=last?.phase==='result'&&sameSeats&&sameVariant&&updatedRules?last:undefined;
  if(!access(room.game).enabled&&(!previous||previous.matchWinners.length))fail('New matches for this game are temporarily paused.',503);
  const continuing=previous&&!previous.matchWinners.length&&!previous.exhausted;
  const config=room.ranked?rankedRules(room.game):continuing?{...defaults(room.game),...previous.config}:{...rulesFor(room.game),...room.groupRules};
  room.previousRound=previous&&!previous.matchWinners.length?previous:null;
  delete room.pokerShowUntil;
  room.matches[room.game]=newGame(room.game,room.size,room.game==='fillFifteen'?{...config,range}:room.game==='poker'?{...config,...room.pokerSettings}:
    room.game==='zhabbu'?{...config,multi:Boolean(room.multi)}:room.game==='fasterFinger'?{...config,...quizConfig(room)}:config,previous);
  current(room).lineup=seated;
  if(room.groupId){
    current(room).groupMatch=continuing?(previous.groupMatch??randomUUID()):randomUUID();
    current(room).groupAssisted=Boolean(continuing&&previous.groupAssisted);
  }
  if(room.game==='poker')pokerSession(room);
  if(current(room).phase==='result'){
    current(room).recapUntil=Date.now()+handPreviewDuration;
    finishSessionHand(room,current(room));
  }
  room.lobby=false;room.dealAt=null;room.nextBot=Date.now()+650;room.checkedClaim=null;
  if(room.ranked){room.ranked.nextAt=null;room.ranked.turn=null;}
}
function nextSeatSelection(room,{size,players}){
  const seated=room.seats.filter(p=>!p.bot&&!p.left).map(selectionId);
  return tableSelection(room,{game:room.game,size,players:[...new Set([...seated,...players])],multi:room.multi});
}
function advanceFastForward(room,seat){
  // Yield between batches so large chip stacks and long Zhabbu rounds cannot block other tables.
  const until=performance.now()+8;
  for(let step=0;step<96&&performance.now()<until;step++){
    const game=current(room);
    if(!canFastForward(room,game,seat))break;
    if(game.phase==='result')start(room,{fastForward:true});
    else{
      const action=tableBotMove(room,game,game.turn);
      if(!action)throw Error('No legal move for fast forward.');
      applyBotMove(room,game,game.turn,action);
    }
  }
}
function matchQueue(id){
  const entry=queues.get(id);
  if(!entry){
    const room=[...rooms.values()].find(r=>r.mode==='public'&&r.seats.some(p=>p.id===id)&&Date.now()-r.updated<90000);
    return room?view(room,id):{};
  }
  if(!publicEnabled(entry.game)){queues.delete(id);return {};}
  const now=Date.now();
  entry.seen=now;
  const group=[...queues.entries()].filter(([,q])=>q.game===entry.game&&q.size===entry.size&&Boolean(q.multi)===Boolean(entry.multi)&&q.range===entry.range&&now-q.seen<15000).slice(0,entry.size);
  const fill=group.length<entry.size&&group.every(([,q])=>q.allowBots&&now-q.since>=20000);
  if(group.length===entry.size||fill){
    const seats=group.map(([guest])=>person(guest,guests.get(guest).name,guests.get(guest).avatar));
    const room=makeRoom(entry.game,entry.size,seats,'public');
    room.multi=Boolean(entry.multi);
    if(entry.game==='fillFifteen')room.fillFifteenRange=entry.range;
    fillBots(room);
    group.forEach(([guest])=>queues.delete(guest));
    start(room);save();
    return view(room,id);
  }
  return {queued:true,count:group.length,size:entry.size,allowBots:entry.allowBots,...(entry.game==='zhabbu'?{multi:Boolean(entry.multi)}:{})};
}
async function gameAPI(body,req){
  const {action,game,size,code}=body;
  const requested=rooms.get(code),rankedRoom=requested?.ranked;
  if(body.group&&code&&!requested)fail('Table not found.',404);
  let groupMember=null;
  if(requested?.groupId&&action!=='guest'){
    groupMember=(await groups.resolve(requested.groupId,req)).member;
    if(rooms.get(code)!==requested)fail('Table not found.',404);
    if(['queue','status','cancel','create','solo'].includes(action))fail('Use the group lobby to open a table.',403);
  }
  const signed=rankedRoom?ranked.user(req):null;
  const id=groupMember?groupSeat(groupMember.id):rankedRoom?'rank:'+signed?.uid:body.id;
  if(rankedRoom){
    if(!signed)fail('Sign in to resume your ranked table.',401);
    if(!['join','get','move','pokerShow','pokerSession','leave','report','fastForward','changeAvatar'].includes(action))
      fail('Ranked table settings are fixed.',403);
    if(rankedRoom.status!=='playing'&&action==='move')
      fail('This ranked match has ended.',409);
  }
  if(action==='guest'){
    const name=typeof body.name==='string'?body.name.trim().slice(0,24):'';
    if(!name) fail('Enter a nickname.');
    const key=guests.has(id)?id:randomUUID();
    const avatar=body.avatar===undefined?(guests.get(key)?.avatar??''):validateAvatar(body.avatar);
    guests.set(key,{name,avatar,seen:Date.now()});save();
    return {id:key,name,avatar};
  }
  const guest=groupMember??(rankedRoom?signed:guests.get(id));
  if(!guest) fail('Enter your nickname first.',401);
  if(!groupMember)guest.seen=Date.now();
  if(action==='queue'){
    checkGame(game,size);
    if(!publicEnabled(game)) fail('Public matching for this game is paused.',503);
    if(game==='fillFifteen'&&size<2)fail('Choose at least two seats for public play.');
    queues.set(id,{game,size,...(game==='fillFifteen'?{range:fillFifteenRange(body.range)}:{}),multi:game==='zhabbu'&&body.multi===true,allowBots:body.allowBots===true,since:Date.now(),seen:Date.now()});
    return matchQueue(id);
  }
  if(action==='status') return matchQueue(id);
  if(action==='cancel'){queues.delete(id);return {};}
  if(action==='create'||action==='solo'){
    if(!controls.allowed(action==='solo'?'soloRooms':'privateRooms'))fail('New rooms of this type are temporarily paused.',503);
    const pending=action==='create'&&game==null&&size==null;
    if(!pending) checkGame(game,size);
    const difficulty=action==='solo'?(quizGame(game)?'medium':botDifficulty(body.difficulty)):null;
    const range=game==='fillFifteen'?fillFifteenRange(body.range):null;
    queues.delete(id);
    const room=makeRoom(pending?null:game,pending?8:size,[person(id,guest.name,guest.avatar)],action==='solo'?'solo':'private');
    if(difficulty)room.botDifficulty=difficulty;
    if(game==='zhabbu')room.multi=body.multi===true;
    if(game==='fillFifteen')room.fillFifteenRange=range;
    if(game==='fasterFinger'){setQuizConfig(room,readQuizSettings(body));room.autoFill=action==='solo';}
    if(!pending&&(action==='solo'||autoFill(room)))fillBots(room);
    if(action==='solo')start(room);
    save();return view(room,id);
  }
  const room=rooms.get(code);
  if(!room) fail('Table not found.',404);
  let seat=room.seats.findIndex(p=>p.id===id);
  let member=room.seats[seat]||room.waiting?.find(p=>p.id===id);
  if(action==='join'){
    if(!member||member.left){
      await protectRoom(room,body.password,id);
      if(rooms.get(code)!==room)fail('Table not found.',404);
      seat=room.seats.findIndex(p=>p.id===id);
      member=room.seats[seat]||room.waiting?.find(p=>p.id===id);
      if(room.joinsLocked&&!member)fail('This table is closed to new guests.',403);
      if(room.mode!=='private'&&!member)fail('This table is private to its players.');
      queues.delete(id);
      if(member){delete member.left;if(!rankedRoom)member.avatar=guest.avatar;}
      else {
        member=person(id,guest.name,guest.avatar);
        const eligible=openSeating(room)&&!(room.groupId&&body.watch===true);
        const bot=eligible?room.seats.findLastIndex(p=>p.bot):-1;
        if(eligible&&room.seats.length<room.size)room.seats.push(member);
        else if(bot>=0)room.seats[bot]=member;
        else (room.waiting??=[]).push(member);
      }
      fastForwardSeats.delete(room);
      save();
    }else if(room.groupId&&seat<0&&body.watch!==true&&openSeating(room)){
      const bot=room.seats.findLastIndex(p=>p.bot);
      if(room.seats.length<room.size||bot>=0){
        room.waiting=room.waiting.filter(row=>row!==member);
        if(room.seats.length<room.size)room.seats.push(member);
        else room.seats[bot]=member;
        save();
      }
    }
    return view(room,id);
  }
  if(!member||member.left) fail('Join the table first.',403);
  if(action==='get') return view(room,id);
  if(action==='changeAvatar'){
    if(room.groupId)fail('Edit your profile from the group.');
    member.avatar=validateAvatar(body.avatar);
    if(!rankedRoom)guest.avatar=member.avatar;
    save();return view(room,id);
  }
  if(action==='renameTeam'){
    if(game!==room.game||!editableTeams(room,member,seat).includes(body.team))fail('You cannot rename this team.',403);
    const name=typeof body.name==='string'?body.name.trim().normalize('NFC'):null;
    if(name===null||name.length>24||/[\p{Cc}\p{Bidi_Control}]/u.test(name))fail('Use up to 24 characters for a team name.');
    const names=((room.teamNames??={})[game]??=['','']);
    names[body.team]=name;
    save();return view(room,id);
  }
  if(action==='pokerSession') return {poker:pokerSessionView(room,member)};
  if(action==='chat'){
    if(room.chatMuted||(room.mode==='public'&&!controls.allowed('publicReactions')))fail('Chat is paused at this table.',403);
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
  const previouslyOffline=groupPresence.get(room)?.offline.has(id);
  member.seen=Date.now();
  room.updated=Date.now();
  if(action==='leave'){
    if(room.groupId&&!room.lobby&&seat>=0&&!previouslyOffline)
      addGroupPresence(updateGroupPresence(room,member.seen),member,'left',member.seen);
    if(fastForwardSeats.get(room)===seat)fastForwardSeats.delete(room);
    if(room.ranked){
      if(room.ranked.status==='playing'){member.abandon=true;ranked.finish(room,current(room),seat);}
      save();
      return {};
    }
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
    if(room.mode==='private'){
      if(room.coHost===id)delete room.coHost;
      if(room.owner===id)room.owner=people(room).find(p=>p.id===room.coHost)?.id??hostPerson(room)?.id;
      if(room.coHost===room.owner)delete room.coHost;
      if(room.nextSeats?.players.includes(selectionId(member)))room.nextSeats=null;
    }
    save();return {};
  }
  const g=current(room);
  if(action==='fastForward'){
    if(body.enabled===false&&fastForwardSeats.get(room)===seat)fastForwardSeats.delete(room);
    else if(body.enabled===true){
      if(!canFastForward(room,g,seat))fail('Fast forward is unavailable at this table.',403);
      if(body.deal!==g.tableDeal?.id)fail('The hand has changed. Please use the current controls.',409);
      if(room.ranked&&ranked.tick(room,g,Date.now())){save();fail('This ranked match has ended.',409);}
      fastForwardSeats.set(room,seat);
    }else if(body.enabled!==false||seat<0)fail('Fast forward is unavailable at this table.',403);
    return view(room,id);
  }
  if(action==='pokerShow'){
    const hand=g;
    if(seat<0||member.bot||room.lobby||hand?.key!=='poker'||hand.dealId!==body.dealId)
      fail('Card reveal is unavailable.');
    pokerShow(hand,seat,body.choice);
    if(body.choice!=='muck'){
      if(room.dealAt)room.dealAt=Math.max(room.dealAt,Date.now()+pokerDealDelay);
      if(room.ranked?.nextAt)room.ranked.nextAt=Math.max(room.ranked.nextAt,Date.now()+pokerDealDelay);
      hand.recapUntil=Math.max(hand.recapUntil??0,Date.now()+pokerDealDelay);
    }
  }else if(action==='move'){
    if(seat<0||room.lobby||!g) fail('You need a seat in the current hand.');
    if(fastForwardSeats.has(room))fail('Stop fast forward to play a card.',409);
    if(room.ranked&&ranked.tick(room,g,Date.now())){save();fail('This ranked match has ended.',409);}
    if(g.key==='poker'&&body.dealId!==undefined&&body.dealId!==g.dealId)fail('The hand has changed. Please use current controls.',409);
    if(g.key==='fasterFinger'&&(body.roundId!==g.roundId||body.stageId!==g.stageId))return view(room,id);
    if(g.key==='fillFifteen'&&body.turnId!==fillFifteenTurnId(g))return view(room,id);
    if(g.key==='badaam'&&body.turnId!==undefined&&body.turnId!==badaamTurnId(g))return view(room,id);
    if(tickRoom(room,g)){
      syncDeal(room,g);save();
      if(g.key==='badaam'||g.key==='fasterFinger')return view(room,id);
      fail('The turn expired. Please use the current controls.');
    }
    const delay=applyMove(room,g,seat,body.move,body.value);
    if(!['checkFold','callAny'].includes(body.move))room.nextBot=Date.now()+delay;
  }else{
    if(!canManage(room,member)) fail('Only the host can do that.',403);
    if(g?.key==='poker'&&g.pausedAt!=null&&['start','resetPoker','lobby','switchGame','openNext','pokerAuto'].includes(action))fail('Resume poker first.',409);
    if(fastForwardSeats.has(room)&&['start','resetPoker'].includes(action))fail('Stop fast forward first.',409);
    if(action==='roomPassword'||action==='coHost'){
      if(room.mode!=='private'||room.owner!==id)fail('Only the room owner can do that.',403);
      if(action==='coHost'){
        const nominee=people(room).find(p=>p!==member&&selectionId(p)===body.player);
        if(body.player===null)delete room.coHost;
        else if(!nominee)fail('Choose someone in the room.');
        else room.coHost=nominee.id;
      }else{
        if(body.password===''&&room.password)delete room.password;
        else if(body.password!==''){
          if(!validRoomPassword(body.password))fail('Use a room password of 4–64 characters.');
          const salt=randomBytes(16).toString('hex');
          const hash=await derivePassword(body.password,salt,32);
          if(rooms.get(code)!==room||room.owner!==id)fail('Only the room owner can do that.',403);
          room.password=salt+':'+hash.toString('hex');
        }
      }
    }else if(action==='addPlayers'||action==='cancelSeats'){
      if(room.mode!=='private'||!room.game)fail('Choose a game in a private room.');
      if(action==='cancelSeats')room.nextSeats=null;
      else {
        const players=body.players;
        if(!Array.isArray(players)||!players.length||new Set(players).size!==players.length||
           !players.every(pick=>room.waiting.some(p=>selectionId(p)===pick)))fail('Choose one or more waiting players.');
        const selection=nextSeatSelection(room,{size,players});
        if(openSeating(room))applySelection(room,selection);
        else{
          if(!autoFill(room)&&selection.players.length+selection.bots.length<size)fail('Fill the empty seats with friends or bots first.');
          room.nextGame=null;
          room.nextSeats={size,players,afterHand:body.afterHand===true};
        }
      }
    }else if(action==='pokerPause'){
      if(room.game!=='poker'||room.lobby||!g||typeof body.paused!=='boolean')fail('Choose an active poker table.');
      if(fastForwardSeats.has(room))fail('Stop fast forward first.',409);
      const now=Date.now();
      if(body.paused&&g.pausedAt==null){
        tickRoom(room,g,now);
        syncDeal(room,g,now);
        g.pausedDealMs=room.dealAt==null?null:Math.max(0,room.dealAt-now);
        g.pausedBotMs=Math.max(0,(room.nextBot??now)-now);
        pausePoker(g,true,now);
        room.dealAt=null;
      }else if(!body.paused&&g.pausedAt!=null){
        const elapsed=now-g.pausedAt;
        pausePoker(g,false,now);
        if(g.pausedDealMs!=null&&!room.pokerPaused)room.dealAt=now+g.pausedDealMs;
        room.nextBot=now+(g.pausedBotMs??0);
        if(room.groupSwitchAt)room.groupSwitchAt+=elapsed;
        delete g.pausedDealMs;delete g.pausedBotMs;
      }
    }else if(action==='pokerAuto'){
      if(room.game!=='poker'||typeof body.paused!=='boolean')fail('Choose a poker dealing preference.');
      if(Boolean(room.pokerPaused)!==body.paused)room.dealAt=null;
      room.pokerPaused=body.paused;
    }else if(action==='quizSettings'){
      if(!quizGame(room.game))fail('Choose Faster Finger First first.');
      if(g&&body.roundId!==g.roundId)fail('The question has changed. Reopen quiz settings.',409);
      if(!quizEditable(g))fail('Quiz settings can change only after a full rotation.');
      const settings=readQuizSettings(body.settings??{},quizConfig(room));
      if(quizActive(g)&&settings.goal!==normalizeQuizSettings(g.config).goal)fail('The winning points are fixed until the next match.');
      setQuizConfig(room,settings);
    }else if(action==='pokerSettings'){
      if(room.game!=='poker')fail('Choose poker first.');
      const config={...rulesFor('poker'),...room.pokerSettings};
      for(const key of ['chips','smallBlind','bigBlind','seconds','hands']){
        if(Object.hasOwn(body.settings||{},key))config[key]=body.settings[key];
      }
      pokerConfig(config);room.pokerSettings=config;
    }else if(action==='resetPoker'){
      if(room.game!=='poker'||g?.phase!=='result')fail('Finish the current poker hand first.');
      if(room.nextSeats)start(room,{includeWaiting:true});
      else {delete room.matches.poker;start(room);}
    }else if(action==='start') {
      if(body.roundId&&['fillFifteen','fasterFinger'].includes(g?.key)&&g.roundId!==body.roundId)return view(room,id);
      if((room.groupId||!room.lobby)&&switchReady(room,g))fail('Open or cancel the queued game first.');
      start(room);
    }
    else if(action==='lobby'){
      if(room.mode!=='private'||(!room.lobby&&g?.phase!=='result')) fail('Finish the current hand first.');
      fastForwardSeats.delete(room);
      room.lobby=true;
      room.seatingLocked=Boolean(g&&(!completed(g)||room.nextSeats));
      if(!room.seatingLocked&&room.game&&!room.nextSeats){
        room.seats=room.seats.filter(p=>!p.left);
        seatWaiting(room,true);
      }
    }else if(['settings','queueGame','openNext','switchGame','cancelNext'].includes(action)){
      const soloSwitch=room.mode==='solo'&&action==='switchGame';
      if(room.mode!=='private'&&!soloSwitch)fail('Choose games in a private room.');
      const playing=!room.lobby&&g?.phase!=='result';
      if(action==='cancelNext'){room.nextGame=null;room.groupSwitchAt=null;}
      else if(action==='openNext'){
        if(playing||!switchReady(room,g))fail(room.groupId?'Finish the current match before switching.':'Finish the current hand and queue the next game first.');
        checkGame(room.nextGame.game,room.nextGame.size);
        applySelection(room,room.nextGame);
      }else{
        if(playing&&action==='switchGame'&&Object.hasOwn(body,'expectedDeal')&&g?.tableDeal?.id!==body.expectedDeal)
          fail('A new hand has started. Reopen Change game to confirm.',409);
        const selection=tableSelection(room,quizGame(game)&&body.rules?{...body,...body.rules}:body);
        if(game===room.game&&quizGame(game)&&quizActive(g)){
          if(!quizEditable(g))selection.quizConfig=quizConfig(room);
          selection.quizConfig.goal=normalizeQuizSettings(g.config).goal;
        }
        if(room.groupId){
          const rules=body.rules??(game===room.game?{...room.groupRules,...(game==='poker'?room.pokerSettings:{})}:undefined);
          selection.setup=groupSetup({game,size,multi:selection.multi,autoFill:autoFill(room),difficulty:room.botDifficulty,rules:quizGame(game)?{...rules,...selection.quizConfig}:rules});
          if(action==='queueGame')selection.afterMatch=true;
        }
        if(action==='queueGame'){room.nextSeats=null;room.nextGame=selection;room.groupSwitchAt=null;}
        else {
          if(playing&&action!=='switchGame')fail('Queue the game or confirm ending this hand.');
          if(room.groupId&&g&&!completed(g)&&action==='switchGame'){
            delete room.matches[room.game];room.previousRound=null;
          }else if(playing){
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
        addBot(room,false,botDifficulty(body.difficulty));
      }else if(action==='botDifficulty'){
        const bot=room.seats[body.index];
        if(!Number.isInteger(body.index)||!bot?.bot)fail('Choose a bot.');
        if(quizGame(room.game))fail('Change Bot skill in quiz settings instead.');
        bot.difficulty=botDifficulty(body.difficulty);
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
function adminSnapshot(){
  const now=Date.now();
  const listings=[...rooms.values()].map(room=>({code:room.code,game:room.game,players:room.seats.length,size:room.size,
    humans:room.seats.filter(seat=>!seat.bot&&!seat.left&&!actingBot(seat,now)).length,
    mode:room.mode,lobby:room.lobby,updated:room.updated,rankedStatus:room.ranked?.status??null,
    joinsLocked:Boolean(room.joinsLocked),chatMuted:Boolean(room.chatMuted),messages:room.chat?.length??0}));
  return {version,settings:controls.current.settings,announcement:controls.announcement(now),
    setup:{storage:controls.storage,google:admin.google,ranked:Boolean(firebase),adConfigured:Boolean(commerceConfig.ads),
      adServing:commerce.adsEnabled,billing:commerceConfig.billing?.mode??'off',salesConfigured:Boolean(commerceConfig.billing?.sales),salesOpen:commerce.salesEnabled},
    counters:{...stats.snapshot(),rooms:listings.length,connected:listings.reduce((sum,row)=>sum+row.humans,0),
      publicQueue:queues.size,rankedQueue:ranked.queued},
    rules:Object.fromEntries(Object.keys(catalog).map(k=>[k,rulesFor(k)])),
    games:Object.fromEntries(Object.entries(catalog).map(([key,{name,fields}])=>[key,{name,fields}])),
    availability:Object.fromEntries(Object.keys(catalog).map(k=>[k,access(k)])),
    reports:reports.map(({key,code,reason,at,outcome})=>({key,code,reason,at,outcome:outcome??'open'})).reverse(),
    history:Object.fromEntries(Object.entries(controls.current.ruleHistory).map(([k,v])=>[k,v.length])),
    rooms:listings.sort((a,b)=>b.updated-a.updated).slice(0,200),audit:[...controls.current.audit].reverse()};
}
async function adminAPI(req,res,body){
  admin.csrf(req);
  const action=body.action;
  if(action==='login')return admin.login(req,res,body);
  const session=admin.user(req);
  if(!session)fail('Sign in as admin.',401);
  if(action==='logout')return admin.logout(req,res,session);
  if(action==='get')return adminSnapshot();
  const update=(label,detail,change)=>controls.update(session.actor,label,detail,change);
  if(action==='setting'){
    if(!Object.hasOwn(switches,body.key)||typeof body.enabled!=='boolean')fail('Choose a valid site setting.');
    await update('Site setting',body.key+' '+(body.enabled?'enabled':'paused'),next=>{next.settings[body.key]=body.enabled;});
  }else if(action==='announcement'){
    const title=typeof body.title==='string'?body.title.trim():'', text=typeof body.text==='string'?body.text.trim():'';
    if(title.length>80||text.length>280||(!title&&text)||![0,60,240,1440,10080].includes(body.minutes))fail('Choose a title, a short message and a valid duration.');
    await update(title?'Published announcement':'Removed announcement',title,next=>{
      next.announcement=title?{title,text,until:expiresOf(Date.now(),body.minutes)}:null;
    });
  }else if(['close','roomLock','roomMute','clearChat'].includes(action)){
    const room=rooms.get(body.code);
    if(!room)fail('Table not found.',404);
    if(action==='close'&&room.ranked?.status==='pending')fail('This table is saving a ranked result. Try again after it settles.',409);
    if(action==='roomLock'&&room.mode!=='private')fail('Only friend rooms accept new guests.');
    if(['roomLock','roomMute'].includes(action)&&typeof body.enabled!=='boolean')fail('Choose a room setting.');
    await update({close:'Closed table',roomLock:'Changed invite access',roomMute:'Changed chat access',clearChat:'Cleared table chat'}[action],
      room.code+(['roomLock','roomMute'].includes(action)?body.enabled?' · restricted':' · open':''));
    if(action==='close'){
      if(room.ranked?.status==='playing')ranked.noContest(room);
      else if(room.ranked?.status!=='pending')rooms.delete(room.code);
    }else if(action==='roomLock')room.joinsLocked=body.enabled;
    else if(action==='roomMute')room.chatMuted=body.enabled;
    else room.chat=[];
    save();
  }else if(action==='reportStatus'||action==='dismiss'){
    const report=reports.find(row=>row.key===body.key);
    const outcome=action==='dismiss'?'dismissed':body.outcome;
    if(!report)fail('Report not found.',404);
    if(!['open','reviewed','dismissed'].includes(outcome))fail('Choose a report status.');
    await update('Report '+outcome,report.code);
    report.outcome=outcome;save();
  }else{
    const game=body.game;
    if(!Object.hasOwn(catalog,game))fail('Choose a game.');
    const name=catalog[game].name;
    if(action==='availability'){
      const {enabled,public:open,ranked:competitive=open}=body;
      if([enabled,open,competitive].some(value=>typeof value!=='boolean'))fail('Choose valid settings.');
      await update('Game availability',name,next=>{next.availability[game]={enabled,public:open,ranked:competitive};});
    }else if(action==='restore'){
      await update('Restored previous rules',name,next=>{next.ruleHistory[game]?.pop();});
    }else if(action==='save'||action==='resetRules'){
      const rules=action==='resetRules'?defaults(game):validatedRules(game,body.rules);
      await update(action==='save'?'Saved rules':'Reset rules to defaults',name,next=>{
        next.ruleHistory[game]=[...(next.ruleHistory[game]??[]).slice(1-ruleLimit),{rules,at:Date.now()}];
      });
    }else fail('Unknown admin action.');
    return {rules:rulesFor(game)};
  }
  return {};
}
function validatedRules(game,input){
  const help=typeof input?.help==='string'?input.help.trim():'';
  if(!help||help.length>2500)fail('Rulebook text must be 1 to 2,500 characters.');
  const rules={help};
  for(const [key,field] of Object.entries(catalog[game].fields)){
    const value=input[key];
    if(typeof field.value==='boolean'?typeof value!=='boolean':!Number.isInteger(value)||value<field.min||value>field.max)fail('Check '+field.label+'.');
    rules[key]=value;
  }
  if(game==='poker')pokerConfig(rules);
  if(game==='fasterFinger')rules.genreSchema=FFF_GENRE_SCHEMA;
  return rules;
}
setInterval(()=>{
  const now=Date.now();
  let changed=false;
  for(const [code,room] of rooms){
    if(now-room.updated>4*3600000){rooms.delete(code);changed=true;continue;}
    updateGroupPresence(room,now);
    if(room.lobby)continue;
    const g=current(room);
    if(!g)continue;
    if(g.key==='poker'&&g.pausedAt!=null)continue;
    if(room.nextGame?.afterMatch&&completed(g)){
      if(!room.groupSwitchAt){room.groupSwitchAt=now+5000;changed=true;}
      if(now>=room.groupSwitchAt&&access(room.nextGame.game).enabled){
        const present=new Set(people(room).map(selectionId));
        if(room.nextGame.players.some(pick=>present.has(pick))){
          applySelection(room,room.nextGame);changed=true;continue;
        }
      }
    }
    if(room.groupId&&!room.seats.some(seat=>!seat.left&&!actingBot(seat,now)))continue;
    if(room.ranked){
      if(ranked.tick(room,g,now))changed=true;
      if(room.ranked.status!=='playing'){fastForwardSeats.delete(room);continue;}
    }
    const fastSeat=fastForwardSeats.get(room);
    if(fastSeat!==undefined){
      if(canFastForward(room,g,fastSeat)&&!actingBot(room.seats[fastSeat],now)){
        try{advanceFastForward(room,fastSeat);}
        catch(error){fastForwardSeats.delete(room);console.error('Fast forward stopped in room',code,error.message);}
        const hand=current(room);
        if(!canFastForward(room,hand,fastSeat))fastForwardSeats.delete(room);
        room.nextBot=now+650;
        syncDeal(room,hand,now);
        changed=true;
        continue;
      }
      fastForwardSeats.delete(room);
    }
    if(room.ranked){
      if(g.phase==='result'){
        room.ranked.nextAt??=now+5000;
        if(now>=room.ranked.nextAt){start(room);changed=true;}
        continue;
      }
      if(g.phase!=='challenge'&&!room.seats[g.turn].bot&&now-room.seats[g.turn].seen>=awayAfter){
        if(g.key==='poker')g.deadline=Math.max(g.deadline,now+1000);
        continue;
      }
    }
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
    // Quiz bots use their own scheduled decisions; disconnected humans are never replaced by bots.
    if(g.key==='fasterFinger'){
      if(g.phase==='result'){
        if(!completed(g)&&!g.exhausted&&!g.poolExhausted&&!fffRotationEnded(g)&&!switchReady(room,g)&&!room.nextSeats&&now>=(g.recapUntil??now)+4500&&room.seats.every(p=>p.bot||(!p.left&&!actingBot(p,now)))){
          try{start(room);changed=true;}catch(error){console.error('Quiz next question paused',error.message);}
        }
      }else if(tickRoom(room,g,now))changed=true;
      else if(room.seats.some(p=>!p.bot&&!p.left&&!actingBot(p,now))){
        try{
          const bots=room.seats.flatMap((p,i)=>p.bot?[i]:[]);
          const action=fffBotTurn(g,bots,now);
          if(action){applyBotMove(room,g,action.seat,action.move);changed=true;}
        }catch(error){console.error('Quiz bot error in room',code,error.message);}
      }
      continue;
    }
    if(g.phase==='result'||room.nextBot>now)continue;
    if(tickRoom(room,g,now)){syncDeal(room,g,now);changed=true;room.nextBot=now+500;continue;}
    let seat=g.turn;
    try{
      if(g.phase==='challenge'){
        if(room.checkedClaim===g.moves) continue;
        room.checkedClaim=g.moves;
        seat=room.seats.findIndex((p,i)=>i!==g.lastClaim.seat&&(room.ranked?p.bot:actingBot(p,now))&&tableBotMove(room,g,i));
        if(seat>=0){applyBotMove(room,g,seat,['challenge']);changed=true;room.nextBot=now+600;}
      }else if(room.ranked?room.seats[seat].bot:actingBot(room.seats[seat],now)){
        const bot=tableBotMove(room,g,seat);
        if(bot){room.nextBot=now+applyBotMove(room,g,seat,bot);syncDeal(room,g,now);changed=true;}
      }
    }catch(error){
      console.error('Bot error in room',code,error.message);
      room.nextBot=now+5000;
    }
  }
  ranked.sweep(now);
  groups.sweep(now);
  for(const [key,entry] of passwordAttempts)if(entry.until<=now)passwordAttempts.delete(key);
  for(const [id,q] of queues) if(now-q.seen>15000) queues.delete(id);
  admin.sweep(now);
  if(changed) save();
  if(groupResults.size)flushGroupResults(now);
},250).unref();
const security={
  'Content-Security-Policy':"default-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin'
};
const htmlText=value=>String(value).replace(/[&<>"']/g,character=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
function accountLink(session){
  const name=session?.name;
  const label=session?(name||'Profile'):'Sign in';
  const detail=name?'<small>Profile</small>':'';
  return '<a class="site-account" href="/profile"><span class="account-avatar" aria-hidden="true">'+
    (name?htmlText(Array.from(name)[0].toUpperCase()):'♠')+'</span><span>'+htmlText(label)+detail+'</span></a>';
}
function publicNotice(params){
  if(params.has('room')||params.has('ranked'))return '';
  const notice=controls.announcement(Date.now());
  if(!notice)return '';
  return '<aside class="site-announcement shell" id="site-announcement" aria-label="Patte announcement"'+
    (notice.until?' data-expire="'+notice.until+'"':'')+'><strong>'+htmlText(notice.title)+'</strong>'+
    (notice.text?'<p>'+htmlText(notice.text)+'</p>':'')+'</aside>';
}
function send(res,status,body,type='application/json; charset=utf-8',cache='no-store',page=''){
  const headers={...security,'Content-Type':type,'Cache-Control':cache};
  if(res.hasHeader('X-Robots-Tag'))headers['Referrer-Policy']='no-referrer';
  if((page==='/profile'||page===admin.routes?.page&&admin.google)&&firebase){
    const firebaseOrigin='https://'+firebase.config.authDomain;
    headers['Content-Security-Policy']+="; script-src 'self' https://www.gstatic.com https://apis.google.com; connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.googleapis.com "+firebaseOrigin+"; frame-src "+firebaseOrigin+" https://accounts.google.com https://apis.google.com";
    headers['Cross-Origin-Opener-Policy']='same-origin-allow-popups';
  }
  if(page==='/learn'&&commerce.adsEnabled){
    const google=" https://fundingchoicesmessages.google.com https://*.googlesyndication.com https://*.doubleclick.net https://*.google.com https://*.googletagservices.com";
    headers['Content-Security-Policy']+="; script-src 'self'"+google+" https://www.gstatic.com; connect-src 'self'"+google+
      "; frame-src 'self'"+google+"; img-src 'self' data:"+google+"; style-src-elem 'self' 'unsafe-inline' https://fonts.googleapis.com; style-src-attr 'unsafe-inline'";
    headers['Referrer-Policy']='strict-origin-when-cross-origin';
  }
  res.writeHead(status,headers);
  res.end(type.startsWith('application/json')?JSON.stringify(body):body);
}
const server=http.createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://localhost');
    const path=url.pathname;
    const adminAsset=adminAssets?.get(path), adminPost=path===admin.routes?.api;
    if(adminAsset||adminPost){
      if(!admin.hostMatches(req))fail('Not found.',404);
      res.setHeader('X-Robots-Tag','noindex, nofollow');
    }
    if(req.method==='GET'){
      if(adminAsset){
        const data=path===admin.routes.page?adminAsset.data.replaceAll('{{ASSET_BASE}}',admin.routes.page)
          .replace('{{API}}',admin.routes.api).replace('{{GOOGLE}}',htmlText(JSON.stringify(admin.google?firebase.config:null))):adminAsset.data;
        send(res,200,data,adminAsset.type,undefined,path);return;
      }
      if(path==='/api/stats'){send(res,200,stats.snapshot());return;}
      if(path==='/api/version'){send(res,200,{version});return;}
      if(path==='/ads.txt'&&commerce.adsText){send(res,200,commerce.adsText,'text/plain; charset=utf-8');return;}
      if(path==='/'&&req.headers.accept?.includes('text/html')&&
        !/prefetch|prerender/i.test(req.headers['sec-purpose']||req.headers.purpose||''))stats.hit();
      if(path==='/ranked'&&(url.searchParams.has('account')||url.searchParams.get('resume')==='1')){
        const next=url.searchParams.get('account')==='premium'?'?next=premium':url.searchParams.has('resume')?'?next=ranked':'';
        res.writeHead(302,{Location:'/profile'+next,'Cache-Control':'no-store'});res.end();return;
      }
      const asset=assets.get(path);
      if(!asset) fail('Not found.',404);
      let page=asset.data;
      if(['/','/groups','/veranda','/ranked','/profile'].includes(path)){
        const player=ranked.user(req);
        page=page.toString().replace('<!--site-account-->',()=>accountLink(player));
        if(path==='/'||path==='/groups'||path==='/veranda'){
          const code=player?ranked.resumeCode(player.uid):null;
          page=page.replace('<!--site-announcement-->',()=>publicNotice(url.searchParams))
            .replace('<!--site-player-->',()=>player?'<template id="site-player" data-name="'+htmlText(player.name)+
              '"'+(code?' data-ranked="'+htmlText(code)+'"':'')+'></template>':'');
        }
      }
      if(path==='/learn'||path==='/privacy'){
        page=page.toString().replace('<!--support-->',commerceConfig.support?
          '<a href="mailto:'+commerceConfig.support+'">'+commerceConfig.support+'</a>':'');
      }
      if(path==='/learn'&&!commerce.adsEnabled)page=page.replace('  <script type="module" src="/learn-ads.mjs"></script>\n','');
      send(res,200,page,asset.type,asset.type==='image/webp'?'public, max-age=31536000, immutable':undefined,path);return;
    }
    if(req.method==='POST'&&path==='/api/razorpay/webhook'){
      if(!commerce.billingEnabled)fail('Not found.',404);
      const chunks=[];
      let size=0;
      for await(const chunk of req){size+=chunk.length;if(size>65536)fail('Request too large.',413);chunks.push(chunk);}
      send(res,200,await commerce.webhook(Buffer.concat(chunks),req.headers));return;
    }
    if(req.method!=='POST'||(!adminPost&&!['/api','/api/catalog','/api/ranked','/api/premium','/api/groups','/api/kootneeti'].includes(path))) fail('Not found.',404);
    if(!req.headers['content-type']?.startsWith('application/json')) fail('Use JSON.',415);
    if(req.headers['sec-fetch-site']==='cross-site') fail('Cross-site request denied.',403);
    let data='';
    for await(const chunk of req){data+=chunk;if(data.length>14000) fail('Request too large.',413);}
    let body;
    try{body=JSON.parse(data);}catch{fail('Invalid JSON.');}
    if(!body||typeof body!=='object'||Array.isArray(body)) fail('Invalid request.');
    const result=path==='/api/catalog'?Object.fromEntries(Object.entries(catalog).map(([key,g])=>[key,{...g,rules:rulesFor(key).help,defaults:rulesFor(key),available:access(key).enabled,
        rankedAvailable:Object.hasOwn(formats,key)&&access(key).enabled&&access(key).ranked&&controls.allowed('rankedMatching')}])):
      adminPost?await adminAPI(req,res,body):path==='/api/ranked'?await ranked.api(req,res,body):
      path==='/api/premium'?await commerce.api(req,res,body):path==='/api/groups'?await groups.api(req,res,body):path==='/api/kootneeti'?await kootneeti.api(req,body):await gameAPI(body,req);
    if(path==='/api/ranked'&&(commerce.billingEnabled||commerceConfig.ads)&&['login','logout'].includes(body.action))
      rememberBillingAccount(req,res,body.action==='login');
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
