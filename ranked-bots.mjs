import {fillFifteenBot} from './fill-fifteen.mjs';
import {randomInt} from 'node:crypto';
import {botMove,options,rank,suit,trickStrength} from './games.mjs';
import {bestHand,pokerOptions} from './poker.mjs';

export const casualBotLevels=Object.freeze({easy:2,medium:6,pro:11});
const choice=items=>items[randomInt(items.length)];
const high=card=>rank(card)===1?14:rank(card);
const noise=level=>(13-level)*0.32;
const choose=(values,score,level)=>values.map(value=>({value,merit:score(value)+randomInt(1000)/1000*noise(level)}))
  .reduce((best,next)=>next.merit>best.merit?next:best).value;

export function rankedBotMove(game,seat,level){
  if(game.key==='fillFifteen')return fillFifteenBot(game,seat,level);
  if(game.key==='bhikar'||game.key==='gulam')return botMove(game,seat);
  if(game.key==='poker'){
    const o=pokerOptions(game,seat);
    if(!o.fold)return null;
    const cards=game.hands[seat], ranks=cards.map(high);
    const strength=game.board.length?Math.floor(bestHand([...cards,...game.board])/15**5)*4+
      Math.max(...ranks)/7:(ranks[0]===ranks[1]?5:0)+(ranks[0]+ranks[1])/7+(suit(cards[0])===suit(cards[1])?1:0);
    const chance=randomInt(100);
    const pot=game.contributed.reduce((sum,value)=>sum+value,0);
    const odds=o.call/(pot+o.call||1);
    const position=seat===game.dealer?0.3:0;
    const threshold=(game.board.length?5:3)-position*level/12;
    if(o.bet&&chance<Math.min(70,(strength-threshold)*8+level*3)){
      const amount=level>=8?Math.max(o.bet.min,game.currentBet+Math.round(pot*0.42)):o.bet.min;
      return ['bet',Math.min(amount,o.bet.max)];
    }
    if(o.check)return ['check'];
    const willing=strength+level*(0.4-odds)>threshold+odds*9;
    return willing||chance<(13-level)*3?['call']:['fold'];
  }
  const o=options(game,seat);
  const own=game.hands?.[seat]??[];
  if(game.key==='sixSafe'){
    const preferred=botMove(game,seat);
    if(o.special&&o.targets.length>1){
      const tally=i=>game.points[i]+game.lines[i].reduce((sum,value)=>sum+value,0);
      return ['special',choose(o.targets,target=>{
        const ownTarget=target.seat===seat;
        if(o.special==='2×'||o.special==='Second Life')return ownTarget?8:0;
        return ownTarget?-4:tally(target.seat)*0.02*level;
      },level)];
    }
    if(o.hit&&o.stay&&randomInt(100)<(13-level)*5)return [preferred[0]==='hit'?'stay':'hit'];
    return preferred;
  }
  if(o.challenge){
    const held=own.filter(card=>rank(card)===game.lastClaim.rank).length;
    const impossible=held+game.lastClaim.cards.length>(game.n>=6?8:4);
    return impossible||randomInt(100)<(game.hands[game.lastClaim.seat].length===0?40:Math.max(4,29-level*2))?['challenge']:null;
  }
  if(o.claim&&own.length){
    const claim=choose(o.claim,value=>own.filter(card=>rank(card)===value).length*(level/3),level);
    const honest=own.filter(card=>rank(card)===claim);
    if(!honest.length&&o.pass&&randomInt(100)<Math.min(83,level*7))return ['pass'];
    return ['claim',{rank:claim,cards:honest.length?honest.slice(0,4):[choice(own)]}];
  }
  if(o.continue&&o.raise?.length){
    const strength=own.filter(card=>high(card)>=12||suit(card)===game.trump).length;
    return strength+randomInt(4)>8-level/3?['raise',o.raise[0]]:['continue'];
  }
  if(o.revealHukum)return ['revealHukum'];
  if(o.hide?.length&&level<=4)return ['hide',choose(o.hide,card=>high(card)*0.08,level)];
  if(o.hukum?.length&&level<=4)return ['hukum',choose(o.hukum,symbol=>own.filter(card=>suit(card)===symbol).length*.4,level)];
  if(o.keep?.length&&game.key==='zhabbu'){
    return ['keep',choose(o.keep,card=>own.filter(c=>suit(c)===suit(card)).length*level*.16-high(card)*.07,level)];
  }
  if(o.play?.length>1){
    if(game.key==='badaam')return ['play',choose(o.play,card=>{
      const side=rank(card)>7?1:-1;
      const following=own.some(c=>suit(c)===suit(card)&&rank(c)===rank(card)+side);
      return high(card)*.11+(following?level*.3:0)-(rank(card)===7?level*.05:0);
    },level)];
    if(game.key==='zhabbu'){
      // Different leads can break a cycle where the same trick repeatedly returns to the giver.
      if(randomInt(32)<20-Math.floor(level/2))return botMove(game,seat);
      const led=game.center[0]?.card;
      const longerSuit=card=>own.filter(held=>suit(held)===suit(card)).length;
      return ['play',choose(o.play,card=>led?-high(card)*.23:high(card)*.18-longerSuit(card)*level*.04,level)];
    }
    const led=game.center[0]?.card, trump=game.trump;
    const power=(card,index)=>game.key==='mendhi'?trickStrength(game,card,suit(led??card),index):
      high(card)+(suit(card)===trump?35:suit(card)===suit(led??card)?17:0);
    const best=game.center.reduce((top,item,index)=>{
      const value=power(item.card,index);
      return !top||value>top.value?{seat:item.seat,value}:top;
    },null);
    const ours=best&&['mendhi','ladis'].includes(game.key)&&best.seat%2===seat%2;
    return ['play',choose(o.play,card=>{
      if(!best)return high(card)*0.26-(suit(card)===trump?level*.13:0);
      const winner=power(card)>best.value;
      const keyTen=game.key==='mendhi'&&game.center.some(item=>rank(item.card)===10);
      return (winner&&!ours?level*(keyTen?.58:.38):0)-high(card)*.15-
        (suit(card)===trump&&!winner?level*.21:0)+(ours&&game.key==='mendhi'&&rank(card)===10?level*.43:0);
    },level)];
  }
  if(game.key==='rummy'&&o.draw?.includes('open')&&level<=4&&randomInt(100)<(5-level)*15)return ['draw',choice(o.draw)];
  if(game.key==='rummy'&&o.discard?.length>1){
    const optimal=botMove(game,seat);
    if(optimal?.[0]==='show'||randomInt(12)<level)return optimal;
    const ordinary=o.discard.filter(card=>rank(card)>0&&rank(card)!==rank(game.cut));
    return ['discard',choice(ordinary.length?ordinary:o.discard)];
  }
  return botMove(game,seat);
}
