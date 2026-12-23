import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {generateKeyPairSync} from 'node:crypto';
import {once} from 'node:events';
import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {setTimeout as wait} from 'node:timers/promises';
import {newGame} from '../games.mjs';
import {rankedRules} from '../ranked-rating.mjs';

// Mock Google responses while exercising the real Node server, cookies and REST adapter.
const mockGoogle=()=>{
  const documents=new Map();
  const response=(data,status=200)=>new Response(JSON.stringify(data),{status});
  globalThis.fetch=async (url,options)=>{
    const {hostname,pathname}=new URL(url);
    if(hostname==='oauth2.googleapis.com')return response({access_token:'test-token',expires_in:3600});
    if(hostname==='identitytoolkit.googleapis.com'){
      const {idToken}=JSON.parse(options.body);
      return response({users:[{localId:idToken,emailVerified:!idToken.startsWith('unverified')}]});
    }
    if(hostname!=='firestore.googleapis.com')throw new Error('Unexpected network request');
    if(pathname.endsWith(':commit')){
      const {writes}=JSON.parse(options.body);
      for(const write of writes){
        const name=write.update?.name??write.delete;
        const previous=documents.get(name), condition=write.currentDocument;
        if(condition&&(condition.exists===false&&previous||condition.updateTime&&condition.updateTime!==previous?.updateTime))
          return response({error:{status:'FAILED_PRECONDITION'}},400);
        if(write.update)documents.set(name,{...write.update,updateTime:new Date().toISOString()});
        else documents.delete(name);
      }
      return response({});
    }
    if(pathname.endsWith(':runQuery')){
      const parent=pathname.slice(4,-':runQuery'.length);
      const query=JSON.parse(options.body).structuredQuery;
      const collection=query.from[0].collectionId;
      const filter=query.where?.fieldFilter;
      if(collection==='ladder_sixSafe'||collection==='results'&&filter?.value.stringValue==='sixSafe')
        return response({error:{status:'FAILED_PRECONDITION'}},400);
      const rows=[...documents.values()].filter(doc=>doc.name.startsWith(parent+'/'+collection+'/'));
      return response(rows.filter(doc=>!filter||(filter.op==='LESS_THAN'?
        Number(doc.fields[filter.field.fieldPath]?.integerValue)<Number(filter.value.integerValue):
        doc.fields[filter.field.fieldPath]?.stringValue===filter.value.stringValue))
        .sort((a,b)=>query.orderBy?.[0]?.field.fieldPath==='sequence'?Number(b.fields.sequence.integerValue)-Number(a.fields.sequence.integerValue):0)
        .slice(0,query.limit)
        .map(document=>({document:query.select?{...document,fields:Object.fromEntries(query.select.fields
          .filter(({fieldPath})=>Object.hasOwn(document.fields,fieldPath))
          .map(({fieldPath})=>[fieldPath,document.fields[fieldPath]]))}:document})));
    }
    if(pathname.endsWith(':runAggregationQuery'))return response([{result:{aggregateFields:{total:{integerValue:'0'}}}}]);
    const doc=documents.get(pathname.slice(4));
    return doc?response(doc):response({},404);
  };
};

test('Ranked results and persistent groups work with the Firestore adapter',{timeout:20000},async()=>{
  const data=await mkdtemp(join(tmpdir(),'patte-ranked-'));
  const one='verified-fake-firebase-token-one',two='verified-fake-firebase-token-two';
  const codeSix='0ABCDEF1',since=Date.now();
  const six=newGame('sixSafe',4,rankedRules('sixSafe'));
  // The human can bank the last points needed for the match with a legal Stay.
  Object.assign(six,{turn:0,states:['active','stayed','stayed','stayed'],
    points:[97,0,0,0],lines:[[5],[1],[2],[3]]});
  const roomSix={game:'sixSafe',mode:'ranked',size:4,code:codeSix,updated:since,lobby:false,nextBot:since+30000,
    seats:[{id:'rank:'+one,uid:one,name:'Alice',seen:since},...['Aloo','Bunty','Chikki'].map(name=>({name,bot:true}))],
    matches:{sixSafe:six},ranked:{id:'six-safe-bot-test',status:'playing',track:'bot',level:6,seedRatings:{[one]:1000}}};
  await writeFile(join(data,'state.json'),JSON.stringify({rooms:[[codeSix,roomSix]]}));
  const projectId='patte-test';
  const {privateKey}=generateKeyPairSync('rsa',{modulusLength:2048,privateKeyEncoding:{type:'pkcs8',format:'pem'},publicKeyEncoding:{type:'spki',format:'pem'}});
  const mockImport='data:text/javascript,'+encodeURIComponent(`(${mockGoogle})();`);
  const child=spawn(process.execPath,['--import',mockImport,'app.mjs'],{
    cwd:new URL('../',import.meta.url),env:{...process.env,PORT:'0',PATTE_DATA:data,
      PATTE_FIREBASE_WEB_CONFIG:JSON.stringify({projectId,authDomain:projectId+'.firebaseapp.com',apiKey:'test',appId:'test'}),
      PATTE_FIREBASE_SERVICE_ACCOUNT:JSON.stringify({project_id:projectId,client_email:'test@patte.invalid',private_key:privateKey}),
      PATTE_ADS_ENABLED:'on',PATTE_ADSENSE_CLIENT:'ca-pub-1234567890123456',PATTE_ADSENSE_SLOT:'1234567890',
      PATTE_GOOGLE_CMP_URL:'https://fundingchoicesmessages.google.com/i/pub-1234567890123456?ers=1',PATTE_SUPPORT_EMAIL:'qa@patte.invalid',
      PATTE_BILLING_MODE:'',
      UPSTASH_REDIS_REST_URL:'',UPSTASH_REDIS_REST_TOKEN:''},stdio:['ignore','pipe','pipe']
  });
  let errorLog='';
  child.stderr.on('data',chunk=>{errorLog+=chunk;});
  try{
    const [line]=await once(child.stdout,'data');
    const base=String(line).match(/http:\/\/localhost:\d+/)?.[0];
    assert.ok(base,errorLog);
    const call=async (path,action,fields={},cookie)=>{
      const response=await fetch(base+path,{method:'POST',headers:{'content-type':'application/json',...(cookie?{cookie}:{})},
        body:JSON.stringify({action,...fields})});
      return {status:response.status,body:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]};
    };
    const rank=(action,fields,cookie)=>call('/api/ranked',action,fields,cookie);
    const game=(action,fields,cookie)=>call('/api',action,fields,cookie);
    for(const page of ['/', '/veranda','/ranked','/profile','/premium']){
      const result=await fetch(base+page);
      assert.doesNotMatch(await result.text(),/learn-ads\.mjs|adsbygoogle/);
      assert.doesNotMatch(result.headers.get('content-security-policy'),/googlesyndication/);
    }
    const guide=await fetch(base+'/learn');
    assert.match(await guide.text(),/learn-ads\.mjs/);
    assert.match(guide.headers.get('content-security-policy'),/googlesyndication/);
    assert.match(await (await fetch(base+'/ads.txt')).text(),/^google\.com, pub-1234567890123456, DIRECT,/);
    assert.ok((await call('/api/premium','ads')).body.ads);
    assert.deepEqual((await call('/api/premium','ads',{},'patte_billing_account=1')).body,{ads:null});
    assert.equal((await rank('login',{token:'unverified-fake-firebase-token'})).status,403);
    const alice=(await rank('login',{token:one})).cookie,bob=(await rank('login',{token:two})).cookie;
    assert.ok(alice&&bob);
    assert.equal((await rank('profile',{name:'Alice'},alice)).status,200);
    assert.equal((await rank('profile',{name:'Bob'},bob)).status,200);
    for(const page of ['/','/veranda']){
      const visitor=await (await fetch(base+page)).text();
      assert.match(visitor,/class="site-account" href="\/profile"[^>]*>.*Sign in/);
      assert.doesNotMatch(visitor,/id="site-player"/);
      const account=await fetch(base+page,{headers:{cookie:alice}});
      const html=await account.text();
      assert.match(html,/class="site-account" href="\/profile"[^>]*>.*Alice<small>Profile/);
      assert.match(html,/id="site-player" data-name="Alice" data-ranked="0ABCDEF1"/);
      assert.equal(account.headers.get('cache-control'),'no-store');
    }
    const profilePage=await fetch(base+'/profile',{headers:{cookie:alice}});
    const content=await profilePage.text();
    assert.match(content,/Your Patte account/);
    assert.match(content,/Upgrade plan/);
    assert.match(content,/id="signout"/);
    assert.doesNotMatch(content,/Find a ranked table/);
    assert.match(profilePage.headers.get('content-security-policy'),/https:\/\/www.gstatic.com/);
    assert.equal((await fetch(base+'/ranked?account=profile',{redirect:'manual'})).headers.get('location'),'/profile');
    assert.equal((await call('/api/premium','membership')).status,401);
    assert.deepEqual((await call('/api/premium','membership',{},alice)).body,{premium:false,paidUntil:0,cancelAt:0});
    const startSix=(await rank('leaderboard',{game:'sixSafe'},alice)).body;
    assert.equal(startSix.me.bot.played,0);
    const turn=(await game('move',{code:codeSix,move:'stay'},alice));
    assert.equal(turn.status,200,JSON.stringify(turn.body));
    assert.deepEqual(turn.body.gameState.matchWinners,[0]);
    for(let step=0;step<20;step++){
      if((await game('get',{code:codeSix},alice)).body.ranked.status==='settled')break;
      await wait(40);
    }
    const played=(await game('get',{code:codeSix},alice)).body.ranked;
    assert.deepEqual(played.result,{before:1000,change:12,after:1012,place:1,result:'win'});
    const sixBoard=(await rank('leaderboard',{game:'sixSafe'},alice)).body;
    assert.equal(sixBoard.boardUnavailable,true);
    assert.equal(sixBoard.me.human.played,0);
    assert.equal(sixBoard.me.bot.played,1);
    assert.equal(sixBoard.me.bot.wins,1);
    assert.equal(sixBoard.me.bot.rating,1012);
    assert.equal(sixBoard.me.history[0].after,1012);
    assert.equal(sixBoard.me.history[0].track,'bot');
    assert.equal((await rank('leaderboard',{game:'saat'},alice)).body.me.bot.played,0);
    await rank('enqueue',{game:'saat'},alice);
    assert.ok((await rank('enqueue',{game:'saat'},bob)).body.ready);
    await rank('ready',{},alice);
    const {room:code}=(await rank('ready',{},bob)).body;
    assert.match(code,/^[0-9A-F]{8}$/);
    assert.equal((await game('get',{code,id:'rank:'+one})).status,401);
    const table=(await game('get',{code},alice)).body;
    assert.equal(table.ranked.status,'playing');
    assert.equal(table.isHost,false);
    assert.equal(JSON.stringify(table).includes(one),false);
    assert.equal(table.seat,0);
    assert.equal((await game('settings',{code,game:'poker'},alice)).status,403);
    assert.equal((await game('leave',{code},alice)).status,200);
    let result;
    for(let step=0;step<20;step++){
      result=(await game('get',{code},bob)).body.ranked;
      if(result.status==='settled')break;
      await wait(40);
    }
    assert.equal(result.status,'settled');
    assert.deepEqual(result.result,{before:1000,change:12,after:1012,place:1,result:'win'});
    const history=(await rank('leaderboard',{game:'saat'},bob)).body.me;
    assert.equal(history.human.wins,1);
    assert.equal(history.history[0].forfeit,true);
    assert.equal(history.history[0].after,1012);
    const guest=(await game('guest',{name:'Table guest'})).body.id;
    assert.equal((await game('create',{id:guest})).body.mode,'private');

    const groups=(action,fields={},cookie)=>call('/api/groups',action,fields,cookie);
    assert.match(await (await fetch(base+'/groups')).text(),/group-client.js/);
    assert.equal((await groups('create',{name:'Friday Cards'})).status,401);
    const created=(await groups('create',{name:'Friday Cards'},alice)).body.group;
    const id=created.id, groupCall=(action,fields={},cookie=alice)=>groups(action,{id,...fields},cookie);
    assert.equal((await groups('list',{},alice)).body.groups[0].name,'Friday Cards');
    assert.equal((await groups('get',{id})).body.entrance.name,null);
    assert.equal((await groups('get',{id,invite:created.invite})).body.entrance.name,'Friday Cards');
    const joined=await groups('join',{id,invite:created.invite,nickname:'Guest',avatar:'panda'});
    assert.equal(joined.status,200);
    const member=joined.body.group.member.id;
    assert.match(joined.body.rejoinCode,/^(?:[A-Z2-9]{4}-){3}[A-Z2-9]{4}$/);
    assert.doesNotMatch(JSON.stringify(joined.body.group),new RegExp(joined.body.rejoinCode));
    await groupCall('cohost',{member,enabled:true});
    const switchedDevice=await groups('rejoin',{id,code:joined.body.rejoinCode});
    assert.equal(switchedDevice.body.group.member.id,member);
    const device=switchedDevice.cookie;
    const renamed=await groupCall('profile',{nickname:'Panda Player',avatar:'owl'},device);
    assert.equal(renamed.body.group.member.id,member);
    assert.equal(renamed.body.group.member.role,'cohost');
    assert.equal((await groupCall('rename',{name:'Sunday Cards'},device)).body.group.name,'Sunday Cards');
    const freshInvite=(await groupCall('rotateInvite')).body.group.invite;
    assert.equal((await groups('join',{id,invite:created.invite,nickname:'Stale'})).status,403);
    assert.equal((await groups('get',{id,invite:freshInvite})).body.entrance.invited,true);
    const recipe={game:'poker',size:2,autoFill:false,rules:{hands:2,chips:500}};
    const opened=await groupCall('start',{setup:recipe});
    assert.equal(opened.status,200);
    const tableCode=opened.body.table;
    const play=(action,fields={},cookie=alice)=>game(action,{code:tableCode,...fields},cookie);
    assert.equal((await groupCall('start',{setup:recipe},device)).status,409);
    assert.equal((await game('join',{code:tableCode,id:guest})).status,403);
    assert.equal((await play('get')).body.seats[0].name,'Alice');
    const watching=await play('join',{watch:true},device);
    assert.equal(watching.body.seat,-1);
    const memberTable=await play('join',{},device);
    assert.equal(memberTable.body.seats[1].name,'Panda Player');
    assert.equal(memberTable.body.seats[1].avatar,'owl');
    const lineup=memberTable.body.roster.map(row=>row.pick);
    const first=(await play('start')).body;
    assert.equal(first.gameState.settings.hands,2);
    await play('pokerAuto',{paused:true});
    const queued=await play('queueGame',{game:'saat',size:2,players:lineup,rules:{goal:5}});
    assert.equal(queued.body.nextGame.afterMatch,true);
    const fold=async state=>(await play('move',{move:'fold'},state.gameState.turn===0?alice:device)).body;
    const firstResult=await fold(first);
    assert.equal(firstResult.gameState.phase,'result');
    assert.equal((await play('openNext')).status,400);
    assert.equal((await groupCall('history')).body.history.length,0);
    await wait(Math.max(1,firstResult.gameState.recapUntil-Date.now())+20);
    const second=(await play('start')).body;
    assert.equal(second.gameState.history.length,1);
    assert.equal((await fold(second)).gameState.phase,'result');
    let savedMatch;
    for(let i=0;i<30;i++){
      savedMatch=(await groupCall('history')).body.history[0];
      if(savedMatch)break;
      await wait(30);
    }
    assert.ok(savedMatch);
    assert.equal(savedMatch.assisted,false);
    assert.match(savedMatch.session.id,/^[0-9a-f-]{36}$/);
    assert.ok(savedMatch.session.startedAt<=savedMatch.at);
    assert.equal((await groupCall('result',{match:savedMatch.id})).body.match.rounds.length,2);
    const activity=(await groupCall('activity',{view:'matches',game:'poker'})).body.activity;
    assert.equal(activity.totals.tables,1);
    assert.equal(activity.rows[0].id,savedMatch.id);
    assert.equal(activity.rows[0].rounds,undefined);
    const savedGroup=(await groupCall('get')).body.group;
    assert.equal(savedGroup.completed,1);
    assert.equal(savedGroup.members.find(row=>row.id===member).stats.poker.human.played,1);
    assert.equal(savedGroup.members.find(row=>row.id===member).sessions.all.human,1);
    assert.equal((await play('openNext')).body.game,'saat');
    const gameTwo=await play('start');
    assert.equal(gameTwo.body.rules.saat.goal,5);
    const changedProfile=await groupCall('profile',{nickname:'Night Owl',avatar:'fox'},device);
    assert.equal(changedProfile.body.group.member.id,member);
    assert.equal((await play('get')).body.seats[1].name,'Night Owl');
    assert.equal((await groupCall('close',{table:tableCode},device)).status,200);
    assert.equal((await groupCall('history')).body.history.length,1);
    const replay=(await groupCall('playAgain')).body;
    const replayRoom=(await game('get',{code:replay.table},alice)).body;
    assert.equal(replayRoom.game,'poker');
    assert.equal(replayRoom.size,2);
    assert.equal(replayRoom.rules.poker.chips,500);
    assert.equal(replayRoom.rules.poker.hands,2);
    assert.equal(replayRoom.autoFill,false);
    const reset=(await groupCall('reset',{member})).body.resetCode;
    const resetJoin=await groups('rejoin',{id,code:reset});
    assert.equal(resetJoin.body.group.member.name,'Night Owl');
    assert.ok(resetJoin.body.rejoinCode);
    assert.equal((await groups('rejoin',{id,code:reset})).status,401);
    assert.equal((await groups('rejoin',{id,code:joined.body.rejoinCode})).status,401);
    assert.equal((await groupCall('get',{},device)).body.group,undefined);

    assert.equal((await rank('logout',{},alice)).status,200);
    assert.equal((await rank('me',{},alice)).status,401);
    assert.doesNotMatch(await (await fetch(base+'/',{headers:{cookie:alice}})).text(),/id="site-player"/);
  }finally{
    if(child.exitCode===null){const done=once(child,'exit');child.kill();await done;}
    await rm(data,{recursive:true,force:true});
  }
});
