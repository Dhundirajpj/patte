import {isMainThread,parentPort} from 'node:worker_threads';
import {createHash} from 'node:crypto';
import {roles} from './kootneeti-roles.mjs';

function stable(view,key){
 return createHash('sha256').update([view.id,view.day,view.me.id,key].join('|')).digest().readUInt32BE(0)/2**32;
}
export function batch(views){return views.filter(view=>view.me?.alive).map(view=>{
 const {me,ledger}=view,actions=[],scores=new Map(),threats=new Map();
 const add=(map,id,amount)=>map.set(id,(map.get(id)??0)+amount);
 for(const note of me.notes){
  if(note.seats?.length===1)add(scores,note.seats[0],{Council:-.9,Evil:1.15,Specialist:.1,Citizen:-.2}[note.evidence]??0);
  if(note.seats?.length===2){
   const score=note.councilCount===0?.75:note.councilCount===2?-.75:note.evidence==='same'?-.15:note.evidence==='different'?.2:0;
   if(score)for(const id of note.seats)add(scores,id,score);
  }
 }
 for(const seat of view.seats)if(seat.role&&roles[seat.role].faction!=='external')add(scores,seat.id,roles[seat.role].faction==='circle'?3:-3);
 for(const event of ledger){
  if(event.type==='shot')add(threats,event.actor,1.3);
  if(event.type==='ballot')for(const [voter,target] of event.rows??[]){
   if(target===me.id||me.allies.includes(target))add(threats,voter,.24);
   if(event.lane==='rekindle')add(threats,voter,.12);
  }
 }
 const suspicion=id=>scores.get(id)??0, threat=id=>threats.get(id)??0;
 const order=(values,key,score=()=>0)=>values.slice().sort((a,b)=>
  score(b)-score(a)+.35*(stable(view,key+'|'+b)-stable(view,key+'|'+a)));
 const focus=[...ledger].reverse().find(event=>event.type==='ballot'&&event.lane==='banish'&&event.totals.length)?.totals?.[0]?.[0]
  ??view.seats.filter(row=>row.alive).sort((a,b)=>a.id.localeCompare(b.id))[view.day%view.seats.filter(row=>row.alive).length]?.id;
 const evil=me.allegiance==='circle';
 const aggressive=stable(view,'stance')>.4;
 for(const [action,{values,count}] of Object.entries(me.choices)){
  const lit=view.lights.filter(Boolean).length;
  let result;
  switch(action){
   case 'hearth':if([2,4].includes(view.day))result=order(values,action,id=>threat(id)-suspicion(id))[0];break;
   case 'link':case 'pair':{
    const first=order(values,action,id=>action==='link'?threat(id)-suspicion(id):Math.abs(suspicion(id)))[0];
    const second=order(values.filter(id=>id!==first),action+'-second',id=>Math.abs(suspicion(id)-suspicion(first)))[0];
    if(first&&second)result=[first,second];break;
   }
   case 'veil':case 'block':case 'strike':
    if(action!=='strike'||me.strikes===undefined||lit>1&&(aggressive||view.day>=4))result=order(values,action,threat)[0];break;
   case 'omen':if(view.day===view.maxRounds||stable(view,'omen use')<.34)result=order(values,action,id=>-Math.abs(suspicion(id)))[0];break;
   case 'shot':{
    const target=order(values,action,suspicion)[0];
    if(suspicion(target)>=.8||lit<=1||view.day>=view.maxRounds-1||aggressive&&view.day>=3)result=target;
    break;
   }
   case 'banish':{
    const target=order(values,action,id=>suspicion(id)+(id===focus? .48:0))[0];
    if(evil){
     const rivals=values.filter(id=>!me.allies.includes(id));
     result=rivals.includes(focus)?focus:order(rivals,action,threat)[0];
    }
    else if(aggressive||suspicion(target)>=.82)result=target;
    break;
   }
   case 'rekindle':if(!evil)result=Math.min(...values);break;
   case 'flame':{const ordered=order(values,action);result=count===1?ordered[0]:ordered.slice(0,2);break;}
   case 'ward':if(me.wards&&(lit<=2||me.hint?.length||stable(view,'ward use')<.27))result=order(me.hint??values,action)[0];break;
   case 'escort':if(view.day>1)result=order(values,action,id=>threat(id)-suspicion(id))[0];break;
   case 'recharge':{
    const shooter=[...ledger].reverse().find(event=>event.type==='shot')?.actor;
    if(values.includes(shooter))result=shooter;break;
   }
  }
  if(result!==undefined)actions.push([action,result]);
 }
 return {id:me.id,actions};
});}
if(!isMainThread)parentPort.on('message',({key,views})=>parentPort.postMessage({key,decisions:batch(views)}));
