import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {catalog,defaults,newGame,gameView,spectatorView,move,botMove,tick} from '../games.mjs';
const clientSource=readFileSync(new URL('../client.js',import.meta.url),'utf8').replace(/boot\(\);\s*$/,'');
test('FillFifteen animates new draws, same-draw passes and placements, and respects reduced motion',()=>{
 const animations=[],flights=[];
 const element=(name,left)=>({
   getBoundingClientRect:()=>({left,top:10,width:24,height:24}),
   animate:()=>animations.push(name)
 });
 const draw=element('draw',0),slot=element('slot',80),activity=element('activity',100);
 const board={querySelector:selector=>selector==='[data-ff-slot="2"] .ff-slot'?slot:null};
 const motion={animate(){}};
 const stage={querySelector:selector=>({
   '.table-motion':motion,'[data-fill-draw]':draw,'.ff-own':board,'.ff-activity':activity
 })[selector]};
 const preference={matches:false};
 const previous={key:'fillFifteen',roundId:'round-1',drawId:1,turnId:'round-1:1'};
 const snapshot={seat:0,gameState:{...previous,drawId:2,turnId:'round-1:2',
   lastAction:{seat:0,slot:2,number:42}}};
 const ctx=vm.createContext({window:{matchMedia:()=>preference},document:{},localStorage:{},
   app:{querySelector:()=>stage},h:String,recordFlight:(...args)=>flights.push(args),previous,snapshot});
 vm.runInContext(readFileSync(new URL('../table-motion.js',import.meta.url),'utf8'),ctx);
 vm.runInContext('travelCard=recordFlight; animateTable(previous,snapshot,{fillDraw:{x:12,y:22}},false)',ctx);
 assert.deepEqual(animations,['draw','slot']);
 assert.equal(flights.length,1);
 assert.match(flights[0][1],/>42</);
 assert.equal(flights[0][2].x,12);
 assert.equal(flights[0][3].x,92);
 animations.length=0;
 Object.assign(snapshot.gameState,{drawId:1,lastAction:{seat:1,number:42,pass:true}});
 vm.runInContext('animateTable(previous,snapshot,null,false)',ctx);
 assert.deepEqual(animations,['draw','activity']);
 assert.equal(flights.length,1);
 animations.length=0;
 preference.matches=true;
 vm.runInContext('animateTable(previous,snapshot,null,false)',ctx);
 assert.deepEqual(animations,[]);
});

test('Group scorecard shares game, player and bot filters and keeps earlier matches in all-time totals',()=>{
 const players=[{id:'a',name:'Asha',sessions:{all:{all:1,assisted:1}},stats:{mendhi:{assisted:{played:1,wins:1,places:{1:1}}},
   badaam:{assisted:{played:1,losses:1,places:{2:1}}}}},
  {id:'b',name:'Ira',stats:{mendhi:{assisted:{played:1,losses:1,places:{2:1}}}}}];
 const at=Date.UTC(2026,11,1), sample=[{id:'new',game:'mendhi',assisted:true,at,session:{id:'visit',startedAt:at},
   players:[{member:'a',place:1,points:16,team:0,awards:{kot:2,bavani:1}},{member:'b',place:2,points:8,team:1}]},
  {id:'old',game:'badaam',assisted:true,at,players:[{member:'a',place:2,points:23}]}];
 const ctx=vm.createContext({location:{pathname:'/something'},URLSearchParams,language:'en',catalog,players,sample,
  say:String,h:String,ui:String,avatarIcon:()=>'',t:String,button:label=>label,
  tr:(template,...values)=>template.replace(/\{(\d+)\}/g,(_,n)=>values[n])});
 vm.runInContext(readFileSync(new URL('../group-client.js',import.meta.url),'utf8'),ctx);
 const run=js=>vm.runInContext(js,ctx);
 run("groupData={members:players,games:{mendhi:1,badaam:1}};groupHistory=sample;groupHistoryLoaded=true");
 assert.match(run('renderStandings()'),/Show bot-assisted results/);
 assert.doesNotMatch(run('renderGroupHistory()'),/data-match=/);
 run("groupFilter='assisted'");
 assert.equal(run('groupStandingRows()[0].tally.played'),2);
 assert.equal(run('groupStandingRows()[0].tally.sessions'),1);
 assert.match(decodeURIComponent(run('groupStandingsCSV(groupStandingRows())')),/"Asha","1","2","1","0","1"/);
 assert.match(decodeURIComponent(run("groupStandingsCSV(groupStandingRows().map(row=>({...row,name:'=1+1'})))")),/"'=1\+1"/);
 const table=run('renderGroupHistory()');
 assert.match(table,/Earlier matches/);
 assert.match(table,/23 Lost lives/);
 assert.match(table,/Kot × 2 · Bavani × 1/);
 run("groupGame='mendhi';groupPlayer='a';groupRival='b'");
 assert.doesNotMatch(run('renderGroupHistory()'),/Earlier matches/);
 assert.match(run('renderPlayerSummary()'),/Finished ahead 1 · Tied 0 · Finished behind 0/);
});

test('Pasting a full invite over a group member link opens the guest join form',async()=>{
 const id='a'.repeat(24), invite='b'.repeat(32);
 const location={pathname:'/groups',search:'?id='+id,hash:'',origin:'https://patte.test'};
 const app={}, handlers={};
 const ctx=vm.createContext({location,URL,URLSearchParams,app,room:null,
  window:{addEventListener:(event,handler)=>{handlers[event]=handler;}},setInterval(){},
  ui:value=>value,h:value=>value,t:value=>value,publicName:'',name:'',preferredAvatar:'',characters:{},
  async request(_path,_action,body){
    const invited=body.invite===invite;
    return {entrance:{id,invited,name:invited?'Friday Cards':null}};
  }
 });
 vm.runInContext(readFileSync(new URL('../group-client.js',import.meta.url),'utf8'),ctx);
 vm.runInContext('function render(){renderGroups();}',ctx);
 await vm.runInContext('refreshGroup()',ctx);
 assert.match(app.innerHTML,/This link is for existing members/);
 assert.doesNotMatch(app.innerHTML,/data-group-form="join"/);
 location.hash='#invite='+invite;
 await handlers.hashchange();
 assert.match(app.innerHTML,/Friday Cards/);
 assert.match(app.innerHTML,/data-group-form="join"/);
 location.hash='#invite='+'c'.repeat(32);
 await handlers.hashchange();
 assert.match(app.innerHTML,/This invite is no longer valid/);
 assert.doesNotMatch(app.innerHTML,/data-group-form="join"/);
});

test('Shared client renders every game and result without dropping controls',()=>{
 const app={innerHTML:'',addEventListener(){}},feedback={};
 const ctx=vm.createContext({document:{addEventListener(){},querySelector:s=>s==='#app'?app:s==='#feedback'?feedback:null,querySelectorAll:()=>[],getElementById:()=>null,activeElement:null},location:{pathname:'/',search:''},URLSearchParams,localStorage:{},sessionStorage:{},window:{addEventListener(){},innerWidth:390},setInterval(){},setTimeout(){},clearTimeout(){}});
 vm.runInContext(readFileSync(new URL('../locales.js',import.meta.url),'utf8'),ctx);
 vm.runInContext(readFileSync(new URL('../table-session.js',import.meta.url),'utf8'),ctx);
 vm.runInContext(readFileSync(new URL('../table-motion.js',import.meta.url),'utf8'),ctx);
 vm.runInContext(clientSource,ctx);ctx.definitions=catalog;vm.runInContext('catalog=definitions',ctx);
 for(const [key,def] of Object.entries(catalog)){
  const n=def.sizes.at(-1),g=newGame(key,n,defaults(key));
  const render=()=>{const seat=g.turn??g.handWinners[0]??0;ctx.snapshot={code:'TESTROOM',size:n,game:key,seat,adminSeat:seat,isHost:true,hostName:'Test',roster:[],mode:'private',seats:Array.from({length:n},(_,i)=>({name:i?'Bot '+i:'Test',bot:i>0})),gameState:gameView(g,seat),pokerSettings:defaults('poker')};vm.runInContext('room=snapshot; render()',ctx);assert.ok(app.innerHTML.includes('Game table'),key);assert.ok(!app.innerHTML.includes('undefined'),key+' undefined visible');
    assert.match(app.innerHTML,/<strong class="match-target">[^<]*[0-9][^<]*<\/strong>/,key);
    for(const locale of ['mr','hi']){
      vm.runInContext(`language='${locale}'; render()`,ctx);
      assert.match(app.innerHTML, /<ol class="rule-steps"><li>[^<]*[\u0900-\u097F]/u, key+' missing translated rules');
      assert.ok(!app.innerHTML.includes('undefined'),key+' undefined in '+locale);
      assert.match(app.innerHTML,/<strong class="match-target">[^<]*[\u0900-\u097f][^<]*<\/strong>/u,key);
    }
    vm.runInContext("language='en'; render()",ctx);};
  render();
  assert.match(app.innerHTML, /class="table-motion"/, key);
  assert.match(app.innerHTML, /data-action="tableMotion"/, key);
  assert.match(app.innerHTML, /data-action="fullscreen"[^>]*>Full screen<\/button>/, key);
  assert.match(app.innerHTML, /data-action="changeGame"[^>]*>Change game<\/button>/, key);
  ctx.spectator=spectatorView(g);
  const publicBoard=vm.runInContext('spectatorPanel(spectator)',ctx);
  assert.match(publicBoard,/Watch ongoing match/,key);
  assert.doesNotMatch(publicBoard,/data-action="move"|undefined|NaN/,key);
  assert.deepEqual(ctx.spectator.target,ctx.snapshot.gameState.target);
  assert.match(vm.runInContext('room={...snapshot,gameState:null,spectatorState:spectator}; roomHead()',ctx),/class="match-target"/,key);
  vm.runInContext('room=snapshot',ctx);
  assert.equal(app.innerHTML.includes('class="poker-pocket-stack"'),key==='poker');
  if(key==='poker')for(const slot of ['poker-seat-stakes','poker-action-slot','poker-deal-slot','poker-reveal-slot']){
    assert.ok(app.innerHTML.includes('class="'+slot+'"'),slot+' needs space even when empty');
  }
  if(key==='fasterFinger'){
    const setup=vm.runInContext("quizSetupFields('quiz-test',{},true)",ctx);
    assert.equal([...setup.matchAll(/data-quiz-genre data-quiz-(?:word|trivia) value=/g)].length,26);
    assert.equal([...setup.matchAll(/data-quiz-word value="\d+" checked/g)].length,10);
    assert.equal([...setup.matchAll(/data-quiz-trivia value="\d+" checked/g)].length,0);
    assert.match(setup,/General · all everyday themes/);assert.match(setup,/Clue difficulty/);assert.match(setup,/10 themes selected/);assert.match(setup,/Specialist trivia \(optional\)/);
    assert.match(setup,/Never included in General/);
    assert.match(setup,/Business &amp; Economics|Business & Economics/);
    assert.match(app.innerHTML,/Your private answer/);assert.match(app.innerHTML,/quiz-deck-giver/);
    assert.match(app.innerHTML,/data-quiz-move="release"/);
    assert.match(app.innerHTML,/class="quiz-scores"/);
    assert.match(app.innerHTML,/quiz-card-slot/);
    assert.match(app.innerHTML,/Race to 20/);
    assert.match(app.innerHTML,/data-quiz-card=/);
    assert.match(app.innerHTML,/data-action="quizRules"/);
    assert.match(app.innerHTML,/Unanimous pass/);
    assert.match(app.innerHTML,/Unanimous passes are unlimited/);
    assert.doesNotMatch(app.innerHTML,/Passes left|All shared passes have been used/);
    assert.doesNotMatch(publicBoard,/Your private answer|Private hint/);
    move(g,g.giver,'release',0);
    ctx.snapshot.gameState=gameView(g,1);ctx.snapshot.seat=1;
    vm.runInContext('room=snapshot; render()',ctx);
    assert.match(app.innerHTML,/data-quiz-move="buzz"/);
    assert.match(app.innerHTML,/Another hint/);
    assert.match(app.innerHTML,/data-quiz-move="votePass"/);
    assert.doesNotMatch(app.innerHTML,/Passes left|All shared passes have been used/);
    assert.match(app.innerHTML,/quiz-card-open/);
    assert.doesNotMatch(app.innerHTML,/Your private answer/);
    move(g,1,'buzz');
    ctx.snapshot.gameState=gameView(g,1);
    vm.runInContext('room=snapshot; render()',ctx);
    assert.match(app.innerHTML,/id="quiz-answer-form"/);
    move(g,1,'answer','wrong');
    assert.equal(g.phase,'result');render();
    assert.match(app.innerHTML,/Correct answer/);
    // Wrong guess: the hint-giver leads, the negative scorer drops to the bottom.
    const ranked=[...app.innerHTML.matchAll(/data-quiz-seat="(\d+)" data-quiz-rank="(\d+)"/g)].map(m=>m.slice(1).map(Number));
    assert.equal(ranked[0][0],0);assert.equal(ranked.at(-1)[0],1);
    assert.equal(ranked[1][1],2);assert.equal(ranked[n-2][1],2);assert.equal(ranked.at(-1)[1],n);
    const arbitrary=vm.runInContext('JSON.stringify(quizRanks([4,8,-1,8,0]))',ctx);
    assert.deepEqual(JSON.parse(arbitrary).map(x=>[x.seat,x.rank]),[[1,1],[3,1],[0,3],[4,4],[2,5]]);
    // Test real reorder logic with measured positions, preserving list scroll and
    // respecting the existing reduced-motion preference.
    const moves=[];
    const row=(seat,top)=>({dataset:{quizSeat:String(seat)},getBoundingClientRect:()=>({top}),animate:frames=>moves.push([seat,frames[0].transform])});
    const oldList={children:[row(0,0),row(1,60)],scrollTop:15,scrollLeft:0};
    const newList={children:[row(1,0),row(0,60)],scrollTop:0,scrollLeft:0};
    ctx.oldRanking={isEqualNode:()=>false,querySelector:()=>oldList,replaceWith(){}};
    ctx.newRanking={querySelector:()=>newList};
    vm.runInContext('patchQuizLeaderboard(oldRanking,newRanking)',ctx);
    assert.deepEqual(moves,[[1,'translateY(60px)'],[0,'translateY(-60px)']]);assert.equal(newList.scrollTop,15);
    moves.length=0;vm.runInContext("localStorage.patteMotion='off'; patchQuizLeaderboard(oldRanking,newRanking); delete localStorage.patteMotion",ctx);
    assert.deepEqual(moves,[]);
    continue;
  }
  assert.match(app.innerHTML, ['sixSafe','fillFifteen'].includes(key)?/data-number-card=/:/class="playing-card mk-card/, key);
  if(key==='fillFifteen'){
    assert.match(app.innerHTML,/data-move="placeNumber"/);
    assert.match(app.innerHTML,/data-turn-id=/);
    assert.equal((app.innerHTML.match(/class="ff-board"/g)??[]).length,n);
    assert.match(publicBoard,/class="ff-board"/);
    assert.equal((app.innerHTML.match(/class="ff-own"[\s\S]*?data-ff-slot="14"/g)??[]).length,1);
    assert.match(app.innerHTML,/Read each row left to right, then move down/);
    assert.equal(vm.runInContext('fillBotLabel(1)',ctx),'Play solo');
    assert.equal(vm.runInContext('fillBotLabel(10)',ctx),'Play with bots');
    assert.equal(vm.runInContext('fillBotSeats(10)',ctx),'You and 9 bots');
    ctx.snapshot.gameState.repeatPasses=[1];
    ctx.snapshot.gameState.forced=[1];
    vm.runInContext('room=snapshot; render()',ctx);
    assert.match(app.innerHTML,/Repeat number · Bot 1 must pass/);

  }
  if(key==='badaam'){
    assert.match(app.innerHTML,/Only legal card · Auto-play in/);
    ctx.snapshot.group={id:'test-group'};
    ctx.snapshot.seats[(g.turn+1)%n].offline=true;
    vm.runInContext('render()',ctx);
    assert.match(app.innerHTML,/<small class="seat-detail">Offline<\/small>/);
    delete ctx.snapshot.group;
    delete ctx.snapshot.seats[(g.turn+1)%n].offline;
  }
  if(key==='mendhi'){
    assert.match(app.innerHTML, /class="table-stage game-mendhi mk-table"/);
    assert.equal((app.innerHTML.match(/data-mk-seat=/g)??[]).length,n-1);
    assert.equal((app.innerHTML.match(/data-move="hide"/g)??[]).length,5);
    assert.equal((app.innerHTML.match(/class="mk-hand-card"/g)??[]).length,5);
    assert.doesNotMatch(app.innerHTML, /mk-pips[^>]*>undefined/);
    assert.match(app.innerHTML, /class="mk-hand-count"><b>0<\/b> tens .*?<b>0<\/b> tricks/);
    assert.ok(app.innerHTML.includes(ctx.snapshot.seats[g.turn].name+' is setting Hukum'));
  }
  if(key==='gulam'){
    assert.match(app.innerHTML,/class="seat-draw".*data-move="take"/);
    assert.doesNotMatch(vm.runInContext('visibleTable(room.gameState,"Turn")',ctx),/data-move="take"/);
  }
  let i=0;while(g.phase!=='result'&&i++<20000){if(g.phase==='challenge')tick(g,Infinity);else move(g,g.turn,...botMove(g,g.turn));}assert.equal(g.phase,'result');render();assert.ok(app.innerHTML.includes('data-action="start"'),key+' missing next hand');
  if(key==='fillFifteen'){
    ctx.fillPopups=[];
    vm.runInContext(`const realDialog=roomDialog;
      roomDialog=(title,html)=>{fillPopups.push({title,html});return {querySelector:()=>null,showModal(){}};};
      syncFillFifteenResult(room.gameState,null);
      syncFillFifteenResult(room.gameState,room.gameState);
      roomDialog=realDialog;`,ctx);
    assert.equal(ctx.fillPopups.length,1);
    assert.match(ctx.fillPopups[0].html,/ff-round-scores/);
    assert.match(ctx.fillPopups[0].html,/data-fill-next/);
  }
  const board=vm.runInContext(key==='mendhi'?'mendhiBoard(room.gameState,true,"Result")':
    key==='poker'?'pokerBoard(room.gameState,"Result")':'visibleTable(room.gameState,"Result")',ctx);
  const slots=key==='poker'?5:['saat','pach','mendhi','ladis','zhabbu'].includes(key)?n:2;
  if(key==='poker'){
    assert.doesNotMatch(board,/data-board-cleared/);
    assert.equal((board.match(/data-face=/g)??[]).length,g.board.length);
    assert.equal((board.match(/class="card-slot empty-card-slot"/g)??[]).length,5-g.board.length);
    assert.match(app.innerHTML,/Won [0-9,]+ chips/);
  }else{
    assert.match(board,/data-board-cleared/,key);
    assert.equal((board.match(/class="card-slot empty-card-slot"/g)??[]).length,slots,key);
    assert.doesNotMatch(board,/data-face=|data-number-card=|data-action="move"/,key);
  }
  assert.match(board,/>Result</,key);
  if(g.lastTrick)assert.match(app.innerHTML,/Final trick|id="mk-last"/);
  if(['badaam','rummy','gulam'].includes(key)){
    assert.ok(app.innerHTML.includes('Lost lives'),key+' missing penalty labels');
    if(g.points.some(n=>n>0))assert.ok(app.innerHTML.includes('loss-high'),key+' missing red loss score');
  }
 }
 const saat=newGame('saat',2,defaults('saat'));
 move(saat,saat.turn,...botMove(saat,saat.turn));
 const viewer=saat.turn;
 function renderSaat(){
   ctx.snapshot={code:'SAATROOM',size:2,game:'saat',seat:viewer,isHost:true,hostName:'Test',roster:[],mode:'private',
     seats:[{name:'Test'},{name:'Friend'}],gameState:gameView(saat,viewer)};
   vm.runInContext('room=snapshot; render()',ctx);
   return vm.runInContext('visibleTable(room.gameState,"Turn")',ctx);
 }
 let board=renderSaat();
 assert.match(app.innerHTML,/class="saat-opponent".*Opponent’s table cards/);
 assert.doesNotMatch(board,/Opponent’s table cards|data-face=/);
 assert.equal((board.match(/data-trick-seat=/g)??[]).length,2);
 move(saat,saat.turn,...botMove(saat,saat.turn));
 board=renderSaat();
 assert.equal((board.match(/data-face=/g)??[]).length,1);
 assert.equal((board.match(/empty-card-slot/g)??[]).length,1);
 move(saat,saat.turn,...botMove(saat,saat.turn));
 board=renderSaat();
 assert.equal((board.match(/empty-card-slot/g)??[]).length,2);
 assert.match(app.innerHTML,/id="table-last-trick"/);
 ctx.turnSample={key:'saat',turn:0,options:{play:['13♠']},center:[{card:'7♠'}],trump:'♥'};
 vm.runInContext("room.seat=0; language='en'",ctx);
 assert.equal(vm.runInContext('turnCue(turnSample)',ctx),'Your turn · Follow ♠');
 vm.runInContext("language='mr'",ctx);
 assert.equal(vm.runInContext('turnCue(turnSample)',ctx),'तुमची पाळी · ♠ चा पत्ता टाका');
 vm.runInContext("language='hi'",ctx);
 assert.equal(vm.runInContext('turnCue(turnSample)',ctx),'आपकी बारी · ♠ का पत्ता चलें');
 for(const locale of ['mr','hi']){
  vm.runInContext(`language='${locale}'`,ctx);
  assert.match(vm.runInContext("ui('Table menu')",ctx),/<span class="ui-primary">[\u0900-\u097f][^<]+<\/span><small class="ui-english" lang="en" aria-hidden="true">Table menu<\/small>/u);
  assert.match(vm.runInContext("buttonLabel('Call 20')",ctx),/<span class="ui-primary">[^<]+ 20<\/span><small[^>]+>Call 20<\/small>/);
 }
 vm.runInContext("language='en'",ctx);
 assert.equal(vm.runInContext("buttonLabel('Table menu')",ctx),'Table menu');
 assert.equal(vm.runInContext("buttonLabel('<img>')",ctx),'&lt;img&gt;');
 assert.equal(vm.runInContext('matchingGames(8).map(([key])=>key).join(\',\')',ctx),Object.keys(catalog).filter(key=>catalog[key].sizes.includes(8)).join(','));
 assert.equal(vm.runInContext("['1♠','3♦','3♥','3♣','2♠','13♠'].sort(sortCards).join(' ')",ctx),'2♠ 13♠ 1♠ 3♥ 3♣ 3♦');
 assert.equal(vm.runInContext("['1♠','3♦','3♥','3♣','2♠','13♠'].sort((a,b)=>sortCards(a,b,true)).join(' ')",ctx),'1♠ 2♠ 13♠ 3♥ 3♣ 3♦');
 assert.match(vm.runInContext("suitStacksOn=true; stackedSuits.add('♠'); handSuits(['1♠','2♠','3♥'],value=>value,'cards')",ctx),
  /Expand Spades · 2 cards/);
 const stacks=vm.runInContext("handSuits(['1♠','2♠','3♥'],value=>value,'cards')",ctx);
 assert.doesNotMatch(stacks,/1♠|2♠/);
 assert.match(stacks,/3♥/);
 ctx.scoreSample={tricks:[[9,8],[6,7]],delta:[1,0]};
 const score=vm.runInContext("scoreBreakdown({key:'saat'},scoreSample,false)",ctx);
 assert.match(score,/9 tricks − 8 needed = \+1/);
 assert.match(score,/6 tricks · Needed 7 · 0 points/);
 ctx.scoreSample={yourRanks:[13,4,1],delta:[18,0]};
 assert.match(vm.runInContext("scoreBreakdown({key:'badaam'},scoreSample,false)",ctx),/K \+ 4 \+ A = 18 lives lost/);
 ctx.scoreSample={chips:[[120,40,10]],delta:[90,0]};
 assert.match(vm.runInContext("scoreBreakdown({key:'poker'},scoreSample,false)",ctx),/Net change<\/dt><dd>\+90/);
 ctx.before={key:'poker',phase:'bet'};
 ctx.after={key:'poker',phase:'result',handWinners:[0,1],payouts:[50,82,10],
   pots:[{amount:15,winners:[1],refund:true},{amount:10,winners:[2],refund:true}]};
 const transfer=()=>JSON.parse(vm.runInContext('JSON.stringify(winnerTransfers(before,after))',ctx));
 assert.deepEqual(transfer(),[{seat:0,kind:'chips',amount:50},{seat:1,kind:'chips',amount:67}]);
 ctx.before=ctx.after;
 assert.deepEqual(transfer(),[],'Do not animate the same payout again');
 ctx.before={key:'saat',phase:'play',won:[4,3]};
 ctx.after={key:'saat',phase:'play',won:[4,4],lastTrick:{winner:1}};
 assert.deepEqual(transfer(),[{seat:1,kind:'trick'}]);
});

test('Fullscreen uses the table view when native fullscreen fails and restores scroll on exit',async()=>{
 const events=new Map(),classes=new Set();
 const app={scrollTop:25,addEventListener(){}},toggle={innerHTML:'',focus(){}};
 const root={classList:{toggle(name,on){if(on)classes.add(name);else classes.delete(name);}},requestFullscreen:async()=>{}};
 const document={documentElement:root,fullscreenEnabled:true,fullscreenElement:null,
  querySelector:selector=>selector==='#app'?app:null,
  querySelectorAll:()=>[toggle],
  getElementById:id=>id==='table-fullscreen'?toggle:null,
  addEventListener:(name,listener)=>events.set(name,listener)};
 const window={scrollY:173,scrollTo({top}){this.scrollY=top;},addEventListener(){}};
 const ctx=vm.createContext({document,window,localStorage:{},location:{pathname:'/',search:''},URLSearchParams,setInterval(){}});
 vm.runInContext(clientSource,ctx);

 root.requestFullscreen=async()=>{throw Error('Fullscreen blocked');};
 vm.runInContext('toggleTableFullscreen()',ctx);
 await Promise.resolve();
 assert.equal(toggle.innerHTML,'Exit full screen');
 assert.ok(classes.has('table-fullscreen'));
 assert.equal(app.scrollTop,0);
 window.scrollY=0;
 events.get('keydown')({key:'Escape'});
 assert.equal(window.scrollY,173);
 assert.equal(toggle.innerHTML,'Full screen');
 assert.ok(!classes.has('table-fullscreen'));

 root.requestFullscreen=async()=>{document.fullscreenElement=root;events.get('fullscreenchange')();};
 vm.runInContext('toggleTableFullscreen()',ctx);
 assert.equal(document.fullscreenElement,root);
 window.scrollY=0;
 document.fullscreenElement=null;
 events.get('fullscreenchange')();
 assert.equal(window.scrollY,173);
 assert.ok(!classes.has('table-fullscreen'));
});

test('Chip values sum exactly and sound cues follow deals, card plays, bets and results',()=>{
 const app={addEventListener(){}};
 const document={querySelector:()=>app,getElementById:()=>null,addEventListener(){}};
 const ctx=vm.createContext({document,window:{addEventListener(){}},localStorage:{},
   location:{pathname:'/',search:''},URLSearchParams,setInterval(){}});
 vm.runInContext(readFileSync(new URL('../table-motion.js',import.meta.url),'utf8'),ctx);
 vm.runInContext(clientSource,ctx);
 const read=code=>JSON.parse(vm.runInContext('JSON.stringify('+code+')',ctx));
 assert.deepEqual(read('chipDenominations(231)'),[{value:100,count:2},{value:25,count:1},{value:5,count:1},{value:1,count:1}]);
 for(const amount of [0,1,5,9,207,999999,1000000,7999999]){
  assert.equal(read('chipDenominations('+amount+')').reduce((total,{value,count})=>total+value*count,0),amount);
 }
 ctx.pocket={phase:'play',folded:[false,true],stacks:[73,945],bets:[10,5]};
 const stack=vm.runInContext("pokerFan(pocket,['2♠','3♠'],1)",ctx);
 assert.match(stack,/aria-label="Your stack · 945 chips"/);
 assert.match(stack,/title="500 × 1".*title="100 × 4".*title="25 × 1".*title="5 × 4"/);
 assert.doesNotMatch(stack,/data-face="2♠"/,'The stack should stay visible without revealing folded cards');
 ctx.pocket.stacks[1]=0;
 assert.match(vm.runInContext('pokerFan(pocket,[],1)',ctx),/aria-label="Your stack · 0 chips"/);
 ctx.before={key:'poker',dealId:'hand-1',phase:'play',board:[],contributed:[5,10,0]};
 ctx.after={...ctx.before,board:['2♠','3♠','4♠'],contributed:[5,10,10],bets:[0,0,0]};
 assert.deepEqual(read('pokerChipPayments(before,after)'),[{seat:2,amount:10}]);
 assert.deepEqual(read('tableSoundCues(before,after,false)'),[['card',0],['chip',.045]]);
 ctx.before=ctx.after;
 ctx.after={...ctx.before,phase:'result',payouts:[0,25,0]};
 assert.deepEqual(read('tableSoundCues(before,after,false)'),[['chip',.29],['win',.39]]);
 assert.deepEqual(read('tableSoundCues(after,after,false)'),[]);
 for(const key of Object.keys(catalog).filter(key=>key!=='poker'&&!catalog[key].timedBots)){
  ctx.before={key,phase:'play',cardSerial:1,tableDeal:{id:'deal-1',stage:'opening'}};
  ctx.after={...ctx.before,cardSerial:2};
  assert.deepEqual(read('tableSoundCues(null,before,true)').map(([kind])=>kind),['card','card','card'],key);
  assert.deepEqual(read('tableSoundCues(before,after,false)'),[['card',0]],key);
  assert.deepEqual(read('tableSoundCues(after,{...after,phase:"result"},false)'),[['win',0]],key);
 }
});

test('Opening deal counts and Hukum follow-ups describe actual deals at every supported table size',()=>{
 for(const [key,def] of Object.entries(catalog))for(const size of def.sizes){
  const config=defaults(key), g=newGame(key,size,config), player=g.turn;
  const opened=gameView(g,player), deal=opened.tableDeal;
  assert.equal(deal.stage,'opening',key);
  assert.match(deal.id,/^[0-9a-f-]{36}$/);
  assert.equal(deal.counts.length,size);
  assert.deepEqual(Object.keys(deal).sort(),['counts','id','stage']);
  assert.deepEqual(gameView(g,(player+1)%size).tableDeal,deal);
  const sum=deal.counts.reduce((a,b)=>a+b,0);
  if(key==='rummy')assert.equal(sum,size*13);
  else if(key==='poker')assert.equal(sum,size*2);
  else if(key==='sixSafe')assert.equal(sum,size);
  else if(key==='fillFifteen'||key==='fasterFinger')assert.equal(sum,0);
  else if(key==='gulam')assert.equal(sum,config.threeJacks?51:49);
  else if(key==='bluff')assert.equal(sum,size>=6?104:52);
  else if(['saat','pach','ladis','mendhi'].includes(key)){
   assert.equal(sum,size*(key==='ladis'?4:5));
   move(g,player,...botMove(g,player));
   const next=gameView(g,player).tableDeal;
   assert.equal(next.id,deal.id);
   assert.equal(next.stage,key==='saat'?'tableau':'remaining');
   if(key==='saat')assert.deepEqual(next.counts,[10,10]);
   else assert.equal(sum+next.counts.reduce((a,b)=>a+b,0),key==='pach'?30:key==='mendhi'&&size>4?48:32);
  }else assert.equal(sum,52);
 }
});

test('Badaam Saat board patch retains unchanged slots and updates only changed slots',()=>{
  const app={innerHTML:'',addEventListener(){}};
  const ctx=vm.createContext({document:{addEventListener(){},querySelector:s=>s==='#app'?app:null,querySelectorAll:()=>[],getElementById:()=>null,activeElement:null},location:{pathname:'/',search:''},URLSearchParams,localStorage:{},sessionStorage:{},window:{addEventListener(){},innerWidth:820},setInterval(){},setTimeout(){},clearTimeout(){}});
  vm.runInContext(clientSource,ctx);
  class El{
    constructor(name,children=[]){this.name=name;this.children=children;for(const e of children)e.parentElement=this;}
    querySelector(name){if(this.name===name)return this;for(const c of this.children){const e=c.querySelector(name);if(e)return e;}return null;}
    isEqualNode(e){return this.name===e?.name&&this.children.length===e.children.length&&this.children.every((child,i)=>child.isEqualNode(e.children[i]));}
    replaceWith(e){const p=this.parentElement,old=e.parentElement,i=p.children.indexOf(this);if(old)old.children.splice(old.children.indexOf(e),1);p.children[i]=e;e.parentElement=p;this.parentElement=null;}
  }
  const tree=(a,b)=>new El('root',[new El('.table-arena',[new El('.table-center',[new El('.sequence-board',[new El('row',[new El(a),new El(b)])]),new El('center-status')]),new El('opponents')])]);
  const before=tree('empty','seven'),after=tree('eight','seven');
  const arena=before.querySelector('.table-arena'),board=before.querySelector('.sequence-board'),seven=before.querySelector('seven');
  ctx.oldArena=arena;ctx.newArena=after.querySelector('.table-arena');
  vm.runInContext('patchBadaamArena(oldArena,newArena)',ctx);
  assert.equal(before.querySelector('.table-arena'),arena);
  assert.equal(before.querySelector('.sequence-board'),board);
  assert.equal(before.querySelector('seven'),seven);
  assert.ok(before.querySelector('eight'));assert.equal(before.querySelector('empty'),null);
});

// The fullscreen rearrangement deliberately moves real DOM nodes instead of
// duplicating forms. A small DOM fixture tests ownership/identity across each
// game's maximum supported seating, independently of viewport-dependent CSS.
test('Fullscreen companion retains every game reference and live control node at maximum seats',()=>{
 class Node {
   constructor(cls='',id='',attrs={}){this.className=cls;this.id=id;this.attrs=attrs;this.children=[];this.parentElement=null;this._html='';}
   matches(selector){
     return selector.split(',').some(raw=>{
       const s=raw.trim(),parts=s.split(' ');
       if(parts.length===2){let p=this.parentElement;while(p&&!p.matches(parts[0]))p=p.parentElement;return !!p&&this.matches(parts[1]);}
       if(s.startsWith('.'))return this.className.split(' ').includes(s.slice(1));
       if(s.startsWith('#'))return this.id===s.slice(1);
       const match=s.match(/^\[([^=\]]+)(?:="([^"]*)")?\]$/);
       return Boolean(match&&Object.hasOwn(this.attrs,match[1])&&(match[2]===undefined||this.attrs[match[1]]===match[2]));
     });
   }
   querySelectorAll(s){return this.children.flatMap(n=>[...(n.matches(s)?[n]:[]),...n.querySelectorAll(s)]);}
   querySelector(s){return this.querySelectorAll(s)[0]??null;}
   remove(){const p=this.parentElement;if(p){p.children.splice(p.children.indexOf(this),1);this.parentElement=null;}}
   append(...nodes){for(const n of nodes){n.remove();n.parentElement=this;this.children.push(n);}}
   insertBefore(n,b){n.remove();n.parentElement=this;this.children.splice(b?this.children.indexOf(b):this.children.length,0,n);}
   before(n){this.parentElement.insertBefore(n,this);}
   after(n){const p=this.parentElement;p.insertBefore(n,p.children[p.children.indexOf(this)+1]??null);}
   set innerHTML(html){this._html=html;if(this.className==='fullscreen-companion'){const detail=new Node('fullscreen-game-info','fullscreen-game-info');detail.append(new Node('fullscreen-info-panel'));this.append(new Node('fullscreen-context'),detail);}}
   get innerHTML(){return this._html;}
 }
 const app={addEventListener(){}},ctx=vm.createContext({document:{addEventListener(){},querySelector:s=>s==='#app'?app:null,createElement:()=>new Node(),getElementById:()=>null,querySelectorAll:()=>[]},location:{pathname:'/',search:''},URLSearchParams,localStorage:{},sessionStorage:{},window:{addEventListener(){}},setInterval(){},setTimeout(){},clearTimeout(){}});
 vm.runInContext(readFileSync(new URL('../locales.js',import.meta.url),'utf8'),ctx);
 vm.runInContext(clientSource,ctx);ctx.definitions=catalog;vm.runInContext('catalog=definitions',ctx);
 for(const [key,def] of Object.entries(catalog)){
   const n=def.sizes.at(-1),game=newGame(key,n,defaults(key)),view=gameView(game,0);
   const root=new Node(),stage=new Node('table-stage game-'+key),head=new Node(key==='mendhi'?'mk-top':'room-head'),actions=new Node(key==='mendhi'?'mk-tools':'room-actions');
   const identity=new Node(key==='mendhi'?'mk-heading':'room-identity'),menu=new Node('',key==='mendhi'?'mk-menu':'table-tools'),music=new Node('music-dock'),exit=new Node('','table-fullscreen',{'data-fullscreen-toggle':''}),duplicateExit=new Node('','',{'data-fullscreen-toggle':''});
   const settings=new Node('panel','poker-settings'),history=new Node('panel','score-history'),rules=new Node('panel','game-help'),control=new Node('test-game-action'),ranked=new Node('ranked-status');
   const scorecard=new Node('mk-scorecard'),felt=new Node('mk-felt'),bottom=new Node('mk-bottom');
   menu.append(duplicateExit);actions.append(menu,music,exit);identity.append(ranked);head.append(identity,actions);
   if(key==='mendhi'){const content=new Node('mk-content');head.append(scorecard);bottom.append(control);felt.append(bottom);content.append(head,felt);stage.append(content);menu.append(settings,history,rules);root.append(stage);}
   else {stage.append(control);root.append(head,stage,settings,history,rules);}
   ctx.root=root;ctx.snapshot={game:key,gameState:view,seat:0,seats:Array.from({length:n},(_,i)=>({name:'Player '+i})),teamNames:['Our team','Other team']};
   vm.runInContext('room=snapshot;prepareFullscreenTable(root)',ctx);
   const panel=root.querySelector('.fullscreen-info-panel'),companion=root.querySelector('.fullscreen-companion');
   assert.ok(panel&&companion,key);
   for(const node of [settings,history,rules,menu,music,identity])assert.ok((()=>{let p=node.parentElement;while(p&&p!==panel)p=p.parentElement;return p===panel;})(),key);
   assert.equal(root.querySelectorAll('[data-fullscreen-toggle]').length,1,key);
   assert.equal(exit.parentElement,actions,key);
   assert.ok(stage.querySelectorAll('.test-game-action').includes(control),key);
   assert.equal(ranked.parentElement,companion.querySelector('.fullscreen-context'),key);
   assert.equal((panel.querySelector('.fullscreen-score-list').innerHTML.match(/<li>/g)||[]).length,['mendhi','ladis'].includes(key)?2:n,key);
   if(key==='mendhi'){assert.equal(scorecard.parentElement.className,'mk-live-score');assert.equal(bottom.parentElement.className,'mk-content');}
 }
});
