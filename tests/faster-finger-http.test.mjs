// In-process HTTP request-handler integration: no listening socket needed.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
test('private quiz HTTP routes enforce seats, privacy, votes, deadlines and stale moves',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'patte-quiz-http-'));
 const original=http.createServer,originalInterval=globalThis.setInterval,realNow=Date.now;
 let sweep;globalThis.setInterval=(fn,ms,...args)=>ms===250?(sweep=()=>fn(...args),{unref(){return this;}}):originalInterval(fn,ms,...args);
 let handler;
 http.createServer=fn=>{handler=fn;return {listen(){return this;},address(){return {port:0};},close(){}};};
 process.env.PATTE_DATA=directory;process.env.PATTE_FIREBASE_WEB_CONFIG='';process.env.PATTE_FIREBASE_SERVICE_ACCOUNT='';
 try{
  await import('../app.mjs');
  assert.equal(typeof handler,'function');
  const request=async(path,body,method='POST',cookie)=>{
   const headers={},request={url:path,method,headers:{host:'localhost','content-type':'application/json',...(cookie?{cookie}:{})},socket:{remoteAddress:'127.0.0.1'},
    async *[Symbol.asyncIterator](){yield Buffer.from(JSON.stringify(body));}};
   let status,data;
   const response={hasHeader:k=>Object.hasOwn(headers,k),setHeader:(k,v)=>{headers[k]=v;},writeHead(s,h){status=s;Object.assign(headers,h);},end(v){data=v;}};
   await handler(request,response);
   return {status,data:typeof data==='string'&&headers['Content-Type']?.includes('json')?JSON.parse(data):data,headers};
  };
  const post=(body,path='/api',cookie)=>request(path,body,'POST',cookie);
  const catalog=(await post({action:'get'},'/api/catalog')).data;assert.equal(catalog.fasterFinger.rankedAvailable,false);
  assert.equal((await request('/faster-finger-questions.mjs',{},'GET')).status,404);
  assert.equal((await request('/api/version',{},'GET')).data.version,'2.46.0');
  const polish=await request('/design-polish.css',{},'GET');
  assert.equal(polish.status,200);assert.match(polish.headers['Content-Type'],/text\/css/);
  assert.match(String(polish.data),/v2\.44\.0/);
  for(const filename of ['club-experience.css','club-craft.css','club-experience.js','club-craft.js']){
   const asset=await request('/'+filename,{},'GET');assert.equal(asset.status,200,filename);
   assert.match(asset.headers['Content-Type'],filename.endsWith('.css')?/text\/css/:/javascript/);
  }
  for(const path of ['/','/groups','/learn','/ranked','/profile','/premium','/mayasabha']){
   const page=await request(path,{},'GET');assert.equal(page.status,200,path);assert.match(String(page.data),/club-craft\.css/,path);
  }

  assert.equal((await request('/faster-finger-bots.mjs',{},'GET')).status,404);
  assert.equal((await request('/quiz-data/selection.mjs',{},'GET')).status,404);
  assert.equal((await request('/quiz-data/aha-words-1.mjs',{},'GET')).status,404);
  assert.equal(catalog.fasterFinger.fields.genreMask.value,66977793);
  assert.equal(catalog.fasterFinger.fields.genreMask.genres.length,26);
  assert.equal(catalog.fasterFinger.fields.genreMask.max,67108863);
  const ids=[];for(const name of ['Host','Asha','Meera','Tara','Viewer'])ids.push((await post({action:'guest',name})).data.id);
  const call=(action,fields={},seat=0)=>post({action,id:ids[seat],...fields});
  const ordinary=await call('solo',{game:'fasterFinger',size:2},4);assert.equal(ordinary.status,200);assert.equal(ordinary.data.quizSettings.genreMask,66977793);assert.ok(!['History','Mythology','Sports','Trivia','Science'].includes(ordinary.data.gameState.category));
  const solo=await call('solo',{game:'fasterFinger',size:2,category:4,botSkill:2,difficulty:'pro'},4);assert.equal(solo.status,200);
  assert.equal(solo.data.seats[1].bot,true);assert.equal(solo.data.seats[1].difficulty,'pro');assert.equal(solo.data.gameState.category,'Sports');
  assert.equal((await call('queue',{game:'fasterFinger',size:4})).status,503);
  assert.equal((await call('create',{game:'fasterFinger',size:4,genreMask:0})).status,400);
  const startRoom=await call('create',{game:'fasterFinger',size:4,category:4,goal:35});assert.equal(startRoom.status,200,JSON.stringify(startRoom.data));
  const code=startRoom.data.code;
  assert.equal(startRoom.data.seats.length,1);
  const added=await call('addBot',{code,difficulty:'pro'});assert.equal(added.status,200);assert.equal(added.data.seats[1].difficulty,'medium');
  assert.equal((await call('botDifficulty',{code,index:1,difficulty:'pro'})).status,400);
  assert.equal((await call('removeBot',{code,index:1})).status,200);
  assert.equal((await call('start',{code})).status,400);
  for(let i=1;i<=3;i++)assert.equal((await call('join',{code},i)).status,200);
  const started=await call('start',{code});assert.equal(started.status,200,JSON.stringify(started.data));
  let g=started.data.gameState;
  assert.equal(g.category,'Sports');assert.equal(g.goal,35);assert.ok(g.privateAnswer);assert.equal(g.choices.length,3);
  const get=async seat=>(await call('get',{code},seat)).data.gameState;
  const action=(seat,move,value,view=g)=>call('move',{code,move,value,roundId:view.roundId,stageId:view.stageId},seat);
  assert.equal((await call('quizSettings',{code,roundId:g.roundId,settings:{botSkill:2}})).status,400);
  assert.equal((await call('quizSettings',{code,roundId:g.roundId,settings:{botSkill:2}},1)).status,403);
  const contestant=await get(1);assert.equal(contestant.privateAnswer,undefined);assert.equal(contestant.choices,undefined);
  const waiting=await call('join',{code},4);assert.equal(waiting.status,200);assert.equal(waiting.data.spectatorState.privateAnswer,undefined);
  assert.equal((await action(1,'release',0)).status,400);
  const rel=await action(0,'release',0);assert.equal(rel.status,200);g=rel.data.gameState;assert.equal(g.clues.length,1);
  await action(1,'voteHint');await action(2,'voteHint');
  const buzzView=await get(1);const b=await action(1,'buzz',undefined,buzzView);assert.equal(b.status,200);g=b.data.gameState;assert.equal(g.phase,'answer');
  const stale=await action(2,'buzz',undefined,buzzView);assert.equal(stale.status,200);assert.equal(stale.data.gameState.buzzSeat,1);
  assert.equal((await action(2,'answer','wrong',g)).status,400);
  const correct=(await get(0)).privateAnswer;
  const result=await action(1,'answer',correct.toLowerCase(),g);assert.equal(result.status,200);g=result.data.gameState;assert.deepEqual(g.points,[0,2,0,0]);
  assert.equal(g.outcome.why,'correct');
  const duplicate=await action(1,'answer',correct,b.data.gameState);assert.deepEqual(duplicate.data.gameState.points,g.points);
  assert.equal((await get(2)).outcome.answer,correct);
  // Exercise the actual app sweep, not only the pure bot planner: human giver,
  // bot contestant, then automated rotation and a bot hint-giver.
  assert.equal(typeof sweep,'function');
  let now=Date.now();Date.now=()=>now;
  assert.equal((await call('quizSettings',{code,roundId:g.roundId,settings:{genreMask:3}})).status,400);
  for(let i=1;i<4;i++){
    now+=2000;const next=await call('start',{code,roundId:g.roundId});assert.equal(next.status,200,JSON.stringify(next.data));
    g=next.data.gameState;assert.equal(g.giver,i);
    g=(await action(i,'release',0,g)).data.gameState;
    for(const seat of [0,1,2,3].filter(s=>s!==i)){const res=await action(seat,'votePass',undefined,g);assert.equal(res.status,200);g=res.data.gameState;}
    assert.equal(g.phase,'result');
  }
  assert.equal(g.rotationEnded,true);assert.deepEqual(g.points,[0,2,0,0]);assert.equal(g.passesLeft,undefined);assert.equal(g.passLimit,undefined);
  now+=10000;for(let i=0;i<4;i++)await get(i);sweep();assert.equal((await get(0)).round,4);
  assert.equal((await call('quizSettings',{code,roundId:g.roundId,settings:{goal:10}})).status,400);
  assert.equal((await call('quizSettings',{code,roundId:'stale',settings:{botSkill:0}})).status,409);
  const saved=await call('quizSettings',{code,roundId:g.roundId,settings:{genreMask:(1<<5)|(1<<16),questionDifficulty:0,botSkill:2}});
  assert.equal(saved.status,200,JSON.stringify(saved.data));assert.equal(saved.data.quizSettings.genreMask,65568);
  const changed=await call('start',{code,roundId:g.roundId});assert.equal(changed.status,200,JSON.stringify(changed.data));g=changed.data.gameState;
  assert.ok(['India','Business & Economics'].includes(g.category));assert.equal(g.questionBand,'Easy');assert.equal(g.goal,35);assert.equal(g.botSkill,2);assert.equal(g.giver,0);assert.deepEqual(g.points,[0,2,0,0]);

  // Three passes above plus eight here exceed the old shared budget.
  for(let i=0;i<8;i++){
    g=(await action(g.giver,'release',0,g)).data.gameState;
    for(const seat of [0,1,2,3].filter(s=>s!==g.giver)){
      const v=await get(seat);assert.equal(v.options.votePass,true);assert.equal(v.passesLeft,undefined);
      const res=await action(seat,'votePass',undefined,g);assert.equal(res.status,200);g=res.data.gameState;
    }
    assert.equal(g.outcome.why,'passed');assert.deepEqual(g.points,[0,2,0,0]);
    now+=2000;const next=await call('start',{code,roundId:g.roundId});assert.equal(next.status,200);g=next.data.gameState;
  }

  let botState=solo.data.gameState;const botCode=solo.data.code;
  const botGet=async()=>(await call('get',{code:botCode},4)).data.gameState;
  const botRel=async(i)=>{const res=await call('move',{code:botCode,move:'release',value:i,roundId:botState.roundId,stageId:botState.stageId},4);assert.equal(res.status,200);botState=res.data.gameState;};
  await botRel(0);
  for(let i=0;i<120&&botState.round===1;i++){
    now+=1000;await botGet();sweep();botState=await botGet();
    if(botState.phase==='extra'&&botState.giver===0)await botRel(1);
  }
  assert.equal(botState.round,2);assert.equal(botState.giver,1);
  for(let i=0;i<6&&botState.phase==='hint';i++){now+=1000;await botGet();sweep();botState=await botGet();}
  assert.equal(botState.phase,'buzz');assert.equal(botState.options.buzz,true);assert.equal(botState.privateAnswer,undefined);
 }finally{Date.now=realNow;globalThis.setInterval=originalInterval;http.createServer=original;await rm(directory,{recursive:true,force:true});}
});
