// Faster Finger First — authoritative, serializable human and bot question rounds.
import {randomUUID,randomInt} from 'node:crypto';
import {questionBank,categories} from './faster-finger-questions.mjs';
export {categories};
export const FFF_GOAL=20, FFF_SECONDS=10;
export const fffSizes=Array.from({length:24},(_,i)=>i+2);
const norm=value=>typeof value==='string'?value.trim().normalize('NFC').toLocaleLowerCase('en-US'):'';
function shuffle(values){
  const copy=[...values];
  for(let i=copy.length-1;i>0;i--){const j=randomInt(i+1);[copy[i],copy[j]]=[copy[j],copy[i]];}
  return copy;
}
function pool(category){
  if(category)return shuffle(questionBank.flatMap((q,i)=>q.category===category?[i]:[]));
  // General mixes categories evenly until smaller categories are exhausted.
  const groups=categories.slice(1).map((_,c)=>shuffle(questionBank.flatMap((q,i)=>q.category===c+1?[i]:[])));
  const deck=[];
  while(groups.some(group=>group.length))for(const group of shuffle(groups))if(group.length)deck.push(group.pop());
  return deck.reverse();
}
export function newFasterFinger(n,config={},previous){
  if(!fffSizes.includes(n))throw Error('Choose 2–25 players.');
  const category=Number.isInteger(config.category)&&config.category>=0&&config.category<categories.length?config.category:0;
  const continuing=previous?.phase==='result'&&previous.n===n&&!previous.matchWinners.length&&!previous.exhausted&&previous.config.category===category;
  const deck=continuing?[...previous.deck]:pool(category);
  // If a very long match uses every question, flag the current round at settlement instead of repeating.
  if(!deck.length)throw Error('No more questions in this category. Start a new match.');
  const giver=continuing?(previous.giver+1)%n:0;
  const question=deck.pop();
  return {key:'fasterFinger',n,config:{...config,category,goal:FFF_GOAL},deck,question,giver,turn:giver,
    phase:'hint',phaseAt:Date.now(),stageId:0,roundId:randomUUID(),round:continuing?previous.round+1:1,points:continuing?[...previous.points]:Array(n).fill(0),
    passesLeft:continuing?previous.passesLeft:n+1,passLimit:n+1,released:[],votes:Array(n).fill(null),
    buzzSeat:null,deadline:null,clueAt:null,history:continuing?[...previous.history]:[],
    matchWinners:[],handWinners:[],notice:'',outcome:null};
}
export function fffOptions(g,seat){
  if(!g||!Number.isInteger(seat)||seat<0||seat>=g.n||g.phase==='result')return {};
  if((g.phase==='hint'||g.phase==='extra')&&seat===g.giver)return {release:[0,1,2].filter(i=>!g.released.includes(i))};
  if(g.phase==='buzz'&&seat!==g.giver)return {buzz:true,voteHint:g.released.length===1,votePass:g.passesLeft>0,clearVote:g.votes[seat]!==null};
  if(g.phase==='answer'&&seat===g.buzzSeat)return {answer:true};
  return {};
}
function settle(g,why,seat=null){
  if(g.phase==='result')return;
  const delta=Array(g.n).fill(0), count=g.released.length;
  if(why==='correct')delta[seat]=count===1?2:1;
  if(why==='incorrect'||why==='timeout'){delta[seat]=-1;delta[g.giver]=count===1?1:2;}
  if(why==='passed')g.passesLeft--;
  g.points=g.points.map((p,i)=>p+delta[i]);
  g.handWinners=delta.flatMap((p,i)=>p>0?[i]:[]);
  g.matchWinners=g.points.flatMap((p,i)=>p>=FFF_GOAL?[i]:[]);
  g.exhausted=g.deck.length===0&&!g.matchWinners.length;
  g.outcome={why,seat,delta,answer:questionBank[g.question].answer};
  g.notice=why==='correct'?'Correct answer':why==='incorrect'?'Incorrect answer':why==='timeout'?'Answer timed out':'Question passed';
  g.history.push({delta,winners:[...g.handWinners],notice:g.notice});
  g.phase='result';g.stageId++;g.deadline=null;g.votes.fill(null);
}
export function fffMove(g,seat,action,value,now=Date.now()){
  if(fffTick(g,now))return;
  const o=fffOptions(g,seat);
  if(!o[action])throw Error('This action is not available.');
  if(action==='release'){
    if(!o.release.includes(value))throw Error('Choose an unreleased hint.');
    g.released.push(value);g.clueAt=now;g.phase='buzz';g.phaseAt=now;g.stageId++;g.votes.fill(null);g.turn=g.giver;return;
  }
  if(action==='buzz'){
    g.buzzSeat=seat;g.turn=seat;g.deadline=now+FFF_SECONDS*1000;g.phase='answer';g.phaseAt=now;g.stageId++;g.votes.fill(null);return;
  }
  if(action==='answer'){
    if(typeof value!=='string'||!norm(value)||value.length>160)throw Error('Type an answer of up to 160 characters.');
    const q=questionBank[g.question];const correct=[q.answer,...(q.aliases??[])].some(v=>norm(v)===norm(value));
    settle(g,correct?'correct':'incorrect',seat);return;
  }
  g.votes[seat]=action==='clearVote'?null:action==='voteHint'?'hint':'pass';
  const contestants=g.votes.filter((_,i)=>i!==g.giver);
  if(contestants.every(v=>v==='hint')){g.phase='extra';g.phaseAt=now;g.stageId++;g.votes.fill(null);g.turn=g.giver;}
  else if(contestants.every(v=>v==='pass'))settle(g,'passed');
}
export function fffTick(g,now=Date.now()){
  if(g?.phase==='answer'&&now>=g.deadline){settle(g,'timeout',g.buzzSeat);return true;}
  return false;
}
// Never include the question index, deck, unreleased hints or correct answer in a contestant/spectator view.
export function fffView(g,seat){
  const q=questionBank[g.question], giver=seat===g.giver, result=g.phase==='result';
  const view={key:g.key,phase:g.phase,turn:g.turn,giver:g.giver,stageId:g.stageId,roundId:g.roundId,round:g.round,n:g.n,
    points:[...g.points],matchWinners:[...g.matchWinners],handWinners:[...g.handWinners],history:g.history,notice:g.notice,
    help:g.config.help,passLimit:g.passLimit,passesLeft:g.passesLeft,opening:q.opening,category:categories[q.category],
    selectedCategory:g.config.category,clues:g.released.map(i=>q.hints[i]),clueAt:g.clueAt,
    votes:{hint:g.votes.filter(v=>v==='hint').length,pass:g.votes.filter(v=>v==='pass').length,total:g.n-1},
    myVote:g.votes[seat]??null,buzzSeat:g.buzzSeat,deadline:g.deadline,options:fffOptions(g,seat),
    exhausted:Boolean(g.exhausted),hand:[],counts:Array(g.n).fill(0),won:Array(g.n).fill(0)};
  if(giver&&!result){view.privateAnswer=q.answer;view.choices=q.hints.map((text,i)=>({index:i,text,released:g.released.includes(i)}));}
  if(result)view.outcome=g.outcome;
  return view;
}
