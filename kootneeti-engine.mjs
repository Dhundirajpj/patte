import {randomInt,randomUUID} from 'node:crypto';
import {roles,setupFor,seatLimits} from './kootneeti-roles.mjs';

export function reject(message,status=400){throw Object.assign(new Error(message),{status});}
export function settings(input={}){
 const val=(key,fallback,min,max)=>{
  const n=input?.[key]??fallback;
  if(!Number.isInteger(n)||n<min||n>max)reject(key==='size'?'Choose 4 to 25 seats.':`Set ${key} to ${min}–${max} seconds.`);
  return n;
 };
 return {size:val('size',seatLimits.defaultSize,4,25),support:val('support',18,10,90),
  intel:val('intel',24,10,90),day:val('day',90,20,240),
  night:val('night',25,10,90),ward:val('ward',18,10,90),dawn:6};
}
const card=(game,id)=>game.cards.find(row=>row.id===id);
const active=game=>game.cards.filter(row=>row.alive);
const find=(game,role)=>game.cards.find(row=>row.role===role);
const acting=(game,role)=>{const row=find(game,role);return row?.alive?row:null;};
const side=row=>row.allegiance??roles[row.role].faction;
const external=row=>roles[row.role].faction==='external';
const choice=(items,draw)=>items.length?items[draw(items.length)]:null;
const lit=game=>game.lights.flatMap((on,i)=>on?[i]:[]);
const majority=n=>Math.floor(n/2)+1;
const other=(game,row)=>active(game).filter(target=>target!==row).map(target=>target.id);
const phase=(g,id,at)=>{
 g.phase=id;g.phaseId++;g.deadline=id==='result'?at:at+g.config[id]*1000;
 g.input=Object.create(null);
};
function begin(g,at){
 g.darkAtOpen=g.lights.flatMap((on,i)=>on?[]:[i]);
 g.hearth=g.redirect=g.corrupted=g.blocked=g.locked=g.hint=null;
 phase(g,'support',at);
}
export function newMatch(config,roster,at,draw=randomInt,budget){
 if(config.size!==roster.length)reject('Fill all seats first.');
 const setup=setupFor(config.size,budget),deal=setup.deal.slice();
 for(let i=deal.length-1;i>0;i--){const j=draw(i+1);[deal[i],deal[j]]=[deal[j],deal[i]];}
 const cards=roster.map(({id},i)=>({id,role:deal[i],alive:true,note:[],shranta:0,used:false,last:null}));
 for(const row of cards)if(external(row))row.allegiance=draw(2)===0?'council':'circle';
 const game={id:randomUUID(),config:{...config},setup,day:1,cards,phaseId:0,paused:null,logSeq:0,
  lights:Array(setup.flames).fill(true),rekindles:setup.rekindles,wards:setup.wards,strikes:setup.strikes,
  nextStrike:2,duryFell:0,dussFell:0,shotCharge:1,shotMiss:0,
  hearthCharges:config.size<=14?1:2,ashShield:true,rukmiShield:true, shishuShield:true,karnaArmor:true,ember:false,
  ledger:[],publicChat:[],circleChat:[],personal:[],winner:null,saved:false};
 const kunti=find(game,'kunti'),balarama=find(game,'balarama');
 if(kunti){
  const family=choice(cards.filter(row=>row!==kunti&&!external(row)&&side(row)==='council'&&row.role!=='samanya'),draw);
  note(game,kunti,'Your kinship confirms this player is on the Council.',{seats:[family.id],evidence:'Council'});
 }
 if(balarama)balarama.bonds=[
  choice(cards.filter(row=>!external(row)&&side(row)==='council'&&row.role!=='samanya'),draw).id,
  choice(cards.filter(row=>!external(row)&&side(row)==='circle'&&!['duryodhana','dushasana'].includes(row.role)),draw).id
 ];
 begin(game,at);return game;
}
export function event(g,type,detail={}){
 g.ledger.push({id:++g.logSeq,day:g.day,type,...detail});
 if(g.ledger.length>180)g.ledger.shift();
}
const note=(g,row,text,detail={})=>row.note.push({day:g.day,text,...detail});
export function circleAccess(g,row){
 return Boolean(row?.alive&&!external(row)&&side(row)==='circle'&&(row.role!=='dushasana'||g.duryFell));
}
function allies(g,row){
 return circleAccess(g,row)?active(g).filter(target=>target!==row&&circleAccess(g,target)).map(target=>target.id):[];
}
const strikeLeader=g=>acting(g,'duryodhana')||(g.duryFell&&g.duryFell<g.day?acting(g,'dushasana'):null);
const flameActor=g=>acting(g,'dushasana')||(!find(g,'dushasana')||g.dussFell&&g.dussFell<g.day?acting(g,'duryodhana'):null);
const strikeAvailable=g=>g.day>=g.nextStrike&&(g.strikes===null||g.strikes>0)&&Boolean(strikeLeader(g));
const surge=g=>active(g).filter(row=>side(row)==='council').length>=4*g.cards.filter(row=>side(row)==='circle').length&&lit(g).length>=2;
const tired=(g,row,night=false)=>Boolean(row?.shranta&&row.shranta===g.day-(night?0:1));
const route=(g,id)=>g.redirect?.includes(id)?g.redirect.find(item=>item!==id):id;
function wins(g,winner,reason,at){
 g.winner=winner;g.reason=reason;g.endedAt=at;
 if(!['council','circle'].includes(winner))throw new Error('Invalid faction winner');
 g.personal=[];
 phase(g,'result',at);
 event(g,'result',{winner,reason});
}
function checkLeaders(g,at){
 if(acting(g,'duryodhana')||acting(g,'dushasana'))return false;
 wins(g,'council','leadership',at);return true;
}
function capture(g,row,cause){
 if(!row?.alive)return;
 if(row.role==='ashwatthama'&&cause==='banishment'&&g.ashShield){
  g.ashShield=false;row.revealed=true;event(g,'shield',{seat:row.id,role:row.role});return;
 }
 if(row.role==='shishupala'&&cause==='banishment'&&g.shishuShield){
  g.shishuShield=false;row.revealed=true;event(g,'shield',{seat:row.id,role:row.role});return;
 }
 if(row.role==='rukmi'&&g.rukmiShield&&(cause==='banishment'||cause==='strike')){
  g.rukmiShield=false;
  if(cause==='banishment'){row.revealed=true;event(g,'shield',{seat:row.id,role:row.role});}
  else note(g,row,'Your immunity shield stopped the Strike.');
  return;
 }
 row.alive=false;event(g,'captured',{seat:row.id,cause});
 if(row.role==='duryodhana'){
  g.duryFell=g.day;
  if(acting(g,'dushasana'))for(const member of active(g).filter(seat=>circleAccess(g,seat)))
   note(g,member,'Dusshasana inherits the Strike. It is unavailable this night.',{seats:[acting(g,'dushasana').id]});
 }
 if(row.role==='dushasana'){
  g.dussFell=g.day;
  const dury=acting(g,'duryodhana');
  if(dury)note(g,dury,'You inherit the Jyoti attack from next round.');
 }
}
const spec=(label,values,kind='seat',count=1,optional=false)=>({label,values,kind,count,optional});
function actions(g,row){
 if(!row?.alive||g.winner||g.paused!==null)return {};
 const targets=other(g,row),selfTargets=[row.id,...targets],result={};
 const {role}=row;
 if(g.phase==='support'&&!tired(g,row)){
  if(role==='draupadi'&&g.hearthCharges)result.hearth=spec('Hearth target',selfTargets);
  if(role==='ghatotkacha'&&targets.length>=2)result.link=spec('Link two seats',targets,'seat',2);
  if(['shakuni','jayadratha'].includes(role)){
   const eligible=targets.filter(id=>!allies(g,row).includes(id)&&!(row.last?.day===g.day-1&&row.last.id===id));
   if(eligible.length)result[role==='shakuni'?'veil':'block']=spec(role==='shakuni'?'Corrupt a seat':'Block a seat',eligible);
  }
 }
 if(g.phase==='intel'&&!tired(g,row)){
  if(['sahadeva','nakula'].includes(role)&&targets.length>=2)result.pair=spec(role==='sahadeva'?'Count Council players in two seats':'Compare two seats',targets,'seat',2);
  if(role==='samanya'&&!row.used&&targets.length){
   const ring=active(g),i=ring.indexOf(row);
   result.omen=spec('Read a living neighbor',[...new Set([ring[(i+ring.length-1)%ring.length].id,ring[(i+1)%ring.length].id])]);
  }
  if(role==='arjuna'&&g.day>=2&&g.shotCharge&&g.shotMiss!==g.day-1&&targets.length)result.shot=spec('Public shot',targets);
 }
 if(g.phase==='day'){
  if(targets.length)result.banish=spec('Banishment vote',targets);
  if(g.rekindles&&g.darkAtOpen.length)result.rekindle=spec('Rekindle vote',g.darkAtOpen,'jyoti');
 }
 if(g.phase==='night'){
  if(circleAccess(g,row)&&strikeAvailable(g)){
   const eligible=targets.filter(id=>!allies(g,row).includes(id));
   if(eligible.length)result.strike=spec('Strike vote',eligible);
  }
  if(flameActor(g)===row){
   const flames=lit(g);
   if(flames.length)result.flame=spec('Jyoti attack',flames,'jyoti',flames.length>1?2:1,true);
  }
 }
 if(g.phase==='ward'&&!tired(g,row,true)){
  if(role==='vidura'&&lit(g).length)result.ward=spec('Ward a Jyoti',lit(g),'jyoti');
  if(role==='bhishma'){
   const eligible=targets.filter(id=>!(row.last?.day===g.day-1&&row.last.id===id));
   if(eligible.length)result.escort=spec('Protect a player',eligible);
  }
  if(role==='draupadi'&&g.hearthCharges&&!g.hearth)result.recharge=spec('Recharge an exhausted ally',targets);
 }
 return result;
}
export function play(g,id,action,value,at){
 const row=card(g,id);
 if(g.paused!==null||at>=g.deadline)reject('This phase is closed.',409);
 const options=actions(g,row);
 const option=Object.hasOwn(options,action)?options[action]:null;
 if(!option)reject('That action is unavailable.');
 const input=g.input[id]??(g.input[id]=Object.create(null));
 if(value==='pass'){delete input[action];return;}
 if(option.count===1){
  if(!option.values.includes(value))reject('Choose an eligible target.');
 }else if(!Array.isArray(value)||value.length>option.count||value.length<(option.optional?1:option.count)||
   new Set(value).size!==value.length||!value.every(item=>option.values.includes(item)))reject('Choose distinct eligible targets.');
 input[action]=Array.isArray(value)?value.slice():value;
}
const submitted=(g,role,action)=>g.input[acting(g,role)?.id]?.[action];
function resolveSupport(g){
 const hearth=submitted(g,'draupadi','hearth');
 if(hearth){g.hearth=hearth;g.hearthCharges--;}
 g.redirect=submitted(g,'ghatotkacha','link');
 for(const [role,key] of [['shakuni','veil'],['jayadratha','block']]){
  const actor=acting(g,role),id=submitted(g,role,key);
  if(!id)continue;
  actor.last={day:g.day,id};
  const faction=side(card(g,id));
  if(key==='veil'&&faction==='council'&&id!==g.hearth)g.corrupted=id;
  if(key==='block'&&faction!=='circle')g.blocked=id;
 }
}
function perceived(g,row,armor){
 if(row.role==='karna'&&armor&&g.karnaArmor){g.karnaArmor=false;return 'council';}
 return side(row);
}
const die=(g,row,draw)=>Math.max(1,draw(6)+1-(g.corrupted===row.id?2:0));
function resolveIntel(g,draw){
 for(const row of active(g)){
  const input=g.input[row.id]??{};
  if(input.pair){
   if(g.blocked===row.id||g.corrupted===row.id)note(g,row,'Pair reading · No result.',{seats:input.pair});
   else {
    const destinations=input.pair.map(id=>route(g,id)).sort((a,b)=>g.cards.findIndex(s=>s.id===a)-g.cards.findIndex(s=>s.id===b));
    const [a,b]=destinations.map(id=>perceived(g,card(g,id),true));
    if(row.role==='sahadeva'){
     const councilCount=[a,b].filter(faction=>faction==='council').length;
     note(g,row,`Council reading · ${councilCount} of 2 appear to be Council.`,{seats:input.pair,councilCount});
    }else{
     note(g,row,a===b?'Pair reading · Same faction.':'Pair reading · Different factions.',{seats:input.pair,evidence:a===b?'same':'different'});
    }
   }
  }
  if(input.omen){
   row.used=true;
   let result='No result';
   if(g.blocked!==row.id){
    const target=card(g,route(g,input.omen)),face=die(g,row,draw);
    if(face===1)result=side(target)==='council'?'Evil':side(target)==='circle'?'Council':'No result';
    else if(face<=3)result=target.role==='samanya'?'Citizen':'Specialist';
    else result={council:'Council',circle:'Evil'}[perceived(g,target,true)];
   }
   note(g,row,`Omen · ${result}.`,{seats:[input.omen],evidence:result});
  }
 }
 const arjuna=acting(g,'arjuna'),shot=submitted(g,'arjuna','shot');
 if(!shot)return;
 g.shotCharge--;event(g,'shot',{actor:arjuna.id,seat:shot});
 if(g.blocked===arjuna.id)return;
 const value=die(g,arjuna,draw);
 if(value<4)g.shotMiss=g.day;
 else if(side(card(g,shot))==='circle')capture(g,card(g,shot),'shot');
}
function tally(rows){
 const votes=new Map();
 for(const [,target] of rows)votes.set(target,(votes.get(target)??0)+1);
 return [...votes].sort((a,b)=>b[1]-a[1]);
}
function resolveVotes(g,draw){
 const electorate=active(g),required=majority(electorate.length);
 const lanes={};
 for(const action of ['banish','rekindle']){
  const rows=electorate.flatMap(row=>g.input[row.id]?.[action]===undefined?[]:[[row.id,g.input[row.id][action]]]);
  const totals=tally(rows);
  lanes[action]={rows,totals};
  event(g,'ballot',{lane:action,rows,totals,required});
 }
 const gandhari=acting(g,'gandhari'),[top,runner]=lanes.banish.totals;
 if(gandhari&&top&&top[1]!==runner?.[1]){
  const council=lanes.banish.rows.filter(([id,target])=>target===top[0]&&side(card(g,id))==='council').length;
  note(g,gandhari,`Banishment leader · ${council} of ${top[1]} vote(s) from the Council.`,{seats:[top[0]],councilVotes:council});
 }
 const [rekindle]=lanes.rekindle.totals;
 if(rekindle?.[1]>=required){
  const index=rekindle[0];g.lights[index]=true;g.rekindles--;event(g,'rekindled',{index});
  const supporters=lanes.rekindle.rows.filter(([id,target])=>target===index&&side(card(g,id))==='council');
  const selected=choice(supporters,draw);
  if(selected){
   const row=card(g,selected[0]);row.shranta=g.day;note(g,row,'Shranta · Your Night protection and next round’s early action are unavailable.');
  }
 }
 if(top?.[1]>=required)capture(g,card(g,top[0]),'banishment');
}
function lockNight(g,draw){
 const leader=strikeLeader(g);
 const rows=leader&&strikeAvailable(g)?active(g).filter(row=>circleAccess(g,row)).flatMap(
  row=>g.input[row.id]?.strike?[[row.id,g.input[row.id].strike]]:[]):[];
 const totals=tally(rows),tied=totals.filter(row=>row[1]===totals[0]?.[1]).map(row=>row[0]);
 const preference=g.input[leader?.id]?.strike;
 const strike=tied.includes(preference)?preference:choice(tied,draw);
 const plan=g.input[flameActor(g)?.id]?.flame;
 const attacks=g.strikes!==null&&strike?[]:[...(Array.isArray(plan)?plan:plan===undefined?[]:[plan])].slice(0,surge(g)?2:1);
 g.locked={strike,attacks};
 const vidura=acting(g,'vidura'),flames=lit(g);
 if(g.ember&&vidura&&!tired(g,vidura,true)&&flames.length>=2){
  const first=attacks[0]??choice(flames,draw);
  g.hint=[first,choice(flames.filter(index=>index!==first),draw)].sort((a,b)=>a-b);
 }
}
function resolveNight(g){
 const {strike,attacks}=g.locked,vidura=acting(g,'vidura'),arjuna=acting(g,'arjuna');
 const recharge=submitted(g,'draupadi','recharge');
 if(recharge&&recharge===vidura?.id&&!g.wards){
  g.wards++;g.hearthCharges--;note(g,vidura,'Draupadi restored one ward.');
 }else if(recharge&&recharge===arjuna?.id&&!g.shotCharge){
  g.shotCharge++;g.hearthCharges--;note(g,arjuna,'Draupadi restored one shot.');
 }
 const ready=vidura&&g.wards>0&&!tired(g,vidura,true);
 const ward=ready?submitted(g,'vidura','ward'):undefined;
 if(ward!==undefined)g.wards--;
 const escort=submitted(g,'bhishma','escort');
 if(escort)acting(g,'bhishma').last={day:g.day,id:escort};
 const protection=escort&&side(card(g,escort))==='council'?escort:null;
 const hearth=acting(g,'draupadi')&&!tired(g,acting(g,'draupadi'),true)?g.hearth:null;
 if(strike){
  if(g.strikes!==null)g.strikes--;
  g.nextStrike=g.day+2;
  const target=card(g,route(g,strike));
  if(target?.alive&&side(target)!=='circle'&&target.id!==protection&&target.id!==hearth)capture(g,target,'strike');
 }
 let extinguished=false;
 for(const index of attacks)if(index!==ward&&g.lights[index]){
  g.lights[index]=false;extinguished=true;event(g,'extinguished',{index});
 }
 g.ember=Boolean(ready&&ward===undefined&&vidura.alive&&extinguished);
}
function dawn(g,at){
 const flames=lit(g).length,living=active(g),evil=living.filter(row=>side(row)==='circle').length;
 if(!flames)wins(g,'circle','darkness',at);
 else if(flames===1&&evil*2>living.length)wins(g,'circle','majority',at);
 else if(!living.some(row=>side(row)==='council'))wins(g,'circle','elimination',at);
 else if(g.day>=g.setup.rounds){
  wins(g,'council','endurance',at);
 }
}
export function advance(g,at,draw=randomInt){
 if(g.winner||g.paused!==null||at<g.deadline)return false;
 switch(g.phase){
  case 'support':resolveSupport(g);phase(g,'intel',at);break;
  case 'intel':resolveIntel(g,draw);if(!checkLeaders(g,at))phase(g,'day',at);break;
  case 'day':resolveVotes(g,draw);if(!checkLeaders(g,at))phase(g,'night',at);break;
  case 'night':lockNight(g,draw);phase(g,'ward',at);break;
  case 'ward':resolveNight(g);dawn(g,at);if(!g.winner)phase(g,'dawn',at);break;
  case 'dawn':g.day++;begin(g,at);break;
 }
 return true;
}
export function skipTime(g,at,scope,draw=randomInt){
 if(!['phase','round'].includes(scope))reject('Choose a phase or round to skip.');
 if(g.winner)reject('This match is already finished.',409);
 const round=g.day, paused=g.paused!==null;
 event(g,'timeSkipped',{scope,phase:g.phase});
 g.paused=null;
 do{
  g.deadline=at;
  advance(g,at,draw);
 }while(scope==='round'&&!g.winner&&g.day===round);
 if(paused&&!g.winner)g.paused=g.deadline-at;
}
export function projection(g,roster,viewer,at){
 const row=card(g,viewer),balarama=row?.role==='balarama';
 return {id:g.id,day:g.day,maxRounds:g.setup.rounds,phase:g.phase,phaseId:g.phaseId,deadline:g.deadline,
  serverAt:at,paused:g.paused,lights:g.lights,rekindles:g.rekindles,majority:majority(active(g).length),
  winner:g.winner,reason:g.reason,personal:g.personal,chat:g.publicChat,
  seats:g.cards.map(seat=>({id:seat.id,alive:seat.alive,...(g.winner||seat.revealed?{role:seat.role}:{}) ,...(g.winner?{allegiance:side(seat)}:{})})),
  ledger:g.ledger.map(event=>event.type==='ballot'&&row?.role==='gandhari'?{...event,rows:undefined}:event),
  ...(row?{me:{id:row.id,role:row.role,allegiance:side(row),alive:row.alive,choices:actions(g,row),picked:g.input[row.id]??{},
   notes:row.note,allies:allies(g,row),...(circleAccess(g,row)?{circleChat:g.circleChat}:{}),
   ...(balarama?{bonds:row.bonds}:{}),...(row.role==='vidura'?{wards:g.wards,hint:g.phase==='ward'?g.hint:null}:{}),
   ...(row.role==='draupadi'?{hearthCharges:g.hearthCharges}:{}),
   ...(row.role==='arjuna'?{shotCharge:g.shotCharge}:{}),
   ...(row.role==='duryodhana'&&g.strikes!==null?{strikes:g.strikes}:{})}}:{})};
}
