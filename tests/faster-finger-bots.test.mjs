import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newFasterFinger,fffMove,fffView,fffTick} from '../faster-finger.mjs';
import {fffBotTurn} from '../faster-finger-bots.mjs';
import {questionBank} from '../faster-finger-questions.mjs';
const make=(n=4)=>{const g=newFasterFinger(n);g.phaseAt=0;return g;};
const apply=(g,action,now)=>{assert.ok(action);fffMove(g,action.seat,action.move[0],action.move[1],now);};
test('bots give one chosen hint, then another only after unanimous request',()=>{
 const g=make();const bots=[0,2,3];
 assert.equal(fffBotTurn(g,bots,1000),null);
 const first=fffBotTurn(g,bots,4100);assert.equal(first.seat,0);assert.equal(first.move[0],'release');
 apply(g,first,4100);assert.equal(g.phase,'buzz');
 assert.equal(fffView(g,1).privateAnswer,undefined);assert.equal(fffView(g,1).clues.length,1);
 fffMove(g,1,'voteHint',undefined,4200);
 const a=fffBotTurn(g,bots,11000);assert.equal(a.move[0],'voteHint');apply(g,a,11000);
 assert.equal(g.phase,'buzz');assert.equal(fffView(g,1).votes.hint,2);
 const b=fffBotTurn(g,bots,11000);assert.equal(b.move[0],'voteHint');apply(g,b,11000);assert.equal(g.phase,'extra');
 const second=fffBotTurn(g,bots,15100);assert.equal(second.seat,0);assert.notEqual(second.move[1],first.move[1]);
 apply(g,second,15100);assert.equal(g.released.length,2);
 assert.equal(fffView(g,1).options.voteHint,false);
});
test('bots honour human unanimity for pass, never act for a human, or disclose plans',()=>{
 const g=make(5);const bots=[3,4];g.passesLeft=0;g.passLimit=6;fffMove(g,0,'release',0,0);
 fffMove(g,1,'votePass',undefined,100); // second human has not voted
 const early=fffBotTurn(g,bots,4000);assert.equal(early,null);
 fffMove(g,2,'votePass',undefined,200);
 for(let i=0;i<2;i++){const a=fffBotTurn(g,bots,7000);assert.ok(bots.includes(a.seat));assert.equal(a.move[0],'votePass');apply(g,a,7000);}
 assert.equal(g.phase,'result');assert.equal(fffView(g,1).passesLeft,undefined);assert.deepEqual(g.points,[0,0,0,0,0]);
 assert.equal(fffBotTurn(g,bots,Infinity),null);
});
test('bot reaction and typing windows are delayed, stable, and never bypass buzzer ownership',()=>{
 const g=make(25);const bots=Array.from({length:23},(_,i)=>i+2);
 fffMove(g,0,'release',0,0);
 assert.equal(fffBotTurn(g,bots,5499),null);
 const a=fffBotTurn(g,bots,30000);assert.deepEqual(a,fffBotTurn(g,bots,30000));assert.ok(bots.includes(a.seat));
 // Human buzz before any bot can legally buzz.
 fffMove(g,1,'buzz',undefined,4000);
 assert.equal(fffBotTurn(g,bots,6000),null);
 fffMove(g,1,'answer',questionBank[g.question].answer,6000);assert.equal(g.points[1],2);
});
test('average simulated bot knowledge is neither perfect nor random noise, and improves with two hints',()=>{
 const runs=600,counts=[0,0];
 for(let stage=0;stage<2;stage++)for(let i=0;i<runs;i++){
   const g=make(2);
   // Deterministic ids for a reproducible statistical regression test.
   g.roundId='test-bot-knowledge-'+i;fffMove(g,0,'release',0,0);
   if(stage){fffMove(g,1,'voteHint',undefined,1);fffMove(g,0,'release',1,2);}
   fffMove(g,1,'buzz',undefined,5000);
   assert.equal(fffBotTurn(g,[1],6000),null);
   const a=fffBotTurn(g,[1],12000);assert.ok(a);assert.equal(a.move[0],'answer');
   assert.deepEqual(a,fffBotTurn(g,[1],12000));
   apply(g,a,12000);
   if(g.outcome.why==='correct'){counts[stage]++;assert.equal(g.points[1],stage?1:2);}
   else assert.deepEqual(g.points,[stage?2:1,-1]);
 }
 assert.ok(counts[0]/runs>.48&&counts[0]/runs<.68,counts.join(','));
 assert.ok(counts[1]/runs>.64&&counts[1]/runs<.84,counts.join(','));
 assert.ok(counts[1]>counts[0]);
});
test('mixed votes cannot stall bots indefinitely even with unlimited passes',()=>{
 const g=make(3);fffMove(g,0,'release',0,0);fffMove(g,1,'voteHint',undefined,1);fffMove(g,2,'voteHint',undefined,2);
 fffMove(g,0,'release',1,3);
 let a=fffBotTurn(g,[2],30000);
 if(a.move[0]==='votePass'){apply(g,a,30000);assert.equal(g.phase,'buzz');a=fffBotTurn(g,[2],30000);}
 assert.equal(a.move[0],'buzz');apply(g,a,30000);assert.equal(g.phase,'answer');
 assert.equal(fffBotTurn(g,[2],40000),null);assert.equal(fffTick(g,40000),true);assert.equal(g.outcome.why,'timeout');
});

test('bot skill is independent of clue difficulty and changes simulated accuracy',()=>{
 const counts=[0,0,0],runs=300;
 for(let skill=0;skill<3;skill++)for(let i=0;i<runs;i++){
  const g=newFasterFinger(2,{botSkill:skill,questionDifficulty:2});g.roundId='test-skills-'+i;
  fffMove(g,0,'release',0,0);fffMove(g,1,'buzz',undefined,3000);
  apply(g,fffBotTurn(g,[1],10000),10000);
  if(g.outcome.why==='correct')counts[skill]++;
 }
 assert.ok(counts[0]<counts[1]&&counts[1]<counts[2],counts.join(','));
});
