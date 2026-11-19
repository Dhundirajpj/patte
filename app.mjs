import {makeStats} from './stats.mjs';
import http from 'node:http';
import {pokerConfig} from './poker.mjs';
import {randomUUID,randomBytes,timingSafeEqual,createHash} from 'node:crypto';
import {readFileSync,writeFileSync,renameSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {catalog,defaults,isTeam,newGame,gameView,botMove,move,tick} from './games.mjs';

const root=fileURLToPath(new URL('./',import.meta.url));
const assets=new Map([
  ['/','site.html','text/html; charset=utf-8'],['/style.css','style.css','text/css; charset=utf-8'],
  ['/locales.js','locales.js','text/javascript; charset=utf-8'],
  ['/client.js','client.js','text/javascript; charset=utf-8']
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
function trackResult(game, action){
  const before=completed(game);
  const result=action();
  if(!before&&completed(game))stats.game();
  return result;
}
function applyMove(game, seat, action, value) {
  const priorTrick = game.lastTrick;
  trackResult(game,()=>move(game,seat,action,value));
  if (game.lastTrick && game.lastTrick !== priorTrick) return 1550;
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
const botSeat=i=>({bot:true,name:'Bot '+(i+1)});
const person=(id,name)=>({id,name,seen:Date.now()});
const names=room=>room.seats.map(seatName);
const current=room=>room.matches[room.game];
function checkGame(game,size){
  if(!Object.hasOwn(catalog,game)||!catalog[game].sizes.includes(size)) fail('Choose a game and a valid table size.');
  if(!access(game).enabled) fail('This game is temporarily paused.',503);
}
function makeRoom(game,size,seats,mode){
  let code;
  do{code=randomBytes(4).toString('hex').toUpperCase();}while(rooms.has(code));
  const room={code,game,size,seats,mode,matches:{},lobby:true,updated:Date.now(),nextBot:0};
  rooms.set(code,room);
  return room;
}
function actingBot(seat,now=Date.now()){
  return seat.bot||now-(seat.seen||0)>=awayAfter;
}
function view(room,id){
  const seat=room.seats.findIndex(s=>s.id===id);
  if(seat<0) fail('Join the table first.',403);
  room.seats[seat].seen=Date.now();
  room.updated=Date.now();
  return {code:room.code,game:room.game,size:room.size,mode:room.mode,lobby:room.lobby,seat,
    pokerSettings:{...rulesFor('poker'),...room.pokerSettings},adminSeat:host(room),seats:room.seats.map((p,i)=>({name:seatName(p,i),bot:Boolean(p.bot),
      away:!p.bot&&actingBot(p)})),
    gameState:room.lobby?null:gameView(current(room),seat),
    chat:(room.chat||[]).map(({sender,text,key})=>({sender,text,key})),
    scorecards:Object.fromEntries(Object.entries(room.matches).map(([key,g])=>[key,g.points]))};
}
function host(room){
  const first=room.seats.findIndex(p=>!actingBot(p));
  return first>=0?first:room.seats.findIndex(p=>!p.bot);
}
function start(room){
  if(!room.game) fail('Choose a game before starting.');
  if(room.seats.length!==room.size) fail('Fill the empty seats with friends or bots first.');
  const previous=current(room);
  if(previous&&previous.phase!=='result') fail('A hand is already in progress.');
  const config=previous&&!previous.matchWinners.length?{...defaults(room.game),...previous.config}:rulesFor(room.game);
  room.matches[room.game]=newGame(room.game,room.size,room.game==='poker'?{...config,...room.pokerSettings}:config,previous);
  if(completed(current(room)))stats.game();
  room.lobby=false;room.nextBot=Date.now()+650;room.checkedClaim=null;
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
    while(seats.length<entry.size) seats.push(botSeat(seats.length));
    const room=makeRoom(entry.game,entry.size,seats,'public');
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
    if(action==='solo'){
      while(room.seats.length<size) room.seats.push(botSeat(room.seats.length));
      start(room);
    }
    save();return view(room,id);
  }
  const room=rooms.get(code);
  if(!room) fail('Table not found.',404);
  let seat=room.seats.findIndex(p=>p.id===id);
  if(action==='join'){
    if(seat<0){
      if(room.mode!=='private'||!room.lobby||room.seats.length>=room.size) fail('This table is full or already playing.');
      queues.delete(id);
      room.seats.push(person(id,guest.name));room.matches={};save();
    }
    return view(room,id);
  }
  if(seat<0) fail('Join the table first.',403);
  if(action==='get') return view(room,id);
  if(action==='chat'){
    const message=typeof body.text==='string'?body.text.trim():'';
    if(room.mode!=='private'&&(room.mode!=='public'||!['Nice hand','One sec','Well played'].includes(message)))
      fail('Only quick reactions are available at public tables.',403);
    if(!message||message.length>240)fail('Enter a message of up to 240 characters.');
    const now=Date.now();
    if(now-(room.seats[seat].lastChat||0)<1000)fail('Wait a second before sending another message.',429);
    room.seats[seat].lastChat=now;
    const entry={key:randomUUID(),sender:seatName(room.seats[seat],seat),text:message};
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
  room.seats[seat].seen=Date.now();
  room.updated=Date.now();
  if(action==='leave'){
    if(room.mode==='solo') rooms.delete(code);
    else if(room.lobby){
      room.seats.splice(seat,1);room.matches={};
      if(!room.seats.some(p=>!p.bot)) rooms.delete(code);
    }else room.seats[seat].seen=0;
    save();return {};
  }
  const g=current(room);
  if(action==='move'){
    if(room.lobby||!g) fail('The hand has not started.');
    if(trackResult(g,()=>tick(g))) {save();fail('The turn expired. Please use the current controls.');}
    room.nextBot=Date.now()+applyMove(g,seat,body.move,body.value);
  }else{
    if(seat!==host(room)) fail('Only the host can do that.',403);
    if(action==='pokerSettings'){
      if(room.game!=='poker')fail('Choose poker first.');
      const config={...rulesFor('poker'),...room.pokerSettings};
      for(const key of ['chips','smallBlind','bigBlind','seconds','hands']){
        if(Object.hasOwn(body.settings||{},key))config[key]=body.settings[key];
      }
      pokerConfig(config);room.pokerSettings=config;
    }else if(action==='resetPoker'){
      if(room.game!=='poker'||g?.phase!=='result')fail('Finish the current poker hand first.');
      delete room.matches.poker;start(room);
    }else if(action==='start') start(room);
    else if(action==='lobby'){
      if(room.mode!=='private'||g?.phase!=='result') fail('Finish the current hand first.');
      room.lobby=true;
    }else{
      if(!room.lobby||room.mode!=='private') fail('Change seats in the private lobby.');
      if(action==='settings'){
        checkGame(game,size);
        if(room.seats.filter(p=>!p.bot).length>size) fail('There are too many human players for that table.');
        while(room.seats.length>size){
          const lastBot=room.seats.findLastIndex(p=>p.bot);
          room.seats.splice(lastBot,1);room.matches={};
        }
        if(room.size!==size)room.matches={};
        room.game=game;room.size=size;
      }else if(action==='addBot'){
        if(!room.game) fail('Choose a game before adding bots.');
        if(room.seats.length===room.size) fail('The table is full.');
        room.seats.push(botSeat(room.seats.length));room.matches={};
      }else if(action==='removeBot'){
        if(!room.seats[body.index]?.bot) fail('Choose a bot.');
        room.seats.splice(body.index,1);room.matches={};
      }else if(action==='swap'){
        const {index,other}=body;
        if(!Number.isInteger(index)||!Number.isInteger(other)||!room.seats[index]||!room.seats[other]) fail('Choose two occupied seats.');
        [room.seats[index],room.seats[other]]=[room.seats[other],room.seats[index]];
        if(index===seat) room.seats[other].seen=Date.now();
        room.matches={};
      }else fail('Unknown action.');
    }
  }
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
    if(room.lobby||room.nextBot>now) continue;
    const g=current(room);
    if(!g||g.phase==='result') continue;
    if(trackResult(g,()=>tick(g,now))){changed=true;room.nextBot=now+500;continue;}
    let seat=g.turn;
    try{
      if(g.phase==='challenge'){
        if(room.checkedClaim===g.moves) continue;
        room.checkedClaim=g.moves;
        seat=room.seats.findIndex((p,i)=>i!==g.lastClaim.seat&&actingBot(p,now)&&botMove(g,i));
        if(seat>=0){trackResult(g,()=>move(g,seat,'challenge'));changed=true;room.nextBot=now+600;}
      }else if(actingBot(room.seats[seat],now)){
        const bot=botMove(g,seat);
        if(bot){room.nextBot=now+applyMove(g,seat,...bot);changed=true;}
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
function send(res,status,body,type='application/json; charset=utf-8'){
  res.writeHead(status,{...security,'Content-Type':type,'Cache-Control':'no-store'});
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
      send(res,200,asset.data,asset.type);return;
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
