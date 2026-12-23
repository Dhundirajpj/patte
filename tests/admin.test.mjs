import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {setImmediate} from 'node:timers/promises';
import {adminAuth} from '../admin-auth.mjs';
import {adminControls} from '../admin-controls.mjs';

test('Private admin URL protects its API and can operate independently of a live guest table', {timeout:10000},async()=>{
  const directory=await mkdtemp(join(tmpdir(),'patte-ops-'));
  const path='/ops/test-only-patte-control';
  const password='local-test-credential';
  let child,base,cookie;
  async function stop(){
    if(child?.exitCode===null){const stopped=once(child,'exit');child.kill();await stopped;}
  }
  async function start(){
    child=spawn(process.execPath,['app.mjs'],{cwd:new URL('../',import.meta.url),env:{...process.env,PORT:'0',PATTE_DATA:directory,
      PATTE_ADMIN_PASSWORD:password,PATTE_ADMIN_PATH:path,PATTE_ADMIN_HOST:'localhost',PATTE_ADMIN_GOOGLE_UIDS:'',PATTE_FIREBASE_WEB_CONFIG:''},
      stdio:['ignore','pipe','pipe']});
    const [line]=await once(child.stdout,'data');
    base=String(line).match(/http:\/\/localhost:\d+/)?.[0];
    assert.ok(base);
  }
  const send=async (route,action,fields={},headers={})=>{
    const response=await fetch(base+route,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify({action,...fields})});
    return {status:response.status,body:await response.json(),cookie:response.headers.get('set-cookie')};
  };
  const login=async()=>{
    const result=await send(path+'/api','login',{password});
    assert.equal(result.status,200);
    assert.match(result.cookie,/HttpOnly; SameSite=Strict; Path=\/ops\/test-only-patte-control\/api; Max-Age=7200/);
    cookie=result.cookie.split(';')[0];
  };
  const admin=(action,fields)=>send(path+'/api',action,fields,{cookie});
  const play=(action,fields)=>send('/api',action,fields);
  try{
    await start();
    assert.equal((await fetch(base+'/admin')).status,404);
    assert.equal((await send('/api/admin','get')).status,404);
    assert.equal((await fetch(base.replace('localhost','127.0.0.1')+path)).status,404);
    assert.doesNotMatch(await (await fetch(base+'/')).text(),/href="\/admin|test-only-patte-control/);
    const page=await fetch(base+path);
    assert.match(await page.text(),/Patte Administration/);
    assert.equal(page.headers.get('x-robots-tag'),'noindex, nofollow');
    assert.equal(page.headers.get('referrer-policy'),'no-referrer');
    assert.equal((await send(path+'/api','get')).status,401);
    assert.equal((await send(path+'/api','login',{password},{origin:'https://other.example'})).status,403);
    await login();
    const state=(await admin('get')).body;
    assert.equal(state.setup.storage,'local');
    assert.ok(state.settings.privateRooms);
    const host=(await play('guest',{name:'Host'})).body.id;
    const friend=(await play('guest',{name:'Friend'})).body.id;
    const outsider=(await play('guest',{name:'Visitor'})).body.id;
    const {code}=(await play('create',{id:host,game:'saat',size:2})).body;
    assert.equal((await play('join',{id:friend,code})).status,200);
    assert.equal((await play('start',{id:host,code})).status,200);
    assert.equal((await admin('setting',{key:'privateRooms',enabled:false})).status,200);
    assert.equal((await play('create',{id:host})).status,503);
    assert.equal((await admin('availability',{game:'saat',enabled:false,public:false,ranked:false})).status,200);
    const table=(await play('get',{id:host,code})).body;
    const player=table.gameState.turn===0?host:friend;
    assert.equal((await play('move',{id:player,code,move:'hukum',value:'♠'})).status,200);
    assert.equal((await admin('roomLock',{code,enabled:true})).status,200);
    assert.equal((await play('join',{id:outsider,code})).status,403);
    assert.equal((await play('join',{id:friend,code})).status,200);
    assert.equal((await play('chat',{id:host,code,text:'Hi'})).status,200);
    assert.equal((await admin('roomMute',{code,enabled:true})).status,200);
    assert.equal((await play('chat',{id:friend,code,text:'Hello'})).status,403);
    assert.equal((await admin('clearChat',{code})).status,200);
    assert.deepEqual((await play('get',{id:friend,code})).body.chat,[]);
    await play('report',{id:friend,code,reason:'Example report'});
    const report=(await admin('get')).body.reports[0];
    assert.equal(report.by,undefined);
    assert.equal((await admin('reportStatus',{key:report.key,outcome:'reviewed'})).status,200);
    assert.equal((await admin('get')).body.reports[0].outcome,'reviewed');
    assert.equal((await admin('announcement',{title:'Maintenance <test>',text:'Back soon.',minutes:60})).status,200);
    assert.match(await (await fetch(base+'/')).text(),/Maintenance &lt;test&gt;/);
    assert.doesNotMatch(await (await fetch(base+'/?room='+code)).text(),/Maintenance &lt;test&gt;/);
    const version=state.rules.saat.goal;
    await admin('save',{game:'saat',rules:{...state.rules.saat,goal:version+1}});
    assert.equal((await admin('get')).body.rules.saat.goal,version+1);
    await admin('resetRules',{game:'saat'});
    assert.equal((await admin('get')).body.rules.saat.goal,version);
    await admin('restore',{game:'saat'});
    assert.equal((await admin('get')).body.rules.saat.goal,version+1);
    await stop();await start();
    assert.equal((await admin('get')).status,401);
    await login();
    const after=(await admin('get')).body;
    assert.equal(after.settings.privateRooms,false);
    assert.equal(after.availability.saat.enabled,false);
    assert.equal(after.rooms.find(room=>room.code===code).joinsLocked,true);
    assert.equal(after.audit[0].action,'Restored previous rules');
    assert.ok(after.audit.every(event=>!JSON.stringify(event).includes(password)));
    const logout=await admin('logout');
    assert.match(logout.cookie,/Max-Age=0/);
    assert.equal((await admin('get')).status,401);
  }finally{await stop();await rm(directory,{recursive:true,force:true});}
});

test('Admin Google gate requires an approved recent Google sign-in and the password',async()=>{
  let now=1740000000000;
  const env={PATTE_ADMIN_PASSWORD:'test-only-password',PATTE_ADMIN_GOOGLE_UIDS:'owner-uid'};
  assert.equal(adminAuth({env}).routes,null);
  const auth=adminAuth({env,now:()=>now,verifyGoogle:async ()=>({uid:'owner-uid'})});
  const req={headers:{host:'patte.example'},socket:{remoteAddress:'example'}};
  let cookie='';
  const res={setHeader:(key,value)=>{if(key==='Set-Cookie')cookie=value;}};
  const token=(sub,provider,seconds)=>'header.'+Buffer.from(JSON.stringify({sub,auth_time:seconds,firebase:{sign_in_provider:provider}})).toString('base64url')+'.signed';
  const current=now/1000;
  const signin=token=>auth.login(req,res,{password:env.PATTE_ADMIN_PASSWORD,token});
  await assert.rejects(signin(''),{status:401});
  await assert.rejects(signin(token('other-user','google.com',current)),{status:401});
  await assert.rejects(signin(token('owner-uid','password',current)),{status:401});
  await assert.rejects(signin(token('owner-uid','google.com',current-301)),{status:401});
  await signin(token('owner-uid','google.com',current));
  assert.match(cookie,/; Secure$/);
  req.headers.cookie=cookie.split(';')[0];
  assert.match(auth.user(req).actor,/^Google admin [a-f0-9]+$/);
  now+=30*60000;
  assert.equal(auth.user(req),null);
  for(let attempt=0;attempt<8;attempt++)await assert.rejects(signin(''),{status:401});
  await assert.rejects(signin(''),{status:429});
});

test('Dashboard controls and audit hydrate from Firestore independently of local room files',async()=>{
  let doc=null;
  const store={get:async ()=>structuredClone(doc),commit:async ([write])=>{doc={data:structuredClone(write.data)};}};
  const first=adminControls({saved:{settings:{soloRooms:false}},store,onChange:()=>{}});
  await setImmediate();
  assert.equal(first.storage,'connected');
  await first.update('Admin','Site setting','ads paused',next=>{next.settings.ads=false;});
  const restarted=adminControls({saved:{},store,onChange:()=>{}});
  await setImmediate();
  assert.equal(restarted.allowed('ads'),false);
  assert.equal(restarted.allowed('soloRooms'),false);
  assert.equal(restarted.current.audit[0].detail,'ads paused');
});
