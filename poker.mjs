import {randomInt} from 'node:crypto';
const sum=a=>a.reduce((s,x)=>s+x,0);
const zeros=n=>Array(n).fill(0);
const next=(g,s,test)=>{for(let k=1;k<=g.n;k++){const i=(s+k)%g.n;if(test(i))return i;}return -1;};
const live=g=>g.folded.flatMap((v,i)=>!v?[i]:[]);
const canAct=(g,i)=>!g.folded[i]&&g.stacks[i]>0;
const arm=g=>{g.deadline=g.phase==='result'?null:Date.now()+g.config.seconds*1000;};
export function pokerConfig(c){
  for(const [k,min,max] of [['chips',100,1000000],['smallBlind',1,100000],['bigBlind',2,200000],['seconds',10,120],['hands',0,500]]){
    if(!Number.isInteger(c[k])||c[k]<min||c[k]>max)throw Error('Check poker '+k+'.');
  }
  if(c.smallBlind>=c.bigBlind||c.bigBlind>c.chips)throw Error('Small blind must be below big blind; big blind must not exceed starting chips.');
  return c;
}
// Lexicographic five-card rankings, encoded base 15. Ace may be low in a wheel.
export function rankFive(cards){
  const ranks=cards.map(c=>Number(c.slice(0,-1))||0).map(v=>v===1?14:v).sort((a,b)=>b-a);
  const groups=[...new Set(ranks)].map(r=>[r,ranks.filter(v=>v===r).length]).sort((a,b)=>b[1]-a[1]||b[0]-a[0]);
  const flush=cards.every(c=>c.slice(-1)===cards[0].slice(-1));
  const uniq=[...new Set(ranks)];
  const straight=uniq.length===5?(uniq[0]-uniq[4]===4?uniq[0]:uniq.join(',')==='14,5,4,3,2'?5:0):0;
  let vector;
  if(flush&&straight)vector=[8,straight];
  else if(groups[0][1]===4)vector=[7,groups[0][0],groups[1][0]];
  else if(groups[0][1]===3&&groups[1][1]===2)vector=[6,groups[0][0],groups[1][0]];
  else if(flush)vector=[5,...ranks];
  else if(straight)vector=[4,straight];
  else if(groups[0][1]===3)vector=[3,...groups.map(x=>x[0])];
  else if(groups[0][1]===2&&groups[1][1]===2)vector=[2,...groups.map(x=>x[0])];
  else if(groups[0][1]===2)vector=[1,...groups.map(x=>x[0])];
  else vector=[0,...ranks];
  while(vector.length<6)vector.push(0);
  return vector.reduce((a,b)=>a*15+b,0);
}
export function bestHand(cards){
  let best=0;
  for(let a=0;a<cards.length-4;a++)for(let b=a+1;b<cards.length-3;b++)for(let c=b+1;c<cards.length-2;c++)for(let d=c+1;d<cards.length-1;d++)for(let e=d+1;e<cards.length;e++)best=Math.max(best,rankFive([cards[a],cards[b],cards[c],cards[d],cards[e]]));
  return best;
}
export const handName=score=>['High card','One pair','Two pair','Three of a kind','Straight','Flush','Full house','Four of a kind','Straight flush'][Math.floor(score/15**5)];
function pay(g,i,amount){const paid=Math.min(amount,g.stacks[i]);g.stacks[i]-=paid;g.bets[i]+=paid;g.contributed[i]+=paid;}
export function newPoker(n,config,previous,shuffle){
  pokerConfig(config);
  const repeat=previous&&!previous.matchWinners.length&&previous.n===n;
  const stacks=repeat?[...previous.stacks]:Array(n).fill(config.chips);
  const g={key:'poker',n,config,stacks,initial:[...stacks],points:[...stacks],history:repeat?[...previous.history]:[],matchWinners:[],hands:Array.from({length:n},()=>[]),board:[],stock:shuffle(['♠','♥','♦','♣'].flatMap(s=>Array.from({length:13},(_,i)=>(i+1)+s))),phase:'play',street:0,bets:zeros(n),contributed:zeros(n),folded:stacks.map(v=>v===0),acted:stacks.map(v=>v===0),actedAt:Array(n).fill(null),lastRaise:config.bigBlind,currentBet:config.bigBlind,moves:0,notice:'',payouts:zeros(n),pots:[],actions:Array(n).fill(''),log:[]};
  const oldDealer=repeat?previous.dealer:randomInt(n);
  g.dealer=repeat?next(g,oldDealer,i=>stacks[i]>0):oldDealer;
  if(stacks[g.dealer]===0)g.dealer=next(g,g.dealer,i=>stacks[i]>0);
  const active=live(g);
  g.smallSeat=active.length===2?g.dealer:next(g,g.dealer,i=>!g.folded[i]);
  g.bigSeat=next(g,g.smallSeat,i=>!g.folded[i]);
  for(let k=0;k<2;k++)for(let s=1;s<=n;s++){const i=(g.dealer+s)%n;if(!g.folded[i])g.hands[i].push(g.stock.pop());}
  pay(g,g.smallSeat,config.smallBlind);pay(g,g.bigSeat,config.bigBlind);
  g.actions[g.smallSeat]='Small blind';g.actions[g.bigSeat]='Big blind';
  advance(g,g.bigSeat);return g;
}
export function pokerOptions(g,i){
  if(g.phase==='result'||g.turn!==i)return {};
  const call=Math.max(0,g.currentBet-g.bets[i]);
  const max=g.bets[i]+g.stacks[i];
  // Multiple short all-ins cumulatively reopen action once a full raise is faced.
  const reopened=g.actedAt[i]===null||g.currentBet-g.actedAt[i]>=g.lastRaise;
  const opponent=live(g).some(j=>j!==i&&g.stacks[j]>0);
  return {fold:true,check:call===0,call:call>0?Math.min(call,g.stacks[i]):0,
    bet:reopened&&opponent&&max>g.currentBet?{min:g.currentBet===0?g.config.bigBlind:g.currentBet+g.lastRaise,max,short:max<(g.currentBet===0?g.config.bigBlind:g.currentBet+g.lastRaise)}:null};
}
function settle(g,showdown){
  g.phase='result';g.deadline=null;g.showdown=showdown;
  const eligible=live(g);const ranks=g.hands.map((hand,i)=>eligible.includes(i)&&showdown?bestHand([...hand,...g.board]):0);
  const levels=[...new Set(g.contributed.filter(v=>v>0))].sort((a,b)=>a-b);let previous=0;
  for(const level of levels){
    const involved=g.contributed.flatMap((v,i)=>v>=level?[i]:[]);
    const amount=(level-previous)*involved.length;previous=level;
    let winners;
    if(involved.length===1){winners=involved;}
    else{
      const candidates=involved.filter(i=>!g.folded[i]);
      const best=Math.max(...candidates.map(i=>ranks[i]));
      winners=candidates.filter(i=>ranks[i]===best);
      if(!winners.length)throw Error('No eligible pot winner.');
    }
    const order=winners.slice().sort((a,b)=>(a-g.dealer-1+g.n)%g.n-(b-g.dealer-1+g.n)%g.n);
    for(let j=0;j<order.length;j++)g.payouts[order[j]]+=Math.floor(amount/order.length)+(j<amount%order.length?1:0);
    g.pots.push({amount,winners,refund:involved.length===1});
  }
  g.stacks=g.stacks.map((v,i)=>v+g.payouts[i]);g.points=[...g.stacks];
  g.handWinners=[...new Set(g.pots.filter(p=>!p.refund).flatMap(p=>p.winners))];
  g.ranks=ranks.map((v,i)=>showdown&&!g.folded[i]?handName(v):null);
  const delta=g.stacks.map((v,i)=>v-g.initial[i]);
  const refunds=zeros(g.n);
  for(const pot of g.pots)if(pot.refund)refunds[pot.winners[0]]+=pot.amount;
  const chips=g.payouts.map((received,i)=>[received-refunds[i],g.contributed[i],refunds[i]]);
  g.history.push({delta,winners:g.handWinners,notice:showdown?'Showdown':'Won without showdown',chips});
  const left=g.stacks.flatMap((v,i)=>v>0?[i]:[]);
  if(left.length===1||(g.config.hands>0&&g.history.length>=g.config.hands)){
    const max=Math.max(...g.stacks);g.matchWinners=g.stacks.flatMap((v,i)=>v===max?[i]:[]);
  }
  g.notice=showdown?'Showdown · pots settled':'All other players folded';
}
function dealStreet(g){g.stock.pop();const count=g.street===0?3:1;for(let j=0;j<count;j++)g.board.push(g.stock.pop());g.street++;}
function advance(g,after){
  if(live(g).length===1){settle(g,false);return;}
  const actors=live(g).filter(i=>canAct(g,i));
  const needs=i=>canAct(g,i)&&(!g.acted[i]||g.bets[i]<g.currentBet);
  if(actors.length<=1&&(!actors.length||g.bets[actors[0]]>=g.currentBet)){
    while(g.street<3)dealStreet(g);settle(g,true);return;
  }
  let seat=next(g,after,needs);
  if(seat<0){
    if(g.street===3){settle(g,true);return;}
    dealStreet(g);g.bets=zeros(g.n);g.currentBet=0;g.lastRaise=g.config.bigBlind;g.acted=g.folded.slice();g.actedAt=Array(g.n).fill(null);
    seat=next(g,g.dealer,i=>canAct(g,i));
  }
  g.turn=seat;arm(g);
}
export function pokerMove(g,i,action,value){
  const o=pokerOptions(g,i);
  if(!o.fold)throw Error('Wait for your turn.');
  if(action==='fold'){g.folded[i]=true;g.actions[i]='Fold';}
  else if(action==='check'&&o.check)g.actions[i]='Check';
  else if(action==='call'&&o.call){pay(g,i,o.call);g.actions[i]=g.stacks[i]?'Call '+o.call:'All-in';}
  else if(action==='bet'&&o.bet){
    const total=value;
    if(!Number.isInteger(total)||total>o.bet.max||total<=g.currentBet||(total<o.bet.min&&total!==o.bet.max))throw Error('Enter a legal raise-to amount, or go all-in.');
    const raise=total-g.currentBet;
    pay(g,i,total-g.bets[i]);
    if(raise>=g.lastRaise){g.lastRaise=raise;g.acted=g.folded.slice();}
    g.currentBet=total;g.actions[i]=g.stacks[i]?'Raise to '+total:'All-in '+total;
  }else throw Error('That poker action is unavailable.');
  g.acted[i]=true;g.actedAt[i]=g.currentBet;g.moves++;
  g.log.push({seat:i,text:g.actions[i],street:g.street});g.log=g.log.slice(-24);
  advance(g,i);
}
export function pokerTick(g,now){if(g.phase!=='result'&&now>=g.deadline){pokerMove(g,g.turn,pokerOptions(g,g.turn).check?'check':'fold');g.notice='Turn timer expired · checked or folded automatically';return true;}return false;}
export function pokerView(g,i){
  return {key:g.key,phase:g.phase,turn:g.turn,dealer:g.dealer,points:g.stacks,history:g.history,matchWinners:g.matchWinners,handWinners:g.handWinners,notice:g.notice,help:g.config.help,
    hand:g.hands[i],counts:g.hands.map((h,j)=>g.folded[j]?0:h.length),options:pokerOptions(g,i),board:g.board,stacks:g.stacks,bets:g.bets,pot:sum(g.contributed),folded:g.folded,street:g.street,
    smallSeat:g.smallSeat,bigSeat:g.bigSeat,actions:g.actions,deadline:g.deadline,settings:g.config,payouts:g.payouts,pots:g.pots,ranks:g.ranks,log:g.log,moves:g.moves,
    revealed:g.hands.map((h,j)=>g.showdown&&!g.folded[j]?h:[])};
}
export function pokerBot(g,i){
  const o=pokerOptions(g,i);if(!o.fold)return null;
  // Only its own hole cards, shared board and public bets influence this bot.
  const r=g.hands[i].map(c=>Number(c.slice(0,-1))).map(v=>v===1?14:v);
  const strength=g.board.length?Math.floor(bestHand([...g.hands[i],...g.board])/15**5):r[0]===r[1]?2:(Math.max(...r)>=12?1:0);
  if(o.bet&&strength>=2&&randomInt(4)===0)return ['bet',Math.min(o.bet.max,o.bet.min)];
  if(o.check)return ['check'];
  if(o.call<=g.config.bigBlind*2||strength>=2||o.call<=g.stacks[i]/8)return ['call'];
  return ['fold'];
}
