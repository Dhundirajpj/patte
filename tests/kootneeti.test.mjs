import assert from 'node:assert/strict';
import test from 'node:test';
import {advance,newMatch,play,projection,settings,skipTime} from '../kootneeti-engine.mjs';
import {batch} from '../kootneeti-bots.mjs';
import {roles,seatMixes,setupFor} from '../kootneeti-roles.mjs';
import {makeKootneeti} from '../kootneeti.mjs';
import {botNames} from '../bot-names.mjs';
import {gallery,roleCard,roleCaption} from '../mayasabha-cards.mjs';
import {circuitPosition,stageView} from '../mayasabha-stage.mjs';

const roster=size=>Array.from({length:size},(_,i)=>({id:'seat'+i,name:'Seat '+i,bot:i>0}));
const order=limit=>limit-1;
const fresh=size=>newMatch(settings({size}),roster(size),0,order);
const move=(g,r,a,v)=>play(g,r.id,a,v,g.deadline-1);
const step=(g,draw=order)=>assert.equal(advance(g,g.deadline,draw),true);
const atRole=(g,role)=>g.cards.find(row=>row.role===role);
const view=(g,row)=>projection(g,roster(g.cards.length),row?.id,g.deadline-1);
const to=(g,phase)=>{for(let i=0;g.phase!==phase&&i<12;i++)step(g);assert.equal(g.phase,phase);};
const banish=(g,row)=>g.cards.filter(s=>s!==row&&s.alive).forEach(s=>move(g,s,'banish',row.id));
const clock=()=>({at:1});
const req={headers:{},socket:{remoteAddress:'127.0.0.1'}};

test('the twenty-two sizes use the tuned profile and a complete fixed deck',()=>{
 assert.equal(seatMixes.length,22);
 const expected=[
  [5,2,1,4,1],[6,3,1,4,1],[6,4,1,4,2],[6,5,1,4,null],[7,5,1,4,null],[7,5,1,4,null],
  [7,5,2,3,null],[7,5,2,2,null],...Array(6).fill([7,5,2,1,null]),
  ...Array(3).fill([8,5,3,1,null]),...Array(5).fill([9,5,4,1,null])
 ];
 for(const {size,counts,deal,rounds,flames,rekindles,wards,strikes} of seatMixes){
  const g=fresh(size);
  assert.deepEqual(g.cards.map(row=>row.role),deal);
  assert.deepEqual(Object.fromEntries(Object.keys(counts).map(key=>[key,deal.filter(id=>roles[id].faction===key).length])),counts);
  assert.ok(deal.every(id=>roles[id].unlock<=size));
  assert.equal(g.lights.length,flames);
  assert.deepEqual([rounds,flames,rekindles,wards,strikes],expected[size-4]);
  assert.equal(deal.includes('rukmi'),size>=16);
  assert.equal(deal.includes('balarama'),size>=24);
 }
 assert.throws(()=>settings({size:3}),/4 to 25/);
 assert.ok(setupFor(25).deal.includes('jayadratha'));
 assert.equal(new Set(seatMixes.flatMap(row=>row.deal)).size,Object.keys(roles).length);
 assert.equal(roles.gandhari.faction,'circle');
 assert.equal(roles.shishupala.faction,'circle');
 assert.equal(roles.kunti.faction,'council');
 assert.equal(roles.rukmi.faction,'external');
 assert.equal(roles.balarama.faction,'external');
});
test('seats get private cards and Dusshasana is unknown to both sides of the Conspiracy',()=>{
 const g=fresh(11),dury=atRole(g,'duryodhana'),duss=atRole(g,'dushasana'),shakuni=atRole(g,'shakuni');
 g.circleChat.push({text:'Private'});
 assert.equal(view(g).me,undefined);
 assert.ok(view(g).seats.every(row=>!row.role));
 assert.deepEqual(view(g,duss).me.allies,[]);
 assert.equal(view(g,duss).me.circleChat,undefined);
 assert.deepEqual(view(g,dury).me.allies,[shakuni.id]);
 to(g,'day');banish(g,dury);step(g);
 assert.deepEqual(view(g,duss).me.allies,[shakuni.id]);
 assert.ok(!Object.hasOwn(view(g,duss).me.choices,'strike'));
 assert.ok(Object.hasOwn(view(g,duss).me.choices,'flame'));
 to(g,'dawn');step(g);to(g,'night');
 assert.ok(Object.hasOwn(view(g,duss).me.choices,'strike'));
});
test('the two ballots are independent, target only an opening-dark Jyoti and need an absolute majority',()=>{
 const g=fresh(7);g.lights[0]=false;g.lights[1]=false;g.darkAtOpen=[0,1];to(g,'day');
 const target=g.cards.at(-1),voters=g.cards.filter(row=>row!==target).slice(0,4);
 for(const row of voters){move(g,row,'banish',target.id);move(g,row,'rekindle',0);}
 assert.throws(()=>move(g,voters[0],'rekindle',2),/eligible/);
 step(g);
 assert.equal(target.alive,false);assert.equal(g.lights[0],true);
 assert.equal(g.lights[1],false);assert.equal(g.rekindles,0);
 assert.equal(view(g).ledger.filter(row=>row.type==='ballot').length,2);
});
test('below-majority votes cannot capture and Gandhari privately counts Council votes',()=>{
 const g=fresh(15);to(g,'day');
 const target=atRole(g,'vidura'),dury=atRole(g,'duryodhana'),gandhari=atRole(g,'gandhari'),bhishma=atRole(g,'bhishma');
 for(const row of [dury,gandhari,bhishma])move(g,row,'banish',target.id);
 step(g);
 assert.equal(target.alive,true);
 const publicBallot=view(g).ledger.find(row=>row.lane==='banish');
 assert.equal(publicBallot.required,8);assert.equal(publicBallot.rows.length,3);
 const oracle=view(g,gandhari);
 assert.equal(oracle.ledger.find(row=>row.lane==='banish').rows,undefined);
 assert.equal(oracle.me.notes.at(-1).councilVotes,1);
 assert.match(oracle.me.notes.at(-1).text,/1 of 3 vote\(s\) from the Council/);
 assert.equal(view(g,dury).me.notes.length,0);
 assert.ok(oracle.me.allies.includes(dury.id));
 assert.ok(!oracle.me.allies.includes(atRole(g,'dushasana').id));
});
test('Arjuna ends the match before Assembly when he captures the final leader',()=>{
 const g=fresh(4);to(g,'dawn');step(g);step(g);
 const leader=atRole(g,'duryodhana'),arjuna=atRole(g,'arjuna');
 move(g,arjuna,'shot',leader.id);step(g);
 assert.equal(g.winner,'council');
 assert.equal(g.reason,'leadership');
 assert.ok(view(g).seats.every(row=>row.role));
 assert.equal(g.ledger.filter(row=>row.type==='ballot'&&row.day===2).length,0);
});
test('Dusshasana falls first and Duryodhana receives the flame power next round',()=>{
 const g=fresh(7);const duss=atRole(g,'dushasana'),dury=atRole(g,'duryodhana');
 to(g,'day');banish(g,duss);step(g);
 assert.deepEqual(view(g,dury).me.choices,{});
 to(g,'dawn');step(g);to(g,'night');
 assert.ok(view(g,dury).me.choices.flame);assert.ok(view(g,dury).me.choices.strike);
 move(g,dury,'flame',[0]);move(g,dury,'strike',atRole(g,'vidura').id);step(g);step(g);
 assert.equal(g.lights[0],false);assert.equal(atRole(g,'vidura').alive,false);
 assert.equal(g.nextStrike,4);
});
test('blocked solo Strike spends the attempt, prevents same-night Jyoti attack and starts cooldown',()=>{
 const g=fresh(4),dury=atRole(g,'duryodhana'),vidura=atRole(g,'vidura'),bhishma=atRole(g,'bhishma');
 to(g,'night');assert.equal(view(g,dury).me.choices.strike,undefined);
 to(g,'dawn');step(g);to(g,'night');
 move(g,dury,'strike',vidura.id);move(g,dury,'flame',[0]);step(g);
 move(g,bhishma,'escort',vidura.id);step(g);
 assert.equal(g.strikes,0);assert.equal(g.nextStrike,4);assert.equal(vidura.alive,true);assert.equal(g.lights[0],true);
});
test('Surge permits two locked targets at ten seats, and one ward protects its selected Jyoti',()=>{
 for(const size of [9,10]){
  const g=fresh(size),duss=atRole(g,'dushasana'),vidura=atRole(g,'vidura');
  to(g,'night');move(g,duss,'flame',[0,1]);step(g);
  assert.equal(view(g,duss).me.choices.flame,undefined);assert.equal(view(g,vidura).me.picked.flame,undefined);
  move(g,vidura,'ward',0);step(g);
  assert.equal(g.lights[0],true);assert.equal(g.lights[1],size===9);
 }
});
test('Shranta cancels a Night ward, and expires for warding in the next round',()=>{
 const g=fresh(7),vidura=atRole(g,'vidura');
 g.lights[0]=false;g.darkAtOpen=[0];to(g,'day');
 g.cards.filter(row=>roles[row.role].faction==='council').forEach(row=>move(g,row,'rekindle',0));
 step(g,()=>0);assert.equal(vidura.shranta,1);
 step(g);assert.equal(view(g,vidura).me.choices.ward,undefined);
 step(g);step(g);to(g,'ward');assert.ok(view(g,vidura).me.choices.ward);
});
test('Citizen omen is spent once and raw faces stay out of projections',()=>{
 const g=fresh(5),citizen=atRole(g,'samanya'),dury=atRole(g,'duryodhana');
 step(g);
 move(g,citizen,'omen',dury.id);step(g,()=>0);
 assert.match(view(g,citizen).me.notes.at(-1).text,/Council/);
 assert.ok(!Object.hasOwn(view(g,citizen).me.notes.at(-1),'face'));
 to(g,'dawn');step(g);step(g);assert.equal(view(g,citizen).me.choices.omen,undefined);
});
test('Atithi roles keep allegiance private and follow the two-faction verdict',()=>{
 for(const darkness of [false,true]){
  const g=fresh(25),rukmi=atRole(g,'rukmi'),balarama=atRole(g,'balarama');
  to(g,'day');banish(g,rukmi);step(g);
  assert.equal(rukmi.alive,true);assert.equal(rukmi.revealed,true);
  const publicRukmi=view(g).seats.find(row=>row.id===rukmi.id);
  assert.equal(publicRukmi.role,'rukmi');
  assert.equal(publicRukmi.allegiance,undefined);
  assert.equal(view(g,rukmi).me.allegiance,'circle');
  assert.equal(view(g,rukmi).me.circleChat,undefined);
  assert.equal(view(g,rukmi).me.choices.strike,undefined);
  assert.ok(!view(g,atRole(g,'duryodhana')).me.allies.includes(rukmi.id));
  balarama.allegiance='council';
  assert.deepEqual(view(g,balarama).me.bonds,balarama.bonds);
  assert.equal(view(g,rukmi).me.bonds,undefined);
  assert.equal(view(g).me,undefined);
  assert.ok(!balarama.bonds.includes(atRole(g,'duryodhana').id));
  assert.ok(!balarama.bonds.includes(atRole(g,'dushasana').id));
  g.day=g.setup.rounds;g.lights.fill(!darkness);step(g);step(g);
  assert.equal(g.winner,darkness?'circle':'council');
  const finalSeats=view(g).seats;
  assert.equal(finalSeats.find(row=>row.id===rukmi.id).allegiance,'circle');
  assert.equal(finalSeats.find(row=>row.id===balarama.id).allegiance,'council');
  assert.deepEqual(g.personal,[]);
 }
});
test('Shishupala follows the Conspiracy and only his first Banishment fails',()=>{
 const g=fresh(25),shishu=atRole(g,'shishupala');
 to(g,'day');banish(g,shishu);step(g);
 assert.ok(shishu.alive);
 assert.equal(view(g).seats.find(s=>s.id===shishu.id).role,'shishupala');
 assert.equal(g.shishuShield,false);
 assert.equal(g.rukmiShield,true);
 to(g,'dawn');step(g);to(g,'day');banish(g,shishu);step(g);
 assert.equal(shishu.alive,false);
 assert.equal(g.winner,null);
});
test('Kunti begins with one private Council specialist and no cross-faction bond',()=>{
 for(const size of [5,6,23,24,25]){
  const g=fresh(size),kunti=atRole(g,'kunti');
  const {notes,bonds}=view(g,kunti).me;
  assert.equal(bonds,undefined);
  assert.equal(notes.length,1);
  assert.equal(notes[0].evidence,'Council');
  const ally=g.cards.find(row=>row.id===notes[0].seats[0]);
  assert.equal(roles[ally.role].faction,'council');
  assert.notEqual(ally.role,'samanya');
  assert.notEqual(ally,kunti);
  assert.equal(view(g,ally).me.notes.length,0);
 }
});
test('Sahadeva counts only Council among two and Nakula compares actual factions',()=>{
 for(const [targets,number,comparison] of [
  [['duryodhana','rukmi'],0,'same'],
  [['vidura','rukmi'],1,'different'],
  [['vidura','bhishma'],2,'same'],
 ]){
  const g=fresh(25),sahadeva=atRole(g,'sahadeva'),nakula=atRole(g,'nakula');
  const pair=targets.map(role=>atRole(g,role).id);
  step(g);
  move(g,sahadeva,'pair',pair);
  move(g,nakula,'pair',pair);
  step(g);
  const count=view(g,sahadeva).me.notes.at(-1),compare=view(g,nakula).me.notes.at(-1);
  assert.equal(count.councilCount,number);
  assert.deepEqual(count.seats,pair);
  assert.equal(compare.evidence,comparison);
  assert.equal(compare.councilCount,undefined);
  assert.equal(view(g).me,undefined);
 }
});
test('Sahadeva respects Karna’s armor, redirected targets, and suppressed readings',()=>{
 const g=fresh(25),sahadeva=atRole(g,'sahadeva'),nakula=atRole(g,'nakula');
 const karna=atRole(g,'karna'),rukmi=atRole(g,'rukmi'),vidura=atRole(g,'vidura'),linker=atRole(g,'ghatotkacha');
 const [first,second]=g.cards.filter(row=>[sahadeva,nakula].includes(row));
 assert.equal(first,sahadeva);
 assert.equal(second,nakula);
 move(g,linker,'link',[vidura.id,karna.id]);
 step(g);
 for(const row of [sahadeva,nakula])move(g,row,'pair',[vidura.id,rukmi.id]);
 step(g);
 assert.equal(view(g,sahadeva).me.notes.at(-1).councilCount,1);
 assert.equal(g.karnaArmor,false);
 assert.equal(view(g,nakula).me.notes.at(-1).evidence,'same');
 const blocked=fresh(25),seer=atRole(blocked,'sahadeva');
 move(blocked,atRole(blocked,'jayadratha'),'block',seer.id);
 step(blocked);
 move(blocked,seer,'pair',[atRole(blocked,'vidura').id,atRole(blocked,'rukmi').id]);
 step(blocked);
 const note=view(blocked,seer).me.notes.at(-1);
 assert.match(note.text,/No result/);
 assert.equal(note.councilCount,undefined);
});
test('duplicate scoped targets, submissions after the deadline, and outsider moves are rejected',()=>{
 const g=fresh(9);
 to(g,'night');const duss=atRole(g,'dushasana');
 assert.throws(()=>move(g,duss,'flame',[0,0]),/distinct/);
 assert.throws(()=>play(g,duss.id,'flame',[0],g.deadline),/closed/);
 assert.throws(()=>play(g,'unknown','flame',[0],g.deadline-1),/unavailable/);
 assert.throws(()=>move(g,duss,'__proto__',0),/unavailable/);
});
test('complete bot games finish at every supported size with legal private moves',()=>{
 for(let size=4;size<=25;size++){
  const g=fresh(size);
  for(let index=0;index<65&&!g.winner;index++){
   for(const decision of batch(g.cards.map(row=>view(g,row)))){
    for(const [action,value] of decision.actions)play(g,decision.id,action,value,g.deadline-1);
   }
   step(g);
  }
  assert.ok(g.winner,`size ${size}`);
  assert.ok(g.day<=g.setup.rounds);
 }
});
test('Mayasabha uses card game nicknames for added and auto-filled bots',async()=>{
 const server=makeKootneeti({memberFor:()=>null,record:()=>{},canOpen:()=>true,now:()=>1});
 try{
  const room=await server.api(req,{action:'create',name:botNames[0].toLowerCase(),size:25});
  const call=(action,fields={})=>server.api(req,{code:room.code,credential:room.credential,action,...fields});
  const added=await call('addBot');
  const first=added.roster.find(row=>row.bot);
  assert.equal(first.name,botNames[1]);
  await call('remove',{seat:first.id});
  const filled=await call('fill');
  const names=filled.roster.filter(row=>row.bot).map(row=>row.name);
  assert.deepEqual(names,botNames.slice(1,25));
  assert.equal(new Set(names).size,24);
  assert.equal(filled.roster[0].name,botNames[0].toLowerCase());
  await assert.rejects(call('addBot'),/no open seats/);

  const groupTable=server.reserve({id:'group'},{id:'leader',name:'Host'},{size:4,fill:true});
  assert.deepEqual(groupTable.roster.filter(row=>row.bot).map(row=>row.name),botNames.slice(0,3));
 }finally{server.stop();}
});

test('the website uses the rulebook character names in every language',()=>{
 for(const [lang,label] of [['en','Oath Keeper'],['hi','प्रतिज्ञा रक्षक'],['mr','प्रतिज्ञारक्षक'],['sa','प्रतिज्ञारक्षकः']]){
  assert.ok(roleCaption('bhishma',lang).includes(label));
  assert.ok(roleCard('bhishma',false,lang).includes(label));
  assert.ok(gallery(4,lang).includes(label));
  assert.equal(gallery(4,lang).match(/<article/g).length,4);
  assert.equal(gallery(undefined,lang).match(/<article/g).length,19);
 }
});

test('room passwords, watch credentials, HTTPS call links, and host changes are enforced',async()=>{
  const time=clock(), server=makeKootneeti({memberFor:()=>null,record:()=>{},canOpen:()=>true,now:()=>time.at});
  try{
    const owner=await server.api(req,{action:'create',name:'Asha',size:5,password:'patte123'});
    const call=(action,fields={})=>server.api(req,{code:owner.code,action,...fields});
    await assert.rejects(call('watch',{password:'nope'}),/password/);
    await assert.rejects(call('view',{password:'patte123'}),/password/);
    const watcher=await call('watch',{password:'patte123'});
    assert.ok(watcher.watchCredential);
    assert.equal((await call('view',{watchCredential:watcher.watchCredential})).viewer,null);
    await assert.rejects(call('fill',{watchCredential:watcher.watchCredential}),/Join the room/);
    await assert.rejects(call('voice',{credential:owner.credential,voice:{main:'javascript:alert(1)'}}),/HTTPS/);
    await assert.rejects(call('voice',{credential:owner.credential,voice:{main:'https://secret:password@calls.example.com/room'}}),/HTTPS/);
    const saved=await call('voice',{credential:owner.credential,voice:{main:'https://discord.gg/Friends',sideA:'https://meet.google.com/abc-defg-hij',sideB:'https://us02web.zoom.us/j/86255555012?pwd=example#join'}});
    assert.equal(saved.voice.main,'https://discord.gg/Friends');
    assert.equal(saved.voice.sideA,'https://meet.google.com/abc-defg-hij');
    assert.equal(saved.voice.sideB,'https://us02web.zoom.us/j/86255555012?pwd=example#join');
    assert.equal((await call('view',{watchCredential:watcher.watchCredential})).voice.main,undefined);
    const guest=await call('join',{name:'Guest',password:'patte123'});
    assert.ok(guest.credential);
    assert.equal(guest.voice.main,'https://discord.gg/Friends');
    await assert.rejects(call('start',{credential:guest.credential}),/host/);
    await call('fill',{credential:owner.credential});
    const running=await call('start',{credential:owner.credential});
    assert.ok(running.match.me.role);
    assert.equal((await call('view',{watchCredential:watcher.watchCredential})).match.me,undefined);
    assert.ok((await call('pause',{credential:owner.credential})).match.paused);
    await assert.rejects(call('claim',{credential:owner.credential,phaseId:running.match.phaseId,value:'nakula'}),/paused/);
    await call('pause',{credential:owner.credential});
    time.at+=31000;
    const replaced=await call('replace',{credential:owner.credential,seat:guest.viewer});
    assert.equal(replaced.roster.find(row=>row.id===guest.viewer).bot,true);
    assert.equal(replaced.roster.find(row=>row.id===guest.viewer).name,'Guest');
    await assert.rejects(call('view',{credential:guest.credential}),/password/);
  }finally{server.stop();}
});

test('group membership uses the group identity and only one table can be reserved',async()=>{
  const {createGroups}=await import('../groups.mjs');
  const documents=new Map();
  const storage={get:async key=>structuredClone(documents.get(key)??null),commit:async changes=>{
    for(const {path,data} of changes)documents.set(path,{data:structuredClone(data),version:String(documents.size)});
  }};
  const groups=createGroups({store:storage,user:request=>request.account,
    tableInfo:group=>server.table(group),reserveTable:(...args)=>server.reserve(...args),closeTable:code=>server.close(code),
    renamePlayer:group=>server.refresh(group)});
  const server=makeKootneeti({memberFor:groups.resolve,record:groups.record,canOpen:()=>true});
  try{
    const host={...req,account:{uid:'host',name:'Host'}};
    const {group}=await groups.api(host,{}, {action:'create',name:'Council group'});
    const accept={...req,headers:{host:'localhost'}};
    const nick={action:'join',id:group.id,invite:group.invite,nickname:'Guest'};
    await groups.api(accept,{setHeader(_,cookie){accept.headers.cookie=cookie.split(';')[0];}},nick);
    const start={action:'start',id:group.id,setup:{game:'kootneeti',size:5}};
    const opened=await groups.api(host,{},start);
    assert.equal(opened.group.table.game,'kootneeti');
    await assert.rejects(groups.api(host,{},start),/already open/);
    const call=(request,action,fields={})=>server.api(request,{code:opened.table,action,...fields});
    await assert.rejects(call(req,'watch'),/Join this group/);
    const member=await call(accept,'join');
    assert.equal(member.manager,false);
    assert.equal(member.roster.find(row=>row.id===member.viewer).name,'Guest');
    assert.equal((await call(host,'view')).manager,true);
    await groups.api(host,{}, {action:'close',id:group.id,table:opened.table});
    await assert.rejects(call(host,'view'),/unavailable/);
  }finally{server.stop();}
});


test('skipping a phase resolves saved votes and retains a paused timer',()=>{
 const g=fresh(7), target=atRole(g,'vidura');
 to(g,'day');
 banish(g,target);
 g.paused=3000;
 const id=g.phaseId, at=g.deadline-1000;
 skipTime(g,at,'phase',order);
 assert.equal(g.phase,'night');
 assert.equal(g.day,1);
 assert.equal(g.phaseId,id+1);
 assert.equal(target.alive,false);
 assert.equal(g.deadline,at+1000*g.config.night);
 assert.equal(g.paused,g.deadline-at);
 assert.equal(advance(g,g.deadline+2000,order),false);
 assert.equal(g.ledger.filter(item=>item.type==='timeSkipped').length,1);
});

test('skipping a round resolves locked attacks, observes win conditions, and never crosses into round three',()=>{
 const g=fresh(7), duss=atRole(g,'dushasana');
 to(g,'night');
 move(g,duss,'flame',[0]);
 const at=g.deadline-10;
 skipTime(g,at,'round',order);
 assert.equal(g.phase,'support');
 assert.equal(g.day,2);
 assert.equal(g.lights[0],false);
 assert.deepEqual(g.darkAtOpen,[0]);
 assert.equal(g.deadline,at+1000*g.config.support);
 assert.equal(g.paused,null);

 const leaders=fresh(4);
 to(leaders,'day');
 banish(leaders,atRole(leaders,'duryodhana'));
 skipTime(leaders,leaders.deadline-10,'round',order);
 assert.equal(leaders.day,1);
 assert.equal(leaders.phase,'result');
 assert.equal(leaders.reason,'leadership');
 assert.equal(leaders.ledger.at(-1).type,'result');
 assert.throws(()=>skipTime(leaders,0,'phase'),/finished/);

 const endurance=fresh(4);
 for(let round=1;round<=endurance.setup.rounds;round++)skipTime(endurance,endurance.deadline-10,'round',order);
 assert.equal(endurance.day,endurance.setup.rounds);
 assert.equal(endurance.reason,'endurance');
});

test('only table managers can skip, and duplicate or stale requests cannot advance the new phase',async()=>{
 const time=clock(), server=makeKootneeti({memberFor:()=>null,record:()=>{},canOpen:()=>true,now:()=>time.at});
 try{
  const host=await server.api(req,{action:'create',name:'Host',size:4});
  const call=(action,fields={})=>server.api(req,{code:host.code,action,...fields});
  const hostKey={credential:host.credential};
  const guest=await call('join',{name:'Guest'});
  const guestKey={credential:guest.credential};
  await call('fill',hostKey);
  await assert.rejects(call('skipTime',{...hostKey,scope:'phase'}),/no active timer/);
  const {match}=await call('start',hostKey);
  const skip={matchId:match.id,phaseId:match.phaseId,scope:'phase'};
  await assert.rejects(call('skipTime',{...skip,...guestKey}),/Only the host/);
  await assert.rejects(call('skipTime',skip),/Join the room/);
  await call('cohost',{...hostKey,seat:guest.viewer});
  await assert.rejects(call('skipTime',{...skip,...guestKey,scope:'invalid'}),/Choose a phase/);
  const next=(await call('skipTime',{...skip,...guestKey})).match;
  assert.equal(next.phase,'intel');
  await assert.rejects(call('skipTime',{...skip,...hostKey}),/already changed/);
  await assert.rejects(call('skipTime',{...skip,...hostKey,phaseId:next.phaseId,matchId:'different match'}),/already changed/);
  const nextRound=(await call('skipTime',{...skip,...hostKey,phaseId:next.phaseId,scope:'round'})).match;
  assert.equal(nextRound.phase,'support');
  assert.equal(nextRound.day,2);
  assert.deepEqual(nextRound.ledger.filter(row=>row.type==='timeSkipped').map(row=>row.scope),['phase','round']);
 }finally{server.stop();}
});

test('the round timeline highlights Day, Night, Dawn and the slot where the match ended',()=>{
 const g=fresh(25);
 const markup=view=>stageView(view,'');
 assert.match(markup(view(g)),/aria-current="step"><span aria-hidden="true">☀<\/span>Day 1/);
 assert.equal([...markup(view(g)).matchAll(/class="gh-circuit-node/g)].length,18);
 to(g,'night');
 assert.equal(circuitPosition(view(g)),1);
 assert.match(markup(view(g)),/Night 1 · Night plans/);
 to(g,'dawn');
 assert.match(markup(view(g)),/Night 1 · Dawn report/);
 skipTime(g,g.deadline,'phase',order);
 assert.match(markup(view(g)),/Day 2 · Opening powers/);

 const win=fresh(4);
 to(win,'day');
 banish(win,atRole(win,'duryodhana'));
 step(win);
 assert.equal(circuitPosition(view(win)),0);
 assert.match(markup(view(win)),/Final verdict/);
 assert.doesNotMatch(markup(view(win)),/id="gh-timer"/);
});
