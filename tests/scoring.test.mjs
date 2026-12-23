import { test } from 'node:test';
import assert from 'node:assert/strict';
import { botMove, defaults, gameView, move, newGame, options, tick } from '../games.mjs';
import { rankedBotMove } from '../ranked-bots.mjs';

function endTrick(key, hands, won, fields = {}) {
  const game = newGame(key, hands.length, defaults(key));
  Object.assign(game, { hands, won, phase: 'play', turn: 0, trump: '♠' }, fields);
  return game;
}

test('Saat-Aath ranks King above seven by default, preserves both played cards and delays points until hand end', () => {
  const g = endTrick('saat', [['13♠','8♦'], ['7♠','9♦']], [0,0], { quotas:[8,7] });
  g.piles[0] = [['11♣','12♣']];
  move(g,0,'play','13♠');
  move(g,1,'play','7♠');
  assert.deepEqual(g.won,[1,0]);
  assert.deepEqual(g.points,[0,0]);
  assert.deepEqual(gameView(g,0).lastTrick,{
    plays:[{seat:0,card:'13♠'},{seat:1,card:'7♠'}],winner:0,reason:'Highest Hukum played',pickedUp:false
  });
  move(g,0,'play','11♣');
  assert.equal(gameView(g,1).covered[0][0].card,null);
  assert.deepEqual(gameView(g,0).lastTrick.plays.map(play=>play.card),['13♠','7♠']);
  move(g,1,'play','9♦');
  assert.equal(gameView(g,1).covered[0][0].card,'12♣');
});
test('Saat-Aath optional permanent sevens beat ordinary trump, with hearts above spades', () => {
  for (const [lead,reply] of [['13♠','7♠'],['7♠','7♥']]) {
    const g=endTrick('saat',[[lead],[reply]],[0,0]);
    g.config.topSeven=true;
    move(g,0,'play',lead);
    move(g,1,'play',reply);
    assert.deepEqual(g.won,[0,1]);
    assert.equal(g.lastTrick.reason,'Permanent top trump');
  }
});
test('Saat-Aath and Pach-Teen-Do award one match point per surplus trick', () => {
  const saat=endTrick('saat',[['13♠'],['7♠']],[9,5],{quotas:[8,7]});
  move(saat,0,'play','13♠'); move(saat,1,'play','7♠');
  assert.deepEqual(saat.history[0].delta,[2,0]);
  const pach=endTrick('pach',[['13♠'],['7♠'],['8♠']],[5,1,3],{quotas:[5,3,2]});
  move(pach,0,'play','13♠'); move(pach,1,'play','7♠'); move(pach,2,'play','8♠');
  assert.deepEqual(pach.points,[1,0,1]);
  assert.equal(pach.pullBalance,undefined);
  const next=newGame('pach',3,pach.config,pach);
  move(next,next.turn,'hukum','♠');
  assert.equal(next.phase,'play');
});
test('Mendhikot awards one point for three tens and moves Hukum to the winning team', () => {
  const g=endTrick('mendhi',[['13♠'],['7♠'],['10♠'],['8♠']],[1,3,1,2],{tens:[2,1],dealer:0,caller:1,setters:[null,1]});
  for(const [i,card] of ['13♠','7♠','10♠','8♠'].entries()) move(g,i,'play',card);
  assert.deepEqual(g.tens,[3,1]);
  assert.deepEqual(g.points,[1,0]);
  assert.deepEqual(g.handWinners,[0,2]);
  const next=newGame('mendhi',4,g.config,g);
  assert.equal(next.caller,2);
  move(next,2,'hide',next.hands[2][0]);
  assert.equal(next.turn,2);
});
test('Ladis clears debt and advances dealer once the dealing team meets its quota', () => {
  const g=endTrick('ladis',[['13♠'],['7♠'],['10♠'],['8♠']],[1,2,2,2],{dealer:0,stake:4,debts:[4,4]});
  for(const [i,card] of ['13♠','7♠','10♠','8♠'].entries()) move(g,i,'play',card);
  assert.deepEqual(g.points,[1,0]);
  assert.equal(g.nextDealer,1);
});
test('Badaam Saat counts the remaining ranks as penalties', () => {
  const g=newGame('badaam',3,defaults('badaam'));
  Object.assign(g,{hands:[['7♥'],['1♠','13♣'],['9♦']],turn:0});
  move(g,0,'play','7♥');
  assert.deepEqual(g.history[0].delta,[0,14,9]);
  assert.deepEqual(gameView(g,1).history[0].yourRanks,[1,13]);
  assert.ok(!Object.hasOwn(gameView(g,1).history[0],'leftoverRanks'));
  assert.deepEqual(gameView(g,2).history[0].yourRanks,[9]);
});
test('Rummy first and middle drops score twenty and forty', () => {
  const g=newGame('rummy',3,defaults('rummy'));
  Object.assign(g,{turn:0,drawn:[0,1,0]});
  move(g,0,'drop');move(g,1,'drop');
  assert.deepEqual(g.history[0].delta,[20,40,0]);
});
test('Challenge awards the player whose last card claim survives', () => {
  const g=newGame('bluff',3,defaults('bluff'));
  Object.assign(g,{turn:0,hands:[['1♠'],['8♠'],['9♠']]});
  move(g,0,'claim',{rank:1,cards:['1♠']});
  tick(g,Infinity);
  assert.deepEqual(g.points,[1,0,0]);
});
test('Bhikar-Savkar requires one player to pay all three King cards and gives the packet winner one point', () => {
  const g=newGame('bhikar',3,defaults('bhikar'));
  Object.assign(g,{turn:0,hands:[['13♠'],['2♠','3♥','4♦'],['5♣']]});
  move(g,0,'flip');
  assert.equal(g.turn,1);
  move(g,1,'flip');
  assert.equal(g.turn,1);
  move(g,1,'flip');
  assert.equal(g.turn,1);
  move(g,1,'flip');
  assert.equal(g.turn,0);
  assert.deepEqual(g.hands[0],['13♠','2♠','3♥','4♦']);
  const finish = newGame('bhikar',2,defaults('bhikar'));
  Object.assign(finish,{turn:0,hands:[['2♠'],['3♥']]});
  move(finish,0,'flip');
  assert.deepEqual(finish.points,[0,1]);
});
test('Zhabbu gives the whole broken trick to the highest card of the led suit', () => {
  const g=endTrick('zhabbu',[['1♠'],['9♠'],['13♥']],[0,0,0],{trump:null});
  move(g,0,'play','1♠');move(g,1,'play','9♠');move(g,2,'play','13♥');
  assert.deepEqual(g.hands[0],['1♠','9♠','13♥']);
  assert.deepEqual(g.points,[0,2,1]);
  assert.equal(g.lastTrick.pickedUp,true);
});
test('Gulam Chor records the unmatched Jack as a loss', () => {
  const g=newGame('gulam',3,defaults('gulam'));
  Object.assign(g,{turn:0,phase:'play',hands:[['2♥'],['2♦'],['11♠']]});
  move(g,0,'take',0);
  assert.deepEqual(g.points,[0,0,1]);
  assert.equal(g.loser,2);
});


test('Mendhikot uses the approved pack at every size',()=>{
 for(const [size,perSeat] of [[4,8],[6,8],[8,6]]){
  const g=newGame('mendhi',size,defaults('mendhi'));
  const pack=[...g.stock,...g.hands.flat()];
  assert.equal(pack.length,size*perSeat);
  assert.ok(pack.every(card=>size===4?/^(1|[7-9]|1[0-3])[^0-9]$/u.test(card):!card.startsWith('2')));
  const caller=g.caller;
  move(g,caller,'hide',g.hands[caller][0]);
  assert.equal(g.turn,caller);
  assert.deepEqual(g.hands.map((hand,i)=>hand.length+(i===caller?1:0)),Array(size).fill(perSeat));
 }
});

test('Mendhikot keeps Hukum after exact ties and scores Kot and Bavani',()=>{
 const hands=[['13♠'],['7♠'],['9♠'],['8♠']];
 const sweep=endTrick('mendhi',hands.map(hand=>[...hand]),[3,0,4,0],{tens:[4,0],caller:0,setters:[0,null],points:[12,8]});
 for(const [i,[card]] of hands.entries())move(sweep,i,'play',card);
 assert.deepEqual(sweep.points,[17,8]);
 assert.equal(sweep.history.at(-1).award,'bavani');
 assert.deepEqual(gameView(sweep,1).achievements,[{kot:0,bavani:1},{kot:0,bavani:0}]);
 const kot=endTrick('mendhi',hands.map(hand=>[...hand]),[3,1,3,0],{tens:[4,0],caller:0,setters:[0,null]});
 for(const [i,[card]] of hands.entries())move(kot,i,'play',card);
 assert.deepEqual(kot.points,[4,0]);
 assert.equal(kot.history.at(-1).award,'kot');
 const nextKot=newGame('mendhi',4,kot.config,kot);
 assert.deepEqual(gameView(nextKot,0).achievements,[{kot:1,bavani:0},{kot:0,bavani:0}]);
 assert.deepEqual(sweep.matchWinners,[0,2]);
 const tie=endTrick('mendhi',hands.map(hand=>[...hand]),[2,2,1,2],{tens:[2,2],caller:1,setters:[null,1],points:[14,14]});
 for(const [i,[card]] of hands.entries())move(tie,i,'play',card);
 assert.deepEqual(tie.points,[14,14]);
 assert.deepEqual(tie.matchWinners,[]);
 assert.equal(newGame('mendhi',4,tie.config,tie).caller,3);
});

test('Multi Zhabbu keeps a chosen card, passes the rest of that suit, and giver leads',()=>{
 const g=endTrick('zhabbu',[['1♠','9♦'],['9♠','3♦'],['2♥','4♥','6♥','8♥','9♣']],[0,0,0]);
 g.config.multi=true;
 move(g,0,'play','1♠');
 move(g,1,'play','9♠');
 assert.deepEqual(options(g,2),{play:['9♣'],keep:['2♥','4♥','6♥','8♥']});
 assert.throws(()=>move(g,2,'play','6♥'));
 move(g,2,'keep','6♥');
 assert.deepEqual(g.hands[0],['9♦','1♠','9♠','2♥','4♥','8♥']);
 assert.deepEqual(g.hands[2],['6♥','9♣']);
 assert.equal(g.turn,2);
});

test('Zhabbu can give a sole card in Multi and awards decreasing points in an eight-seat finish',()=>{
 const g=endTrick('zhabbu',[['1♠'],['3♠'],['4♠'],['5♠'],['6♠'],['7♠'],['8♠'],['9♥']],[0,0,0,0,0,0,0,0]);
 g.config.multi=true;
 for(let i=0;i<8;i++)move(g,i,'play',g.hands[i][0]);
 assert.deepEqual(g.points,[0,7,6,5,4,3,2,1]);
 assert.deepEqual(g.history[0].winners,[1]);
});


test('Zhabbu settles the last two players when the remaining suits make it impossible to finish',()=>{
 const g=endTrick('zhabbu',[['1♠'],['9♣','7♥'],[]],[0,0,0],{exitOrder:[2]});
 move(g,0,'play','1♠');
 move(g,1,'play','9♣');
 assert.equal(g.phase,'result');
 assert.deepEqual(g.points,[0,1,2]);
});

test('Challenge publishes only the challenged claim and the pile recipient after resolution',()=>{
 const g=newGame('bluff',3,defaults('bluff'));
 Object.assign(g,{turn:0,hands:[['1♠','4♥'],['8♠'],['9♠']]});
 move(g,0,'claim',{rank:1,cards:['4♥']});
 assert.equal(gameView(g,2).challengeResult,null);
 assert.deepEqual(gameView(g,2).center,[]);
 move(g,1,'challenge');
 const result=gameView(g,2).challengeResult;
 assert.equal(result.claim,1);
 assert.equal(result.recipient,0);
 assert.deepEqual(result.cards,['4♥']);
});

test('A Mendhikot player who cannot follow must reveal the suit, then may trump or discard',()=>{
  const game=endTrick('mendhi',[['13♠','8♦'],['1♥','11♦'],['7♥','9♦'],['9♠','11♠']],[0,0,0,0],
    {trump:null,hiddenTrump:'10♥',trumpOwner:0});
  assert.equal(gameView(game,0).trumpCard,'10♥');
  assert.equal(gameView(game,1).trumpCard,null);
  assert.throws(()=>move(game,0,'revealHukum'),/unavailable/);
  move(game,0,'play','13♠');
  assert.equal(game.trump,null);
  assert.deepEqual(options(game,1),{revealHukum:true});
  for(const card of ['1♥','11♦'])assert.throws(()=>move(game,1,'play',card),/Reveal Hukum before/);
  assert.throws(()=>move(game,2,'revealHukum'),/unavailable/);
  assert.deepEqual(botMove(game,1),['revealHukum']);
  for(const level of [2,6,11])assert.deepEqual(rankedBotMove(game,1,level),['revealHukum']);
  move(game,1,'revealHukum');
  assert.equal(game.turn,1);
  assert.deepEqual(options(game,1),{play:['1♥','11♦']});
  for(let seat=0;seat<4;seat++){
    const view=gameView(game,seat);
    assert.equal(view.trump,'♥');
    assert.equal(view.trumpCard,null);
    assert.equal(view.hand.includes('10♥'),seat===0);
  }
  const discard=structuredClone(game);
  move(game,1,'play','1♥');
  move(game,2,'play','7♥');
  assert.throws(()=>move(game,3,'revealHukum'),/unavailable/);
  assert.deepEqual(options(game,3),{play:['9♠','11♠']});
  move(game,3,'play','9♠');
  assert.equal(game.lastTrick.winner,1);
  assert.equal(game.lastTrick.reason,'Highest Hukum played');
  move(discard,1,'play','11♦');
  move(discard,2,'play','9♦');
  move(discard,3,'play','9♠');
  assert.equal(discard.lastTrick.winner,0);
});

test('The Mendhikot setter must reveal when void, and an eight of hearts beats the ace of spades',()=>{
  const game=endTrick('mendhi',[['8♥','8♣'],['1♠','13♣'],['12♠','7♣'],['10♠','10♣']],[0,0,0,0],
    {trump:null,hiddenTrump:'7♥',trumpOwner:0,turn:1});
  move(game,1,'play','1♠');
  assert.deepEqual(options(game,2),{play:['12♠']});
  assert.throws(()=>move(game,2,'revealHukum'),/unavailable/);
  move(game,2,'play','12♠');
  move(game,3,'play','10♠');
  assert.deepEqual(options(game,0),{revealHukum:true});
  assert.throws(()=>move(game,0,'play','8♥'),/Reveal Hukum before/);
  move(game,0,'revealHukum');
  assert.deepEqual(options(game,0),{play:['8♥','8♣','7♥']});
  move(game,0,'play','8♥');
  assert.equal(game.lastTrick.winner,0);
  assert.deepEqual(game.capturedTens,[['10♠'],[]]);
  for(const [seat,card] of [[0,'7♥'],[1,'13♣'],[2,'7♣'],[3,'10♣']])move(game,seat,'play',card);
  assert.equal(game.lastTrick.winner,0);
  assert.equal(game.trump,'♥');
});

test('The setter can reveal to retrieve their last hidden card',()=>{
  const game=endTrick('mendhi',[[],['12♠'],['13♠'],['1♠']],[7,0,0,0],{trump:null,hiddenTrump:'10♠',trumpOwner:0});
  assert.deepEqual(options(game,0),{revealHukum:true});
  move(game,0,'revealHukum');
  move(game,0,'play','10♠');
  assert.deepEqual(options(game,1),{play:['12♠']});
});

test('Zhabbu banks complete placements for five rounds, including saved short-format matches',()=>{
 for(const multi of [false,true]){
  let previous;
  for(let round=1;round<=5;round++){
   const g=newGame('zhabbu',3,{...defaults('zhabbu'),multi,hands:1},previous);
   Object.assign(g,{hands:[['1♠'],['7♠'],['8♠']],turn:0});
   for(const [seat,card] of ['1♠','7♠','8♠'].entries())move(g,seat,'play',card);
   assert.deepEqual(g.exitOrder,[0,1,2]);
   assert.deepEqual(g.handWinners,[0]);
   assert.deepEqual(g.points,[2*round,round,0]);
   assert.equal(g.history.length,round);
   assert.deepEqual(g.matchWinners,round===5?[0]:[]);
   previous=g;
  }
  const reset=newGame('zhabbu',3,{...defaults('zhabbu'),multi},previous);
  assert.deepEqual(reset.points,[0,0,0]);
  assert.deepEqual(reset.exitOrder,[]);
 }
});
