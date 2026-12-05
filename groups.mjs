import {createHash,randomBytes,randomInt,randomUUID,timingSafeEqual} from 'node:crypto';
import {readFileSync,writeFileSync,renameSync} from 'node:fs';
import {characters} from './characters.mjs';
import {groupActivity} from './group-activity.mjs';

const token=()=>randomBytes(24).toString('base64url');
const digest=value=>createHash('sha256').update(value).digest('hex');
const matches=(value,hash)=>typeof value==='string'&&typeof hash==='string'&&/^[a-f0-9]{64}$/.test(hash)&&
  timingSafeEqual(Buffer.from(digest(value)),Buffer.from(hash));
const secret=value=>typeof value==='string'&&/^[A-Za-z0-9_-]{32}$/.test(value);
const groupId=value=>typeof value==='string'&&/^[a-f0-9]{24}$/.test(value);
const alphabet='23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const rejoinCode=()=>Array.from({length:16},()=>alphabet[randomInt(alphabet.length)]).join('');
const displayCode=code=>code.match(/.{4}/g).join('-');
const normalizedCode=value=>typeof value==='string'?value.replace(/[\s-]/g,'').toUpperCase():'';
const path=id=>'cardGroups/'+id;
const accountPath=uid=>'cardGroupAccounts/'+digest(uid);
const fail=(message,status=400)=>{throw Object.assign(Error(message),{status});};
const roleFor=(group,member)=>member.id===group.owner?'owner':group.cohosts.includes(member.id)?'cohost':'member';
const who=({id,name,avatar},group)=>({id,name,avatar,role:roleFor(group,{id})});
const title=(name,max,message)=>{
  const value=typeof name==='string'?name.trim().normalize('NFC'):'';
  if(!value||value.length>max||/[\p{Cc}\p{Bidi_Control}]/u.test(value))fail(message);
  return value;
};
const playerName=name=>title(name,24,'Enter a nickname of up to 24 characters.');
const groupName=name=>title(name,48,'Enter a group name of up to 48 characters.');
function avatar(value=''){
  if(value!==''&&!(typeof value==='string'&&Object.hasOwn(characters,value)))fail('Choose an available avatar.');
  return value;
}

export function localGroupStore(file){
  let documents=new Map();
  try{documents=new Map(JSON.parse(readFileSync(file,'utf8')));}
  catch(error){if(error.code!=='ENOENT')throw error;}
  return {
    async get(key){return structuredClone(documents.get(key)??null);},
    async commit(rows){
      const updated=new Map(documents);
      for(const {path,data,previous} of rows){
        if(previous!==undefined&&(updated.get(path)?.version??null)!==(previous?.version??null))fail('Concurrent group update.',409);
        updated.set(path,{id:path.split('/').at(-1),data:structuredClone(data),version:randomUUID()});
      }
      writeFileSync(file+'.tmp',JSON.stringify([...updated]),{mode:0o600});
      renameSync(file+'.tmp',file);
      documents=updated;
    },
    async query(collection,filters,_order,limit){
      const prefix=collection+'/';
      return [...documents].filter(([key,doc])=>key.startsWith(prefix)&&!key.slice(prefix.length).includes('/')&&
        (!filters.length||doc.data.sequence<filters[0][2]))
        .map(([,doc])=>structuredClone(doc)).sort((a,b)=>b.data.sequence-a.data.sequence).slice(0,limit);
    }
  };
}

const publicStats=member=>member.stats??{};
function countSession(member,result,track){
  if(!result.session?.id)return;
  const participation=member.sessions??={};
  for(const scope of ['all',result.game]){
    const counts=participation[scope]??={};
    for(const key of ['all',track]){
      const counter=counts[key]??={count:0,last:null};
      if(counter.last===result.session.id)continue;
      counter.last=result.session.id;
      counter.count++;
    }
  }
}
function sessionTotals(member){
  return Object.fromEntries(Object.entries(member.sessions??{}).map(([scope,tracks])=>[
    scope,Object.fromEntries(Object.entries(tracks).map(([track,counter])=>[track,counter.count]))
  ]));
}
function addResult(group,result){
  group.completed++;
  group.games[result.game]=(group.games[result.game]??0)+1;
  group.lastSetup=result.setup;
  for(const award of result.awards??[])group.milestones[award]??=result.at;
  for(const player of result.players){
    const member=group.members[player.member];
    if(!member)continue;
    const stats=(member.stats??={})[result.game]??={human:{},assisted:{}};
    const track=result.assisted?'assisted':'human';
    const bucket=stats[track];
    bucket.played=(bucket.played??0)+1;
    const outcome=player.place===1?(result.draw?'draws':'wins'):'losses';
    bucket[outcome]=(bucket[outcome]??0)+1;
    const places=bucket.places??={};
    places[player.place]=(places[player.place]??0)+1;
    countSession(member,result,track);
  }
  return {...result,sequence:group.completed};
}

export function createGroups({store,user,tableInfo,reserveTable,closeTable,renamePlayer}){
  const cache=new Map(), reads=new Map(), serial=new Map(), attempts=new Map();
  const activityCache=new Map(), activityReads=new Map();
  const activityFields=['id','at','sequence','game','session','draw','assisted','players'];
  const now=Date.now;
  async function read(id,fresh=false){
    const saved=cache.get(id);
    if(!fresh&&saved?.until>now())return saved.doc;
    if(reads.has(id))return reads.get(id);
    const pending=store.get(path(id)).then(doc=>{
      cache.set(id,{doc,until:now()+(doc?45000:8000)});
      return doc;
    }).finally(()=>reads.delete(id));
    reads.set(id,pending);
    return pending;
  }
  function run(id,task){
    const prior=serial.get(id)??Promise.resolve();
    const next=prior.catch(()=>{}).then(task);
    serial.set(id,next);
    return next.finally(()=>{if(serial.get(id)===next)serial.delete(id);});
  }
  async function write(doc,group,extra=[]){
    await store.commit([{path:path(group.id),data:group,previous:doc},...extra]);
    cache.set(group.id,{doc:{data:structuredClone(group),version:null},until:now()+45000});
  }
  const cookieName=id=>'patte_group_'+id;
  function cookie(req,res,id,credential){
    const host=(req.headers.host??'').split(':')[0];
    res.setHeader('Set-Cookie',cookieName(id)+'='+credential+'; Path=/api; HttpOnly; SameSite=Lax; Max-Age=31536000'+
      (['localhost','127.0.0.1'].includes(host)?'':'; Secure'));
  }
  function memberFor(group,req){
    const account=user(req);
    if(account?.uid){
      const member=Object.values(group.members).find(row=>row.uid===account.uid);
      if(member)return member;
    }
    const prefix=cookieName(group.id)+'=';
    const value=(req.headers.cookie??'').split(';').map(part=>part.trim()).find(part=>part.startsWith(prefix))?.slice(prefix.length);
    if(!secret(value))return null;
    const key=digest(value);
    return Object.values(group.members).find(row=>row.devices?.includes(key))??null;
  }
  function limit(key,max){
    const bucket=attempts.get(key);
    if(bucket?.until>now()){
      if(bucket.hits>=max)fail('Too many group attempts. Try again in a minute.',429);
      bucket.hits++;
    }else attempts.set(key,{until:now()+60000,hits:1});
  }
  const address=req=>(req.headers['x-forwarded-for']??'').split(',').at(-1)?.trim()||req.socket.remoteAddress;
  const requireMember=(group,req)=>{
    const member=memberFor(group,req);
    if(!member)fail('Join this group first.',403);
    return member;
  };
  function requireManager(group,member,ownerOnly=false){
    const role=roleFor(group,member);
    if(role==='member'||ownerOnly&&role!=='owner')fail(ownerOnly?'Only the group owner can do that.':'Only the owner or a co-host can do that.',403);
  }
  function details(group,member){
    const role=roleFor(group,member);
    return {id:group.id,name:group.name,member:who(member,group),
      members:Object.values(group.members).map(row=>({...who(row,group),stats:publicStats(row),sessions:sessionTotals(row),guest:!row.uid})),
      completed:group.completed,games:group.games,milestones:group.milestones,table:tableInfo(group),
      lastSetup:group.lastSetup??null,invite:role==='member'?null:group.invite};
  }
  async function accountEntry(uid,id){
    const key=accountPath(uid),doc=await store.get(key);
    return {path:key,previous:doc,data:{groups:[...new Set([...(doc?.data.groups??[]),id])]}};
  }
  async function resolve(id,req){
    if(!groupId(id))fail('Group unavailable.',404);
    const group=(await read(id))?.data;
    if(!group)fail('Group unavailable.',404);
    return {group,member:requireMember(group,req)};
  }
  async function activityHistory(group){
    const id=group.id, cached=activityCache.get(id);
    if(cached?.completed>=group.completed)return cached;
    if(activityReads.has(id)){
      await activityReads.get(id);
      return activityHistory(group);
    }
    const pending=(async()=>{
      const rows=[];
      const after=cached?.completed??0;
      let before=group.completed+1;
      while(before>after+1){
        const page=await store.query(path(id)+'/matches',[['sequence','LESS_THAN',before]],
          [['sequence','DESCENDING']],100,undefined,activityFields);
        if(!page.length)break;
        for(const {data} of page){
          if(data.sequence<=after)break;
          rows.push(Object.fromEntries(activityFields.filter(key=>Object.hasOwn(data,key)).map(key=>[key,data[key]])));
        }
        before=page.at(-1).data.sequence;
      }
      const matches=[...rows,...(cached?.matches??[])];
      if(matches.length!==group.completed)fail('Group results could not be loaded. Try again.',503);
      const result={completed:group.completed,matches};
      activityCache.delete(id);
      activityCache.set(id,result);
      if(activityCache.size>12)activityCache.delete(activityCache.keys().next().value);
      return result;
    })().finally(()=>activityReads.delete(id));
    activityReads.set(id,pending);
    return pending;
  }
  async function record(id,result){
    return run(id,async()=>{
      const key=path(id)+'/matches/'+result.id;
      for(let retry=0;retry<4;retry++){
        const doc=await read(id,true);
        if(!doc)fail('Group unavailable.',404);
        if(await store.get(key))return;
        const group=structuredClone(doc.data), row=addResult(group,result);
        try{await write(doc,group,[{path:key,previous:null,data:row}]);return;}
        catch(error){if(error.status!==409||retry===3)throw error;}
      }
    });
  }
  async function api(req,res,body){
    const {id,action}=body;
    const account=user(req);
    if(action==='list'){
      const known=Array.isArray(body.known)?body.known.filter(groupId).slice(0,24):[];
      const indexed=account?.uid?(await store.get(accountPath(account.uid)))?.data.groups??[]:[];
      const ids=[...new Set([...known,...indexed])];
      const groups=await Promise.all(ids.map(async groupKey=>{
        const group=(await read(groupKey))?.data,member=group&&memberFor(group,req);
        return member?{id:group.id,name:group.name,role:roleFor(group,member)}:null;
      }));
      return {groups:groups.filter(Boolean),signedIn:Boolean(account?.uid)};
    }
    if(action==='create'){
      if(!account?.uid)fail('Sign in to create a group.',401);
      limit('create:'+account.uid,6);
      const name=groupName(body.name),key=randomBytes(12).toString('hex');
      const member={id:randomUUID(),name:playerName(body.nickname||account.name||'Host'),avatar:avatar(body.avatar),uid:account.uid};
      const group={id:key,name,owner:member.id,cohosts:[],invite:token(),members:{[member.id]:member},completed:0,games:{},milestones:{}};
      await write(null,group,[await accountEntry(account.uid,key)]);
      return {group:details(group,member)};
    }
    if(!groupId(id))fail('Group unavailable.',404);
    if(action==='get'){
      const group=(await read(id))?.data;
      if(!group)fail('Group unavailable.',404);
      const member=memberFor(group,req);
      if(member)return {group:details(group,member)};
      const invited=secret(body.invite)&&body.invite===group.invite;
      return {entrance:{id,invited,name:invited?group.name:null}};
    }
    if(action==='activity'){
      const {group}=await resolve(id,req);
      const {completed,matches}=await activityHistory(group);
      const {view,range,game,player,offset,drill}=body;
      const selection=drill&&['day','game','table'].includes(drill.view)&&typeof drill.key==='string'?drill:null;
      return {completed,activity:groupActivity(matches,{view,range,game,player,offset,drill:selection},now())};
    }
    if(action==='history'||action==='result'){
      await resolve(id,req);
      const collection=path(id)+'/matches';
      if(action==='result'){
        if(typeof body.match!=='string'||!/^[a-f0-9-]{36}$/.test(body.match))fail('Match unavailable.',404);
        const match=await store.get(collection+'/'+body.match);
        if(!match)fail('Match unavailable.',404);
        return {match:match.data};
      }
      const filters=Number.isSafeInteger(body.before)&&body.before>0?[['sequence','LESS_THAN',body.before]]:[];
      const rows=await store.query(collection,filters,[['sequence','DESCENDING']],21);
      return {history:rows.slice(0,20).map(({data:{rounds,...summary}})=>summary),
        next:rows.length>20?rows[19].data.sequence:null};
    }
    if(action==='join'||action==='rejoin')limit('entry:'+address(req),24);
    let opened=null, closed=null, profile=null;
    const response=await run(id,async()=>{
      const doc=await read(id,true);
      if(!doc)fail('Group unavailable.',404);
      const group=structuredClone(doc.data);
      let member=memberFor(group,req), credential=null, code=null, setup=null;
      const extra=[];
      if(action==='join'){
        if(member)return {group:details(group,member)};
        if(!secret(body.invite)||body.invite!==group.invite)fail('Ask the group host for a current invite.',403);
        if(Object.keys(group.members).length>=64)fail('This group has reached 64 members.',409);
        member={id:randomUUID(),name:playerName(body.nickname||account?.name),avatar:avatar(body.avatar)};
        if(account?.uid){
          member.uid=account.uid;extra.push(await accountEntry(account.uid,id));
        }else{
          credential=token();code=rejoinCode();
          member.code=digest(code);
          member.devices=[digest(credential)];
        }
        group.members[member.id]=member;
      }else if(action==='rejoin'){
        limit('rejoin:'+id,60);
        const provided=normalizedCode(body.code);
        if(provided.length!==16)fail('Enter your 16-character rejoin code.',401);
        member=Object.values(group.members).find(row=>!row.uid&&(matches(provided,row.code)||
          row.reset?.expires>now()&&matches(provided,row.reset.hash)));
        if(!member)fail('This rejoin code did not match.',401);
        credential=token();
        if(member.reset?.expires>now()&&matches(provided,member.reset.hash)){
          code=rejoinCode();member.code=digest(code);member.devices=[];delete member.reset;
        }
        member.devices=[...(member.devices??[]).slice(-7),digest(credential)];
      }else{
        member=requireMember(group,req);
        switch(action){
          case 'profile':
            member.name=playerName(body.nickname);
            member.avatar=avatar(body.avatar);
            profile={group,member};break;
          case 'rename':
            requireManager(group,member);
            group.name=groupName(body.name);profile={group,member};break;
          case 'rotateInvite':
            requireManager(group,member);
            group.invite=token();break;
          case 'cohost':
            requireManager(group,member,true);
            if(!Object.hasOwn(group.members,body.member)||body.member===group.owner)fail('Choose a group member.');
            if(typeof body.enabled!=='boolean')fail('Choose a co-host role.');
            group.cohosts=group.cohosts.filter(key=>key!==body.member);
            if(body.enabled)group.cohosts.push(body.member);
            profile={group,member};break;
          case 'reset':{
            requireManager(group,member,true);
            const target=group.members[body.member];
            if(!target||target.uid)fail('Choose a guest member.');
            setup=rejoinCode();
            target.reset={hash:digest(setup),expires:now()+86400000};break;
          }
          case 'start':
          case 'playAgain':{
            if(tableInfo(group))fail('A table is already open. Join it from the lobby.',409);
            if(action==='playAgain'&&!group.lastSetup)fail('Complete a match before using Play again.',409);
            opened=reserveTable(group,member,action==='playAgain'?group.lastSetup:body.setup);
            group.active=opened.code;break;
          }
          case 'close':
            if(tableInfo(group)?.host!==member.id)requireManager(group,member);
            if(!group.active||group.active!==body.table)fail('The active table has changed.',409);
            closed=group.active;delete group.active;break;
          default:fail('Unknown group action.');
        }
      }
      try{await write(doc,group,extra);}
      catch(error){if(opened)closeTable(opened.code);throw error;}
      if(credential)cookie(req,res,id,credential);
      if(closed)closeTable(closed);
      if(profile)renamePlayer(profile.group,profile.member);
      return {group:details(group,member),...(code?{rejoinCode:displayCode(code)}:{}),
        ...(setup?{resetCode:displayCode(setup)}:{}),...(opened?{table:opened.code}:{})};
    });
    return response;
  }
  function sweep(at){
    for(const [key,row] of attempts)if(row.until<=at)attempts.delete(key);
    if(cache.size>512)for(const [key,row] of cache)if(row.until<=at)cache.delete(key);
  }
  return {api,resolve,record,sweep};
}
