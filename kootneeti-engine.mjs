import {randomInt,randomUUID} from 'node:crypto';
import {allowedByChaos,baseRoles,distribution,factions,fateRoles,maxIndependents,phases,roleFor,roles,seatLimits,seals,specialistLimits} from './kootneeti-roles.mjs';

export const reject=(message,status=400)=>{throw Object.assign(new Error(message),{status});};
const number=(value,min,max,message)=>{
  if(!Number.isInteger(value)||value<min||value>max)reject(message);
  return value;
};
const roleIds=Object.keys(roles);
const repeat=baseRoles;
export function settings(input={}){
  const {min,max,defaultSize}=seatLimits;
  const size=number(input.size??defaultSize,min,max,'Choose '+min+' to '+max+' seats.');
  const wild=number(input.wild??0,0,maxIndependents(size),'Independent slots unlock at 11, 18 and 23 seats.');
  const eligible=roleIds.filter(id=>roles[id].unlock<=size);
  const supplied=input.pool??eligible;
  if(!Array.isArray(supplied)||supplied.some(id=>!roleFor(id)))reject('Choose a valid role pool.');
  const pool=eligible.filter(id=>id==='samanya'||supplied.includes(id));
  if(!repeat.every(id=>pool.includes(id)))reject('Dushasana is required to fill Hidden Circle seats.');
  if(pool.filter(id=>roles[id].faction==='independent').length<wild)reject('Enable enough Independent roles.');
  const chaos=input.chaos!==false;
  const requested=input.required??[];
  if(!Array.isArray(requested)||requested.some(id=>!roleFor(id)))reject('Choose valid required characters.');
  const required=[...new Set(requested)].filter(id=>!repeat.includes(id));
  for(const id of required){
    if(!pool.includes(id))reject(roles[id].name+' must be available in the role pool for this table size.');
    if(!allowedByChaos(id,chaos))reject(roles[id].name+' requires Visha and Bhranti to be enabled.');
  }
  for(const [faction,limit] of Object.entries(specialistLimits(size,wild))){
    if(required.filter(id=>roles[id].faction===faction).length>limit)
      reject(factions[faction]+' has room for '+limit+' required '+(limit===1?'character.':'characters.'));
  }
  return {size,wild,pool,required,day:number(input.day??90,20,240,'Set deliberation to 20–240 seconds.'),
    vote:number(input.vote??25,10,90,'Set voting to 10–90 seconds.'),
    night:number(input.night??30,10,90,'Set night actions to 10–90 seconds.'),
    chaos,ghost:input.ghost===true,dice:input.dice!==false,omen:input.omen===true};
}
function shuffle(values,draw){
  const list=[...values];
  for(let i=list.length-1;i>0;i--){
    const j=draw(i+1);
    [list[i],list[j]]=[list[j],list[i]];
  }
  return list;
}
export function newMatch(config,roster,now,draw=randomInt){
  if(roster.length!==config.size)reject('Fill every seat before starting.');
  const counts=distribution(roster.length,config.wild);
  const limits=specialistLimits(roster.length,config.wild);
  const required=config.required??[];
  const selected=['council','circle','independent'].flatMap((faction,index)=>{
    const guaranteed=required.filter(id=>roles[id].faction===faction);
    const candidates=shuffle(config.pool.filter(id=>roles[id].faction===faction&&!repeat.includes(id)&&
      !required.includes(id)&&allowedByChaos(id,config.chaos)),draw);
    const chosen=[...guaranteed,...candidates.slice(0,limits[faction]-guaranteed.length)];
    while(chosen.length<counts[faction])chosen.push(repeat[index]);
    return chosen;
  });
  const deal=shuffle(selected,draw);
  return {id:randomUUID(),config:{...config},phase:'day',phaseId:1,deadline:now+config.day*1000,paused:null,
    day:1,cards:roster.map((seat,index)=>({id:seat.id,role:deal[index],alive:true,used:false,ghostUsed:false,vishaUntil:0,past:[],notes:[]})),
    seals:[true,true,true],ledger:[],publicChat:[],circleChat:[],claims:{},claimants:{},votes:{},night:{},
    lastBallot:[],restores:0,exiles:0,restoreOnly:false,winner:null,personal:[],logSeq:0};
}
const seatOf=(game,id)=>game.cards.find(seat=>seat.id===id);
const factionOf=seat=>roles[seat.role].faction;
const living=game=>game.cards.filter(row=>row.alive);
export function event(game,type,fields={}){
  game.ledger.push({id:++game.logSeq,day:game.day,type,...fields});
  if(game.ledger.length>160)game.ledger.shift();
}
const note=(seat,day,text,evidence)=>seat.notes.push({day,text,evidence});
function stage(game,phase,now,seconds){
  game.phase=phase;
  game.phaseId++;
  game.deadline=now+1000*seconds;
}
function finish(game,now,allowDraw=false){
  const live=living(game), circle=live.filter(seat=>factionOf(seat)==='circle').length;
  let winner=null;
  if(!circle)winner='council';
  else if(game.seals.every(seal=>!seal)||circle>=live.length-circle)winner='circle';
  else if(allowDraw&&game.day>=15)winner='draw';
  if(!winner)return false;
  game.personal=live.filter(seat=>(seat.role==='shalya'&&game.restores>=2)||
    (seat.role==='karna'&&Object.values(game.claimants).some(ids=>ids.length>=2))||
    (seat.role==='gandhari'&&game.restores>=1&&game.exiles>=1)).map(seat=>seat.id);
  game.winner=winner;
  game.endedAt=now;
  stage(game,'result',now,0);
  event(game,'result',{winner,personal:game.personal});
  return true;
}
export function ballot(game,seat){
  if(game.phase!=='vote'||(!seat.alive&&(!game.config.ghost||seat.ghostUsed)))return [];
  return [...game.seals.flatMap((open,i)=>open?[]:['restore:'+i]),...(!game.restoreOnly&&seat.alive?
    living(game).filter(target=>target.id!==seat.id).map(target=>'exile:'+target.id):[]),'pass'];
}
export function actions(game,seat){
  if(game.phase!=='night'||!seat.alive)return {};
  const role=roles[seat.role], other=living(game).filter(target=>target!==seat).map(target=>target.id);
  const allSeals=game.seals.map((_,i)=>'seal:'+i);
  const intact=allSeals.filter((_,i)=>game.seals[i]);
  const moves={};
  if(role.faction==='circle')moves.plot=[...intact,...(game.day>1?living(game)
    .filter(target=>factionOf(target)!=='circle').map(target=>'remove:'+target.id):[]),'pass'];
  if(role.limited&&seat.used||seat.fate?.day===game.day)return moves;
  let ability=[];
  switch(role.target){
    case 'seal':ability=intact;break;
    case 'anySeal':ability=allSeals;break;
    case 'other':ability=other.filter(id=>!['bhishma','dushala'].includes(seat.role)||seat.past.at(-1)!==id);break;
    case 'pair':ability=other;break;
    case 'audit':ability=game.lastBallot.some(row=>row.choice.startsWith('exile:'))?['audit']:[];break;
    case 'signal':ability=other;break;
    case 'claim':ability=other.filter(id=>game.claims[id]);break;
    case 'veil':ability=[...other,...allSeals];break;
  }
  if(ability.length>=questionCount(game,seat))moves.ability=ability;
  const chosen=game.night[seat.id]?.ability;
  if(game.config.dice&&fateRoles.has(seat.role)&&!seat.fate&&Array.isArray(chosen)){
    const extra=ability.filter(target=>!chosen.includes(target));
    if(extra.length)moves.fate=extra;
  }
  return moves;
}
const questionCount=(game,seat)=>game.config.dice&&fateRoles.has(seat.role)?2:1;
function actionChoice(game,seat,action,value){
  const choices=actions(game,seat)[action];
  if(!choices)reject('This action is unavailable.');
  if(value==='pass')return value;
  if(action==='ability'&&questionCount(game,seat)===2){
    if(!Array.isArray(value)||value.length!==2||new Set(value).size!==2||value.some(target=>!choices.includes(target)))
      reject('Choose two distinct questions.');
    return [...value];
  }
  if(action==='ability'&&seat.role==='sahadeva'){
    if(!Array.isArray(value)||value.length!==2||value[0]===value[1]||value.some(id=>!choices.includes(id)))reject('Choose two different seats.');
    const pair=[...value].sort().join('|');
    if(seat.past.includes(pair))reject('You already checked this pair.');
    return pair;
  }
  if(action==='ability'&&seat.role==='sanjaya'){
    if(!choices.includes(value?.id)||!['Trust','Doubt','Compare Claims'].includes(value.signal))reject('Choose a seat and a signal.');
    return {id:value.id,signal:value.signal};
  }
  if(!choices.includes(value))reject('Choose an eligible target.');
  return value;
}
function rollFate(game,seat,value,now,draw){
  const choices=actions(game,seat).fate;
  if(!choices?.includes(value?.extra))reject('Save two questions and choose an unused bonus question before rolling.');
  const curse=number(value.curse,1,6,'Choose a cursed face from 1 to 6.');
  const face=draw(6)+1;
  const survived=face!==curse;
  seat.fate={day:game.day,curse,face,survived};
  if(survived){
    game.night[seat.id].ability.push(value.extra);
    return;
  }
  seat.alive=false;
  delete game.night[seat.id];
  event(game,'fateLost',{seat:seat.id});
  finish(game,now);
}
export function play(game,id,action,value,now,draw=randomInt){
  const seat=seatOf(game,id);
  if(!seat||game.paused!==null)reject('The round is paused or the seat is unavailable.',409);
  if(action==='claim'){
    if(game.phase!=='day'||!seat.alive||!game.config.pool.includes(value))reject('Role claims belong in deliberation.');
    if(seat.silencedDay===game.day)reject('You can discuss and vote, but cannot post a public role claim this round.');
    if(game.claims[id]===value)return;
    game.claims[id]=value;
    if(!repeat.includes(value)&&(!['shakuni','dushala'].includes(value)||game.config.chaos)){
      const ids=game.claimants[value]??=[];
      if(!ids.includes(id))ids.push(id);
    }
    event(game,'claim',{seat:id,role:value});
    return;
  }
  if(action==='extendDiscussion'){
    if(game.phase!=='day'||!seat.alive||seat.role!=='nakula'||seat.used)reject('Extra discussion time is unavailable.');
    seat.used=true;
    game.deadline+=20000;
    event(game,'extended',{seat:id});
    return;
  }
  if(action==='restoreVote'){
    if(game.phase!=='day'||!seat.alive||seat.role!=='yudhishthira'||seat.used||game.seals.every(Boolean))reject('Restoration vote unavailable.');
    game.restoreOnly=true;seat.used=true;
    event(game,'restoreMotion',{seat:id});
    stage(game,'vote',now,game.config.vote);
    return;
  }
  if(action==='vote'){
    if(!ballot(game,seat).includes(value))reject('That ballot choice is unavailable.');
    game.votes[id]=value;return;
  }
  if(action==='fate'){rollFate(game,seat,value,now,draw);return;}
  if(game.phase!=='night'||!['plot','ability'].includes(action))reject('Night actions are closed.');
  const choice=actionChoice(game,seat,action,value);
  (game.night[id]??={})[action]=choice;
}
function tally(rows){
  const counts=new Map();
  for(const value of rows)if(value!=='pass')counts.set(value,(counts.get(value)??0)+1);
  return [...counts].sort(([a,x],[b,y])=>y-x||a.localeCompare(b));
}
function resolveVote(game){
  const size=living(game).length;
  const rows=Object.entries(game.votes).map(([seat,choice])=>({seat,choice}));
  for(const row of rows)if(row.choice!=='pass'&&!seatOf(game,row.seat).alive)seatOf(game,row.seat).ghostUsed=true;
  game.lastBallot=rows;
  event(game,'ballot',{rows});
  const [top,second]=tally(rows.map(row=>row.choice));
  if(!top||top[1]<=size/2||second?.[1]===top[1]){event(game,'noDecision');return;}
  const [type,target]=top[0].split(':');
  if(type==='restore'){
    game.seals[Number(target)]=true;game.restores++;
    event(game,'restored',{seal:Number(target)});return;
  }
  seatOf(game,target).alive=false;
  game.exiles++;
  event(game,'exiled',{seat:target});
}
function resolveNight(game){
  const active=living(game);
  const submitted=active.filter(seat=>game.night[seat.id]?.ability&&game.night[seat.id].ability!=='pass')
    .sort((a,b)=>roles[a.role].priority-roles[b.role].priority||a.id.localeCompare(b.id));
  const attempted=new Set(submitted.map(seat=>seat.id));
  const plot=tally(active.filter(seat=>factionOf(seat)==='circle').map(seat=>{
    const choice=game.night[seat.id]?.plot;
    return actions(game,seat).plot?.includes(choice)?choice:'pass';
  }))[0]?.[0];
  const [kind,destination]=(plot??'').split(':');
  const ward=new Set(), protectedSeats=new Set(), cleansed=new Set(), veiled=new Set(), jammed=new Set();
  if(game.day===1&&game.omen?.seal!=null)ward.add('seal:'+game.omen.seal);
  const visha=new Set(active.filter(seat=>seat.vishaUntil>=game.day).map(seat=>seat.id));
  let changed=false;
  function circleMove(){
    if(kind==='seal'&&(!ward.has(plot)||jammed.has(plot))){
      game.seals[Number(destination)]=false;changed=true;event(game,'broken',{seal:Number(destination)});
    }
    if(kind==='remove'&&!protectedSeats.has(destination)){
      seatOf(game,destination).alive=false;changed=true;event(game,'removed',{seat:destination});
    }
  }
  for(const seat of submitted.filter(seat=>roles[seat.role].priority<50)){
    const value=game.night[seat.id].ability;
    const blocked=visha.has(seat.id);
    if(roles[seat.role].limited)seat.used=true;
    if(['bhishma','dushala'].includes(seat.role))seat.past=[value];
    if(blocked)continue;
    switch(seat.role){
      case 'kunti':
        visha.delete(value);seatOf(game,value).vishaUntil=0;cleansed.add(value);break;
      case 'dushala':
        if(!cleansed.has(value)){visha.add(value);seatOf(game,value).vishaUntil=game.day+1;}
        break;
      case 'shakuni':veiled.add(value);break;
      case 'ashwatthama':{
        const target=seatOf(game,value);
        target.silencedDay=game.day+1;
        note(target,game.day,'You may discuss and vote next round. Posting a public role claim is blocked for that round.');
        break;
      }
      case 'vidura':ward.add(value);break;
      case 'bhishma':protectedSeats.add(value);break;
      case 'duryodhana':jammed.add(value);break;
    }
  }
  circleMove();
  for(const seat of submitted.filter(seat=>roles[seat.role].priority>50)){
    const choice=game.night[seat.id].ability, blocked=visha.has(seat.id);
    if(roles[seat.role].limited)seat.used=true;
    const report=(truth,label,evidence)=>note(seat,game.day,label+(truth!==blocked?' Yes.':' No.'),
      evidence?{...evidence,yes:truth!==blocked}:undefined);
    switch(seat.role){
      case 'kripa':
        for(const key of Array.isArray(choice)?choice:[choice]){
          const seal=Number(key.slice(5));
          report(plot===key&&!veiled.has(key),seals[seal]+' targeted?',{kind:'seal',seal});
        }
        break;
      case 'sahadeva':{
        if(Array.isArray(choice)){
          for(const id of choice)report((factionOf(seatOf(game,id))==='circle')!==veiled.has(id),
            'Does this seat belong to the Hidden Circle?',{kind:'pair',ids:[id]});
          break;
        }
        const ids=choice.split('|');
        seat.past.push(choice);
        report(ids.some(id=>(factionOf(seatOf(game,id))==='circle')!==veiled.has(id)),'Hidden Circle in the selected pair?',{kind:'pair',ids});
        break;
      }
      case 'yuyutsu':{
        const ids=game.lastBallot.filter(row=>row.choice.startsWith('exile:')).map(row=>row.seat);
        report(ids.some(id=>factionOf(seatOf(game,id))==='circle'),'Hidden Circle among banishment voters?',{kind:'pair',ids});break;
      }
      case 'draupadi':report(seatOf(game,choice).role===game.claims[choice]||veiled.has(choice),'Selected claim matches the dealt role?',
        {kind:'claim',ids:[choice],role:game.claims[choice]});break;
      case 'vikarna':report(attempted.has(choice),'Did this player submit an individual night power?',{kind:'activity',ids:[choice]});break;
      case 'sanjaya':if(!blocked)note(seatOf(game,choice.id),game.day,'A private envoy signal: '+choice.signal);break;
    }
  }
  if(!changed)event(game,'quiet');
}
export function advance(game,now,draw=randomInt){
  if(game.paused!==null||!game.deadline||now<game.deadline||game.phase==='result')return false;
  if(game.phase==='day'){stage(game,'vote',now,game.config.vote);return true;}
  if(game.phase==='vote'){
    resolveVote(game);
    if(!finish(game,now)){
      if(game.day===1&&game.config.omen){
        const face=draw(6)+1;
        game.omen={face,seal:face<=3?face-1:null};
        event(game,'omen',game.omen);
      }
      stage(game,'night',now,game.config.night);
    }
    return true;
  }
  if(game.phase==='night'){
    resolveNight(game);
    if(!finish(game,now,true))stage(game,'dawn',now,5);
    return true;
  }
  game.day++;
  game.restoreOnly=false;game.votes={};game.night={};
  stage(game,'day',now,game.config.day);
  return true;
}
export function projection(game,roster,id,now){
  const me=seatOf(game,id), reveal=game.phase==='result';
  const circle=me&&factionOf(me)==='circle';
  return {phase:game.phase,label:phases[game.phase],phaseId:game.phaseId,day:game.day,seals:game.seals,
    serverNow:now,ghost:game.config.ghost,dice:game.config.dice,omen:game.omen??null,deadline:reveal?null:game.deadline,paused:game.paused,restoreOnly:game.restoreOnly,
    seats:game.cards.map(card=>{
      const person=roster.find(row=>row.id===card.id);
      return {id:card.id,name:person.name,alive:card.alive,bot:person.bot,
        ...(reveal?{role:card.role,faction:factionOf(card)}:{})};
    }),
    counts:distribution(game.cards.length,game.config.wild),claims:game.claims,
    pool:game.config.pool.filter(key=>allowedByChaos(key,game.config.chaos)),
    ledger:game.ledger.slice(-100),chat:game.publicChat, winner:game.winner,personal:game.personal,
    ...(me?{me:{id,role:me.role,alive:me.alive,past:me.past,notes:me.notes,fate:me.fate??null,choices:actions(game,me),
      ballots:ballot(game,me),picked:game.night[id]??{},vote:game.votes[id]??null,
      claimBlocked:game.phase==='day'&&me.alive&&me.silencedDay===game.day,
      canExtend:game.phase==='day'&&me.alive&&me.role==='nakula'&&!me.used,
      canRestore:game.phase==='day'&&me.alive&&me.role==='yudhishthira'&&!me.used&&game.seals.includes(false),
      ...(circle?{allies:game.cards.filter(row=>factionOf(row)==='circle').map(row=>row.id),circleChat:me.alive?game.circleChat:[]}:{})}}:{})};
}
