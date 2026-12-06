import {parentPort,isMainThread} from 'node:worker_threads';
import {baseRoles,fateRoles,roles} from './kootneeti-roles.mjs';

function partition(weights,count){
  const sums=Array(count+1).fill(0);
  sums[0]=1;
  for(const weight of weights)for(let k=count;k>0;k--)sums[k]+=sums[k-1]*weight;
  return sums[count];
}

export function suspicions(view){
  const {me,seats,claims,counts,ledger}=view;
  const circle=roles[me.role].faction==='circle';
  const fixed=me.allies??[me.id];
  const unknown=seats.filter(seat=>!fixed.includes(seat.id));
  const needed=circle?0:counts.circle;
  const odds=new Map(unknown.map(seat=>[seat.id,1]));
  const said=new Map();
  for(const message of view.chat??[]){
    const label=/^\s*i(?: am|'m| claim)\s+(\p{L}+)[.!]?\s*$/iu.exec(message.text)?.[1].toLowerCase();
    if(!label||!Object.hasOwn(roles,label))continue;
    const heard=said.get(message.seat)??new Set();
    heard.add(label);
    said.set(message.seat,heard);
  }
  const adjust=(id,factor)=>{
    if(odds.has(id))odds.set(id,Math.max(0.04,Math.min(20,odds.get(id)*factor)));
  };
  const claimsFor=Object.values(claims);
  for(const person of unknown){
    const claim=claims[person.id];
    if(claim&&claimsFor.filter(value=>value===claim).length>1&&!baseRoles.includes(claim))adjust(person.id,1.35);
    if(claim&&roles[claim].faction==='circle')adjust(person.id,2.5);
    const heard=said.get(person.id);
    if(heard&&(heard.size>1||claim&&!heard.has(claim)))adjust(person.id,1.28);
  }
  for(const entry of ledger){
    if(entry.type!=='ballot')continue;
    for(const row of entry.rows){
      const target=row.choice.split(':')[1];
      if(row.choice.startsWith('restore:'))adjust(row.seat,0.88);
      if(row.choice.startsWith('exile:')&&fixed.includes(target))adjust(row.seat,circle?0.8:1.18);
    }
  }
  for(const {evidence} of me.notes){
    if(!evidence)continue;
    const {ids,yes,kind,role}=evidence;
    if(kind==='pair'){
      if(yes&&ids.some(id=>fixed.includes(id)&&circle))continue;
      for(const id of ids)adjust(id,yes?1+3/ids.length:0.24);
    }else if(kind==='claim'&&roles[role].faction==='council')adjust(ids[0],yes?0.22:2);
  }
  const weights=unknown.map(person=>odds.get(person.id));
  const normalizer=partition(weights,needed);
  const probabilities=Object.fromEntries(unknown.map((person,i)=>[person.id,needed&&normalizer?
    weights[i]*partition(weights.filter((_,j)=>j!==i),needed-1)/normalizer:0]));
  for(const id of fixed)probabilities[id]=circle?1:0;
  return probabilities;
}

export function choose(view){
  const {me,claims,day,phase,seals,pool,ledger}=view;
  if(!me.alive&&phase!=='vote')return [];
  const ownRole=roles[me.role], circle=ownRole.faction==='circle', p=suspicions(view);
  const score=(keys,utility)=>[...keys].sort((a,b)=>utility(b)-utility(a)||a.localeCompare(b))[0];
  const roleValue=id=>['vidura','draupadi','sahadeva','kunti','bhishma'].includes(claims[id])?1:0;
  const strength=id=>1+roleValue(id)*0.45;
  const out=[];
  if(phase==='day'&&!claims[me.id]&&!me.claimBlocked){
    if(ownRole.faction==='council'&&['samanya','nakula','sanjaya','yuyutsu','kripa'].includes(me.role))out.push(['claim',me.role]);
    else if(circle){
      const used=new Set(Object.values(claims));
      const choices=pool.filter(id=>roles[id].faction==='council'&&!used.has(id)&&id!=='samanya').sort();
      const index=[...me.allies].sort().indexOf(me.id);
      const role=choices[index]??'samanya';
      if(role)out.push(['claim',role]);
    }
  }
  if(phase==='vote'&&me.ballots.length){
    const choice=score(me.ballots,key=>{
      const [kind,id]=key.split(':');
      if(kind==='pass')return circle?0.45:0.04;
      if(kind==='restore')return circle?-2:seals.filter(Boolean).length===1?2:0.48;
      return circle?(me.allies.includes(id)?-1:0.7+roleValue(id)*0.15):(p[id]??0);
    });
    out.push(['vote',choice]);
  }
  if(phase==='night'&&me.choices.plot){
    const attempts=ledger.filter(row=>row.type==='broken').map(row=>row.seal);
    out.push(['plot',score(me.choices.plot,key=>{
      const [kind,id]=key.split(':');
      if(kind==='pass')return -1;
      if(kind==='seal'){
        const omen=day===1&&view.omen?.seal===Number(id);
        return (seals.filter(Boolean).length<=1||day===1?5:2.5)-Number(attempts.includes(Number(id)))*0.15-(omen?7:0);
      }
      return 1.8+roleValue(id);
    })]);
  }
  if(phase==='night'&&me.choices.ability){
    const keys=me.choices.ability;
    let target;
    if(view.dice&&fateRoles.has(me.role)){
      const utility=me.role==='sahadeva'?id=>1-Math.abs(0.5-p[id])*2:
        key=>Number(seals[Number(key.slice(5))]&&!(day===1&&view.omen?.seal===Number(key.slice(5))));
      const ordered=[...keys].sort((a,b)=>utility(b)-utility(a)||a.localeCompare(b));
      out.push(['ability',ordered.slice(0,2)]);
      if(!me.fate&&day>=2&&ordered.length>=3&&seals.filter(Boolean).length<=1&&utility(ordered[2])>0.35)
        out.push(['fate',{extra:ordered[2],curse:2}]);
      return out;
    }
    switch(me.role){
      case 'sahadeva':{
        const pairs=keys.flatMap((id,index)=>keys.slice(index+1).map(other=>[id,other].sort().join('|')))
          .filter(pair=>!me.past.includes(pair));
        target=score(pairs,pair=>{
          const q=1-pair.split('|').reduce((value,id)=>value*(1-p[id]),1);
          return 1-Math.abs(0.5-q)*2;
        })?.split('|');
        break;
      }
      case 'vidura':
      case 'kripa':target=score(keys,key=>Number(seals[Number(key.slice(5))])*2);break;
      case 'shakuni':target=score(keys,key=>key.startsWith('seal:')?-1:me.allies.includes(key)?3:strength(key));break;
      case 'duryodhana':if(seals.filter(Boolean).length<=2)target=keys[0];break;
      case 'ashwatthama':if(day>=2)target=score(keys,id=>me.allies.includes(id)?-2:strength(id));break;
      case 'dushala':target=score(keys,id=>me.allies.includes(id)?-1:strength(id));break;
      case 'sanjaya':if(day>=2){
        const id=score(keys,id=>(1-p[id])*strength(id));target={id,signal:'Compare Claims'};
      }break;
      case 'draupadi':if(day>=2)target=score(keys,id=>p[id]*strength(id));break;
      case 'yuyutsu':target='audit';break;
      case 'vikarna':target=score(keys,id=>strength(id)-p[id]*0.5);break;
      default:target=score(keys,id=>(1-p[id])*strength(id));
    }
    if(target)out.push(['ability',target]);
  }
  return out;
}

export function batch(views){
  return views.map(view=>({id:view.me.id,actions:choose(view)}));
}
if(!isMainThread)parentPort.on('message',({key,views})=>{
  try{parentPort.postMessage({key,decisions:batch(views)});}
  catch{parentPort.postMessage({key,decisions:[]});}
});
