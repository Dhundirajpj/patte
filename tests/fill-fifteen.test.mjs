import assert from 'node:assert/strict';
import {test} from 'node:test';
import {newFillFifteen,fillFifteenMove,fillFifteenOptions,fillFifteenView} from '../fill-fifteen.mjs';

const game=(n=1,range=1000)=>newFillFifteen(n,{range},undefined,()=>0);
const move=(g,action,value,draw=()=>11)=>fillFifteenMove(g,g.turn,action,value,draw);

test('placements must strictly increase and leave enough integers for every blank slot',()=>{
  const g=game();
  g.number=13;
  move(g,'placeNumber',0,()=>14);
  g.number=12;
  assert.deepEqual(fillFifteenOptions(g,0).placeNumber,[]);
  assert.throws(()=>move(g,'placeNumber',1),/unavailable/);
  g.number=15;
  assert.deepEqual(fillFifteenOptions(g,0).placeNumber,[1,2]);
  g.boards[0][4]=20;
  g.number=19;
  assert.deepEqual(fillFifteenOptions(g,0).placeNumber,[3]);
});

test('the same number passes clockwise and both discard and placement rotate the draw opener',()=>{
  const g=game(3);
  g.number=80;
  for(const seat of [0,1,2]){
    assert.equal(g.turn,seat);
    assert.equal(g.number,80);
    move(g,'passNumber');
  }
  assert.equal(g.number,12);
  assert.deepEqual(g.lastAction,{seat:2,number:80,discarded:true});
  assert.equal(g.turn,1);
  move(g,'passNumber');
  move(g,'placeNumber',0,()=>30);
  assert.equal(g.opener,2);
  assert.equal(g.turn,2);
  assert.equal(g.boards[2][0],12);
});

test('an unplaceable seat is passed over even when the next player can take that number',()=>{
  const g=game(3);
  g.boards[1][0]=100;
  move(g,'placeNumber',0,()=>11);
  assert.equal(g.number,12);
  assert.equal(g.opener,1);
  assert.equal(g.turn,2);
  assert.deepEqual(g.forced,[1]);
  assert.deepEqual(fillFifteenView(g,1).options,{});
});

test('solo skips include forced passes and a third unplaceable draw ends the round at zero',()=>{
  const g=game();
  g.number=400;
  move(g,'placeNumber',0,()=>11);
  assert.equal(g.phase,'result');
  assert.equal(g.skips,2);
  assert.deepEqual(g.history[0].delta,[0]);
  assert.equal(g.handWinners.length,0);
  const next=newFillFifteen(1,{range:1000},g,()=>450);
  assert.equal(next.skips,0);
  assert.equal(next.history.length,1);
  assert.deepEqual(next.points,[0]);
  move(next,'passNumber',null,()=>451);
  move(next,'passNumber',null,()=>452);
  assert.equal(fillFifteenOptions(next,0).passNumber,false);
  assert.throws(()=>move(next,'passNumber'),/unavailable/);
});

test('finisher gets the full spread award while incomplete boards earn the divided award',()=>{
  const g=game(3);
  g.boards[0]=Array.from({length:15},(_,index)=>index===14?null:10+60*index);
  g.boards[1]=Array.from({length:15},(_,index)=>index>12?null:20+50*index);
  g.number=980;
  move(g,'placeNumber',14);
  assert.equal(g.phase,'result');
  assert.deepEqual(g.points,[30,20,0]);
  assert.deepEqual(g.handWinners,[0]);
  assert.deepEqual(g.matchWinners,[]);
  assert.deepEqual(g.history[0].scores[0],{spread:970,free:0,base:30,divisor:1});
  const next=newFillFifteen(3,{range:1000},g,()=>0);
  assert.deepEqual(next.points,[30,20,0]);
  assert.equal(next.opener,1);
  assert.equal(next.boards.flat().filter(Number.isInteger).length,0);
});

test('range 2000 has a target of 400 and a completed match resets the scores',()=>{
  const g=game(2,2000);
  assert.equal(g.goal,400);
  g.boards[0]=Array.from({length:15},(_,index)=>index===14?null:300+index);
  g.number=314;
  move(g,'placeNumber',14);
  assert.deepEqual(g.handWinners,[0]);
  assert.deepEqual(g.matchWinners,[0]);
  assert.equal(g.points[0],1986);
  assert.deepEqual(newFillFifteen(2,{range:2000},g,()=>0).points,[0,0]);
});

test('long runs of universally unplaceable draws still rotate the opener',()=>{
  const g=game(2,1_000_000);
  for(const board of g.boards)for(let i=0;i<14;i++)if(i!==10)board[i]=i+1;
  g.boards[0][14]=15;
  g.boards[1][14]=15;
  g.number=11;
  move(g,'passNumber');
  move(g,'passNumber',null,()=>0);
  assert.ok(g.skippedDraws>1_000_000);
  assert.equal(g.opener,(1+g.skippedDraws)%2);
  assert.equal(g.number,11);
});

test('a repeated number skips only players who already placed it',()=>{
  const g=game(3);
  g.boards[1][0]=12;
  move(g,'placeNumber',0,()=>11);
  assert.equal(g.number,12);
  assert.equal(g.opener,1);
  assert.equal(g.turn,2);
  assert.deepEqual(fillFifteenView(g,2).repeatPasses,[1]);
  assert.deepEqual(fillFifteenOptions(g,1),{});
  assert.throws(()=>fillFifteenMove(g,1,'placeNumber',1),/unavailable/);
  assert.ok(fillFifteenOptions(g,2).placeNumber.includes(0));
});

test('solo repeats use a forced skip, and a third repeat ends the round',()=>{
  const g=game();
  g.number=60;
  const draws=[59,99];
  move(g,'placeNumber',0,()=>draws.shift());
  assert.equal(g.number,100);
  assert.equal(g.skips,1);
  assert.equal(fillFifteenView(g,0).repeatedDraw,60);
  move(g,'passNumber',null,()=>59);
  assert.equal(g.skips,2);
  assert.equal(g.phase,'result');
  assert.equal(fillFifteenView(g,0).repeatedDraw,60);
  assert.deepEqual(g.points,[0]);
});
