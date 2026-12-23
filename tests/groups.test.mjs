import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createGroups,localGroupStore} from '../groups.mjs';
import {groupActivity} from '../group-activity.mjs';

test('Group Stats distinguishes IST days, table sessions, game titles and completed matches',()=>{
  const midnight=Date.parse('2026-12-05T18:30:00Z');
  const session={id:'table-a',startedAt:midnight-3600000};
  const match=(sequence,at,game,options={})=>({sequence,at,game,
    players:[{member:'asha',place:1,points:6}],draw:false,assisted:false,...options});
  const matches=[match(1,midnight-1,'saat',{session}),match(2,midnight,'poker',{session,assisted:true}),
    match(3,midnight+60000,'saat',{session:{id:'table-b',startedAt:midnight},draw:true}),
    match(4,midnight+120000,'poker',{players:[{member:'meera',place:1,points:10}]})];
  const overview=groupActivity(matches,{view:'day',range:'all'},midnight);
  assert.deepEqual(overview.rows.map(row=>[row.key,row.completed]),[['2026-12-06',3],['2026-12-05',1]]);
  assert.deepEqual(overview.totals,{days:2,tables:2,games:['poker','saat'],players:['meera','asha'],
    completed:4,draws:1,assisted:1,untracked:1});
  assert.deepEqual(groupActivity(matches,{view:'table'},midnight).rows.map(row=>row.key),['table-b','table-a','earlier']);
  const drill=groupActivity(matches,{view:'matches',game:'poker',player:'asha',drill:{view:'table',key:'table-a'}},midnight);
  assert.deepEqual(drill.rows.map(row=>row.sequence),[2]);
  const week=groupActivity([...matches,match(5,midnight-7*86400000,'mendhi')],{range:'7'},midnight);
  assert.equal(week.totals.completed,4);
});

test('Group scorebook records each completed match once and preserves member outcomes on reload',async()=>{
  const directory=await mkdtemp(join(tmpdir(),'patte-groups-'));
  try{
    const file=join(directory,'groups.json');
    const options={user:req=>req.account,tableInfo:()=>null,reserveTable:()=>{},closeTable:()=>{},renamePlayer:()=>{}};
    const req={headers:{},socket:{remoteAddress:'127.0.0.1'},account:{name:'Host',uid:'test-host'}};
    const res={setHeader(){}};
    const groups=createGroups({...options,store:localGroupStore(file)});
    const {group}=await groups.api(req,res,{action:'create',name:'Card night'});
    const {id,invite}=group;
    const guest=await groups.api({...req,account:null},res,{action:'join',id,invite,nickname:'Tara',avatar:'panda'});
    const host=group.member.id,member=guest.group.member.id;
    const setup={game:'mendhi',size:4,rules:{goal:10}};
    const completedAt=Date.now();
    const make=(id,assisted,draw,awards,players)=>({id,game:'mendhi',at:completedAt,setup,assisted,draw,awards,players,rounds:[]});
    const human=make('x',false,false,['bavani'],[{member:host,place:1},{member,place:2}]);
    const assisted=make('y',true,true,[],[{member:host,place:1},{member,place:1}]);
    await Promise.all([groups.record(id,human),groups.record(id,human),groups.record(id,assisted)]);
    const reopened=createGroups({...options,store:localGroupStore(file)});
    const {group:restored}=await reopened.api(req,res,{action:'get',id});
    const person=restored.members.find(row=>row.id===member);
    assert.equal(restored.completed,2);
    assert.ok(restored.milestones.bavani);
    assert.deepEqual(person.stats.mendhi.human,{played:1,losses:1,places:{2:1}});
    assert.deepEqual(person.stats.mendhi.assisted,{played:1,draws:1,places:{1:1}});
    assert.deepEqual(person.sessions,{});
    assert.deepEqual((await reopened.api(req,res,{action:'history',id})).history.map(row=>row.id),['y','x']);
    const session={id:'visit-1',startedAt:Date.now()};
    await reopened.record(id,{...human,id:'h1',session});
    await reopened.record(id,{...assisted,id:'a1',session});
    await reopened.record(id,{...human,id:'h2',game:'saat',session});
    await reopened.record(id,{...assisted,id:'a2',session:{...session,id:'visit-2'}});
    const updated=await reopened.api(req,res,{action:'get',id});
    assert.deepEqual(updated.group.members.find(row=>row.id===member).sessions,{
      all:{all:2,human:1,assisted:2},mendhi:{all:2,human:1,assisted:2},saat:{all:1,human:1}
    });
    const {history}=await reopened.api(req,res,{action:'history',id});
    assert.deepEqual(history.map(row=>row.session?.id),['visit-2','visit-1','visit-1','visit-1',undefined,undefined]);
    const activity=await reopened.api(req,res,{action:'activity',id,view:'table'});
    assert.equal(activity.activity.totals.completed,6);
    assert.equal(activity.activity.totals.tables,2);
    assert.equal(activity.activity.rows.at(-1).key,'earlier');
    await reopened.record(id,{...human,id:'extra',session});
    const filtered=await reopened.api(req,res,{action:'activity',id,view:'matches',drill:{view:'table',key:'visit-1'}});
    assert.equal(filtered.completed,7);
    assert.deepEqual(filtered.activity.rows.map(row=>row.id),['extra','h2','a1','h1']);
    await assert.rejects(reopened.api({...req,account:null},res,{action:'activity',id}),{status:403});
    const bulkStore=localGroupStore(file), groupPath='cardGroups/'+id;
    const root=await bulkStore.get(groupPath);
    // Add more than one storage page of completed matches without rebuilding the existing player totals.
    const rows=Array.from({length:105},(_,index)=>({path:groupPath+'/matches/test-'+index,previous:null,
      data:{...human,id:'test-'+index,sequence:8+index,session}}));
    await bulkStore.commit([{path:groupPath,previous:root,data:{...root.data,completed:112}},...rows]);
    const large=createGroups({...options,store:bulkStore});
    const page=await large.api(req,res,{action:'activity',id,view:'matches',offset:100});
    assert.equal(page.activity.totals.completed,112);
    assert.equal(page.activity.rows.length,12);
    assert.equal(page.activity.next,null);
    const recovered=await reopened.api({...req,account:null},res,{action:'rejoin',id,code:guest.rejoinCode});
    assert.equal(recovered.group.member.id,member);
    assert.equal(recovered.group.member.avatar,'panda');
  }finally{await rm(directory,{recursive:true,force:true});}
});
