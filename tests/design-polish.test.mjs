import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {catalog} from '../games.mjs';
const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const empty={turn:false,buzz:false,points:[],winnings:[],clues:[]};
function harness(){
 const calls=[],preference={matches:false},storage={},document={hidden:false};
 const face=name=>({animate:(_frames,options)=>calls.push([name,options.duration])});
 const slots=[0,1].map(i=>({dataset:{quizCard:'q1:'+i},querySelector:()=>face('clue'+i)}));
 const stage={querySelector:s=>s==='.quiz-clock'?face('buzz'):s.includes('quiz-number')?face('score'):s.includes('poker-winnings')?face('payout'):face('turn'),
  querySelectorAll:s=>s==='[data-quiz-card]'?slots:[]};
 const ctx=vm.createContext({window:{matchMedia:()=>preference},document,localStorage:storage,app:{querySelector:()=>stage}});
 vm.runInContext(read('table-motion.js'),ctx);
 const run=(method,previous,current)=>{
  Object.assign(ctx,{previous,current});
  return vm.runInContext(method+'(previous,current)',ctx);
 };
 return {plan:(a,b)=>JSON.parse(JSON.stringify(run('tablePresentationChanges',a,b))),
  animate:(a,b)=>run('animateTablePresentation',a,b),calls,preference,storage,document,stage};
}
const quiz={key:'fasterFinger',roundId:'q1',phase:'hint',clues:[],points:[0,0]};
const deal={key:'badaam',tableDeal:{id:'deal1'},phase:'play',turn:0,points:[0,0]};

test('presentation changes are silent on initial join, routine polls, game and deal/round transitions',()=>{
 const {plan}=harness();
 for(const [a,b] of [[null,quiz],[quiz,null],[quiz,{...quiz,phaseAt:500,deadline:200}],
  [quiz,{...quiz,roundId:'q2',clues:['new'],points:[2,0]}],[quiz,deal],
  [deal,{...deal,tableDeal:{id:'deal2'},turn:1,points:[10,0]}],[deal,{...deal,moves:7}],
  [{key:'badaam',turn:0},{key:'badaam',turn:1}]])assert.deepEqual(plan(a,b),empty);
});

test('presentation detects newly released clues, buzzer, turn changes and actual score changes once',()=>{
 const {plan}=harness();
 const first={...quiz,phase:'guess',clues:['first']},second={...first,clues:['first','second']};
 assert.deepEqual(plan(quiz,first),{...empty,clues:[0]});
 assert.deepEqual(plan(first,second),{...empty,clues:[1]});
 assert.deepEqual(plan(second,{...second,votes:{hint:1}}),empty);
 const buzz={...second,phase:'answer'};
 assert.deepEqual(plan(second,buzz),{...empty,buzz:true});
 assert.deepEqual(plan(buzz,{...buzz,deadline:1000}),empty);
 assert.deepEqual(plan(buzz,{...buzz,phase:'result',points:[2,-1]}),{...empty,points:[0,1]});
 assert.deepEqual(plan(deal,{...deal,turn:1}),{...empty,turn:true});
 assert.deepEqual(plan(deal,{...deal,turn:1,paused:true}),empty);
 assert.deepEqual(plan(deal,{...deal,turn:1,phase:'result',points:[1,0]}),{...empty,points:[0]});
});

test('poker presentation pulses winnings, not bets, refunds or repeated result snapshots',()=>{
 const {plan}=harness();
 const poker={...deal,key:'poker',points:[100,100]},bet={...poker,points:[95,100]};
 assert.deepEqual(plan(poker,bet),empty);
 const result={...bet,phase:'result',points:[110,90],wonPots:[20,0],refunds:[0,5]};
 assert.deepEqual(plan(bet,result),{...empty,winnings:[0]});
 assert.deepEqual(plan(result,{...result,showdown:true}),empty);
 assert.deepEqual(plan(bet,{...result,wonPots:[0,0]}),empty);
});

test('presentation motion honours reduced motion, table preference, background visibility and old animation APIs',()=>{
 const {animate,calls,preference,storage,document,stage}=harness();
 const first={...quiz,phase:'guess',clues:['first']};
 animate(quiz,first);
 assert.deepEqual(calls,[['clue0',210]]);
 animate(first,{...first,phaseAt:99});
 assert.equal(calls.length,1);
 preference.matches=true;animate(quiz,first);preference.matches=false;
 storage.patteMotion='off';animate(quiz,first);storage.patteMotion='on';
 document.hidden=true;animate(quiz,first);document.hidden=false;
 assert.equal(calls.length,1);
 stage.querySelector=()=>({animate(){throw Error('unsupported');}});
 assert.doesNotThrow(()=>animate(deal,{...deal,turn:1}));
 stage.querySelector=()=>({});
 assert.doesNotThrow(()=>animate(deal,{...deal,turn:1}));
});

test('design stylesheet is dependency-free, includes every catalogue game and follows base styles',()=>{
 const css=read('design-polish.css'),html=read('site.html');
 for(const name of Object.keys(catalog))assert.ok(css.includes('data-game="'+name+'"'),name);
 assert.doesNotMatch(css,/@import\b|url\s*\(|animation:[^;]*\binfinite\b/);
 assert.match(css,/prefers-reduced-motion: no-preference/);
 assert.match(css,/table-motion-off/);
 assert.match(css,/pointer: coarse/);
 assert.ok(html.indexOf('/design-polish.css')>html.indexOf('/style.css'));
});
