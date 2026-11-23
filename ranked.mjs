import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {catalog,isTeam} from './games.mjs';
import {balanceSeats,emptyRating,findGroup,finishingGroups,formats,levelFor,levelRating,placements,ratingChanges,ratingId} from './ranked-rating.mjs';

const ttl=12*3600000;
const fallbackAfter=30000;
const readyTime=15000;
const sessionCookie='patte_ranked';
const byRating=[['rating','DESCENDING'],['__name__','DESCENDING']];
const ladder=game=>'ladder_'+game;
const botLadder='botRatings';
const historyPath=uid=>'profiles/'+ratingId(uid)+'/results';
const profilePath=uid=>'profiles/'+ratingId(uid);
const ratePath=(game,uid,track)=>track==='human'?ladder(game)+'/'+ratingId(uid):botLadder+'/'+game+'_'+ratingId(uid);
const safeGame=key=>typeof key==='string'&&Object.hasOwn(formats,key);
const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status});};
const publicProfile=({name='',country='',state='',listed=false}={})=>({name,country,state,listed});
const normalize=value=>typeof value==='string'?value.normalize('NFKC').trim().replace(/\s+/g,' '):'';

export function createRanked({config,store,verify,rooms,makeTable,isEnabled,now=Date.now}){
  const sessions=new Map(), queue=new Map(), offers=new Map(), joining=new Map(), active=new Map(), retries=new Map(), cache=new Map(), authAttempts=new Map();
  let unavailableUntil=0;
  let readBudget={until:0,count:0};
  function useStorage(){
    if(readBudget.until<=now())readBudget={until:now()+60000,count:0};
    if(readBudget.count>=120)fail('Ranked is busy. Try again in a minute.',429);
    readBudget.count++;
  }
  function user(req){
    const token=(req.headers.cookie??'').split(';').map(part=>part.trim()).find(part=>part.startsWith(sessionCookie+'='))?.split('=')[1];
    const session=sessions.get(token);
    if(!session||session.until<=now())return null;
    return session;
  }
  function cookie(req,res,token,maxAge){
    const host=(req.headers.host??'').split(':')[0];
    res.setHeader('Set-Cookie',sessionCookie+'='+token+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+maxAge+
      (['localhost','127.0.0.1'].includes(host)?'':'; Secure'));
  }
  function clearSearch(uid){
    joining.delete(uid);
    queue.delete(uid);
    const offer=offers.get(uid);
    if(!offer)return;
    for(const row of offer.entries)offers.delete(row.uid);
    for(const row of offer.entries)if(row.uid!==uid&&now()-row.seen<16000)queue.set(row.uid,row);
  }
  function activeTable(uid){
    const room=rooms.get(active.get(uid));
    if(room&&['playing','pending'].includes(room.ranked.status))return room;
    active.delete(uid);
    return null;
  }
  async function retry(work){
    for(let attempt=0;;attempt++){
      try{return await work();}
      catch(error){if(error.status!==409||attempt>=3)throw error;}
    }
  }
  async function profileUpdate(uid,body){
    const name=normalize(body.name),state=normalize(body.state),country=normalize(body.country).toUpperCase();
    if(name.length<2||name.length>24||! /^[\p{L}\p{N}\p{M} _.-]+$/u.test(name))fail('Enter a public name of 2–24 letters or numbers.');
    if(country&&!/^[A-Z]{2}$/.test(country)||state&&(!country||state.length>40||! /^[\p{L}\p{N}\p{M} .'-]+$/u.test(state)))
      fail('Choose a country and enter a valid state or region.');
    if(body.listed===true&&!country)fail('Choose a country to list your region.');
    useStorage();
    const next={name,country,state,listed:body.listed===true};
    const key=createHash('sha256').update(name.toLowerCase()).digest('hex');
    await retry(async()=>{
      const path=profilePath(uid);
      const old=await store.get(path);
      const claimPath='rankedNames/'+key;
      const claim=await store.get(claimPath);
      if(claim&&claim.data.owner!==ratingId(uid))fail('That public name is already taken.',422);
      const rows=[{path,data:{...next,nameClaim:key},previous:old}];
      if(!claim)rows.push({path:claimPath,data:{owner:ratingId(uid)},previous:null});
      if(old?.data.nameClaim&&old.data.nameClaim!==key)rows.push({path:'rankedNames/'+old.data.nameClaim,data:null});
      if(old){
        const updates=await Promise.all(Object.keys(formats).map(game=>store.get(ratePath(game,uid,'human'))));
        for(const [i,doc] of updates.entries()){
          if(doc)rows.push({path:ratePath(Object.keys(formats)[i],uid,'human'),data:{...doc.data,...next,country:next.listed?next.country:'',stateKey:next.listed?next.state.toLowerCase():''},previous:doc});
        }
      }
      await store.commit(rows);
    });
    clearSearch(uid);
    cache.clear();
    return next;
  }
  function seatTable(game,track,entries){
    const rows=balanceSeats(entries,track==='human'&&isTeam(game));
    const level=track==='bot'?levelFor(rows[0].rating):null;
    const table=makeTable(game,track,rows,level);
    for(const row of rows){
      active.set(row.uid,table.code);
      clearSearch(row.uid);
    }
    return table.code;
  }
  function launchOffer(game){
    const entries=findGroup([...queue.values()].filter(x=>x.game===game&&!offers.has(x.uid)&&!activeTable(x.uid)),formats[game].size,now());
    if(!entries)return;
    const offer={game,entries,accepted:new Set(),until:now()+readyTime};
    for(const row of entries)offers.set(row.uid,offer);
  }
  function status(uid){
    const room=activeTable(uid);
    if(room)return room.seats.some(seat=>seat.uid===uid&&seat.abandon)?{pending:true}:{room:room.code};
    const entry=queue.get(uid);
    if(!entry)return {};
    entry.seen=now();
    if(!offers.has(uid))launchOffer(entry.game);
    const offer=offers.get(uid);
    if(offer)return {queued:true,game:entry.game,ready:true,accepted:offer.accepted.has(uid),seconds:Math.max(0,Math.ceil((offer.until-now())/1000))};
    return {queued:true,game:entry.game,waiting:Math.floor((now()-entry.since)/1000),
      seats:formats[entry.game].size,botAvailable:now()-entry.since>=fallbackAfter};
  }
  async function enroll(uid,game,asBot=false){
    if(!safeGame(game)||!isEnabled(game))fail('This ranked game is currently unavailable.',503);
    if(now()<unavailableUntil)fail('Ranked is paused while we reconnect to rankings storage.',503);
    const current=activeTable(uid);
    if(current)return status(uid);
    if(joining.has(uid))fail('A ranked request is already in progress.',409);
    if(asBot&&(queue.get(uid)?.game!==game||now()-queue.get(uid).since<fallbackAfter||offers.has(uid)))
      fail('Keep searching until the bot option is available.',409);
    if(!asBot&&queue.get(uid)?.game===game)return status(uid);
    if(!asBot)clearSearch(uid);
    const request=Symbol();
    joining.set(uid,request);
    try{
      useStorage();
      const [profile,human,bot]=await Promise.all([store.get(profilePath(uid)),store.get(ratePath(game,uid,'human')),
        asBot?store.get(ratePath(game,uid,'bot')):null]);
      if(joining.get(uid)!==request)return status(uid);
      if(!isEnabled(game))fail('This ranked game is currently unavailable.',503);
      if(!profile)fail('Save your ranked profile first.',422);
      if(asBot&&offers.has(uid))return status(uid);
      const rating=bot?.data.rating??human?.data.rating??1000;
      const row={uid,name:profile.data.name,game,rating,since:now(),seen:now()};
      if(asBot)return {room:seatTable(game,'bot',[row])};
      if(queue.size>=300)fail('The ranked queue is full. Try again shortly.',503);
      queue.set(uid,row);
      return status(uid);
    }finally{if(joining.get(uid)===request)joining.delete(uid);}
  }
  function ready(uid){
    const offer=offers.get(uid);
    if(!offer||offer.until<=now())fail('This table offer has expired.',409);
    offer.accepted.add(uid);
    if(offer.entries.every(row=>offer.accepted.has(row.uid))){
      if(!isEnabled(offer.game)||now()<unavailableUntil){clearSearch(uid);fail('Ranked play for this game is paused.',503);}
      const match=seatTable(offer.game,'human',offer.entries);
      return {room:match};
    }
    return status(uid);
  }
  const filtersFor=(scope,country,state)=>[['eligible','EQUAL',true],
    ...(scope==='global'?[]:[['country','EQUAL',country]]),
    ...(scope==='state'?[['stateKey','EQUAL',state.toLowerCase()]]:[])];
  const humanView=doc=>doc?{
    ...Object.fromEntries(['rating','peak','played','wins','draws','losses'].map(key=>[key,doc[key]]))
  }:emptyRating();
  const visibleRow=(doc,uid)=>({name:doc.data.name,rating:doc.data.rating,played:doc.data.played,
    you:uid?doc.id===ratingId(uid):false,...(doc.data.listed?{country:doc.data.country,state:doc.data.state}:{})});
  async function scoreboard(body,uid){
    const game=body.game;
    if(!safeGame(game))fail('Choose a ranked game.');
    const scope=['global','country','state'].includes(body.scope)?body.scope:'global';
    const country=scope==='global'?'':normalize(body.country).toUpperCase();
    const state=scope==='state'?normalize(body.state).toLowerCase():'';
    if((scope!=='global'&&!/^[A-Z]{2}$/.test(country))||(scope==='state'&&(!state||state.length>40)))
      fail('Choose a country and state for this leaderboard.');
    const filters=filtersFor(scope,country,state);
    const cursor=/^[a-f0-9]{64}$/.test(body.cursor?.id)&&Number.isFinite(body.cursor?.rating)?body.cursor:null;
    const [board,personal]=await Promise.all([
      publicBoard(game,filters,cursor,uid).catch(()=>({rows:[],total:0,next:null,boardUnavailable:true})),
      uid&&!cursor?personalStanding(game,filters,uid).catch(()=>({standingUnavailable:true})):null
    ]);
    return {...board,...personal};
  }
  async function publicBoard(game,filters,cursor,uid){
    const key=JSON.stringify([game,filters,cursor]);
    let board=cache.get(key);
    if(!board||board.until<=now()){
      useStorage();
      const [results,total]=await Promise.all([store.query(ladder(game),filters,byRating,21,cursor),store.count(ladder(game),filters)]);
      board={results,total,until:now()+90000};
      if(cache.size>=100)cache.delete(cache.keys().next().value);
      cache.set(key,board);
    }
    const first=board.results[0];
    const above=first?await position(game,filters,first.data.rating):null;
    const rows=board.results.slice(0,20);
    const firstDifferent=rows.findIndex(doc=>doc.data.rating!==first?.data.rating);
    const nextPlace=cursor?.rating===first?.data.rating&&firstDifferent>0?
      await position(game,filters,rows[firstDifferent].data.rating):above+firstDifferent;
    let rank=above,prior=first?.data.rating;
    const rankedRows=rows.map((doc,i)=>{
      if(doc.data.rating!==prior){prior=doc.data.rating;rank=nextPlace+i-firstDifferent;}
      return {...visibleRow(doc,uid),rank};
    });
    const last=rows.at(-1);
    return {rows:rankedRows,total:board.total,next:board.results.length>20?{id:last.id,rating:last.data.rating}:null};
  }
  async function recentResults(uid,game){
    const path=historyPath(uid), order=[['at','DESCENDING']];
    try{
      const rows=await store.query(path,[['game','EQUAL',game]],order,30);
      return rows.map(row=>row.data);
    }catch(error){
      if(error.detail!=='FAILED_PRECONDITION')throw error;
      // Single-field lookup works while a new Firebase project's composite index builds.
      const rows=await store.query(path,[],order,50);
      return rows.map(row=>row.data).filter(row=>row.game===game).slice(0,30);
    }
  }
  async function personalStanding(game,filters,uid){
    useStorage();
    const [human,bot]=await Promise.all([store.get(ratePath(game,uid,'human')),store.get(ratePath(game,uid,'bot'))]);
    const [history,placement]=await Promise.all([
      human?.data.played||bot?.data.played?recentResults(uid,game).catch(()=>null):[],
      human?.data.eligible&&filters.every(([key,,value])=>human.data[key]===value)?
        nearbyPlayers(game,filters,uid,human).catch(()=>({rankUnavailable:true})):null
    ]);
    return {me:{human:humanView(human?.data),bot:humanView(bot?.data??(human?.data?emptyRating(human.data.rating):null)),
      rank:null,near:[],history,...placement}};
  }
  async function nearbyPlayers(game,filters,uid,human){
    const points=human.data.rating;
    const [before,after,rank]=await Promise.all([
      store.query(ladder(game),[...filters,['rating','GREATER_THAN',points]],[['rating','ASCENDING']],3),
      store.query(ladder(game),[...filters,['rating','LESS_THAN_OR_EQUAL',points]],byRating,5),
      position(game,filters,points)
    ]);
    const near=[...before.reverse(),human,...after.filter(row=>row.id!==human.id).slice(0,3)].map(row=>visibleRow(row,uid));
    return {rank,near};
  }
  async function position(game,filters,rating){
    const key=JSON.stringify(['position',game,filters,rating]);
    const hit=cache.get(key);
    if(hit?.until>now())return hit.value;
    const value=1+await store.count(ladder(game),[...filters,['rating','GREATER_THAN',rating]]);
    if(cache.size>=100)cache.delete(cache.keys().next().value);
    cache.set(key,{until:now()+90000,value});
    return value;
  }

  async function settle(room){
    const {ranked:r}=room;
    const resultPath='rankedMatches/'+r.id;
    return retry(async()=>{
      const existing=await store.get(resultPath);
      if(existing)return existing.data.changes;
      const seats=room.seats.map(seat=>seat.bot?{bot:true}:{uid:seat.uid});
      const players=seats.filter(seat=>!seat.bot);
      const records=await Promise.all(players.map(async seat=>({
        path:ratePath(room.game,seat.uid,r.track),
        doc:await store.get(ratePath(room.game,seat.uid,r.track)),
        profile:await store.get(profilePath(seat.uid))
      })));
      const values=seats.map(seat=>seat.bot?levelRating(r.level):null);
      for(const [index,seat] of seats.entries()){
        if(seat.bot)continue;
        const record=records[players.indexOf(seat)];
        values[index]=record.doc?.data.rating??r.seedRatings[seat.uid]??1000;
      }
      const changes=ratingChanges(room.game,r.track,r.groups,seats,values).map(change=>({...change,
        opponents:room.seats.flatMap((seat,i)=>{
          const side=r.groups.find(group=>group.seats.includes(i));
          return side?.seats.some(index=>room.seats[index].uid===change.uid)?[]:
            [{name:seat.name,rating:values[i],bot:Boolean(seat.bot)}];
        })
      }));
      const at=now();
      const outcome={game:room.game,track:r.track,at,forfeit:Boolean(r.forfeit),changes};
      const writes=[{path:resultPath,data:outcome,previous:null}];
      for(const row of changes){
        const record=records[players.findIndex(player=>player.uid===row.uid)];
        if(record.profile)writes.push({path:profilePath(row.uid),data:record.profile.data,previous:record.profile});
        const old=record.doc?.data??emptyRating(row.before);
        const prefix=row.result==='loss'?'losses':row.result+'s';
        const profile=publicProfile(record.profile?.data);
        const played=old.played+1;
        writes.push({path:record.path,previous:record.doc,data:{...old,...profile,
          country:profile.listed?profile.country:'',stateKey:profile.listed?profile.state.toLowerCase():'',eligible:played>=placements,
          played,peak:Math.max(old.peak,row.after),rating:row.after,[prefix]:old[prefix]+1}});
        const {uid:omit, ...publicResult}=row;
        writes.push({path:historyPath(row.uid)+'/'+r.id,data:{...publicResult,game:room.game,at,forfeit:Boolean(r.forfeit)},previous:null});
      }
      await store.commit(writes);
      return changes;
    });
  }
  function finish(room,game,forfeiter=null){
    if(room.ranked.status!=='playing')return;
    room.ranked.status='pending';
    room.ranked.groups=finishingGroups(game,forfeiter);
    room.ranked.forfeit=forfeiter!==null;
    room.dealAt=null;
  }
  function noContest(room){
    room.ranked.status='void';
    room.dealAt=null;
  }
  function tickRanked(room,game,at){
    const r=room.ranked;
    if(r.status==='pending'){
      const retryAt=retries.get(r.id)??0;
      if(!store||at<retryAt)return false;
      retries.set(r.id,Infinity);
      void settle(room).then(changes=>{
        r.status='settled';
        r.changes=changes;
        delete r.savingRetry;
        cache.clear();
        retries.delete(r.id);
      }).catch(error=>{
        if(!r.savingRetry){
          const status=error.detail??error.status;
          const reason=typeof status==='number'||/^[A-Z_]{1,40}$/.test(status??'')?status:'storage request failed';
          console.warn('Ranked result pending for',room.game,r.track,reason);
        }
        r.savingRetry=true;
        unavailableUntil=now()+10000;
        retries.set(r.id,now()+10000);
      });
      return false;
    }
    if(r.status!=='playing')return false;
    if(!store){noContest(room);return true;}
    const turn=game.turn;
    const signature=game.tableDeal.id+':'+turn+':'+game.phase+':'+(game.moves??0)+':'+(game.cardSerial??0);
    if(r.turn!==signature){r.turn=signature;r.turnUntil=at+90000;}
    const humans=room.seats.filter(seat=>!seat.bot);
    if(humans.every(seat=>at-seat.seen>=90000)){noContest(room);return true;}
    const unattended=room.seats.findIndex(seat=>!seat.bot&&(seat.abandon||at-seat.seen>=90000));
    if(unattended>=0){finish(room,game,unattended);return true;}
    if(!room.seats[turn]?.bot&&at>=r.turnUntil){finish(room,game,turn);return true;}
    return false;
  }
  function sweep(at){
    for(const [uid,row] of queue)if(at-row.seen>=16000&&!offers.has(uid))queue.delete(uid);
    for(const [uid,offer] of offers){
      if(at<offer.until)continue;
      for(const row of offer.entries){
        offers.delete(row.uid);
        if(!offer.accepted.has(row.uid)||at-row.seen>=16000)queue.delete(row.uid);
      }
    }
    for(const [token,row] of sessions)if(row.until<=at)sessions.delete(token);
    for(const [key,entry] of authAttempts)if(entry.until<=at)authAttempts.delete(key);
  }
  async function api(req,res,body){
    if(body.action==='config')return {firebase:config,formats:Object.fromEntries(Object.keys(formats).map(key=>
      [key,{name:catalog[key].name,seats:formats[key].size,available:isEnabled(key)}]))};
    if(!store)fail('Ranked play has not been configured on this server.',503);
    const session=user(req);
    const uid=session?.uid;
    if(body.action==='login'){
      const address=req.socket.remoteAddress;
      const entry=authAttempts.get(address)??{count:0,until:now()+60000};
      if(entry.count++>=30)fail('Too many sign-in attempts. Try again in a minute.',429);
      authAttempts.set(address,entry);
      const identity=await verify(body.token);
      useStorage();
      const profile=publicProfile((await store.get(profilePath(identity.uid)))?.data);
      const token=randomBytes(32).toString('base64url');
      sessions.set(token,{uid:identity.uid,name:profile.name,until:now()+ttl,token});
      if(session)sessions.delete(session.token);
      cookie(req,res,token,ttl/1000);
      return {profile,accountId:identity.uid,...status(identity.uid)};
    }
    if(body.action==='leaderboard')return scoreboard(body,uid);
    if(!uid)fail('Sign in to play ranked.',401);
    if(body.action==='logout'){
      sessions.delete(session.token);
      cookie(req,res,'',0);
      clearSearch(uid);
      return {};
    }
    switch(body.action){
      case 'me':useStorage();return {accountId:uid,profile:publicProfile((await store.get(profilePath(uid)))?.data),...status(uid)};
      case 'profile':{
        const profile=await profileUpdate(uid,body);
        for(const account of sessions.values())if(account.uid===uid)account.name=profile.name;
        return {profile};
      }
      case 'enqueue':return enroll(uid,body.game);
      case 'bots':return enroll(uid,body.game,true);
      case 'status':return status(uid);
      case 'ready':return ready(uid);
      case 'cancel':clearSearch(uid);return {};
      default:fail('Unknown ranked action.');
    }
  }
  for(const room of rooms.values()){
    if(room.ranked&&['playing','pending'].includes(room.ranked.status)){
      for(const seat of room.seats)if(!seat.bot)active.set(seat.uid,room.code);
    }
  }
  function clearPaused(){
    for(const [uid,row] of queue)if(!isEnabled(row.game))clearSearch(uid);
  }
  function resumeCode(uid){
    const room=activeTable(uid);
    return room?.seats.some(seat=>seat.uid===uid&&!seat.abandon)?room.code:null;
  }
  return {api,user,finish,noContest,tick:tickRanked,sweep,clearPaused,resumeCode,get queued(){return queue.size;}};
}
