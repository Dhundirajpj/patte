import {createHash} from 'node:crypto';
import {defaults,isTeam} from './games.mjs';

export const placements = 5;
export const initialRating = 1000;
export const formats = Object.freeze({
  saat:{size:2,rules:{goal:3}},
  pach:{size:3,rules:{goal:4}},
  mendhi:{size:4,rules:{}},
  ladis:{size:4,rules:{}},
  poker:{size:4,rules:{hands:20}},
  sixSafe:{size:4,rules:{goal:100}},
  badaam:{size:4,rules:{goal:50}},
  rummy:{size:4,rules:{hands:2}},
  bluff:{size:4,rules:{}},
  bhikar:{size:2,rules:{}},
  zhabbu:{size:4,rules:{hands:2,multi:false}},
  gulam:{size:4,rules:{hands:3}}
});
export const rankedRules=key=>({...defaults(key),...formats[key].rules});
export const levelFor=rating=>Math.max(1,Math.min(12,6+Math.floor((rating-950)/100)));
export const levelRating=level=>initialRating+(level-6)*100;
export const ratingId=uid=>createHash('sha256').update(uid).digest('hex');
export const emptyRating=seed=>({rating:seed??initialRating,peak:seed??initialRating,played:0,wins:0,draws:0,losses:0});
const lowerWins=new Set(['badaam','rummy','gulam']);

export function finishingGroups(game, forfeiter=null){
  const team=isTeam(game.key);
  const groups=team?[0,1].map(t=>Array.from({length:game.n},(_,seat)=>seat).flatMap(seat=>seat%2===t?[seat]:[])):
    Array.from({length:game.n},(_,seat)=>[seat]);
  if(forfeiter!==null){
    return groups.map(seats=>({seats,place:seats.includes(forfeiter)?2:1}));
  }
  const direction=lowerWins.has(game.key)?-1:1;
  const winners=new Set(game.matchWinners);
  const scores=groups.map((seats,i)=>({seats,won:seats.some(s=>winners.has(s)),score:direction*game.points[i]}))
    .sort((a,b)=>Number(b.won)-Number(a.won)||b.score-a.score);
  let place=1;
  return scores.map((score,i)=>{
    if(i&&(score.won!==scores[i-1].won||score.score!==scores[i-1].score)&&!(score.won&&scores[i-1].won))place=i+1;
    return {seats:score.seats,place};
  });
}

export function ratingChanges(game, track, groups, seats, ratings) {
  const scale=game==='bhikar'?8:game==='gulam'?12:24;
  const sides=groups.map(group=>({...group,strength:group.seats.reduce((total,i)=>total+ratings[i],0)/group.seats.length}));
  const rows=[];
  for(const side of sides){
    const delta=sides.reduce((sum,other)=>{
      if(other===side)return sum;
      const actual=side.place===other.place?0.5:side.place<other.place?1:0;
      return sum+actual-1/(1+10**((other.strength-side.strength)/400));
    },0)*scale/(sides.length-1);
    for(const i of side.seats){
      const seat=seats[i];
      if(seat.bot)continue;
      const before=ratings[i];
      const change=Math.round(delta*100)/100;
      const result=side.place!==1?'loss':sides.filter(op=>op.place===1).length>1?'draw':'win';
      rows.push({uid:seat.uid,track,before,change,after:Math.round((before+change)*100)/100,place:side.place,result});
    }
  }
  return rows;
}

export function findGroup(entries,size,now){
  const ordered=entries.filter(row=>now-row.seen<16000).sort((a,b)=>a.since-b.since);
  if(ordered.length<size)return null;
  let best=null,bestAge=Infinity;
  for(const width of [100,200,300]){
    const eligible=ordered.filter(row=>now-row.since>=(width/100-1)*15000);
    if(eligible.length<size)continue;
    for(const low of new Set(eligible.map(row=>row.rating))){
      const group=[];
      for(const row of eligible){
        if(row.rating>=low&&row.rating<=low+width)group.push(row);
        if(group.length===size)break;
      }
      if(group.length<size)continue;
      const age=group.reduce((sum,row)=>sum+row.since,0);
      if(!best||group[0].since<best[0].since||(group[0].since===best[0].since&&age<bestAge)){
        best=group;
        bestAge=age;
      }
    }
  }
  return best;
}

export function balanceSeats(entries,team) {
  if(!team)return entries;
  const sorted=[...entries].sort((a,b)=>b.rating-a.rating);
  // Ranked partnership formats are four seats. Alternating seats sit on the same team.
  return [sorted[0],sorted[1],sorted[3],sorted[2]];
}
