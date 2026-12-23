import assert from 'node:assert/strict';
import {test} from 'node:test';
import {setImmediate} from 'node:timers/promises';
import {catalog, move, newGame, tick} from '../games.mjs';
import {createRanked} from '../ranked.mjs';
import {rankedBotMove} from '../ranked-bots.mjs';
import {balanceSeats, findGroup, finishingGroups, formats, levelFor, levelRating, rankedRules, ratingChanges, ratingId} from '../ranked-rating.mjs';

test('Ranked formats cover the rated games and all 12 bot levels play legal hands',()=>{
  assert.deepEqual(Object.keys(formats).sort(),Object.keys(catalog).filter(key=>key!=='fillFifteen'&&!catalog[key].privateOnly).sort());
  for(const [key,format] of Object.entries(formats)){
    assert.ok(catalog[key].sizes.includes(format.size));
    for(let level=1;level<=12;level++){
      assert.equal(levelFor(levelRating(level)),level);
      const game=newGame(key,format.size,rankedRules(key));
      for(let turn=0;turn<4000&&game.phase!=='result';turn++){
        if(game.phase==='challenge'){
          const challenger=game.hands.findIndex((_,seat)=>rankedBotMove(game,seat,level));
          if(challenger<0)tick(game,Infinity);
          else move(game,challenger,'challenge');
        }else{
          const choice=rankedBotMove(game,game.turn,level);
          assert.ok(choice,`${key} level ${level} has a legal action`);
          move(game,game.turn,...choice);
        }
      }
      assert.equal(game.phase,'result',`${key} level ${level} completes a hand`);
    }
  }
});

test('Strength adjusts rating deltas, ties and partnerships use the engine outcomes',()=>{
  const seats=[{uid:'upper'},{uid:'lower'}];
  const split=[{seats:[0],place:2},{seats:[1],place:1}];
  const upset=ratingChanges('saat','human',split,seats,[1300,1000]);
  const expected=ratingChanges('saat','human',split,seats,[1000,1000]);
  assert.ok(upset[1].change>expected[1].change);
  assert.equal(upset[0].change+upset[1].change,0);
  assert.deepEqual(finishingGroups({key:'rummy',n:4,points:[20,0,10,0],matchWinners:[1,3]}),
    [{seats:[1],place:1},{seats:[3],place:1},{seats:[2],place:3},{seats:[0],place:4}]);
  const teams=finishingGroups({key:'ladis',n:4,points:[0,1],matchWinners:[1,3]});
  assert.deepEqual(teams,[{seats:[1,3],place:1},{seats:[0,2],place:2}]);
  assert.deepEqual(balanceSeats([850,1000,1200,1500].map(rating=>({rating})),true).map(row=>row.rating),[1500,1200,850,1000]);
});

test('Ready matching expands only when each seat has waited and skips stale entries',()=>{
  const at=50000;
  const row=(rating,wait,stale=0)=>({rating,since:at-wait,seen:at-stale});
  assert.equal(findGroup([row(1000,16000),row(1180,5000)],2,at),null);
  const aged=[row(1000,16000),row(1180,16000)];
  assert.deepEqual(findGroup([row(1020,32000,16000),...aged],2,at),aged);
  const immediate=[row(905,8000),row(980,7000),row(1000,5000),row(1005,2000)];
  assert.deepEqual(findGroup([row(1081,9000),...immediate],4,at),immediate);
});

function memoryStore(){
  const docs=new Map();
  let version=0;
  const read=path=>structuredClone(docs.get(path)??null);
  const filter=(path,filters)=>[...docs.entries()].filter(([key,row])=>key.slice(0,key.lastIndexOf('/'))===path&&
    filters.every(([field,op,value])=>op==='EQUAL'?row.data[field]===value:op==='GREATER_THAN'?row.data[field]>value:row.data[field]<=value))
    .map(([,row])=>structuredClone(row));
  return {docs,get:async path=>read(path),count:async (...args)=>filter(...args).length,
    query:async (path,filters,order=[],limit,cursor)=>filter(path,filters).sort((a,b)=>{
      for(const [key,direction] of order){
        const x=key==='__name__'?a.id:a.data[key],y=key==='__name__'?b.id:b.data[key];
        if(x!==y)return (x<y?-1:1)*(direction==='DESCENDING'?-1:1);
      }
      return 0;
    }).filter(doc=>!cursor||doc.data.rating<cursor.rating||doc.data.rating===cursor.rating&&doc.id<cursor.id).slice(0,limit),
    commit:async rows=>{
      for(const row of rows)if(row.previous!==undefined&&(read(row.path)?.version)!==row.previous?.version)
        throw Object.assign(new Error('Version conflict'),{status:409});
      for(const row of rows){
        if(row.data===null)docs.delete(row.path);
        else docs.set(row.path,{id:row.path.split('/').at(-1),version:++version,data:structuredClone(row.data)});
      }
    }};
}

test('Ranked sign-in, ready check, profile privacy and settlement keep the two ratings separate',async()=>{
  let at=100000,controller;
  const rooms=new Map(),store=memoryStore();
  const makeTable=(game,track,entries,level)=>{
    const code=String(rooms.size+1).padStart(8,'0');
    const seats=entries.map(row=>({uid:row.uid,name:row.name,seen:at}));
    while(seats.length<formats[game].size)seats.push({bot:true,name:'Bot '+seats.length});
    const room={game,code,seats,ranked:{id:code,status:'playing',track,level,seedRatings:Object.fromEntries(entries.map(row=>[row.uid,row.rating]))}};
    rooms.set(code,room);
    return room;
  };
  const options={config:{test:true},store,rooms,makeTable,isEnabled:()=>true,now:()=>at,verify:async token=>{
    if(!token)throw Object.assign(new Error('Unverified'),{status:403});
    return {uid:token};
  }};
  controller=createRanked(options);
  const requests={};
  const call=(user,action,data={})=>controller.api(requests[user]??{headers:{}},{setHeader:(name,value)=>{
    assert.equal(name,'Set-Cookie');
    assert.match(value,/HttpOnly; SameSite=Lax/);
    assert.match(value,/; Secure$/);
    requests[user].headers.cookie=value.split(';')[0];
  }},{action,...data});
  for(const user of ['Anu','Dev','Unauthenticated'])requests[user]={headers:{host:'patte.in'},socket:{remoteAddress:user}};
  await assert.rejects(call('Unauthenticated','enqueue',{game:'saat'}),{status:401});
  await assert.rejects(call('Unauthenticated','login'),{status:403});
  for(const user of ['Anu','Dev'])await call(user,'login',{token:user});
  await call('Anu','profile',{name:'Anu',country:'IN',state:'Maharashtra',listed:true});
  await assert.rejects(call('Dev','profile',{name:'anu'}),{status:422});
  await call('Dev','profile',{name:'Dev',country:'IN',state:'Maharashtra'});
  const board=(user,game='saat',filters={})=>call(user,'leaderboard',{game,...filters});
  const settle=async (code,hand)=>{
    const room=rooms.get(code);
    controller.finish(room,hand);
    controller.tick(room,hand,at);
    controller.tick(room,hand,at);
    await setImmediate();
    assert.equal(room.ranked.status,'settled');
    return room;
  };
  for(let match=0;match<5;match++){
    await call('Anu','enqueue',{game:'saat'});
    assert.equal((await call('Dev','enqueue',{game:'saat'})).ready,true);
    assert.equal((await call('Anu','ready')).accepted,true);
    const {room}=await call('Dev','ready');
    assert.equal((await call('Anu','status')).room,room);
    const hand={key:'saat',n:2,points:[0,3],matchWinners:[1]};
    await settle(room,hand);
    const data=await board('Anu');
    assert.equal(data.me.human.losses,match+1);
    assert.equal(data.rows.length,match===4?2:0);
  }
  const region=await board('Anu','saat',{scope:'state',country:'IN',state:'maharashtra'});
  assert.equal(region.total,1);
  assert.equal(region.rows[0].name,'Anu');
  assert.equal((await board('Anu')).rows[0].state,undefined);
  await call('Anu','enqueue',{game:'mendhi'});
  await assert.rejects(call('Anu','bots',{game:'mendhi'}),{status:409});
  for(let step=0;step<3;step++){at+=10000;await call('Anu','status');}
  const {room:code}=await call('Anu','bots',{game:'mendhi'});
  assert.equal(rooms.get(code).seats.filter(seat=>seat.bot).length,3);
  const botRoom=rooms.get(code);
  const botHand={key:'mendhi',n:4,points:[16,0],matchWinners:[0,2]};
  const commit=store.commit;
  // The database accepted the result, but its response did not reach the server.
  store.commit=async rows=>{store.commit=commit;await commit(rows);throw new Error('Lost response');};
  controller.finish(botRoom,botHand);
  controller.tick(botRoom,botHand,at);
  await setImmediate();
  assert.equal(botRoom.ranked.status,'pending');
  at+=10000;
  controller.tick(botRoom,botHand,at);
  await setImmediate();
  assert.equal(botRoom.ranked.status,'settled');
  const bot=await board('Anu','mendhi');
  assert.equal(bot.me.bot.wins,1);
  assert.equal(bot.me.human.played,0);
  assert.deepEqual(bot.rows,[]);
  assert.equal(bot.me.history[0].track,'bot');
  assert.equal(JSON.stringify(bot).includes('rankedNames'),false);
  controller=createRanked(options);
  requests.Anu.headers.cookie='';
  await call('Anu','login',{token:'Anu'});
  assert.equal((await board('Anu')).me.human.played,5);
  assert.equal((await board('Anu','mendhi')).me.bot.played,1);
  assert.equal((await store.get('ladder_saat/'+ratingId('Dev'))).data.wins,5);
});
