import {createHash,randomBytes,randomUUID,scrypt,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import {Worker} from 'node:worker_threads';
import {characters} from './characters.mjs';
import {advance,event,newMatch,play,projection,reject,settings} from './kootneeti-engine.mjs';
import {distribution,roles,title,voiceRooms} from './kootneeti-roles.mjs';

const away=30000, idle=2*3600000, heartbeat=2400, maxRooms=20;
const identity=(value,min,max,label)=>{
  const name=typeof value==='string'?value.trim().normalize('NFC'):'';
  if(name.length<min||name.length>max||/[\p{Cc}\p{Bidi_Control}]/u.test(name))reject(label);
  return name;
};
const derivePassword=promisify(scrypt);
const randomToken=()=>randomBytes(24).toString('base64url');
const digest=value=>createHash('sha256').update(value).digest('hex');
const alphabet=['Abhimanyu','Arjuna','Bhima','Drona','Ekalavya','Gandhari','Ghatotkacha','Iravan','Jayadratha','Kichaka','Madri','Pandu','Parikshit','Prativindhya','Satyaki','Satyavati','Subhadra','Sudeshna','Suparshwa','Uttara','Vasudeva','Virata','Vyasa','Aniruddha'];
function voiceLinks(input={}){
  return Object.fromEntries(Object.keys(voiceRooms).flatMap(key=>{
    const value=typeof input?.[key]==='string'?input[key].trim():'';
    if(!value)return [];
    let url;
    try{url=new URL(value);}catch{reject('Use a valid Discord invite or channel link.');}
    const allowed=url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&!url.search&&!url.hash&&(
      (url.hostname==='discord.gg'&&/^\/[A-Za-z0-9-]{2,64}\/?$/.test(url.pathname))||
      (url.hostname==='discord.com'&&/^\/(?:invite\/[A-Za-z0-9-]{2,64}|channels\/\d{16,22}\/\d{16,22})\/?$/.test(url.pathname)));
    if(!allowed)reject('Use a discord.gg invite or discord.com channel link.');
    return [[key,url.href]];
  }));
}
export function makeKootneeti({memberFor,record,canOpen,now=Date.now}){
  const rooms=new Map(), pending=new Map(), attempts=new Map();
  let worker;
  function clearWorker(){
    for(const {room} of pending.values())room.batchKey=null;
    pending.clear();
    worker=null;
  }
  function requestBots(room,at){
    const game=room.game;
    if(!game||game.paused!==null||!['day','vote','night'].includes(game.phase)||room.batchKey||
      at<game.deadline-1000*game.config[game.phase]+1100||room.botsPlayed===game.phaseId)return;
    const views=room.roster.filter(p=>p.bot).map(p=>projection(game,room.roster,p.id,at));
    if(!views.length)return;
    if(!worker){
      worker=new Worker(new URL('./kootneeti-bots.mjs',import.meta.url));
      worker.on('message',({key,decisions})=>{
        const job=pending.get(key);
        pending.delete(key);
        if(!job)return;
        const {room,phase,match}=job;
        room.batchKey=null;
        if(rooms.get(room.code)!==room||room.game?.id!==match||room.game.phaseId!==phase||room.game.paused!==null)return;
        const at=now();
        if(at>=room.game.deadline)return;
        room.botsPlayed=phase;
        for(const decision of decisions){
          if(!room.roster.find(row=>row.id===decision.id)?.bot)continue;
          for(const [action,value] of decision.actions){
            try{play(room.game,decision.id,action,value,at);}catch(error){if(!error.status)console.error(error.message);}
          }
        }
        touch(room);
      });
      worker.on('error',error=>console.error('Kootneeti bot worker:',error.message));
      worker.on('exit',clearWorker);
      worker.unref();
    }
    const key=randomUUID();
    room.batchKey=key;
    pending.set(key,{room,phase:game.phaseId,match:game.id});
    worker.postMessage({key,views});
  }
  const touch=room=>{room.revision++;room.updated=now();};
  function addPerson(room,{member,name,avatar='',bot=false}){
    const credential=member||bot?null:randomToken();
    const player={id:randomBytes(6).toString('hex'),member,name,avatar,bot,seen:now(),credential:credential?digest(credential):null};
    room.roster.push(player);
    return {player,credential};
  }
  function create(input,group,member,lock=null){
    if(!canOpen())reject('New private tables are paused.',503);
    for(const room of rooms.values())if(!room.group&&room.roster.every(row=>row.bot||now()-row.seen>idle)&&now()-room.updated>idle)rooms.delete(room.code);
    if(rooms.size>=maxRooms)reject('Kootneeti rooms are full. Try again later.',503);
    const config=settings(input);
    const links=voiceLinks(input.voice);
    const name=member?.name??identity(input.name,1,24,'Enter a nickname of up to 24 characters.');
    const avatar=member?.avatar??(Object.hasOwn(characters,input.avatar)?input.avatar:'');
    let code;
    do{code='K'+randomBytes(4).toString('hex').toUpperCase();}while(rooms.has(code));
    const room={code,group:group?.id??null,created:now(),updated:now(),revision:1,session:randomUUID(),config,
      lock,watchers:new Map(),links,roster:[],game:null,cohost:null,botsPlayed:0};
    const {player,credential}=addPerson(room,{member:member?.id,name,avatar});
    room.host=player.id;
    rooms.set(code,room);
    if(input.fill===true)fill(room);
    return {room,player,credential};
  }
  function fill(room){
    while(room.roster.length<room.config.size){
      const name=alphabet.find(candidate=>!room.roster.some(row=>row.bot&&row.name===candidate));
      addPerson(room,{name,bot:true});
    }
  }
  function complete(room){
    const game=room.game;
    if(!room.group||!game?.winner||game.saved)return;
    game.saved=true;
    const result={id:game.id,game:'kootneeti',at:game.endedAt,session:{id:room.session,startedAt:room.created},
      setup:{game:'kootneeti',...room.config,fill:room.roster.some(row=>row.bot)},
      players:game.cards.map(card=>{
        const seat=room.roster.find(row=>row.id===card.id),faction=roles[card.role].faction;
        return {member:seat.member??null,name:seat.name,bot:seat.bot,place:game.winner==='draw'||game.winner===faction||
          game.personal.includes(card.id)?1:2,points:game.winner===faction||game.personal.includes(card.id)?1:0};
      }),assisted:room.roster.some(row=>row.bot||row.assisted),draw:game.winner==='draw',awards:[],rounds:[],roundCount:game.day};
    record(room.group,result);
  }
  function snapshot(room,player,manager){
    const at=now();
    return {code:room.code,group:room.group,revision:room.revision,host:room.host,cohost:room.cohost,
      manager,viewer:player?.id??null,config:room.config,counts:distribution(room.config.size,room.config.wild),
      voice:player||room.group?room.links:room.links.gallery?{gallery:room.links.gallery}:{},
      roster:room.roster.map(row=>({id:row.id,name:row.name,avatar:row.avatar,bot:row.bot,online:row.bot||at-row.seen<away})),
      match:room.game?projection(room.game,room.roster,player?.id,at):null};
  }
  function limit(req,scope,maximum,message){
    const ip=(req.headers['x-forwarded-for']?.split(',').at(-1)??req.socket.remoteAddress??'').trim();
    const key=ip+':'+scope;
    const at=now(), previous=attempts.get(key), entry=previous?.until>at?previous:{count:0,until:at+60000};
    if(++entry.count>maximum)reject(message,429);
    attempts.set(key,entry);
    return key;
  }
  async function passwordCheck(room,req,value){
    if(!room.lock)return;
    const key=limit(req,room.code,10,'Too many password attempts. Try again in a minute.');
    const supplied=typeof value==='string'&&value.length<=64?value.normalize('NFC'):'';
    const candidate=await derivePassword(supplied,room.lock.salt,32);
    if(!timingSafeEqual(Buffer.from(room.lock.hash,'hex'),candidate))reject('Enter the room password.',403);
    attempts.delete(key);
    if(rooms.get(room.code)!==room)reject('This table has closed.',404);
  }
  function requireLobby(room){
    if(room.game)reject('Open a new lobby to change the seating or role pool.',409);
  }
  async function api(req,body){
    const {action}=body;
    if(action==='create'){
      limit(req,'create',6,'Too many tables opened. Try again in a minute.');
      let lock=null;
      if(body.password){
        const password=identity(body.password,4,64,'Use 4–64 characters for the room password.');
        const salt=randomToken();
        lock={salt,hash:(await derivePassword(password,salt,32)).toString('hex')};
      }
      const {room,player,credential}=create(body,null,null,lock);
      return {...snapshot(room,player,true),credential};
    }
    const room=rooms.get(typeof body.code==='string'?body.code.trim().toUpperCase():'');
    if(!room)reject('This Kootneeti table is unavailable.',404);
    const membership=room.group?await memberFor(room.group,req):null;
    if(rooms.get(room.code)!==room)reject('This table has closed.',404);
    const credential=typeof body.credential==='string'&&/^[\w-]{32}$/.test(body.credential)?digest(body.credential):null;
    let player=room.roster.find(row=>!row.kicked&&(membership?row.member===membership.member.id:credential&&row.credential===credential));
    let fresh;
    if(action==='join'&&!player){
      if(room.game)reject('A match is underway. Watch now or join the next lobby.',409);
      await passwordCheck(room,req,body.password);
      if(room.game)reject('A match is underway. Watch now or join the next lobby.',409);
      if(room.roster.length>=room.config.size)reject('Every seat is taken. Ask the host to remove a bot.',409);
      const added=addPerson(room,{member:membership?.member.id, name:membership?.member.name??identity(body.name,1,24,'Enter a nickname of up to 24 characters.'),
        avatar:membership?.member.avatar??(Object.hasOwn(characters,body.avatar)?body.avatar:'')});
      player=added.player;
      fresh=added.credential;
      touch(room);
    }
    const manager=Boolean(player&&(player.id===room.host||player.id===room.cohost)||membership&&
      (membership.group.owner===membership.member.id||membership.group.cohosts.includes(membership.member.id)));
    if(player&&(action==='join'||action==='view')){
      if(player.bot)reject('This seat has been assigned to a bot.',403);
      if(now()-player.seen>=away)touch(room);
      player.seen=now();
    }
    if(action==='join'||action==='view'||action==='watch'){
      let watchCredential;
      if(!player&&!membership&&room.lock){
        const watched=typeof body.watchCredential==='string'&&/^[\w-]{32}$/.test(body.watchCredential)?
          (room.watchers.get(digest(body.watchCredential))??0)>now():false;
        if(!watched){
          if(action!=='watch')reject('Enter the room password.',403);
          await passwordCheck(room,req,body.password);
          watchCredential=randomToken();
          if(room.watchers.size>=64)room.watchers.delete(room.watchers.keys().next().value);
          room.watchers.set(digest(watchCredential),now()+idle);
        }
      }
      return {...snapshot(room,player,manager),...(fresh?{credential:fresh}:{}),...(watchCredential?{watchCredential}:{})};
    }
    if(!player&&!manager)reject('Join the room before taking an action.',403);
    if(['settings','fill','addBot','remove','start','replay','pause','ghost','replace','voice','cohost'].includes(action)){
      if(!manager)reject('Only the host or co-host can do that.',403);
      const target=room.roster.find(row=>row.id===body.seat);
      switch(action){
        case 'settings':{
          requireLobby(room);
          const config=settings(body.config);
          if(config.size<room.roster.length)reject('Remove seats before reducing room size.');
          room.config=config;break;
        }
        case 'voice':room.links=voiceLinks(body.voice);break;
        case 'fill':requireLobby(room);fill(room);break;
        case 'addBot':{
          requireLobby(room);
          if(room.roster.length>=room.config.size)reject('There are no open seats.');
          addPerson(room,{name:alphabet.find(candidate=>!room.roster.some(row=>row.bot&&row.name===candidate)),bot:true});break;
        }
        case 'remove':
          requireLobby(room);
          if(!target||target.id===room.host)reject('Choose a removable seat.');
          room.roster=room.roster.filter(row=>row!==target);
          if(target.id===room.cohost)room.cohost=null;
          break;
        case 'cohost':
          if(player?.id!==room.host||!target||target.id===room.host||target.bot)reject('Only the host can appoint a seated co-host.',403);
          room.cohost=room.cohost===target.id?null:target.id;break;
        case 'replace':
          if(!room.game||room.game.winner||!target||target.bot||now()-target.seen<away||target.id===room.host||
            !room.game.cards.some(card=>card.id===target.id&&card.alive))reject('Choose an active seat that has been offline for 30 seconds.');
          target.bot=true;target.assisted=true;target.kicked=true;target.credential=null;
          if(room.cohost===target.id)room.cohost=null;
          room.botsPlayed=0;
          event(room.game,'replaced',{seat:target.id});break;
        case 'start':
          requireLobby(room);
          room.game=newMatch(room.config,room.roster,now());room.botsPlayed=0;break;
        case 'replay':
          if(!room.game?.winner)reject('Finish the match before opening a new lobby.');
          room.game=null;
          room.roster=room.roster.filter(row=>!row.kicked);
          room.roster.forEach(row=>{row.assisted=false;});
          break;
        case 'pause':
          if(!room.game||room.game.winner)reject('There is no match to pause.');
          if(room.game.paused===null)room.game.paused=Math.max(0,room.game.deadline-now());
          else{room.game.deadline=now()+room.game.paused;room.game.paused=null;}
          break;
        case 'ghost':
          if(!room.game||room.game.winner)reject('Start a match before changing its ghost rule.');
          if(!['day','dawn'].includes(room.game.phase))reject('Change ghost powers during deliberation or dawn.');
          room.game.config.ghost=!room.game.config.ghost;break;
      }
      touch(room);
      return snapshot(room,player,manager);
    }
    const game=room.game;
    if(!game||!player||player.bot)reject('An active human seat is required.',409);
    if(body.phaseId!==game.phaseId||game.paused!==null||now()>=game.deadline)reject('The phase has changed or is paused.',409);
    player.seen=now();
    if(action==='chat'){
      const seat=game.cards.find(row=>row.id===player.id);
      const hidden=body.channel==='circle';
      if(!seat?.alive||(hidden?game.phase!=='night'||roles[seat.role].faction!=='circle':game.phase!=='day'))reject('This chat is closed.');
      if(now()-(player.lastChat??0)<650)reject('Wait a moment before sending again.',429);
      const text=identity(body.text,1,360,'Enter a message of up to 360 characters.');
      const log=hidden?game.circleChat:game.publicChat;
      log.push({id:++game.logSeq,seat:player.id,text});
      if(log.length>80)log.shift();
      player.lastChat=now();
    }else play(game,player.id,action,body.value,now());
    touch(room);
    return snapshot(room,player,manager);
  }
  const clock=setInterval(()=>{
    const at=now();
    for(const room of rooms.values()){
      if(room.game&&advance(room.game,at)){complete(room);touch(room);}
      requestBots(room,at);
      if(at-room.updated>idle&&room.roster.every(row=>row.bot||at-row.seen>idle))rooms.delete(room.code);
    }
    for(const [key,entry] of attempts)if(at>=entry.until)attempts.delete(key);
  },heartbeat/4).unref();
  return {api,stop:()=>{clearInterval(clock);void worker?.terminate();},
    reserve:(group,member,input)=>create(input,group,member).room,
    close:code=>rooms.delete(code),
    table(group){
      const room=rooms.get(group.active);
      if(!room||room.group!==group.id)return null;
      return {code:room.code,game:'kootneeti',name:title,size:room.config.size,
        playing:Boolean(room.game&&!room.game.winner),players:room.roster.filter(row=>!row.bot&&now()-row.seen<away).length,
        host:room.roster.find(row=>row.id===room.host)?.member};
    },
    refresh(group){
      const room=rooms.get(group.active);
      if(!room||room.group!==group.id)return;
      for(const row of room.roster){
        const member=group.members[row.member];
        if(member){row.name=member.name;row.avatar=member.avatar;}
      }
      touch(room);
    }
  };
}
