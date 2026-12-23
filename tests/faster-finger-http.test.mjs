// In-process HTTP request-handler integration: no listening socket needed.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
test('private quiz HTTP routes enforce seats, privacy, votes, deadlines and stale moves',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'patte-quiz-http-'));
 const original=http.createServer;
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
  assert.equal((await request('/api/version',{},'GET')).data.version,'2.39.0');
  const ids=[];for(const name of ['Host','Asha','Meera','Tara','Viewer'])ids.push((await post({action:'guest',name})).data.id);
  const call=(action,fields={},seat=0)=>post({action,id:ids[seat],...fields});
  assert.equal((await call('solo',{game:'fasterFinger',size:4})).status,400);
  assert.equal((await call('queue',{game:'fasterFinger',size:4})).status,503);
  const startRoom=await call('create',{game:'fasterFinger',size:4,category:4});assert.equal(startRoom.status,200,JSON.stringify(startRoom.data));
  const code=startRoom.data.code;
  assert.equal(startRoom.data.seats.length,1);
  assert.equal((await call('addBot',{code})).status,400);
  assert.equal((await call('start',{code})).status,400);
  for(let i=1;i<=3;i++)assert.equal((await call('join',{code},i)).status,200);
  const started=await call('start',{code});assert.equal(started.status,200,JSON.stringify(started.data));
  let g=started.data.gameState;
  assert.equal(g.category,'Sports');assert.ok(g.privateAnswer);assert.equal(g.choices.length,3);
  const get=async seat=>(await call('get',{code},seat)).data.gameState;
  const action=(seat,move,value,view=g)=>call('move',{code,move,value,roundId:view.roundId,stageId:view.stageId},seat);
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
 }finally{http.createServer=original;await rm(directory,{recursive:true,force:true});}
});
