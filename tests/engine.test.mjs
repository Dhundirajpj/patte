import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalog,defaults,newGame,move,botMove,gameView,tick} from '../games.mjs';

test('Match targets reflect the scoring rules and custom settings for every game',()=>{
  const cases=[
    ['poker',{chips:700},'Win all {0} chips',1400],
    ['poker',{hands:7},'Most chips after {0} hands',7],
    ['sixSafe',{goal:200},'{0} points to win',200],
    ['saat',{goal:12},'{0} points to win',12],
    ['pach',{goal:13},'{0} points to win',13],
    ['badaam',{goal:130},'{0} lost lives limit · lowest wins',130],
    ['rummy',{hands:4},'Lowest total after {0} hands',4],
    ['mendhi',{goal:20},'Lead with {0}+ team points',20],
    ['bluff',{goal:3},'{0} hand wins needed',3],
    ['bhikar',{goal:5},'{0} hand wins needed',5],
    ['zhabbu',{},'Highest total after {0} rounds',5],
    ['gulam',{hands:6},'Lowest total after {0} hands',6],
    ['ladis',{goal:4},'{0} clearances to win',4]
  ];
  for(const [key,settings,label,value] of cases){
    const game=newGame(key,catalog[key].sizes[0],{...defaults(key),...settings});
    assert.deepEqual(gameView(game,0).target,{label,value},key);
  }
});
import {bestHand,newPoker,pokerMove,pokerOptions,pokerShow,pokerView,pokerTick,pausePoker} from '../poker.mjs';
import {settlePokerSession} from '../poker-session.mjs';
import {roundScore,specials} from '../six-safe.mjs';
const sum=a=>a.reduce((s,v)=>s+v,0);
test('Poker ranks Ace high only, with kickers, board ties and all categories',()=>{
 const hands=[['2♠','5♥','7♦','9♣','11♠'],['2♠','2♥','7♦','9♣','11♠'],['2♠','2♥','7♦','7♣','11♠'],['2♠','2♥','2♦','9♣','11♠'],['2♠','3♥','4♦','5♣','6♠'],['2♠','5♠','7♠','9♠','11♠'],['2♠','2♥','2♦','9♣','9♠'],['2♠','2♥','2♦','2♣','11♠'],['1♠','10♠','11♠','12♠','13♠']];
 const scores=hands.map(bestHand);for(let i=1;i<scores.length;i++)assert.ok(scores[i]>scores[i-1]);
 assert.ok(bestHand(['10♠','11♥','12♦','13♣','1♠'])>scores[4]);
 assert.ok(bestHand(['1♠','2♥','3♦','4♣','5♠'])<scores[1]);
 assert.ok(bestHand(['1♠','2♠','3♠','4♠','5♠'])<scores[6]);
 assert.equal(bestHand(['10♠','11♠','12♠','13♠','1♠','2♦','3♦']),bestHand(['10♠','11♠','12♠','13♠','1♠','4♦','5♦']));
});
function pokerState(stacks=[100,200,300]){
 const g=newPoker(stacks.length,defaults('poker'),null,a=>a);
 Object.assign(g,{stacks:[...stacks],initial:[...stacks],points:[...stacks],dealer:stacks.length-1,bets:stacks.map(()=>0),contributed:stacks.map(()=>0),currentBet:0,lastRaise:10,acted:stacks.map(()=>false),actedAt:stacks.map(()=>null),folded:stacks.map(()=>false),turn:0,street:3,board:['2♠','3♥','4♦','8♣','9♠'],hands:[['1♠','1♥'],['13♠','13♥'],['12♠','12♥'],['11♠','11♥']].slice(0,stacks.length)});return g;
}
test('All-in side pots and unmatched chips conserve chips',()=>{
 const g=pokerState();pokerMove(g,0,'bet',100);pokerMove(g,1,'bet',200);pokerMove(g,2,'call');
 assert.equal(g.phase,'result');assert.deepEqual(g.stacks,[300,200,100]);assert.equal(sum(g.stacks),600);
});
test('Short all-in does not reopen a previous bettor',()=>{
 const g=pokerState([500,150,500]);pokerMove(g,0,'bet',100);pokerMove(g,1,'bet',150);pokerMove(g,2,'call');assert.equal(g.turn,0);assert.equal(pokerOptions(g,0).bet,null);assert.equal(pokerOptions(g,0).call,50);
 const before=JSON.stringify(g);assert.throws(()=>pokerMove(g,0,'bet',250));assert.equal(JSON.stringify(g),before);
});
test('Cumulative short all-ins reopen a full raise',()=>{
 const g=pokerState([500,150,200,500]);pokerMove(g,0,'bet',100);pokerMove(g,1,'bet',150);pokerMove(g,2,'bet',200);pokerMove(g,3,'call');assert.equal(g.turn,0);assert.ok(pokerOptions(g,0).bet);
});
test('Heads-up button posts small blind and acts first preflop, last postflop',()=>{
 const g=newPoker(2,defaults('poker'),null,a=>a);assert.equal(g.smallSeat,g.dealer);assert.equal(g.turn,g.dealer);pokerMove(g,g.turn,'call');pokerMove(g,g.turn,'check');assert.equal(g.street,1);assert.equal(g.turn,g.bigSeat);
});
test('Poker hides opponents and deck, even after uncontested win',()=>{
 const g=pokerState();pokerMove(g,0,'fold');pokerMove(g,1,'fold');const v=gameView(g,2);assert.equal(v.stock,undefined);assert.equal(v.hands,undefined);assert.deepEqual(v.revealed,[[],[],[]]);
});

test('Poker session counts valid opportunities, blind-only folds and postflop aggression',()=>{
 const g=newPoker(4,defaults('poker'),null,a=>a);
 const {dealer:button,smallSeat:sb,bigSeat:bb}=g;
 const opener=g.turn;
 pokerMove(g,opener,'bet',30);
 pokerMove(g,button,'call');
 pokerMove(g,sb,'fold');
 pokerMove(g,bb,'bet',80);
 pokerMove(g,opener,'call');
 pokerMove(g,button,'fold');
 assert.equal(g.turn,bb);
 pokerMove(g,bb,'bet',50);
 pokerMove(g,opener,'call');
 pokerMove(g,bb,'bet',100);
 pokerMove(g,opener,'fold');
 const report={hands:0,showdowns:0,players:{}};
 const members=g.hands.map((_,seat)=>({key:seat,name:'Seat '+seat,bot:false}));
 assert.equal(pokerView(g,button).sessionActions,undefined);
 settlePokerSession(report,g,members);
 assert.equal(report.hands,1);
 assert.equal(report.showdowns,0);
 assert.equal(g.sessionActions,undefined);
 const {players}=report;
 assert.deepEqual(players[sb].counts,{hands:1});
 assert.deepEqual(players[sb].rates.foldSB,[1,1]);
 assert.deepEqual(players[button].rates.coldCall,[1,1]);
 assert.deepEqual(players[button].rates.fold3,[1,1]);
 assert.deepEqual(players[bb].rates.squeeze,[1,1]);
 assert.deepEqual(players[bb].rates.threeBet,[1,1]);
 assert.deepEqual(players[bb].rates.cbet1,[1,1]);
 assert.deepEqual(players[bb].rates.cbet2,[1,1]);
 assert.deepEqual(players[opener].rates.foldCbet1,[0,1]);
 assert.deepEqual(players[opener].rates.foldCbet2,[1,1]);
 assert.equal(players[opener].counts.flop,1);
 assert.equal(players[opener].counts.turn,1);
 assert.equal(players[opener].counts.river,undefined);
 assert.equal(players[opener].positions.CO.hands,1);
 assert.equal(players[bb].counts.wonFlop,1);
 assert.equal(players[bb].net,165);
 assert.equal(players[bb].bb,16.5);
 assert.equal(sum(Object.values(players).map(player=>player.net)),0);
 const legacy={hands:0,showdowns:0,players:{}};
 settlePokerSession(legacy,g,members);
 assert.equal(legacy.legacy,true);
 assert.equal(legacy.hands,0);
});

test('Poker session records all-in showdowns and assigns folded losses to non-showdown',()=>{
 const g=newPoker(3,defaults('poker'),null,a=>a);
 const button=g.dealer,sb=g.smallSeat,bb=g.bigSeat;
 pokerMove(g,button,'fold');
 pokerMove(g,sb,'bet',1000);
 pokerMove(g,bb,'call');
 const report={hands:0,showdowns:0,players:{}};
 settlePokerSession(report,g,g.hands.map((_,seat)=>({key:seat,name:'Seat '+seat,bot:false})));
 assert.equal(report.showdowns,1);
 for(const seat of [sb,bb]){
  const row=report.players[seat];
  assert.equal(row.counts.allIn,1);
  assert.equal(row.counts.flop,1);
  assert.equal(row.counts.river,1);
  assert.equal(row.counts.showdown,1);
  assert.equal(row.showdownNet,row.net);
  assert.equal(row.rates.cbet1,undefined);
 }
 assert.equal(report.players[button].counts.showdown,undefined);
 assert.equal(report.players[button].showdownNet,0);
 assert.equal(sum(Object.values(report.players).map(player=>player.net)),0);
});
test('Odd chip goes first clockwise from the button',()=>{
 const g=pokerState([10,10,10]);g.board=['10♠','11♠','12♠','13♠','1♠'];g.contributed=[1,1,1];g.stacks=[9,9,9];g.bets=[1,1,1];g.currentBet=1;g.dealer=0;pokerMove(g,0,'fold');pokerMove(g,1,'check');pokerMove(g,2,'check');assert.deepEqual(g.stacks,[9,11,10]);
});
test('Poker timer safely checks or folds',()=>{const g=pokerState();assert.equal(tick(g,Infinity),true);assert.equal(g.actions[0],'Check');pokerMove(g,1,'bet',20);tick(g,Infinity);assert.equal(g.actions[2],'Fold');});
test('Every game and table size completes with bots; poker chips and number cards conserved',()=>{
 for(const [key,def]of Object.entries(catalog))if(!def.timedBots)for(const n of def.sizes){
  let g=newGame(key,n,{...defaults(key),...(key==='zhabbu'?{multi:n%2===0}:{})});let steps=0;
  for(let round=0;round<(key==='sixSafe'||key==='poker'?12:1);round++){
   while(g.phase!=='result'&&steps++<25000){
    if(g.phase==='challenge'){tick(g,Infinity);continue;}
    const action=botMove(g,g.turn);assert.ok(action,`${key}/${n} missing bot ${g.phase}`);move(g,g.turn,...action);
    if(key==='poker'&&g.phase!=='result')assert.equal(sum(g.stacks)+sum(g.contributed),n*g.config.chips);
   }
   assert.equal(g.phase,'result',`${key}/${n} stalled`);
   if(key==='poker')assert.equal(sum(g.stacks),n*g.config.chips);
   if(key==='sixSafe')assert.ok([54,55].includes(g.stock.filter(Number.isInteger).length+g.lines.flat().length),`deck ${n}/${round}`);
   g=newGame(key,n,g.config,g);
  }
 }
});
test('Folded contributions still fund pots; unmatched excess is returned',()=>{
 const g=pokerState([100,200,500]);g.contributed=[100,200,500];g.stacks=[0,0,0];g.bets=[100,200,500];g.currentBet=500;g.acted=[true,true,true];g.folded=[false,false,false];g.turn=2;
 // Reproduce a completed three-way all-in through a final legal call.
 g.stacks[2]=1;g.contributed[2]=499;g.bets[2]=499;
 pokerMove(g,2,'call');assert.deepEqual(g.stacks,[300,200,300]);assert.equal(g.pots.at(-1).refund,true);
});

test('Six & Safe keeps live scores separate until six ends the round and awards +6 after modifiers', () => {
  const g = newGame('sixSafe', 3, defaults('sixSafe'));
  Object.assign(g, {turn:0, points:[20,5,7], lines:[[1,2,3,4,5],[3],[8,8]],
    stock:[9,6], states:['active','stayed','bust'], powers:[-1,0,0]});
  assert.equal(roundScore([5,3,4]),20);
  assert.deepEqual(gameView(g,1).live,[15,3,0]);
  move(g,0,'hit');
  assert.equal(g.states[0],'safe');
  assert.equal(g.phase,'result');
  assert.deepEqual(g.stock,[9]);
  assert.deepEqual(g.points,[46,8,7]);
  assert.equal(g.history[0].six,0);
  assert.deepEqual(gameView(g,1).live,[0,0,0]);
});

test('Check/Fold is private, cancellable, and checks or folds once the queued seat acts',()=>{
 const g=pokerState([100,100,100]);
 pokerMove(g,1,'checkFold',true);
 assert.equal(gameView(g,1).checkFold,true);
 assert.equal(gameView(g,0).checkFold,false);
 pokerMove(g,1,'checkFold',false);
 pokerMove(g,0,'check');
 assert.equal(g.turn,1);
 assert.throws(()=>pokerMove(g,1,'checkFold',true));
 pokerMove(g,2,'checkFold',true);
 pokerMove(g,1,'bet',10);
 assert.equal(g.actions[2],'Fold');
 assert.equal(g.turn,0);
 assert.equal(g.checkFold[2],false);
 const other=pokerState([100,100,100]);
 pokerMove(other,1,'checkFold',true);
 pokerMove(other,0,'check');
 assert.equal(other.actions[1],'Check');
 assert.equal(other.turn,2);
});

test('A short blind forces only the actual call when one player can still act',()=>{
 const config=defaults('poker');
 const previous={matchWinners:[],n:2,dealer:1,stacks:[20,7],history:[]};
 const g=newPoker(2,config,previous,a=>a);
 assert.equal(g.turn,0);
 assert.equal(pokerOptions(g,0).call,2);
 assert.equal(pokerOptions(g,0).bet,null);
 pokerMove(g,0,'call');
 assert.equal(g.phase,'result');
 assert.equal(sum(g.stacks),27);
});

test('Folded dead money does not split a tied main pot into separate odd chips',()=>{
 const g=pokerState([10,10,10,10]);
 g.board=['10♠','11♠','12♠','13♠','1♠'];
 g.contributed=[1,3,3,2];
 g.stacks=[9,7,7,8];
 g.bets=[0,0,0,0];
 g.folded=[true,false,false,true];
 g.turn=1;
 pokerMove(g,1,'check');
 pokerMove(g,2,'check');
 assert.deepEqual(g.pots,[{amount:9,winners:[1,2],refund:false}]);
 assert.deepEqual(g.stacks,[9,12,11,8]);
});

test('Six & Safe deals the weighted number deck and one of each special',()=>{
 const g=newGame('sixSafe',8,defaults('sixSafe'));
 const full=[...g.stock,...g.lines.flat()];
 assert.equal(full.length,62);
 for(let number=1;number<=10;number++)assert.equal(full.filter(card=>card===number).length,number);
 assert.deepEqual(full.filter(card=>typeof card==='string').sort(),[...specials].sort());
});

test('Six & Safe applies modifiers after bonuses and locks a frozen score',()=>{
 const g=newGame('sixSafe',3,defaults('sixSafe'));
 Object.assign(g,{turn:0,lines:[[3,4,5],[8,9],[10]],stock:[6,'Freeze','Half','2×']});
 move(g,0,'hit');move(g,0,'special',{seat:0});
 assert.equal(gameView(g,0).live[0],40);
 move(g,1,'hit');move(g,1,'special',{seat:0});
 assert.equal(gameView(g,0).live[0],20);
 move(g,2,'hit');move(g,2,'special',{seat:1});
 assert.equal(g.states[1],'frozen');
 assert.equal(roundScore([5],-1),2);
 assert.equal(g.turn,0);
});

test('Six & Safe resolves forced specials and stops after a bust or six unique numbers',()=>{
 const g=newGame('sixSafe',3,defaults('sixSafe'));
 Object.assign(g,{turn:0,lines:[[1],[2,3,4,5,6],[8]],stock:[1,7,'Freeze','Flip 3']});
 move(g,0,'hit');move(g,0,'special',{seat:1});
 assert.equal(g.turn,1);
 assert.equal(g.pending.special,'Freeze');
 move(g,1,'special',{seat:2});
 assert.equal(g.stock.length,1);
 assert.equal(g.states[1],'safe');
 assert.equal(g.states[2],'frozen');
 assert.equal(g.phase,'result');
 assert.equal(g.history[0].six,1);
 const busted=newGame('sixSafe',2,defaults('sixSafe'));
 Object.assign(busted,{turn:0,lines:[[1],[5]],stock:[8,9,5,'Flip 3']});
 move(busted,0,'hit');move(busted,0,'special',{seat:1});
 assert.equal(busted.states[1],'bust');
 assert.deepEqual(busted.stock,[8,9]);
});

test('Six & Safe rejects duplicate or frozen transfers and reopens passed seats on a hit',()=>{
 const g=newGame('sixSafe',3,defaults('sixSafe'));
 Object.assign(g,{turn:0,lines:[[1,7],[2,3,4,5],[1,8]],stock:[9,'Steal','Help'],states:['active','active','active']});
 move(g,0,'hit');
 assert.throws(()=>move(g,0,'special',{seat:2,card:1}));
 move(g,0,'special',{seat:1,card:1});
 assert.deepEqual(g.lines[0],[7]);
 assert.equal(g.states[1],'active');
 move(g,1,'stay');
 move(g,2,'hit');
 assert.equal(g.states[1],'active');
 assert.throws(()=>move(g,2,'special',{seat:1,card:1}));
 move(g,2,'special',{seat:0,card:7});
 assert.deepEqual(g.lines[0],[]);
 assert.deepEqual(g.lines[2],[1,8,7]);
});


test('Stay skips one turn, and a subsequent hit allows the player to act again',()=>{
  const g=newGame('sixSafe',3,defaults('sixSafe'));
  Object.assign(g,{turn:0,lines:[[2],[4],[8]],stock:[10,6,3,5,'Flip 3'],
    states:['active','stayed','frozen']});
  assert.deepEqual(g.points,[0,0,0]);
  move(g,0,'hit');
  assert.deepEqual(gameView(g,0).options.targets,[{seat:0},{seat:1}]);
  move(g,0,'special',{seat:1});
  assert.deepEqual(g.lines[1],[4,5,3,6]);
  assert.equal(g.states[1],'active');
  assert.equal(g.turn,1);
  assert.equal(gameView(g,1).options.hit,true);
  assert.deepEqual(g.points,[0,0,0]);
  move(g,1,'stay');
  assert.equal(g.phase,'play');
  move(g,0,'stay');
  assert.deepEqual(g.points,[2,30,8]);
  assert.deepEqual(g.handWinners,[]);
  assert.deepEqual(g.history[0].delta,[2,30,8]);
});

test('Second Life protects one duplicate in a forced sequence and cannot be given to frozen players',()=>{
  const g=newGame('sixSafe',3,defaults('sixSafe'));
  Object.assign(g,{turn:0,lines:[[2],[9],[8]],stock:[5,9,7,9,'Flip 3','Second Life'],
    states:['active','stayed','frozen']});
  move(g,0,'hit');
  assert.deepEqual(gameView(g,0).options.targets,[{seat:0},{seat:1}]);
  move(g,0,'special',{seat:1});
  move(g,1,'stay');
  move(g,0,'hit');
  move(g,0,'special',{seat:1});
  assert.equal(g.states[1],'bust');
  assert.equal(g.lives[1],false);
  assert.deepEqual(g.lines[1],[9,7,9]);
  assert.deepEqual(g.stock,[5]);
  assert.deepEqual(g.lastSaved,{seat:1,card:9,until:g.lastSaved.until});
});

test('Contested main and side pot winners reveal both cards, not losers or refund-only seats',()=>{
  const g=pokerState([100,200,300]);
  assert.throws(()=>pokerShow(g,0,'both'));
  pokerMove(g,0,'bet',100);pokerMove(g,1,'bet',200);pokerMove(g,2,'call');
  assert.equal(g.phase,'result');
  const publicView=pokerView(g,2);
  assert.deepEqual(publicView.revealed,[g.hands[0],g.hands[1],[]]);
  assert.deepEqual(publicView.wonPots,[300,200,0]);
  assert.deepEqual(publicView.refunds,[0,0,0]);
  assert.deepEqual(publicView.winningRanks,['One pair','One pair',null]);
  const refund=pokerState([300,100,200]);
  refund.hands=[['11♠','11♥'],['1♠','1♥'],['13♠','13♥']];
  pokerMove(refund,0,'bet',300);pokerMove(refund,1,'call');pokerMove(refund,2,'call');
  assert.deepEqual(pokerView(refund,0).revealed,[[],refund.hands[1],refund.hands[2]]);
  assert.deepEqual(pokerView(refund,0).wonPots,[0,300,200]);
  assert.deepEqual(pokerView(refund,0).refunds,[100,0,0]);
  assert.throws(()=>pokerShow(g,0,'both'));
  assert.throws(()=>pokerShow(g,2,'both'));
  assert.equal(publicView.ranks,undefined);
  const next=newGame('poker',3,defaults('poker'),g);
  assert.deepEqual(gameView(next,0).lastBoard,g.board);
  assert.deepEqual(gameView(next,0).revealed,[[],[],[]]);
});
test('A fold winner alone may show one original card slot, both, or keep them private',()=>{
  for(const choice of [0,1,'both','muck']){
    // Build an uncontested pot from opening contributions (no showdown).
    const h=pokerState([100,100,100]);
    h.contributed=[5,5,10];h.stacks=[95,95,90];
    pokerMove(h,0,'bet',10);pokerMove(h,1,'fold');pokerMove(h,2,'fold');
    assert.equal(h.showdown,false);
    assert.deepEqual(pokerView(h,2).revealed,[[],[],[]]);
    assert.equal(pokerView(h,0).canShow,true);
    assert.throws(()=>pokerShow(h,1,'both'));
    pokerShow(h,0,choice);
    const wanted=choice==='muck'?[]:choice==='both'?h.hands[0]:h.hands[0].map((c,i)=>i===choice?c:null);
    assert.deepEqual(pokerView(h,2).revealed,[wanted,[],[]]);
    assert.throws(()=>pokerShow(h,0,'both'));
  }
});
test('Call Any is private, cancellable, mutually exclusive, and calls or checks on the next turn',()=>{
  const g=pokerState([100,15,100]);
  pokerMove(g,1,'checkFold',true);pokerMove(g,1,'callAny',true);
  assert.equal(pokerView(g,1).checkFold,false);
  assert.equal(pokerView(g,1).callAny,true);assert.equal(pokerView(g,0).callAny,false);
  pokerMove(g,1,'callAny',false);assert.equal(pokerView(g,1).callAny,false);
  pokerMove(g,1,'callAny',true);pokerMove(g,0,'bet',20);
  assert.equal(g.actions[1],'All-in');assert.equal(g.stacks[1],0);assert.equal(g.callAny[1],false);
  const check=pokerState();pokerMove(check,1,'callAny',true);pokerMove(check,0,'check');
  assert.equal(check.actions[1],'Check');assert.equal(check.turn,2);
});
test('Pausing poker freezes its authoritative deadline and prohibits actions, then resumes exactly',()=>{
  const g=pokerState();g.deadline=26000;
  pokerMove(g,1,'callAny',true);
  pausePoker(g,true,1000);assert.equal(g.deadline,null);assert.equal(pokerView(g,0).remainingMs,25000);
  assert.deepEqual(pokerOptions(g,0),{});assert.equal(pokerTick(g,181000),false);
  assert.throws(()=>pokerMove(g,0,'check'));assert.throws(()=>pokerMove(g,1,'callAny',false));
  assert.equal(pausePoker(g,true,181000),false);
  pausePoker(g,false,181000);assert.equal(g.deadline,206000);
  assert.equal(pokerTick(g,205999),false);
  pokerMove(g,0,'check');assert.equal(g.actions[1],'Check');
});

test('The private rummy grouping checklist uses the declaration classifier',async()=>{
  const {classifyRummyGroup}=await import('../rummy-group.mjs');
  const {analyseRummy}=await import('../rummy.mjs');
  const cut='9♦:1';
  const groups=[['3♠:1','4♠:1','5♠:1'],['7♥:1','8♥:1','9♦:2'],['1♣:1','1♥:1','1♦:1'],['10♦:1','11♦:1','12♦:1','13♦:1']];
  assert.deepEqual(groups.map(group=>classifyRummyGroup(group,cut)),[2,1,0,2]);
  assert.equal(classifyRummyGroup(['2♥:1','3♣:1','13♦:1'],cut),-1);
  assert.ok(analyseRummy(groups.flat(),cut).winning);
});


test('A passed player keeps their score when Halwa hits six after taking another turn',()=>{
  const g=newGame('sixSafe',4,defaults('sixSafe'));
  Object.assign(g,{turn:0,lines:[[8,3,10],[4,9,9],[8,8],[3,4,5,6]],stock:[7,2],
    states:['active','bust','bust','active'],powers:[-1,0,0,0]});
  move(g,0,'stay');
  assert.equal(g.phase,'play');
  move(g,3,'hit');
  assert.equal(g.turn,0);
  assert.equal(gameView(g,0).options.hit,true);
  assert.deepEqual(g.points,[0,0,0,0]);
  move(g,0,'stay');
  move(g,3,'hit');
  assert.equal(g.phase,'result');
  assert.deepEqual(g.history[0].delta,[10,0,0,53]);
});

test('Badaam Saat auto-passes only a blocked player after three seconds',()=>{
  const game=newGame('badaam',3,defaults('badaam'));
  Object.assign(game,{layout:['7♥'],turn:0,hands:[['8♥','5♦'],['4♣'],['9♥','7♠']]});
  move(game,0,'play','8♥',1000);
  assert.equal(gameView(game,1).passAt,4000);
  assert.deepEqual(gameView(game,1).options,{pass:true});
  assert.equal(tick(game,3999),false);
  assert.equal(game.turn,1);
  assert.equal(tick(game,4000),true);
  assert.equal(game.turn,2);
  assert.deepEqual(game.recentPlays.at(-1),{seat:1,card:null});
  assert.equal(tick(game,8000),false);
  assert.equal(game.turn,2);
  game.turn=1;
  assert.equal(tick(game,9000),false);
  move(game,1,'pass',undefined,9200);
  assert.equal(game.turn,2);
  assert.equal(tick(game,12500),false);
});

test('Badaam Saat plays the only legal card after three seconds, while multiple options stay manual',()=>{
  const opening=newGame('badaam',3,defaults('badaam'));
  assert.ok(gameView(opening,opening.turn).playAt>Date.now());
  assert.equal(gameView(opening,(opening.turn+1)%3).playAt,undefined);
  const game=newGame('badaam',3,defaults('badaam'));
  Object.assign(game,{layout:['7♥'],turn:0,hands:[['8♥','5♦'],['9♥','4♣'],['10♥','7♠']]});
  move(game,0,'play','8♥',1000);
  const turn=gameView(game,1);
  assert.equal(turn.playAt,4000);
  assert.equal(tick(game,3999),false);
  assert.equal(tick(game,4000,false),false,'Real bots keep their usual move timing');
  assert.equal(tick(game,4000),true);
  assert.deepEqual(game.recentPlays.at(-1),{seat:1,card:'9♥'});
  assert.notEqual(gameView(game,2).turnId,turn.turnId);
  assert.equal(gameView(game,2).playAt,undefined);
  assert.equal(tick(game,8000),false);
  assert.equal(game.turn,2);
});
