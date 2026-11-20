import {cardRank,cardSuit,groupType} from './rummy-group.mjs';

export function analyseRummy(cards,cut){
  const ranks=cards.map(cardRank);
  const suits=cards.map(cardSuit);
  const wildRank=cardRank(cut)||1;
  const wild=ranks.map(r=>r===0||r===wildRank);
  const values=ranks.map((r,i)=>wild[i]?0:r===1?10:Math.min(r,10));
  const limit=1<<cards.length, candidates=Array.from({length:cards.length},()=>[]);
  for(let mask=1;mask<limit;mask++){
    const members=[];
    for(let bits=mask;bits;bits&=bits-1) members.push(31-Math.clz32(bits&-bits));
    const type=groupType(members,ranks,suits,wild);
    if(type>=0) for(const index of members) candidates[index].push({mask,type});
  }
  const memo=new Map();
  function solve(mask,sequences,pure,allowUngrouped){
    if(!mask) return (allowUngrouped?pure:sequences>=2&&pure)?{penalty:0,groups:[]}:null;
    const key=mask*16+Math.min(sequences,2)*4+Number(pure)*2+Number(allowUngrouped);
    if(memo.has(key)) return memo.get(key);
    const bit=mask&-mask,index=31-Math.clz32(bit);
    let best=null;
    for(const group of candidates[index]){
      if((mask&group.mask)!==group.mask) continue;
      const rest=solve(mask^group.mask,sequences+Number(group.type>0),pure||group.type===2,allowUngrouped);
      if(rest&&(!best||rest.penalty<best.penalty)) best={penalty:rest.penalty,groups:[group.mask,...rest.groups]};
      if(best?.penalty===0) break;
    }
    if(allowUngrouped&&best?.penalty!==0){
      const rest=solve(mask^bit,sequences,pure,true);
      if(rest&&(!best||rest.penalty+values[index]<best.penalty)) best={penalty:rest.penalty+values[index],groups:rest.groups};
    }
    memo.set(key,best);
    return best;
  }
  const all=limit-1;
  if(cards.length===14) return {discards:cards.filter((_,i)=>solve(all^(1<<i),0,false,false))};
  const win=solve(all,0,false,false);
  const penalty=win?0:(solve(all,0,false,true)?.penalty??values.reduce((sum,n)=>sum+n,0));
  return {winning:win?.groups.map(mask=>cards.filter((_,i)=>mask&(1<<i))),penalty:Math.min(80,penalty)};
}
