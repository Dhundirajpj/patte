import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {randomUUID} from 'node:crypto';
import {setTimeout as wait} from 'node:timers/promises';
import {defaults,newGame,move,options} from '../games.mjs';
import {createGroups,localGroupStore} from '../groups.mjs';

test('Group tables signal presence once and Badaam Saat ignores a move sent after auto-play',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'patte-group-presence-'));
 let child;
 try{
  const groups=createGroups({store:localGroupStore(join(directory,'groups.json')),user:req=>req.account,tableInfo:()=>null});
  const request={headers:{host:'localhost'},socket:{remoteAddress:'127.0.0.1'}};
  const {group}=await groups.api({...request,account:{uid:'host',name:'Host'}},{},{action:'create',name:'Test group'});
  const guests=[];
  for(const nickname of ['Asha','Meera','Tara']){
   let cookie;
   const joined=await groups.api(request,{setHeader(_,value){cookie=value.split(';')[0];}},
    {action:'join',id:group.id,invite:group.invite,nickname,avatar:''});
   guests.push({id:'group:'+joined.group.member.id,name:nickname,cookie});
  }
  const now=Date.now(), game=newGame('badaam',3,defaults('badaam'));
  Object.assign(game,{turn:0,playAt:now+3500,layout:['7♥'],hands:[['8♥','5♦'],['9♥','7♠'],['10♥','7♦']]});
  const code='PRESENCE';
  const seats=guests.map(({id,name},i)=>({id,name,seen:i===1?now-13500:now}));
  await writeFile(join(directory,'state.json'),JSON.stringify({rooms:[[code,
   {code,game:'badaam',size:3,mode:'private',groupId:group.id,groupName:group.name,seats,lobby:false,
    waiting:[],matches:{badaam:game},updated:now,owner:seats[0].id,nextBot:0}]]}));
  child=spawn(process.execPath,['app.mjs'],{cwd:new URL('../',import.meta.url),stdio:['ignore','pipe','pipe'],
   env:{...process.env,PORT:'0',PATTE_DATA:directory,PATTE_FIREBASE_WEB_CONFIG:'',PATTE_FIREBASE_SERVICE_ACCOUNT:''}});
  const [line]=await once(child.stdout,'data');
  const base=String(line).match(/http:\/\/localhost:\d+/)[0];
  const call=async(action,person=0,fields={})=>{
   const res=await fetch(base+'/api',{method:'POST',headers:{'content-type':'application/json',cookie:guests[person].cookie},
    body:JSON.stringify({code,action,...fields})});
   const body=await res.json();
   assert.equal(res.status,200,JSON.stringify(body));
   return body;
  };
  const until=async ready=>{
   for(let i=0;i<100;i++){
    const snapshot=await call('get');
    if(ready(snapshot))return snapshot;
    await wait(55);
   }
   assert.fail('Expected table state did not arrive');
  };
  const first=await call('get');
  assert.equal(first.gameState.playAt,game.playAt);
  const departed=await until(snapshot=>snapshot.seats[1].offline);
  assert.equal(departed.seats[1].away,false,'Presence does not speed up bot takeover');
  assert.deepEqual(departed.presence.map(({name,kind})=>[name,kind]),[['Meera','offline']]);
  assert.deepEqual((await call('get')).presence,departed.presence);
  assert.equal((await call('get',1)).seats[1].offline,undefined);
  await call('leave',2);
  const left=await call('get');
  assert.equal(left.seats[2].leftTable,true);
  assert.deepEqual(left.presence.map(({name,kind})=>[name,kind]),[['Meera','offline'],['Tara','left']]);
  assert.deepEqual((await call('get')).presence,left.presence);
  const played=await until(snapshot=>snapshot.gameState.layout.includes('8♥'));
  assert.equal(played.gameState.cardSerial,1);
  const stale=await call('move',0,{move:'play',value:'8♥',turnId:first.gameState.turnId});
  assert.deepEqual(stale.gameState.layout,['7♥','8♥']);
  assert.equal(stale.gameState.turn,1);
 }finally{
  if(child){child.kill();await once(child,'exit');}
  await rm(directory,{recursive:true,force:true});
 }
});

test('HTTP rooms, host settings, private cards, bots, rejoin and restart persistence',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'patte-test-'));let child;let base;
 const password=randomUUID();
 const start=async()=>{
   child=spawn(process.execPath,['app.mjs'],{cwd:new URL('../',import.meta.url),env:{...process.env,PORT:'0',PATTE_DATA:directory,PATTE_ADMIN_PASSWORD:password},stdio:['ignore','pipe','pipe']});
   let output='';
   await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('API test startup timed out')),5000);child.stdout.on('data',d=>{output+=d;if(output.includes('http://')){clearTimeout(timeout);resolve();}});child.on('error',reject);});
   base=output.match(/http:\/\/localhost:\d+/)[0];
 };
 const stop=async()=>{if(child&&child.exitCode===null){const done=once(child,'exit');child.kill();await done;}};
 const req=async(path,body,cookie)=>{const response=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',...(cookie?{cookie}:{})},body:JSON.stringify(body)});return {status:response.status,data:await response.json(),cookie:response.headers.get('set-cookie')};};
 try{
  await start();
  const host=(await req('/api',{action:'guest',name:'Host'})).data.id;
  const friend=(await req('/api',{action:'guest',name:'Friend'})).data.id;
  const call=async(action,data={},id=host)=>(await req('/api',{action,id,...data}));
  const catalog=(await req('/api/catalog',{action:'get'})).data;assert.equal(Object.keys(catalog).length,14);
  assert.match((await fetch(base+'/favicon.svg')).headers.get('content-type'),/^image\/svg\+xml/);
  assert.match(await (await fetch(base+'/')).text(),/rel="icon" href="\/favicon.svg"/);
  const groupSolo=(await call('solo',{game:'zhabbu',size:3,multi:true})).data;
  assert.equal(groupSolo.gameState.multi,true);
  assert.equal(groupSolo.gameState.roundLimit,5);
  await call('leave',{code:groupSolo.code});
  assert.equal(catalog.fillFifteen.rankedAvailable,false);
  assert.deepEqual(catalog.fillFifteen.sizes,[1,2,3,4,5,6,7,8,9,10]);
  assert.equal((await call('solo',{game:'fillFifteen',size:1,range:14})).status,400);
  const puzzle=(await call('solo',{game:'fillFifteen',size:1,range:2000})).data;
  assert.equal(puzzle.gameState.target.value,400);
  assert.equal(puzzle.gameState.skipsLeft,2);
  const firstSlot=puzzle.gameState.options.placeNumber[0];
  const firstNumber=puzzle.gameState.number;
  const puzzlePlayed=await call('move',{code:puzzle.code,move:'placeNumber',value:firstSlot,turnId:puzzle.gameState.turnId});
  assert.equal(puzzlePlayed.data.gameState.boards[0][firstSlot],firstNumber);
  const stalePuzzle=(await call('move',{code:puzzle.code,move:'passNumber',turnId:puzzle.gameState.turnId})).data;
  assert.equal(stalePuzzle.gameState.turnId,puzzlePlayed.data.gameState.turnId);
  await call('leave',{code:puzzle.code});
  const puzzleBots=(await call('solo',{game:'fillFifteen',size:10,range:2000,difficulty:'pro'})).data;
  assert.equal(puzzleBots.seats.filter(seat=>seat.bot&&seat.difficulty==='pro').length,9);
  assert.equal(puzzleBots.gameState.skipsLeft,null);
  assert.equal(puzzleBots.gameState.goal,400);
  await call('leave',{code:puzzleBots.code});
  const puzzleRoom=(await call('create',{game:'fillFifteen',size:10,range:2000})).data;
  assert.equal(puzzleRoom.seats.length,10);
  assert.equal(puzzleRoom.fillFifteenRange,2000);
  const puzzleMatch=(await call('start',{code:puzzleRoom.code})).data;
  assert.equal(puzzleMatch.gameState.goal,400);
  await call('leave',{code:puzzleRoom.code});
  assert.equal((await call('queue',{game:'fillFifteen',size:1,range:2000})).status,400);
  assert.equal((await call('queue',{game:'fillFifteen',size:2,range:2000})).data.count,1);
  assert.equal((await call('queue',{game:'fillFifteen',size:2,range:1000},friend)).data.count,1);
  const puzzlePublic=(await call('queue',{game:'fillFifteen',size:2,range:2000},friend)).data;
  assert.equal(puzzlePublic.gameState.goal,400);
  await call('leave',{code:puzzlePublic.code},friend);
  await call('leave',{code:puzzlePublic.code});


  const queuePlayers=await Promise.all(['One','Two','Three','Four'].map(async name=>(await call('guest',{name},null)).data.id));
  await call('queue',{game:'zhabbu',size:3},queuePlayers[0]);
  for(const id of queuePlayers.slice(1,3)){
    const waiting=await call('queue',{game:'zhabbu',size:3,multi:true},id);
    assert.equal(waiting.data.queued,true);
    assert.equal(waiting.data.multi,true);
  }
  const matched=await call('queue',{game:'zhabbu',size:3,multi:true},queuePlayers[3]);
  assert.equal(matched.data.gameState.multi,true);
  assert.equal(matched.data.gameState.roundLimit,5);
  await call('cancel',{},queuePlayers[0]);
  const mendhi=(await call('create',{game:'mendhi',size:4})).data.code;
  await call('join',{code:mendhi},friend);
  assert.equal((await call('botDifficulty',{code:mendhi,index:2,difficulty:'pro'},friend)).status,403);
  assert.equal((await call('botDifficulty',{code:mendhi,index:2,difficulty:'unknown'})).status,400);
  const upgraded=(await call('botDifficulty',{code:mendhi,index:2,difficulty:'pro'})).data;
  assert.equal(upgraded.seats[2].difficulty,'pro');
  await call('removeBot',{code:mendhi,index:2});
  const mendhiFilled=(await call('addBot',{code:mendhi,difficulty:'easy'})).data;
  assert.equal(mendhiFilled.seats.at(-1).difficulty,'easy');
  for(const [game,{sizes,humanOnly}] of Object.entries(catalog)){
    if(humanOnly)continue;
    const size=sizes.find(count=>count>1);
    for(const difficulty of ['easy','medium','pro']){
      const response=await call('solo',{game,size,difficulty});
      assert.equal(response.status,200,game+' '+difficulty);
      const bots=response.data.seats.filter(seat=>seat.bot);
      assert.equal(bots.length,size-1);
      assert.ok(bots.every(seat=>seat.difficulty===difficulty),game+' '+difficulty);
      assert.equal((await call('botDifficulty',{code:response.data.code,index:1,difficulty:'easy'})).status,400);
      await call('leave',{code:response.data.code});
    }
    const {data:privateRoom}=await call('create',{game,size});
    assert.equal(privateRoom.seats[1].difficulty,'medium');
    const updated=await call('botDifficulty',{code:privateRoom.code,index:1,difficulty:'pro'});
    assert.equal(updated.status,200,game+' change bot level');
    assert.equal(updated.data.seats[1].difficulty,'pro');
    await call('removeBot',{code:privateRoom.code,index:1});
    const added=await call('addBot',{code:privateRoom.code,difficulty:'easy'});
    assert.equal(added.status,200,game+' add bot');
    assert.equal(added.data.seats.at(-1).difficulty,'easy');
    await call('leave',{code:privateRoom.code});
  }

  let r=(await call('create')).data;const code=r.code;
  assert.equal(r.lobby,true);assert.equal(r.game,null);
  assert.equal((await call('start',{code})).status,400);
  assert.equal((await call('addBot',{code})).status,400);
  const outsider=(await req('/api',{action:'guest',name:'Elsewhere'})).data.id;
  assert.equal((await call('chat',{code,text:'outside'},outsider)).status,403);
  const joined=await call('join',{code},friend);
  assert.equal(joined.status,200);assert.equal(joined.data.game,null);
  assert.equal((await call('settings',{code,game:'poker',size:3},friend)).status,403);
  r=(await call('settings',{code,game:'poker',size:3})).data;
  assert.equal(r.code,code);assert.equal(r.game,'poker');assert.equal(r.seats.length,3);
  assert.equal(r.seats[2].botNumber,1);
  assert.equal((await call('addBot',{code})).status,400);
  const settings={chips:2000,smallBlind:10,bigBlind:20,seconds:45,hands:6};
  assert.equal((await call('pokerSettings',{code,settings},friend)).status,403);
  assert.equal((await call('pokerSettings',{code,settings:{...settings,smallBlind:50}})).status,400);
  assert.equal((await call('pokerSettings',{code,settings})).status,200);
  r=(await call('start',{code})).data;assert.equal(r.gameState.settings.chips,2000);assert.equal(r.gameState.settings.bigBlind,20);
  const message='<b>Nice hand!</b>';
  assert.equal((await call('chat',{code,text:'x'.repeat(241)},friend)).status,400);
  assert.equal((await call('chat',{code,text:message},friend)).status,200);
  assert.equal((await call('chat',{code,text:'Too soon'},friend)).status,429);
  const afterChat=(await call('get',{code})).data;
  assert.equal(afterChat.chat[0].sender,'Friend');
  assert.equal(afterChat.chat[0].text,message);
  const other=(await call('create',{},outsider)).data;
  assert.deepEqual(other.chat,[]);
  const v=(await call('get',{code},friend)).data.gameState;assert.equal(v.hand.length,2);assert.equal(v.hands,undefined);assert.equal(v.stock,undefined);
  r=(await call('pokerSettings',{code,settings:{...settings,bigBlind:40}})).data;assert.equal(r.gameState.settings.bigBlind,20);assert.equal(r.pokerSettings.bigBlind,40);
  assert.equal((await fetch(base+'/poker.mjs')).status,404);assert.equal((await fetch(base+'/.patte-data/state.json')).status,404);
  assert.equal((await call('settings',{code,game:'poker',size:2})).status,400);
  await call('leave',{code},friend);r=(await call('get',{code})).data;assert.equal(r.seats[1].away,true);
  r=(await call('join',{code},friend)).data;assert.equal(r.seats[1].away,false);
  const auth=await req('/api/admin',{action:'login',password});assert.equal(auth.status,200);
  const cookie=auth.cookie.split(';')[0];const admin=(await req('/api/admin',{action:'get'},cookie)).data;assert.ok(admin.rules.sixSafe);assert.ok(admin.rules.poker);
  assert.equal((await req('/api/admin',{action:'save',game:'poker',rules:{...admin.rules.poker,smallBlind:50000}},cookie)).status,400);
  await stop();await start();r=(await call('get',{code})).data;assert.equal(r.pokerSettings.bigBlind,40);assert.equal(r.gameState.settings.bigBlind,20);
  const second=(await call('create')).data.code;
  await call('join',{code:second},friend);
  assert.deepEqual((await call('pokerSession',{code:second})).data,{poker:null});
  await call('settings',{code:second,game:'poker',size:2});
  const poker=(await call('start',{code:second})).data;
  assert.equal(poker.gameState.contributed.reduce((sum,amount)=>sum+amount,0),poker.gameState.pot);
  const late=(await call('join',{code:second},outsider)).data;
  assert.equal(late.lobby,true);
  assert.equal(late.roomLobby,false);
  assert.equal(late.gameState,null);
  assert.equal(late.seat,-1);
  assert.equal((await call('move',{code:second,move:'fold'},outsider)).status,400);
  assert.equal(late.roster.some(p=>p.pick===host||p.pick===friend||p.pick===outsider),false);
  assert.equal((await call('chat',{code:second,text:'Ready for next hand'},outsider)).status,200);
  const players=late.roster.map(p=>p.pick);
  assert.equal((await call('queueGame',{code:second,game:'zhabbu',size:3,multi:true,players},outsider)).status,403);
  r=(await call('queueGame',{code:second,game:'zhabbu',size:3,multi:true,players})).data;
  assert.equal(r.game,'poker');
  assert.deepEqual(r.nextGame,{game:'zhabbu',size:3});
  assert.equal((await call('openNext',{code:second})).status,400);
  assert.equal((await call('move',{code:second,move:'fold'},poker.gameState.turn===0?host:friend)).status,200);
  r=(await call('openNext',{code:second})).data;
  assert.equal(r.code,second);
  assert.equal(r.game,'zhabbu');
  assert.equal(r.multi,true);
  assert.ok(r.scorecards.poker);
  assert.equal(r.sessionScore.pokerHands,1);
  assert.equal(r.sessionScore.matches,0);
  const mixedPoker=(await call('pokerSession',{code:second},friend)).data.poker;
  assert.equal(mixedPoker.hands,1);
  assert.deepEqual(mixedPoker.players.map(player=>player.counts.hands),[1,1]);
  assert.equal(mixedPoker.players.find(player=>player.you).name,'Friend');
  assert.equal(JSON.stringify(mixedPoker).includes(friend),false);
  r=(await call('start',{code:second})).data;
  assert.equal(r.gameState.multi,true);
  assert.notEqual((await call('get',{code:second},outsider)).data.gameState,null);
  const lineup=r.roster.filter(p=>p.name!=='Friend').map(p=>p.pick);
  assert.equal((await call('switchGame',{code:second,game:'mendhi',size:4,players:lineup,expectedDeal:'old-hand'})).status,409);
  r=(await call('switchGame',{code:second,game:'mendhi',size:4,players:lineup})).data;
  assert.equal(r.code,second);
  assert.equal(r.game,'mendhi');
  assert.equal(Object.hasOwn(r.scorecards,'zhabbu'),false);
  assert.ok(r.scorecards.poker);
  assert.equal((await call('get',{code:second},friend)).data.seat,-1);
  assert.equal(r.seats.filter(seat=>seat.bot).length,2);
  r=(await call('start',{code:second})).data;
  assert.equal(r.gameState.key,'mendhi');
  assert.equal(r.seats.filter(p=>p.bot).length,2);
  const solo=(await call('solo',{game:'saat',size:2,difficulty:'pro'})).data;
  const soloSwitched=await call('switchGame',{code:solo.code,game:'sixSafe',size:4,
    players:[solo.roster[0].pick],expectedDeal:solo.gameState.tableDeal.id});
  assert.equal(soloSwitched.status,200);
  assert.ok(soloSwitched.data.seats.filter(seat=>seat.bot).every(seat=>seat.difficulty==='pro'));
  assert.equal(soloSwitched.data.code,solo.code);
  assert.equal(soloSwitched.data.gameState.key,'sixSafe');
  assert.equal(soloSwitched.data.seats.filter(member=>member.bot).length,3);
  assert.equal(soloSwitched.data.lobby,false);
  const filled=(await call('create',{game:'sixSafe',size:6})).data;
  const five=filled.seats.filter(seat=>seat.bot);
  assert.equal(five.length,5);
  assert.deepEqual(five.map(bot=>bot.name),five.map(bot=>bot.name).sort());
  const joinFilled=(await call('join',{code:filled.code},friend)).data;
  assert.equal(joinFilled.seats.filter(seat=>seat.bot).length,4);
  assert.deepEqual(joinFilled.seats.filter(seat=>seat.bot).map(bot=>bot.name),five.slice(0,4).map(bot=>bot.name));
  const noFill=(await call('autoFill',{code:filled.code,enabled:false})).data;
  assert.equal(noFill.seats.length,2);
  assert.equal((await call('start',{code:filled.code})).status,400);

  const veranda=(await call('create')).data.code;
  const verandaSetup=await call('settings',{code:veranda,game:'badaam',size:3});
  assert.equal(verandaSetup.data.seats.filter(seat=>seat.bot).length,2);
  const verandaGuest=await call('join',{code:veranda},friend);
  assert.equal(verandaGuest.data.seats.filter(seat=>seat.bot).length,1);
  let verandaView=(await call('start',{code:veranda})).data;
  const openingSeat=verandaView.gameState.turn;
  const opener=openingSeat===verandaView.seat?host:openingSeat===verandaGuest.data.seat?friend:null;
  if(opener){
    assert.equal((await call('move',{code:veranda,move:'play',value:'8♥'},opener)).status,400);
    assert.deepEqual((await call('get',{code:veranda})).data.gameState.recentPlays,[]);
    assert.equal((await call('move',{code:veranda,move:'play',value:'7♥'},opener)).status,200);
  }
  for(let retry=0;retry<10;retry++){
    verandaView=(await call('get',{code:veranda})).data;
    if(verandaView.gameState.recentPlays.length)break;
    await wait(150);
  }
  assert.deepEqual(verandaView.gameState.recentPlays[0],{seat:openingSeat,card:'7♥'});
  assert.ok(verandaView.gameState.cardSerial>=1);
  const guestLog=(await call('get',{code:veranda},friend)).data.gameState.recentPlays;
  assert.deepEqual(guestLog[0],{seat:openingSeat,card:'7♥'});
  assert.equal((await call('chat',{code:veranda,text:'Nice hand',reaction:true},friend)).status,200);
  const reaction=(await call('get',{code:veranda})).data.chat.at(-1);
  assert.equal(reaction.text,'Nice hand');assert.equal(reaction.reaction,true);assert.equal(reaction.seat,verandaGuest.data.seat);

  const auto=(await call('create',{game:'poker',size:2})).data.code;
  await call('join',{code:auto},friend);
  const first=(await call('start',{code:auto})).data;
  const foldId=first.gameState.turn===0?host:friend;
  assert.equal((await call('pokerAuto',{code:auto,paused:true},friend)).status,403);
  assert.equal((await call('pokerAuto',{code:auto,paused:true})).data.gameState.phase,'play');
  const firstDone=(await call('move',{code:auto,move:'fold'},foldId)).data;
  assert.equal(firstDone.gameState.phase,'result');
  assert.equal(firstDone.dealAt,null);
  const firstDeal=firstDone.gameState.dealId;
  const hostCards=(await call('get',{code:auto})).data.gameState.hand;
  assert.equal((await call('pokerShow',{code:auto,choice:0,dealId:firstDeal},outsider)).status,403);
  await call('pokerShow',{code:auto,choice:0,dealId:firstDeal});
  const opp=(await call('get',{code:auto},friend)).data;
  assert.deepEqual(opp.gameState.revealed,[[hostCards[0]],[]]);
  const resumed=(await call('pokerAuto',{code:auto,paused:false})).data;
  assert.ok(resumed.dealAt>=Date.now()+4600);
  assert.equal(firstDone.sessionScore.matches,0);
  assert.equal(firstDone.sessionScore.pokerHands,1);
  assert.equal((await call('pokerSession',{code:auto},outsider)).status,403);
  const frozen=(await call('pokerAuto',{code:auto,paused:true})).data;
  assert.equal(frozen.dealAt,null);
  await wait(5150);
  const still=(await call('get',{code:auto})).data;
  assert.equal(still.gameState.dealId,firstDeal);
  assert.deepEqual(still.gameState.revealed,[[],[]]);
  await call('pokerAuto',{code:auto,paused:false});
  let dealt;
  for(let attempt=0;attempt<26;attempt++){
    dealt=(await call('get',{code:auto})).data;
    if(dealt.gameState.dealId!==firstDeal)break;
    await wait(250);
  }
  assert.notEqual(dealt.gameState.dealId,firstDeal);
  assert.equal(dealt.gameState.phase,'play');
  assert.equal(dealt.sessionScore.pokerHands,1);
  assert.ok(dealt.gameState.lastPots.length);
  assert.equal(dealt.gameState.previousReveal,undefined);
  const friendOffer=(await call('get',{code:auto},friend)).data.gameState.previousReveal;
  assert.equal(friendOffer.dealId,firstDeal);
  assert.deepEqual(dealt.gameState.previousRevealed,[[],[]]);
  const showPrevious=await call('pokerShow',{code:auto,choice:1,dealId:firstDeal},friend);
  assert.equal(showPrevious.status,200);
  assert.deepEqual((await call('get',{code:auto})).data.gameState.previousRevealed,[[],[friendOffer.hand[1]]]);
  assert.equal((await call('pokerShow',{code:auto,choice:'both',dealId:firstDeal})).status,400);
  const session=(await call('create',{game:'poker',size:2})).data.code;
  await call('join',{code:session},friend);
  assert.equal((await call('pokerSettings',{code:session,settings:{hands:1}})).status,200);
  const expectedBB=new Map([['Host',0],['Friend',0]]);
  for(let match=1;match<=2;match++){
    if(match===2){
      assert.equal((await call('pokerSettings',{code:session,settings:{bigBlind:40}})).status,200);
      assert.equal((await call('start',{code:session})).status,409);
      await new Promise(resolve=>setTimeout(resolve,1225));
    }
    const began=(await call('start',{code:session})).data;
    const loser=began.gameState.turn===0?host:friend;
    const settled=(await call('move',{code:session,move:'fold'},loser)).data;
    const score=settled.sessionScore;
    for(const [seat,player] of settled.seats.entries()){
      const delta=settled.gameState.history.at(-1).delta[seat];
      expectedBB.set(player.name,expectedBB.get(player.name)+delta/began.gameState.settings.bigBlind);
    }
    assert.equal(score.matches,match);
    assert.equal(score.hands,match);
    assert.equal(score.games[0].hands,match);
    assert.ok(settled.gameState.recapUntil>Date.now());
    assert.equal(score.players[0].games.poker.hands,match);
    assert.equal(score.players.reduce((n,player)=>n+player.wins,0),match);
    assert.equal(score.players.length,2);
    assert.equal(JSON.stringify(score).includes(host),false);
  }
  const switchTitle=(await call('settings',{code:session,game:'saat',size:2})).data;
  assert.equal(switchTitle.sessionScore.matches,2);
  assert.equal(switchTitle.sessionScore.games[0].key,'poker');
  const pokerReport=(await call('pokerSession',{code:session})).data;
  assert.equal(pokerReport.poker.hands,2);
  for(const player of pokerReport.poker.players)assert.equal(player.bb,expectedBB.get(player.name));
  const sessionAuth=await req('/api/admin',{action:'login',password});
  assert.equal((await req('/api/admin',{action:'save',game:'saat',rules:{...admin.rules.saat,goal:1}},
    sessionAuth.cookie.split(';')[0])).status,200);
  let played=(await call('start',{code:session})).data;
  for(let move=0;move<240&&played.sessionScore.matches<3;move++){
    if(played.gameState.phase==='result'){
      await new Promise(resolve=>setTimeout(resolve,Math.max(0,played.gameState.recapUntil-Date.now())+15));
      played=(await call('start',{code:session})).data;
      continue;
    }
    const actor=played.gameState.turn===0?host:friend;
    const options=(await call('get',{code:session},actor)).data.gameState.options;
    const type=options.hukum?'hukum':'play';
    const action=await call('move',{code:session,move:type,value:options[type][0]},actor);
    assert.equal(action.status,200);
    played=action.data;
  }
  assert.equal(played.sessionScore.matches,3);
  assert.equal(played.sessionScore.games.find(game=>game.key==='saat').matches,1);
  assert.ok(played.sessionScore.games.find(game=>game.key==='saat').hands>=1);
  assert.ok(played.sessionScore.players.every(player=>player.games.poker.hands===2&&player.games.saat.hands>=1));
  const restorable=(await call('get',{code:session})).data.sessionScore;
  await stop();await start();
  const retained=(await call('get',{code:session})).data.sessionScore;
  assert.deepEqual(retained,restorable);
  assert.deepEqual((await call('pokerSession',{code:session})).data,pokerReport);
  const stored=JSON.parse(await readFile(join(directory,'state.json'),'utf8'));assert.ok(stored.rooms.length);
 }finally{await stop();await rm(directory,{recursive:true,force:true});}
});

test('Fast forward stops at a Zhabbu round or Poker match and requires only bot opponents',async()=>{
  const data=await mkdtemp(join(tmpdir(),'patte-fast-forward-'));
  const now=Date.now();
  const human={id:'host',name:'Host',seen:now};
  const friend={id:'friend',name:'Friend',seen:0};
  const bots=[{name:'Bot A',bot:true},{name:'Bot B',bot:true}];
  const room=(code,game,mode='solo',seats=[human,...bots])=>({
    code,game:game.key,mode,seats,waiting:[],size:3,owner:human.id,
    lobby:false,updated:now,nextBot:now+30000,matches:{[game.key]:game}
  });
  function zhabbu(multi){
    const game=newGame('zhabbu',3,{...defaults('zhabbu'),multi});
    return Object.assign(game,{turn:0,hands:[['1♠'],['3♠'],['7♠']]});
  }
  const pokerRules={...defaults('poker'),chips:1000,smallBlind:1,bigBlind:2,hands:3};
  const poker=stacks=>newGame('poker',3,pokerRules,{n:3,stacks,dealer:0,history:[],matchWinners:[]});
  const busted=poker([0,1500,1500]);
  while(busted.phase!=='result'){
    const seat=busted.turn;
    move(busted,seat,options(busted,seat).check?'check':'call');
  }
  const allIn=poker([1,1500,1499]);
  assert.equal(allIn.stacks[0],0);
  assert.equal(allIn.folded[0],false);
  const folded=poker([1000,1000,1000]);
  assert.equal(folded.turn,1);
  while(folded.turn!==0)move(folded,folded.turn,'call');
  move(folded,0,'fold');
  const rooms=[
    room('ZHABBU01',zhabbu(false)),room('ZHABBU02',zhabbu(true)),
    room('ZHABBU03',zhabbu(false),'private',[human,friend,bots[1]]),
    room('ZHABBU04',zhabbu(true),'private'),
    {...room('POKER001',busted),pokerPaused:true},room('POKER002',allIn),
    room('POKER003',folded),room('POKER004',busted,'private',[human,friend,bots[1]])
  ];
  const guests=[human,friend].map(p=>[p.id,{name:p.name,seen:now}]);
  await writeFile(join(data,'state.json'),JSON.stringify({rooms:rooms.map(r=>[r.code,r]),guests}));
  const child=spawn(process.execPath,['app.mjs'],{cwd:new URL('../',import.meta.url),
    env:{...process.env,PORT:'0',PATTE_DATA:data},stdio:['ignore','pipe','pipe']});
  try{
    const [line]=await once(child.stdout,'data');
    const base=String(line).match(/http:\/\/localhost:\d+/)?.[0];
    assert.ok(base);
    const call=async(code,action,fields={})=>{
      const response=await fetch(base+'/api',{method:'POST',headers:{'content-type':'application/json'},
        body:JSON.stringify({code,action,id:human.id,...fields})});
      return {status:response.status,data:await response.json()};
    };
    const get=async code=>(await call(code,'get')).data;
    const enable=(code,deal)=>call(code,'fastForward',{deal,enabled:true});
    const enableCurrent=async code=>enable(code,(await get(code)).gameState.tableDeal.id);
    const finish=async code=>{
      for(let i=0;i<80;i++){
        const state=await get(code);
        if(state.fastForward!=='running')return state;
        await wait(30);
      }
      assert.fail('Fast forward did not finish');
    };

    for(const code of ['ZHABBU01','ZHABBU02']){
      assert.equal((await get(code)).fastForward,'ready');
      assert.equal((await enable(code,'superseded-deal')).status,409);
      const activated=await enableCurrent(code);
      assert.equal(activated.data.fastForward,'running');
      assert.deepEqual(activated.data.gameState.options,{});
      const end=await finish(code);
      assert.equal(end.fastForward,undefined);
      assert.equal(end.gameState.phase,'result');
      assert.equal(end.gameState.history.length,1);
      assert.deepEqual(end.gameState.exitOrder,[0,1,2]);
      assert.deepEqual(end.gameState.points,[2,1,0]);
      assert.equal(end.sessionScore.hands,1);
    }

    for(const code of ['ZHABBU03','POKER004','POKER002','POKER003']){
      assert.equal((await get(code)).fastForward,undefined);
      assert.equal((await enableCurrent(code)).status,403);
    }
    assert.equal((await get('ZHABBU04')).fastForward,'ready');
    const waiting=await call('ZHABBU04','join',{id:friend.id});
    assert.equal(waiting.data.seat,-1);
    assert.equal((await get('ZHABBU04')).fastForward,undefined);
    assert.equal((await enableCurrent('ZHABBU04')).status,403);

    assert.equal((await get('POKER001')).fastForward,'ready');
    assert.equal((await enableCurrent('POKER001')).data.fastForward,'running');
    const end=await finish('POKER001');
    assert.equal(end.fastForward,undefined);
    assert.equal(end.gameState.phase,'result');
    assert.equal(end.gameState.history.length,3);
    assert.ok(end.gameState.matchWinners.length);
    assert.equal(end.gameState.stacks[0],0);
    assert.equal(end.gameState.stacks.reduce((a,b)=>a+b),3000);
    assert.equal(end.sessionScore.matches,1);
    assert.equal(end.sessionScore.pokerHands,2);
    assert.equal(end.pokerPaused,true);
  }finally{
    if(child.exitCode===null){const done=once(child,'exit');child.kill();await done;}
    await rm(data,{recursive:true,force:true});
  }
});

test('Private room passwords, co-host permissions, public watching, and same-game seating work together',async()=>{
  const data=await mkdtemp(join(tmpdir(),'patte-room-tools-'));
  const child=spawn(process.execPath,['app.mjs'],{cwd:new URL('../',import.meta.url),
    env:{...process.env,PORT:'0',PATTE_DATA:data},stdio:['ignore','pipe','pipe']});
  try{
    const [line]=await once(child.stdout,'data');
    const base=String(line).match(/http:\/\/localhost:\d+/)?.[0];
    assert.ok(base);
    const call=async(action,id,fields={})=>{
      const response=await fetch(base+'/api',{method:'POST',headers:{'content-type':'application/json'},
        body:JSON.stringify({action,id,...fields})});
      return {status:response.status,data:await response.json()};
    };
    const guest=async name=>(await call('guest',null,{name})).data.id;
    const [host,friend,watcher,stranger]=await Promise.all(['Host','Friend','Watcher','Stranger'].map(guest));
    const {code}= (await call('create',host,{game:'poker',size:2})).data;
    const api=(action,actor=host,fields={})=>call(action,actor,{code,...fields});
    const password='test table 28';
    assert.equal((await api('roomPassword',host,{password})).data.passwordRequired,true);
    assert.equal((await api('join',friend)).status,401);
    assert.equal((await api('join',friend,{password:'wrong password'})).status,401);
    const joined=await api('join',friend,{password});
    assert.equal(joined.status,200);
    assert.equal(joined.data.passwordRequired,true);
    const friendPick=joined.data.roster.find(p=>p.you).pick;
    assert.equal((await api('coHost',friend,{player:friendPick})).status,403);
    assert.equal((await api('coHost',host,{player:friendPick})).status,200);
    assert.equal((await api('get',friend)).data.isCoHost,true);
    assert.equal((await api('roomPassword',friend,{password:''})).status,403);
    assert.equal((await api('pokerAuto',friend,{paused:true})).data.pokerPaused,true);
    const start=await api('start',friend);
    assert.equal(start.status,200);
    assert.equal((await api('get',watcher)).status,403);
    const waiting=await api('join',watcher,{password});
    assert.equal(waiting.data.seat,-1);
    assert.equal(waiting.data.gameState,null);
    assert.equal(waiting.data.spectatorState.phase,'play');
    assert.deepEqual(waiting.data.spectatorState.board,[]);
    for(const name of ['hands','hand','stock','options','revealed','previousReveal'])
      assert.equal(Object.hasOwn(waiting.data.spectatorState,name),false);
    assert.equal((await api('move',watcher,{move:'fold'})).status,400);
    const seatPick=waiting.data.roster.find(p=>p.you).pick;
    const lineup={size:3,players:[seatPick]};
    assert.equal((await api('addPlayers',watcher,lineup)).status,403);
    assert.equal((await api('addPlayers',friend,{size:2,players:[seatPick]})).status,400);
    const planned=await api('addPlayers',friend,{...lineup,afterHand:true});
    assert.equal(planned.status,200);
    assert.equal(planned.data.seats.length,2);
    assert.equal(planned.data.nextSeats.afterHand,true);
    assert.equal((await api('start',host)).status,400);
    assert.deepEqual((await api('get',watcher)).data.spectatorState.board,[]);
    const turn=start.data.gameState.turn;
    const finished=await api('move',turn===0?host:friend,{move:'fold'});
    assert.equal(finished.data.gameState.phase,'result');
    assert.equal((await api('get',watcher)).data.spectatorState.phase,'result');
    await wait(Math.max(0,finished.data.gameState.recapUntil-Date.now())+25);
    const restarted=await api('start',friend);
    assert.equal(restarted.status,200);
    assert.equal(restarted.data.game,'poker');
    assert.equal(restarted.data.size,3);
    assert.equal(restarted.data.gameState.history.length,0);
    assert.equal(restarted.data.sessionScore.pokerHands,1);
    assert.equal(restarted.data.nextSeats,null);
    const seated=(await api('get',watcher)).data;
    assert.ok(seated.seat>=0);
    assert.equal(seated.gameState.hand.length,2);
    assert.equal(seated.spectatorState,undefined);
    assert.equal((await api('coHost',host,{player:null})).status,200);
    assert.equal((await api('pokerAuto',friend,{paused:false})).status,403);
    assert.equal((await api('roomPassword',host,{password:''})).data.passwordRequired,false);
    assert.equal((await api('join',stranger)).status,200);
    assert.doesNotMatch(await readFile(join(data,'state.json'),'utf8'),new RegExp(password));

    assert.equal((await call('guest',friend,{name:'Friend',avatar:'panda'})).data.avatar,'panda');
    const teamRoom=(await call('create',host,{game:'mendhi',size:4})).data.code;
    const partnership=(action,actor=host,fields={})=>call(action,actor,{code:teamRoom,...fields});
    const member=await partnership('join',friend);
    assert.equal(member.data.seats[member.data.seat].avatar,'panda');
    const own=member.data.seat%2;
    const started=(await partnership('start')).data;
    assert.deepEqual(started.teamNames,['','']);
    assert.deepEqual((await partnership('get',friend)).data.editableTeams,[own]);
    assert.equal((await partnership('renameTeam',friend,{game:'mendhi',team:1-own,name:'Wrong team'})).status,403);
    assert.equal((await partnership('renameTeam',friend,{game:'mendhi',team:own,name:'Z'.repeat(25)})).status,400);
    const named=(await partnership('renameTeam',friend,{game:'mendhi',team:own,name:'  Night Owls  '})).data;
    assert.equal(named.teamNames[own],'Night Owls');
    assert.equal(named.gameState.tableDeal.id,started.gameState.tableDeal.id);
    assert.deepEqual(named.gameState.points,started.gameState.points);
    const spectator=await partnership('join',watcher);
    assert.equal(spectator.data.teamNames[own],'Night Owls');
    assert.equal(spectator.data.seat,-1);
    assert.equal((await partnership('renameTeam',watcher,{game:'mendhi',team:own,name:'Spectator name'})).status,403);
    assert.equal((await partnership('changeAvatar',friend,{avatar:'javascript:avatar'})).status,400);
    await partnership('changeAvatar',friend,{avatar:'owl'});
    assert.equal((await partnership('get')).data.seats[member.data.seat].avatar,'owl');
    assert.equal((await partnership('renameTeam',host,{game:'mendhi',team:own,name:''})).data.teamNames[own],'');
    assert.equal((await partnership('changeAvatar',friend,{avatar:''})).data.seats[member.data.seat].avatar,'');
  }finally{
    if(child.exitCode===null){const done=once(child,'exit');child.kill();await done;}
    await rm(data,{recursive:true,force:true});
  }
});
