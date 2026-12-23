import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalog,defaults,newGame,move,gameView,spectatorView,botMove,tick} from '../games.mjs';
import {questionBank,categories} from '../faster-finger-questions.mjs';
const make=(n=4,category=0,previous)=>newGame('fasterFinger',n,{...defaults('fasterFinger'),category},previous);
const next=g=>make(g.n,g.config.category,g);
const answer=g=>questionBank[g.question].answer;
const contestants=g=>Array.from({length:g.n},(_,i)=>i).filter(i=>i!==g.giver);
const reveal=g=>move(g,g.giver,'release',0,100);
const vote=(g,action)=>contestants(g).forEach(seat=>move(g,seat,action,undefined,200));
const buzz=(g,seat=contestants(g)[0])=>move(g,seat,'buzz',undefined,1000);
const submit=(g,value,at=2000)=>move(g,g.buzzSeat,'answer',value,at);
test('1000 unique answers with matching opening strings, distinct hints, and five categories',()=>{
 assert.equal(questionBank.length,1000);
 assert.equal(new Set(questionBank.map(q=>q.id)).size,1000);
 assert.equal(new Set(questionBank.map(q=>q.answer.toLowerCase().replace(/[^a-z0-9]/g,''))).size,1000);
 for(const q of questionBank){
  const a=q.answer.toUpperCase(),[,kind,letters]=q.opening.match(/^(Starts with|Ends with|Contains) “([A-Z]+)”$/);
  assert.ok(kind==='Starts with'?a.startsWith(letters):kind==='Ends with'?a.endsWith(letters):a.includes(letters),q.answer);
  assert.ok(q.category>0&&q.category<categories.length);
  assert.equal(q.hints.length,3);assert.equal(new Set(q.hints).size,3);
  assert.ok(q.hints.every(h=>h.length>15&&!h.toLowerCase().includes(q.answer.toLowerCase())),q.answer);
 }
 for(let c=1;c<categories.length;c++)assert.ok(questionBank.filter(q=>q.category===c).length>=60);
});
test('private answer never in contestant or spectator view, 2–25 seats',()=>{
 assert.equal(catalog.fasterFinger.privateOnly,true);assert.equal(catalog.fasterFinger.fixedBotLevel,"medium");
 for(let n=2;n<=25;n++){
  const g=make(n);assert.equal(g.passesLeft,n+1);assert.equal(g.giver,0);
  assert.equal(gameView(g,0).privateAnswer,answer(g));assert.equal(gameView(g,0).choices.length,3);
  for(const v of [gameView(g,1),spectatorView(g)]){
   for(const key of ['privateAnswer','choices','deck','question','outcome'])assert.equal(v[key],undefined);
  }
  assert.equal(botMove(g,0),null);
  assert.throws(()=>move(g,1,'release',0));assert.throws(()=>move(g,0,'buzz'));
  reveal(g);assert.equal(gameView(g,1).clues.length,1);assert.equal(gameView(g,1).options.buzz,true);
  assert.throws(()=>move(g,0,'buzz'));assert.throws(()=>move(g,1,'answer',answer(g)));
 }
});
test('first arrival wins, first-hint correct is +2, strict case-insensitive matching',()=>{
 const g=make();reveal(g);buzz(g,2);
 assert.equal(g.deadline,11000);assert.throws(()=>move(g,1,'buzz',undefined,1001));
 assert.throws(()=>move(g,1,'answer',answer(g),1001));
 submit(g,' '+answer(g).toLowerCase()+' ');assert.deepEqual(g.points,[0,0,2,0]);assert.equal(g.phase,'result');
 assert.equal(g.outcome.answer,answer(g));
 const n=next(g);assert.equal(n.giver,1);assert.deepEqual(n.points,g.points);assert.notEqual(n.question,g.question);
});
test('wrong or timed-out answer settles immediately, no later contestant can answer',()=>{
 for(const timeout of [false,true]){
  const g=make();reveal(g);buzz(g,1);
  if(timeout){assert.equal(tick(g,10999),false);assert.equal(tick(g,11000),true);}
  else submit(g,answer(g)+'x');
  assert.deepEqual(g.points,[1,-1,0,0]);assert.equal(g.outcome.why,timeout?'timeout':'incorrect');
  assert.throws(()=>move(g,2,'buzz'));assert.equal(tick(g,Infinity),false);
 }
});
test('unanimous second hint, vote changes and exact one/two-hint stakes',()=>{
 for(const correct of [true,false]){
  const g=make();reveal(g);
  move(g,1,'voteHint');move(g,2,'votePass');move(g,3,'voteHint');
  assert.equal(g.phase,'buzz');
  move(g,1,'clearVote');move(g,2,'voteHint');assert.equal(g.phase,'buzz');
  move(g,1,'voteHint');assert.equal(g.phase,'extra');
  assert.throws(()=>move(g,1,'buzz'));assert.throws(()=>move(g,0,'release',0));
  move(g,0,'release',2,300);
  assert.equal(g.released.length,2);assert.equal(gameView(g,1).options.voteHint,false);
  assert.throws(()=>move(g,1,'voteHint'));
  buzz(g,1);submit(g,correct?answer(g):'not the answer');assert.deepEqual(g.points,correct?[0,1,0,0]:[2,-1,0,0]);
 }
});
test('a buzz beats pending votes, pass is unanimous and shared n+1 per match',()=>{
 let g=make(4);reveal(g);move(g,1,'votePass');move(g,2,'voteHint');buzz(g,3);submit(g,answer(g));assert.equal(g.passesLeft,5);
 g=next(g);const scores=[...g.points];
 for(let i=0;i<5;i++){reveal(g);vote(g,'votePass');assert.equal(g.outcome.why,'passed');assert.deepEqual(g.points,scores);assert.equal(g.passesLeft,4-i);g=next(g);}
 reveal(g);assert.equal(gameView(g,contestants(g)[0]).options.votePass,false);assert.throws(()=>move(g,contestants(g)[0],'votePass'));
});
test('rotation, category filtering, distinct questions, 20-point winner and new match reset',()=>{
 let g=make(2,4);const seen=new Set();assert.equal(g.points[0],0);
 for(let round=0;round<10;round++){
  assert.equal(questionBank[g.question].category,4);assert.ok(!seen.has(g.question));seen.add(g.question);
  assert.equal(g.giver,round%2);reveal(g);buzz(g);
  // Keep crediting player zero: when they are giver reward one, otherwise correct two.
  submit(g,g.giver===0?'wrong':answer(g));if(g.matchWinners.length)break;g=next(g);
 }
 g.points[contestants(g)[0]]=19;reveal(g);buzz(g);submit(g,answer(g));
 assert.ok(g.matchWinners.includes(g.buzzSeat));assert.ok(g.points[g.buzzSeat]>=20);
 const reset=next(g);assert.deepEqual(reset.points,[0,0]);assert.equal(reset.passesLeft,3);assert.equal(reset.round,1);
});
test('General starts with one question from each of the five categories',()=>{
 let g=make(2);const cats=new Set();
 for(let i=0;i<5;i++){cats.add(questionBank[g.question].category);reveal(g);buzz(g);submit(g,answer(g));g=next(g);}
 assert.equal(cats.size,5);
});
