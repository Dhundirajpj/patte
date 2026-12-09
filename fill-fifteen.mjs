import {randomInt,randomUUID} from 'node:crypto';

export const fillFifteenSlots=15;
export const fillFifteenMax=1_000_000;
const soloLimit=2;
// Common denominator of the score fractions for 1–15 open slots and range / 5.
const scoreScale=3_603_600;
const unitDraw=2**48-1;

function openings(board,range){
  const legal=[];
  let left=-1, lower=0;
  for(let right=0;right<=board.length;right++){
    const upper=right===board.length?range+1:board[right];
    if(upper===null)continue;
    for(let slot=left+1;slot<right;slot++){
      // Reserve enough distinct integers for the blank slots on either side.
      legal.push({slot,min:lower+slot-left,max:upper-(right-slot),left,right,lower,upper});
    }
    left=right;
    lower=upper;
  }
  return legal;
}

function drawable(game){
  const intervals=game.boards.flatMap(board=>openings(board,game.range))
    .filter(({min,max})=>min<=max).sort((a,b)=>a.min-b.min);
  const merged=[];
  for(const {min,max} of intervals){
    const last=merged.at(-1);
    if(last&&min<=last.max+1)last.max=Math.max(last.max,max);
    else merged.push({min,max});
  }
  return merged;
}

function placeable(game,seat){
  const board=game.boards[seat];
  if(board.includes(game.number))return [];
  return openings(board,game.range)
    .filter(({min,max})=>min<=game.number&&game.number<=max);
}

function settle(game,finisher=null){
  const scores=game.boards.map(board=>{
    const values=board.filter(value=>value!==null);
    const free=fillFifteenSlots-values.length;
    const spread=values.length?values.at(-1)-values[0]:null;
    const base=spread===null?0:game.range-spread;
    const divisor=free?10*free:1;
    return {free,spread,base,divisor,units:finisher===null?0:base*(scoreScale/divisor)};
  });
  const delta=scores.map(({units})=>units/scoreScale);
  game.scoreUnits=game.scoreUnits.map((total,seat)=>total+scores[seat].units);
  game.points=game.scoreUnits.map(total=>total/scoreScale);
  const best=Math.max(...game.scoreUnits);
  const leaders=game.scoreUnits.flatMap((total,seat)=>total===best?[seat]:[]);
  game.matchWinners=best>=game.range*(scoreScale/5)?leaders:[];
  game.handWinners=finisher===null?[]:[finisher];
  game.history.push({delta,winners:game.handWinners,scores:scores.map(({units,...score})=>score)});
  game.phase='result';
  game.turn=null;
  game.number=null;
  game.notice=finisher===null?'Solo skip limit reached · no points':'';
}

function passBlocked(game){
  while(!placeable(game,game.turn).length){
    game.forced.push(game.turn);
    game.offered++;
    game.turn=(game.turn+1)%game.n;
  }
}

function draw(game,draw){
  game.opener=(game.opener+1)%game.n;
  game.turn=game.opener;
  game.offered=0;
  game.forced=[];
  game.skippedDraws=0;
  game.repeatedDraw=null;
  game.drawId=(game.drawId??0)+1;
  if(game.n===1){
    for(;;){
      game.number=draw(game.range)+1;
      if(placeable(game,0).length)break;
      if(game.boards[0].includes(game.number))game.repeatedDraw=game.number;
      if(game.skips===soloLimit){settle(game);break;}
      game.skips++;
      game.skippedDraws++;
    }
    return;
  }

  const intervals=drawable(game);
  const choices=intervals.reduce((sum,{min,max})=>sum+max-min+1,0);
  // Fast-forward runs of draws everyone would have to pass. Sampling their count
  // and the next playable number separately is equivalent to uniform fresh draws.
  if(choices<game.range){
    const sample=(draw(unitDraw)+1)/unitDraw;
    game.skippedDraws=Math.floor(Math.log(sample)/Math.log1p(-choices/game.range));
    game.turn=game.opener=(game.opener+game.skippedDraws)%game.n;
  }
  let rank=draw(choices);
  for(const {min,max} of intervals){
    if(rank<=max-min){game.number=min+rank;break;}
    rank-=max-min+1;
  }
  passBlocked(game);
}

export function newFillFifteen(n,config,previous,drawNumber=randomInt){
  const range=config.range;
  if(!Number.isInteger(range)||range<fillFifteenSlots||range>fillFifteenMax)throw Error('Check Highest number.');
  const repeat=previous&&!previous.matchWinners.length&&previous.n===n&&previous.range===range;
  const dealer=repeat?(previous.dealer+1)%n:n===1?0:drawNumber(n);
  const game={
    key:'fillFifteen',n,config:{...config},range,goal:range/5,dealer,opener:(dealer+n-1)%n,turn:dealer,phase:'play',
    boards:Array.from({length:n},()=>Array(fillFifteenSlots).fill(null)),
    points:repeat?[...previous.points]:Array(n).fill(0),
    scoreUnits:repeat?[...previous.scoreUnits]:Array(n).fill(0),
    history:repeat?[...previous.history]:[], handWinners:[],matchWinners:[],
    skips:0,moves:0,roundId:randomUUID(),lastAction:null,notice:''
  };
  draw(game,drawNumber);
  return game;
}

export function fillFifteenOptions(game,seat){
  if(game.phase!=='play'||game.turn!==seat)return {};
  return {placeNumber:placeable(game,seat).map(row=>row.slot),passNumber:game.n>1||game.skips<soloLimit};
}

export function fillFifteenMove(game,seat,action,value,drawNumber=randomInt){
  const legal=fillFifteenOptions(game,seat);
  if(action==='placeNumber'&&legal.placeNumber?.includes(value)){
    game.lastAction={seat,number:game.number,slot:value};
    game.boards[seat][value]=game.number;
    game.moves++;
    if(game.boards[seat].every(number=>number!==null))settle(game,seat);
    else draw(game,drawNumber);
    return;
  }
  if(action!=='passNumber'||!legal.passNumber)throw Error('That move is unavailable.');
  game.lastAction={seat,number:game.number};
  game.moves++;
  if(game.n===1){
    game.skips++;
    draw(game,drawNumber);
    return;
  }
  game.offered++;
  while(game.offered<game.n){
    game.turn=(game.turn+1)%game.n;
    if(placeable(game,game.turn).length)return;
    game.forced.push(game.turn);
    game.offered++;
  }
  game.lastAction.discarded=true;
  draw(game,drawNumber);
}

export const fillFifteenTurnId=game=>game.roundId+':'+game.moves;

export function fillFifteenView(game,seat){
  const {key,phase,turn,dealer,opener,number,range,goal,points,history,matchWinners,handWinners,notice,
    boards,roundId,skips,lastAction,forced,skippedDraws}=game;
  return {key, phase, turn, dealer, opener, number, range, goal, points, history, matchWinners, handWinners,
    notice, boards, roundId, drawId:game.drawId??0, repeatedDraw:game.repeatedDraw??null,
    repeatPasses:forced.filter(seat=>number!==null&&boards[seat].includes(number)), skipsLeft:game.n===1?soloLimit-skips:null, lastAction, forced, skippedDraws,
    turnId:fillFifteenTurnId(game), hand:[], counts:boards.map(board=>board.filter(value=>value!==null).length),
    options:fillFifteenOptions(game,seat), help:game.config.help};
}

export function fillFifteenBot(game,seat,level=6){
  if(game.phase!=='play'||game.turn!==seat)return null;
  const placements=placeable(game,seat);
  if(!placements.length)return null;
  if(level<=3)return ['placeNumber',placements[randomInt(placements.length)].slot];
  const score=({slot,left,right,lower,upper})=>{
    const ratio=(game.number-lower)/(upper-lower);
    const ideal=(slot-left)/(right-left);
    return Math.abs(ratio-ideal);
  };
  const best=placements.reduce((pick,entry)=>score(entry)<score(pick)?entry:pick);
  return ['placeNumber',best.slot];
}
