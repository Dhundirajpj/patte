import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalog,defaults,newGame,move,gameView,spectatorView,botMove,tick} from '../games.mjs';
import {fffAcceptedAnswer,fffQuestionDifficulty,fffRotationEnded,fffWordDifficulty,fffClueDifficulty,normalizeQuizSettings,FFF_GENRE_MASK,FFF_DEFAULT_GENRE_MASK} from '../faster-finger-settings.mjs';
import {questionBank,categories,wordCategories,playableQuestionBank,archivedQuestionCount,answerKeys,isPlayableQuestion} from '../faster-finger-questions.mjs';
const make=(n=4,category=0,previous)=>newGame('fasterFinger',n,{...defaults('fasterFinger'),category},previous);
const next=g=>make(g.n,g.config.category,g);
const answer=g=>questionBank[g.question].answer;
const contestants=g=>Array.from({length:g.n},(_,i)=>i).filter(i=>i!==g.giver);
const reveal=g=>move(g,g.giver,'release',0,100);
const vote=(g,action)=>contestants(g).forEach(seat=>move(g,seat,action,undefined,200));
const buzz=(g,seat=contestants(g)[0])=>move(g,seat,'buzz',undefined,1000);
const submit=(g,value,at=2000)=>move(g,g.buzzSeat,'answer',value,at);
test('450 authored everyday riddles, 3000 archived IDs, valid openings and tier coverage',()=>{
 assert.equal(archivedQuestionCount,3000);assert.equal(questionBank.length,3450);
 assert.equal(new Set(questionBank.map(q=>q.id)).size,3450);
 assert.equal(new Set(playableQuestionBank.map(q=>answerKeys(q)[0])).size,playableQuestionBank.length);
 for(const q of questionBank){
  const a=q.answer.toUpperCase(),[,kind,letters]=q.opening.match(/^(Starts with|Ends with|Contains) “([A-Z]+)”$/);
  assert.ok(kind==='Starts with'?a.startsWith(letters):kind==='Ends with'?a.endsWith(letters):a.includes(letters),q.answer);
  assert.ok(q.category>0&&q.category<categories.length);
  assert.equal(q.hints.length,3);assert.equal(new Set(q.hints).size,3);
  if(q.kind==='aha-riddle'){
   const leak=new RegExp('\\b'+q.answer.toLowerCase().replace(/ /g,'[ -]')+'(?:s|es|ed|ing)?\\b','i');
   assert.ok(q.hints.every(h=>h.length>=20&&h.length<=160&&!leak.test(h)),q.answer);
   assert.equal(q.wordDifficulty,0);assert.equal(fffQuestionDifficulty(q),q.clueDifficulty);
   assert.ok(wordCategories.includes(q.category));assert.notEqual(q.inflect,false);
  }else assert.ok(q.hints.every(h=>h.length>15&&!h.toLowerCase().includes(q.answer.toLowerCase())),q.answer);
 }
 assert.equal(categories.length-1,26);assert.equal(wordCategories.length,10);
 assert.equal(playableQuestionBank.filter(q=>q.kind==='aha-riddle').length,450);
 for(const c of wordCategories)for(let d=0;d<3;d++)assert.equal(playableQuestionBank.filter(q=>q.category===c&&fffQuestionDifficulty(q)===d).length,15);
 for(const q of questionBank.slice(1000,3000))assert.equal(fffQuestionDifficulty(q),q.difficulty);
 assert.ok(questionBank.slice(0,3000).filter(q=>q.category===1).every(q=>!isPlayableQuestion(q)));
});
test('private answer never in contestant or spectator view, 2–25 seats',()=>{
 assert.equal(catalog.fasterFinger.privateOnly,true);assert.equal(catalog.fasterFinger.quizBotLevels,true);
 for(let n=2;n<=25;n++){
  const g=make(n);assert.equal(g.passesLeft,undefined);assert.equal(g.passLimit,undefined);assert.equal(g.giver,0);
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
test('passes remain unanimous and unlimited, including saved games with an exhausted old budget',()=>{
 let g=make(4);reveal(g);move(g,1,'votePass');move(g,2,'voteHint');buzz(g,3);submit(g,answer(g));
 g=next(g);const scores=[...g.points],seen=new Set();
 // More than twice the previous five-pass limit, including after a second hint.
 for(let i=0;i<12;i++){
  assert.ok(!seen.has(g.question));seen.add(g.question);
  if(i===0){g.passesLeft=0;g.passLimit=5;} // legacy persisted room
  reveal(g);const voters=contestants(g);
  if(i===1){vote(g,'voteHint');move(g,g.giver,'release',2,300);}
  assert.equal(gameView(g,voters[0]).options.votePass,true);
  assert.equal(gameView(g,voters[0]).passesLeft,undefined);
  assert.equal(spectatorView(g).passLimit,undefined);
  move(g,voters[0],'votePass');assert.equal(g.phase,'buzz');move(g,voters[0],'clearVote');
  voters.slice(1).forEach(seat=>move(g,seat,'votePass'));assert.equal(g.phase,'buzz');
  move(g,voters[0],'votePass');
  assert.equal(g.outcome.why,'passed');assert.deepEqual(g.outcome.delta,[0,0,0,0]);assert.deepEqual(g.points,scores);
  g=next(g);assert.equal(g.passesLeft,undefined);assert.equal(g.passLimit,undefined);
 }
 reveal(g);assert.equal(gameView(g,contestants(g)[0]).options.votePass,true);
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
 const reset=next(g);assert.deepEqual(reset.points,[0,0]);assert.equal(reset.passesLeft,undefined);assert.equal(reset.round,1);
});
test('General uses only familiar English answers, every word theme and requested tier',()=>{
 for(const difficulty of [0,1,2]){
  let g=newGame('fasterFinger',2,{goal:50,questionDifficulty:difficulty});const cats=new Set();
  assert.equal(g.deck.length+1,150);
  for(const i of [g.question,...g.deck]){const q=questionBank[i];assert.equal(q.kind,'aha-riddle');assert.equal(fffQuestionDifficulty(q),difficulty);assert.ok(wordCategories.includes(q.category));}
  for(let i=0;i<wordCategories.length;i++){cats.add(questionBank[g.question].category);reveal(g);vote(g,'votePass');g=newGame('fasterFinger',2,g.config,g);}
  assert.equal(cats.size,wordCategories.length);
 }
});

test('curated root/inflection and compact-word matching, without fuzzy spelling',()=>{
 for(const [answer,guesses] of [['High road',['highroad','HIGH-ROAD','High roads']],['Asteroid',['asteroid','ASTEROIDS']],['Nerves',['nerve','NERVES']],['Neuron',['neurons','nerve cell','nerve cells']],['City',['cities']],['Compass',['compasses']],['Foot',['feet']],['Hurdles',['hurdle']]]){
  for(const guess of guesses)assert.ok(fffAcceptedAnswer({answer},guess),answer+' / '+guess);
 }
 for(const [answer,guess] of [['Asteroid','asteriod'],['Neuron','nerve'],['Glasses','glass'],['Compass','compas'],['High road','low road'],['Nerve','neuron'],['Overseas','oversea']])assert.equal(fffAcceptedAnswer({answer},guess),false,answer+' / '+guess);
 assert.ok(fffAcceptedAnswer({answer:'Neuron',aliases:['Nerve']},'nerves'));
});
test('selected genres, separate difficulty bands, persistent scores and nonrepeating ledger across settings changes',()=>{
 const config={genreMask:2|8,questionDifficulty:2,botSkill:0,goal:50};
 let g=newGame('fasterFinger',4,config);const used=[];
 for(let i=0;i<4;i++){
  const q=questionBank[g.question];assert.ok([2,4].includes(q.category));assert.equal(fffQuestionDifficulty(q),2);
  used.push(g.question);reveal(g);buzz(g);submit(g,answer(g));
  assert.equal(fffRotationEnded(g),i===3);
  if(i!==3)g=newGame('fasterFinger',4,config,g);
 }
 const points=[...g.points];
 const n=newGame('fasterFinger',4,{genreMask:1|16,questionDifficulty:0,botSkill:2,goal:10},g);
 assert.deepEqual(n.points,points);assert.equal(n.passesLeft,undefined);assert.equal(n.round,5);assert.equal(n.giver,0);
 assert.equal(n.config.goal,50);assert.equal(n.config.botSkill,2);assert.equal(n.config.questionDifficulty,0);
 assert.ok([1,5].includes(questionBank[n.question].category));assert.equal(fffQuestionDifficulty(questionBank[n.question]),0);
 assert.ok(!used.includes(n.question));assert.equal(n.usedQuestions.length,5);assert.equal(gameView(n,0).goal,50);
});
test('custom goal is authoritative, depleted pools pause rather than repeat',()=>{
 let g=newGame('fasterFinger',2,{goal:10,genreMask:8});
 g.points[1]=8;reveal(g);buzz(g,1);submit(g,answer(g));assert.deepEqual(g.matchWinners,[1]);
 assert.equal(newGame('fasterFinger',2,{goal:50},g).config.goal,50);
 g=newGame('fasterFinger',2,{genreMask:8});g.deck=[];reveal(g);vote(g,'votePass');
 assert.equal(g.poolExhausted,true);assert.equal(g.exhausted,false);assert.throws(()=>newGame('fasterFinger',2,g.config,g),/No unused/);
});

test('legacy General migrates to everyday words; explicit trivia selections stay fixed',()=>{
 assert.equal(normalizeQuizSettings({genreMask:31}).genreMask,FFF_DEFAULT_GENRE_MASK);
 assert.equal(normalizeQuizSettings({genreMask:131071,genreSchema:2}).genreMask,FFF_DEFAULT_GENRE_MASK);
 assert.equal(normalizeQuizSettings({genreMask:131071,genreSchema:3}).genreMask,131071);
 assert.equal(normalizeQuizSettings({genreMask:31,genreSchema:2}).genreMask,31);
 assert.equal(normalizeQuizSettings({category:4}).genreMask,8);
 const g=newGame('fasterFinger',2,{genreMask:1<<16,genreSchema:2,questionDifficulty:2});
 assert.equal(questionBank[g.question].category,17);
 assert.equal(gameView(g,0).questionBand,'Hard');
});
test('old game deck migrates without marking newly added questions used',()=>{
 const g=make(2);g.question=0;g.deck=[];delete g.usedQuestions;delete g.bankSize;delete g.difficultyRevision;
 g.config={genreMask:31,questionDifficulty:1,goal:20};reveal(g);vote(g,'votePass');
 const n=newGame('fasterFinger',2,{genreMask:FFF_DEFAULT_GENRE_MASK,questionDifficulty:1,goal:20},g);
 assert.equal(n.bankSize,3450);assert.equal(n.usedQuestions.length,1001);
 assert.ok(n.question>=3000);assert.deepEqual(n.points,g.points);
});
test('word difficulty and clue challenge both determine the overall tier',()=>{
 for(const [word,clue,overall] of [[0,0,0],[0,1,0],[0,2,1],[1,1,1],[2,0,1],[2,1,2],[2,2,2]]){
  assert.equal(fffQuestionDifficulty({answer:'Test',wordDifficulty:word,clueDifficulty:clue}),overall);
 }
 assert.ok(fffAcceptedAnswer({answer:'C V Raman',inflect:false},'C.V. Raman'));
 assert.ok(!fffAcceptedAnswer({answer:'Paris',inflect:false},'Pari'));
});

test('selected difficulty is strict and never falls back to another band',()=>{
 const g=newGame('fasterFinger',2,{genreMask:1<<16,genreSchema:2,questionDifficulty:2,goal:50});
 assert.ok(g.deck.length>10);
 for(const i of [g.question,...g.deck]){assert.equal(questionBank[i].category,17);assert.equal(fffQuestionDifficulty(questionBank[i]),2);}
});

test('specialist trivia is opt-in, old answers remain stable, and revised variants do not repeat',()=>{
 const old=questionBank.findIndex(q=>q.answer==='Deadline'&&q.kind!=='aha-riddle');
 const replacement=questionBank.findIndex(q=>q.answer==='Deadline'&&q.kind==='aha-riddle');
 assert.ok(old>=0&&replacement>=3000);
 const g=newGame('fasterFinger',2,{questionDifficulty:2});
 g.question=old;g.usedQuestions=[old];g.bankSize=3000;g.difficultyRevision=2;g.config={genreMask:131071,genreSchema:2,goal:20,questionDifficulty:2};
 reveal(g);vote(g,'votePass');
 const n=newGame('fasterFinger',2,g.config,g);
 assert.equal(n.config.genreMask,FFF_DEFAULT_GENRE_MASK);assert.ok([n.question,...n.deck].every(i=>i>=3000&&i!==replacement));
 const trivia=newGame('fasterFinger',2,{genreMask:1<<10,questionDifficulty:1});
 assert.ok([trivia.question,...trivia.deck].every(i=>questionBank[i].category===11&&questionBank[i].kind!=='aha-riddle'));
 assert.ok(fffAcceptedAnswer(questionBank.find(q=>q.kind==='aha-riddle'&&q.answer==='Torch'),'flashlight'));
 assert.ok(fffAcceptedAnswer(questionBank.find(q=>q.kind==='aha-riddle'&&q.answer==='Lift'),'elevator'));
 assert.ok(!fffAcceptedAnswer(questionBank.find(q=>q.kind==='aha-riddle'&&q.answer==='Nerve'),'neuron'));
});
