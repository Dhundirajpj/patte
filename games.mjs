import {newFasterFinger,fffOptions,fffMove,fffTick,fffView,fffSizes,categories as fffCategories} from './faster-finger.mjs';
import {FFF_GENRE_MASK,FFF_DEFAULT_GENRE_MASK} from './faster-finger-settings.mjs';
import {newFillFifteen,fillFifteenOptions,fillFifteenMove,fillFifteenView,fillFifteenBot,fillFifteenMax} from './fill-fifteen.mjs';
import { randomInt, randomUUID } from 'node:crypto';
import { analyseRummy } from './rummy.mjs';
import {newPoker,pokerOptions,pokerMove,pokerTick,pokerView,pokerBot,pokerPublicResult} from './poker.mjs';
import {newSix,sixOptions,sixMove,sixView,sixBot} from './six-safe.mjs';

export const suits = ['♠','♥','♣','♦'];
const standard = suits.flatMap(suit => Array.from({length:13}, (_,i) => (i+1)+suit));
export const rank = card => Number(card.split(':')[0].slice(0,-1));
export const suit = card => card.split(':')[0].slice(-1);
const high = card => rank(card) === 1 ? 14 : rank(card);
const shortDeck = standard.filter(card => high(card) >= 8 || ['7♥','7♠'].includes(card));
const field = (label,value,min,max) => ({label,value,min,max});
const toggle = (label,value) => ({label,value});
export const catalog = {
  poker: {name:"Texas Hold’em",native:'No-limit · play chips',sizes:[2,3,4,5,6,7,8],type:'Poker',rules:'Two private cards, five shared cards. Make your best five-card hand, or win when everyone folds. Check, bet, call, raise or fold. Raises use the total you are betting this street. Ace is high only. An ace can complete 10–J–Q–K–A. All-ins and side pots settle automatically. Queue Check/Fold or Call Any before your turn; Call Any checks if possible or calls the current bet, including all-in if needed. The timer checks or folds. At showdown, pot winners reveal both cards and winnings. If everyone folds, the winner may show either card or both, or keep them private. The host can pause and resume the game, preserving the turn timer. The next hand deals after five seconds while auto-deal is on. Play chips only.',fields:{chips:field('Starting chips per player',1000,100,1000000),smallBlind:field('Small blind',5,1,100000),bigBlind:field('Big blind',10,2,200000),seconds:field('Seconds per turn',30,10,120),hands:field('Hand limit (0 = until one player remains)',0,0,500)}},
  sixSafe: {name:'Six & Safe',native:'Runs and risk',sizes:[2,3,4,5,6,7,8],type:'Push your luck',rules:'Each round starts with one face-up number per player. The 62-card deck has one 1, two 2s, and so on through ten 10s, plus seven specials. Hit draws a card. A duplicate busts you for zero unless Second Life saves it. Stay passes just this turn. Any Hit resets the passes and lets you take another turn. Freeze locks the current score for the rest of the round. Flip 3 makes the chosen player draw up to three cards, resolving specials along the way. Stop on a bust, Freeze, or six distinct numbers. Second Life discards itself and your first duplicate, and that draw still counts. Steal and Help transfer one number without making a duplicate. Add face values and +4 per consecutive pair, then apply 2× or Half and round down. The first player to six distinct numbers immediately ends the round and earns +6 after modifiers. Other players score their current totals; busted players get zero. Otherwise the round ends once all eligible players pass consecutively and all effects have resolved, or the deck is empty. Highest total at or above 150 wins by default.',fields:{goal:field('Points to win',150,50,1000)}},
  fasterFinger:{name:'Faster Finger First',native:'Everyday word riddles · live buzzer',sizes:fffSizes,type:'Word riddles and optional trivia',privateOnly:true,timedBots:true,quizBotLevels:true,rules:'Play with friends or bots at your selected skill level. The hint-giver chooses one of three clues for a shared answer. Buzz first and submit within 10 seconds. A correct answer earns 2 points with one hint or 1 with two. A wrong answer or timeout loses 1 point and awards the hint-giver 1 or 2 points respectively. All contestants must agree to request the second hint or pass. Unanimous passes are unlimited and award no points. Rotate the hint-giver after every question. Case, spaces, hyphens, valid singular/plural forms and curated equivalent answers are accepted; misspellings are not. First to the selected points target wins. General uses familiar English words with clever clues, not factual recall. Choose everyday word themes or explicitly select specialist trivia. In wordplay, clue challenge defines difficulty; bot skill remains separate. Change settings after a full rotation.',fields:{genreMask:{label:'Genres',value:FFF_DEFAULT_GENRE_MASK,min:1,max:FFF_GENRE_MASK,wordMask:FFF_DEFAULT_GENRE_MASK,genres:fffCategories.slice(1)},questionDifficulty:{label:'Clue difficulty',value:1,min:0,max:2,choices:['Easy','Medium','Hard']},botSkill:{label:'Bot skill',value:1,min:0,max:2,choices:['Easy','Medium','Hard']},goal:{label:'Winning points',value:20,min:10,max:50,slider:true}}},
  fillFifteen: {name:'FillFifteen',native:'15 slots · ascending numbers',sizes:[1,2,3,4,5,6,7,8,9,10],type:'Number placement',rules:'Pick a highlighted slot for the shared number. Values must rise strictly from left to right, with room to fill any gaps. If the number is already on your board, you must pass. A pass offers the same number to the next player. If everyone passes, discard it. Every new draw opens one seat later than the previous one. In solo, you get two skips per round, including forced ones. A third forced skip ends the round without points. The first to fill fifteen ends the round. They score the range minus their spread (highest minus lowest). Each other player with numbers scores their own range minus spread divided by ten times the empty slots. An empty board gets zero. Match target is one fifth of the range.',fields:{range:field('Highest number',1000,15,fillFifteenMax)}},
  saat: {name:'Saat-Aath',native:'सात-आठ',sizes:[2],type:'Trick taking',rules:'Choose Hukum from five cards. Follow suit using your hand or exposed cards. The dealer needs seven tricks and the other player needs eight. Each extra trick earns one point. Cards rank Ace high and seven low within each suit. The optional permanent-sevens house rule ranks 7♥ first and 7♠ second.',fields:{goal:field('Points to win',10,1,50),topSeven:toggle('Make 7♥ and 7♠ permanent top trumps',false)}},
  pach: {name:'Pach-Teen-Do',native:'पाच-तीन-दोन',sizes:[3],type:'Trick taking',rules:'Choose Hukum after the first five cards. Follow suit. Your quotas rotate between five, three, and two. Earn one point per trick above your quota. The next hand starts without any card exchange.',fields:{goal:field('Points to win',10,1,50),topSeven:toggle('Make 7♥ and 7♠ permanent trumps',false)}},
  badaam: {name:'Badaam Saat',native:'बदाम सात',sizes:[3,4,5,6],type:'Sequences',rules:'Open with 7♥, then open other suits with their seven or extend a suit by one rank. Pass only when blocked. When anyone reaches the penalty limit, the lowest total wins.',fields:{goal:field('Penalty limit',100,20,500)}},
  rummy: {name:'Indian Rummy',native:'१३ पत्ती रमी',sizes:[2,3,4,5,6],type:'Sequences',rules:'Draw and discard. Declare with one pure sequence and at least one other sequence, with all thirteen cards in valid groups. Pick a finish card and use Declare. Patte checks your groups automatically.',fields:{hands:field('Hands in a match',1,1,20),firstDrop:field('First drop penalty',20,0,80),middleDrop:field('Middle drop penalty',40,0,80)}},
  mendhi: {name:'Mendhikot',native:'मेंढीकोट',sizes:[4,6,8],type:'Partnership',rules:'Alternate seats form two teams. Four players use 32 cards (7 through Ace), eight per player. Six and eight players use 48 cards (all ranks except 2), eight per player with six seats and six with eight. The Hukum setter hides one card from their first five and leads. Follow suit if possible. If you cannot follow suit while Hukum is hidden, you must reveal its suit before playing. This applies to the setter too. The chosen card returns to its owner’s hand and its rank stays private until played. After revealing, you can play any legal card. Hukum applies to plays from the reveal onward. A 2–2 split gives neither team points. A 3–1 split gives one point to the team with three tens. Kot is worth four points for all four tens. Bavani is worth five points for all four tens and every trick. Most tens, then most tricks, decides which team sets Hukum next. An exact tie keeps Hukum with the same team. Teammates rotate the setter. The first team to reach 16 points and lead wins by default.',fields:{goal:field('Team points to win',16,1,100)}},
  bluff: {name:'Challenge',native:'चॅलेंज',sizes:[3,4,5,6,7,8],type:'Bluffing',rules:'Claim one to four cards of the active rank or pass. Other seats can challenge before the next play. On a challenge, the loser takes the pile. Empty your hand and survive any final challenge.',fields:{seconds:field('Challenge window in seconds',5,2,15),goal:field('Hand wins to win',1,1,20)}},
  bhikar: {name:'Bhikar-Savkar',native:'भिकार-सावकार',sizes:[2,3,4,5,6],type:'Luck',rules:'Flip the top card of your blind packet. Jack, Queen, King, and Ace demand one, two, three, and four cards. A new court card transfers the penalty. Collect all cards to win. If the configured move limit is reached, the largest packet wins.',fields:{goal:field('Hand wins to win',1,1,20),cap:field('Move limit per hand',1500,100,10000)}},
  zhabbu: {name:'Zhabbu',native:'झब्बू',sizes:[3,4,5,6,7,8],type:'Shedding',rules:'Open each round with A♠. Follow suit when you can. With Single Zhabbu, play any one off-suit card when you cannot follow. With Gadderi Zhabbu (Group), choose an off-suit card to keep and give away all other cards of that suit. If you have only one card of a suit, you can give that card. The highest card of the led suit takes the whole table and the cards you give. The giver leads next, or the next player still holding cards if the giver went out. Play until one player has cards. With eight players, finishing order scores 7, 6, 5, 4, 3, 2, 1, 0. If several players go out on the same trick, their play order determines their places. If the last two players cannot finish because no suits match, fewer cards ranks first. If tied, the next leader ranks first. Each round has a winner. After five rounds, the highest total wins the match. Equal highest totals share first place.',fields:{}},
  gulam: {name:'Gulam Chor',native:'गुलाम चोर',sizes:[3,4,5,6],type:'Pairs',rules:'Matching ranks discard automatically. Draw a face-down card from your neighbour. The last player holding the unmatched Jack loses.',fields:{threeJacks:toggle('Use the 51-card variant',false),hands:field('Hands in a match',1,1,20)}},
  ladis: {name:'Ladis',native:'लडीस',sizes:[4],type:'Partnership',rules:'Choose Hukum after four cards. Both teams can raise the value of the hand with Vakkhai. The dealing team plays to clear its Kalya. Sixteen Kalya make one Ladoo.',fields:{debt:field('Starting Kalya',4,1,32),base:field('Base Kalya per hand',1,1,2),goal:field('Clearances to win',1,1,10),tieClears:toggle('On a counter-call, a 4–4 tie clears Kalya',false)}}
};
export const defaults = key => ({help:catalog[key].rules,...Object.fromEntries(
  Object.entries(catalog[key].fields).map(([name,definition])=>[name,definition.value])
)});
export function shuffle(cards) {
  const copy = [...cards];
  for (let i=copy.length-1;i>0;i--) {
    const j=randomInt(i+1);
    [copy[i],copy[j]]=[copy[j],copy[i]];
  }
  return copy;
}
const step = (g, seat, count=1) => (seat+count)%g.n;
const available = g => g.hands.flatMap((h,i)=>h.length?[i]:[]);
function nextActive(g, seat, active=available(g)) {
  for(let offset=1;offset<=g.n;offset++) {
    const next=step(g,seat,offset);
    if(active.includes(next)) return next;
  }
  return seat;
}
function deal(g,count) {
  for(let i=0;i<count && g.stock.length;i++) g.hands[step(g,g.dealer,i+1)].push(g.stock.pop());
}
const tricks = new Set(['saat','pach','mendhi','ladis','zhabbu']);
export const isTeam = key => key==='mendhi'||key==='ladis';
const cardRanks = Array.from({length:13},(_,i)=>i+1);
const total = values => values.reduce((a,b)=>a+b,0);
const withZeros = count => Array(count).fill(0);
const teamSeats=(g,team)=>g.hands.flatMap((_,seat)=>seat%2===team?[seat]:[]);
// Deal metadata describes public card counts. Values stay in their existing views.
function openingDeal(game,counts=game.hands.map(hand=>hand.length)){
  game.tableDeal={id:game.dealId??randomUUID(),stage:'opening',counts};
  return game;
}
export const zhabbuRounds=5;
export function newGame(key,n,config,previous) {
  if(key==='poker')return openingDeal(newPoker(n,config,previous,shuffle));
  if(key==='fasterFinger')return openingDeal(newFasterFinger(n,config,previous),Array(n).fill(0));
  if(key==='fillFifteen')return openingDeal(newFillFifteen(n,config,previous),Array(n).fill(0));
  if(key==='sixSafe')return openingDeal(newSix(n,config,previous,shuffle),Array(n).fill(1));
  const repeat=previous && !previous.matchWinners.length &&
    !(key==='mendhi'&&!previous.maxTricks) && !(key==='zhabbu'&&!previous.exitOrder);
  const g={key,n,config,dealer:repeat?previous.nextDealer:randomInt(n),turn:0,phase:'play',
    hands:Array.from({length:n},()=>[]),piles:Array.from({length:n},()=>[]),
    points:repeat?[...previous.points]:withZeros(isTeam(key)?2:n),
    history:repeat?[...previous.history]:[],matchWinners:[],won:withZeros(n),tens:[0,0],
    center:[],layout:[],stock:[],trump:null,notice:'',moves:0};
  g.nextDealer=step(g,g.dealer);
  g.turn=step(g,g.dealer);
  let cards=standard;
  if(key==='saat'||key==='pach') cards=shortDeck;
  if(key==='ladis') cards=standard.filter(c=>high(c)>=7);
  if(key==='mendhi'){
    cards=standard.filter(c=>n===4?high(c)>=7:rank(c)!==2);
    g.maxTricks=cards.length/n;
    g.capturedTens=[[],[]];
    g.setters=repeat?[...previous.setters]:[null,null];
    if(repeat)g.turn=previous.nextSetter;
    g.setters[g.turn%2]=g.turn;
  }
  if(key==='zhabbu')g.exitOrder=[];
  if(key==='gulam') cards=standard.filter(c=>rank(c)!==11||(config.threeJacks?c!=='11♣':c==='11♠'));
  if(key==='rummy'||(key==='bluff'&&n>=6)) cards=standard.flatMap(c=>[c+':1',c+':2']);
  if(key==='rummy') cards=[...cards,'0★:1','0★:2'];
  g.stock=shuffle(cards);
  if(['saat','pach','mendhi','ladis'].includes(key)){
    deal(g,(key==='ladis'?4:5)*n);
    g.phase='hukum'; g.caller=g.turn;
    if(key==='saat') g.quotas=g.hands.map((_,i)=>i===g.dealer?7:8);
    if(key==='pach') {
      g.quotas=g.hands.map((_,i)=>i===g.dealer?2:i===g.caller?5:3);
    }
    if(key==='ladis') g.debts=repeat?[...previous.debts]:[config.debt,config.debt];
  } else if(key==='rummy') {
    deal(g,13*n);
    g.cut=g.stock.pop(); g.discard=[g.stock.pop()]; g.phase='draw';
    g.drops={}; g.drawn=withZeros(n);
  } else {
    deal(g,g.stock.length);
    if(['badaam','bluff','zhabbu'].includes(key)) {
      const opening=key==='badaam'?'7♥':'1♠';
      const holders=g.hands.flatMap((h,i)=>h.some(c=>c.split(':')[0]===opening)?[i]:[]);
      g.turn=holders[randomInt(holders.length)];
    }
    if(key==='bluff') {g.claim=1;g.passes=0;}
    if(key==='gulam') {
      openingDeal(g);
      for(let seat=0;seat<n;seat++) pair(g,seat);
      g.turn=nextActive(g,g.dealer);
      if(total(g.hands.map(h=>h.length))===1) finish(g,[],g.turn,'Unmatched Jack');
    }
  }
  if(key==='badaam')scheduleBadaamTurn(g,Date.now());
  return g.tableDeal?g:openingDeal(g);
}
function finish(g,winners,loser=null,notice='',delta=null) {
  g.phase='result'; g.notice=notice; g.loser=loser; g.handWinners=winners;
  if(!delta) {
    delta=withZeros(g.points.length);
    for(const i of winners) delta[isTeam(g.key)?i%2:i]=1;
    if(loser!==null) delta[loser]=1;
  }
  g.points=g.points.map((p,i)=>p+delta[i]);
  const score={delta,winners,loser,notice};
  if(g.quotas)score.tricks=g.won.map((count,i)=>[count,g.quotas[i]]);
  if(g.key==='badaam')score.leftoverRanks=g.hands.map(hand=>hand.map(rank));
  g.history.push(score);
  const atTarget=g.key==='zhabbu'?g.history.length>=zhabbuRounds:g.config.hands ? g.history.length>=g.config.hands : g.points.some(p=>p>=g.config.goal);
  if(atTarget && (g.key!=='mendhi'||g.points[0]!==g.points[1])) {
    const low=['badaam','rummy','gulam'].includes(g.key);
    const best=(low?Math.min:Math.max)(...g.points);
    g.matchWinners=g.hands.flatMap((_,i)=>g.points[isTeam(g.key)?i%2:i]===best?[i]:[]);
  }
}
function chooseHukum(g,value) {
  if(g.key==='mendhi'){
    g.hiddenTrump=value;
    g.trumpOwner=g.turn;
    g.hands[g.turn].splice(g.hands[g.turn].indexOf(value),1);
  } else g.trump=value;
  const countsBefore=g.hands.map(hand=>hand.length);
  g.phase='play';
  if(g.key==='saat'){
    for(let j=0;j<5;j++) for(const i of [g.caller,g.dealer]) g.piles[i].push([null,g.stock.pop()]);
    for(let j=0;j<5;j++) for(const i of [g.caller,g.dealer]) g.piles[i][j][0]=g.stock.pop();
  } else {
    deal(g,g.stock.length);
    if(g.key==='mendhi') g.hukumRevealed=false;
    if(g.key==='ladis'){
      g.phase='raise'; g.stake=g.config.base; g.raisePasses=0;
    }
  }
  g.tableDeal={id:g.tableDeal?.id??randomUUID(),stage:g.key==='saat'?'tableau':'remaining',
    counts:g.key==='saat'?Array(g.n).fill(10):g.hands.map((hand,i)=>hand.length-countsBefore[i])};
}
function advancePull(g) {
  const order=g.hands.map((_,i)=>step(g,g.dealer,i+1));
  const winner=order.find(i=>g.pullBalance[i]>0), loser=order.find(i=>g.pullBalance[i]<0);
  if(winner===undefined||loser===undefined){
    g.phase='play'; g.turn=g.caller; return;
  }
  g.phase='pull'; g.turn=winner; g.pullFrom=loser;
  const hand=g.hands[loser];
  g.pulled=hand.splice(randomInt(hand.length),1)[0];
  g.hands[winner].push(g.pulled);
}
function revealHukum(g){
  g.trump=suit(g.hiddenTrump);
  g.hands[g.trumpOwner].push(g.hiddenTrump);
  g.hiddenTrump=null;
  g.trumpFrom=g.center.length;
}
function mendhiAchievements(history){
  const counts=Array.from({length:2},()=>({kot:0,bavani:0}));
  for(const entry of history){
    const award=entry.award??({'Sweep · all tens and tricks':'bavani','Mendhikot · all four tens':'kot'})[entry.notice];
    const team=entry.winners[0]%2;
    if(award&&counts[team])counts[team][award]++;
  }
  return counts;
}
function scoreTricks(g){
  if(g.key==='saat'||g.key==='pach'){
    const net=g.won.map((n,i)=>n-g.quotas[i]);
    const delta=net.map(n=>Math.max(0,n));
    finish(g,delta.flatMap((p,i)=>p>0?[i]:[]),null,'Tricks against quota',delta);
  } else if(g.key==='mendhi') {
    const teamTricks=[0,1].map(team=>total(teamSeats(g,team).map(seat=>g.won[seat])));
    const edge=(g.tens[0]-g.tens[1])||(teamTricks[0]-teamTricks[1]);
    const team=edge===0?g.caller%2:edge>0?0:1;
    const delta=[0,0];
    const award=g.tens[team]===4?(teamTricks[1-team]===0?'bavani':'kot'):null;
    delta[team]=award==='bavani'?5:award==='kot'?4:g.tens[team]===3?1:0;
    g.setters??=[g.caller%2===0?g.caller:null,g.caller%2===1?g.caller:null];
    g.nextSetter=g.setters[team]===null?step(g,g.caller):step(g,g.setters[team],2);
    g.nextDealer=step(g,g.nextSetter,g.n-1);
    g.hukumNext={seat:g.nextSetter,team,teamTricks,reason:g.tens[0]!==g.tens[1]?'tens':edge?'tricks':'tie'};
    const notice=award==='bavani'?'Bavani · all four tens and every trick':
      award==='kot'?'Kot · all four tens':'Tens captured: '+g.tens.join('–');
    finish(g,teamSeats(g,team),null,notice,delta);
    if(award)g.history.at(-1).award=award;
  } else {
    const team=g.dealer%2, count=g.won[team]+g.won[team+2];
    const blocked=g.counter && count===4 && !g.config.tieClears;
    const down=count>=4&&!blocked;
    if(!blocked) g.debts[team]=Math.max(0,g.debts[team]+(down?-g.stake:g.stake));
    const cleared=g.debts[team]===0;
    g.nextDealer=cleared?step(g,g.dealer):g.dealer;
    if(cleared) g.debts[team]=g.config.debt;
    finish(g,cleared?[team,team+2]:[],null,
      blocked?'4–4 after counter-Vakkhai. Debt stays the same.':cleared?'Kalya cleared.':(down?'Kalya reduced.':'Kalya added.'));
  }
}
function permanentSevens(game) {
  return ['saat', 'pach'].includes(game.key) && game.config.topSeven === true;
}
export function trickStrength(game, card, led, index=game.center.length) {
  if (permanentSevens(game)) {
    if (card === '7♥') return 100;
    if (card === '7♠') return 99;
  }
  const trump=index>=(game.trumpFrom??0)&&suit(card)===game.trump;
  return (trump ? 60 : suit(card) === led ? 30 : 0) + high(card);
}
function trickReason(game, card, led, plays, index) {
  if (permanentSevens(game) && ['7♥', '7♠'].includes(card)) return 'Permanent top trump';
  if (suit(card) === game.trump && index>=(game.trumpFrom??0)) return 'Highest Hukum played';
  return plays.length > 1 ? 'Highest card of the led suit' : 'Led suit';
}
function playTrick(g,card,extra=[]){
  const seat=g.turn, hand=g.hands[seat], pile=g.piles[seat].findIndex(p=>p[0]===card);
  if(hand.includes(card)) hand.splice(hand.indexOf(card),1);
  else if(g.piles[seat][pile].length>1) g.piles[seat][pile][0]=null;
  else g.piles[seat][pile].shift();
  if(g.key==='zhabbu'&&!g.center.length) g.trickSize=available(g).filter(i=>i!==seat).length+1;
  g.center.push({seat,card,pile});
  for(const given of extra){hand.splice(hand.indexOf(given),1);g.center.push({seat,card:given,pile:-1});}
  const led=suit(g.center[0].card);
  const broken=g.key==='zhabbu'&&suit(card)!==led;
  if(!broken&&g.center.length<(g.key==='zhabbu'?g.trickSize:g.n)){
    g.turn=g.key==='zhabbu'?nextActive(g,seat):step(g,seat);
    return;
  }
  const winningIndex=g.center.reduce((best,item,index)=>
    trickStrength(g,item.card,led,index)>trickStrength(g,g.center[best].card,led,best)?index:best,0);
  const winningPlay=g.center[winningIndex];
  const winner = winningPlay.seat;
  g.last = { cards: g.center.map(item => item.card), seat: winner };
  g.lastTrick = {
    plays: g.center.map(({ seat, card }) => ({ seat, card })),
    winner,
    reason: trickReason(g, winningPlay.card, led, g.center,winningIndex),
    pickedUp: broken
  };
  g.won[winner]++;
  for(const item of g.center) if(item.pile>=0){
    const pileCards=g.piles[item.seat][item.pile];
    if(pileCards.length) pileCards[0]=pileCards.pop();
  }
  if(g.key==='mendhi'){
    const tens=g.center.filter(item=>rank(item.card)===10).map(item=>item.card);
    g.lastTrick.tens=tens;
    (g.capturedTens??=[[],[]])[winner%2].push(...tens);
    g.tens[winner%2]+=tens.length;
  }
  if(broken) {
    g.hands[winner].push(...g.center.map(item=>item.card));
    g.notice='Zhabbu: seat '+(winner+1)+' picks up the trick.';
  } else g.notice='';
  g.center=[];
  if(g.key==='mendhi')delete g.trumpFrom;
  if(g.key==='zhabbu'){
    const live=available(g);
    g.exitOrder??=[];
    for(const {seat:played} of g.lastTrick.plays){
      if(!live.includes(played)&&!g.exitOrder.includes(played))g.exitOrder.push(played);
    }
    const lead=broken?seat:winner;
    g.turn=live.includes(lead)?lead:nextActive(g,lead);
    const remaining=live.flatMap(player=>g.hands[player]);
    const blocked=live.length===2&&new Set(remaining.map(suit)).size===remaining.length&&
      g.hands[live.find(player=>player!==g.turn)].length>1;
    if(blocked) {
      const ranked=live.sort((a,b)=>g.hands[a].length-g.hands[b].length||Number(b===g.turn)-Number(a===g.turn));
      g.exitOrder.push(ranked[0]);
      finishZhabbu(g,ranked[1],'No matching suits · finished by cards remaining');
    } else if(live.length<=1)finishZhabbu(g,live[0]??null,'Zhabbu · final places');
  } else if(total(g.won)===(g.key==='saat'?15:g.key==='pach'?10:g.key==='mendhi'?(g.maxTricks??13):8)) scoreTricks(g);
  else g.turn=winner;
}
function finishZhabbu(g,last,notice){
  if(last!==null&&!g.exitOrder.includes(last))g.exitOrder.push(last);
  const delta=withZeros(g.n);
  g.exitOrder.forEach((player,place)=>{delta[player]=g.n-1-place;});
  finish(g,[g.exitOrder[0]],last,notice,delta);
}
function pair(g,seat){
  const hand=g.hands[seat], kept=[];
  for(const c of hand){
    const other=kept.findIndex(k=>rank(k)===rank(c));
    if(other>=0){ g.last={cards:[kept[other],c],seat}; kept.splice(other,1); }
    else kept.push(c);
  }
  g.hands[seat]=shuffle(kept);
}
function flip(g){
  const seat=g.turn,card=g.hands[seat].shift();
  g.center.push({seat,card});
  g.last={cards:[card],seat}; g.moves++;
  const r=rank(card), penalty=r===1?4:Math.max(0,r-10);
  if(penalty){g.collector=seat;g.penalty=penalty;}
  else if(g.penalty) g.penalty--;
  // A number card continues the same player's payment until it is satisfied.
  let next=!penalty&&g.penalty&&g.hands[seat].length ? seat : nextActive(g,seat);
  if(g.collector!==undefined && (!g.penalty || next===g.collector || !available(g).length || (!penalty&&!g.hands[seat].length))){
    next=g.collector;
    g.hands[next].push(...g.center.map(item=>item.card));
    g.collector=undefined;g.penalty=0;g.center=[];
  }
  const remaining=available(g);
  if(remaining.length===1&&g.collector===undefined){
    g.hands[remaining[0]].push(...g.center.map(item=>item.card));
    g.center=[];
    finish(g,remaining,null,'Savkar');
  } else if(g.moves>=g.config.cap){
    const biggest=Math.max(...g.hands.map((h,i)=>h.length+(g.collector===i?g.center.length:0)));
    const winners=g.hands.flatMap((h,i)=>h.length+(g.collector===i?g.center.length:0)===biggest?[i]:[]);
    finish(g,winners,null,g.moves>=g.config.cap?'Move limit reached. Largest packet wins.':'Savkar');
  } else g.turn=next;
}
function bluffResolve(g, challenger){
  const {seat,cards,rank:claim}=g.lastClaim;
  g.phase='play';g.deadline=null;
  if(challenger===undefined){
    if(!g.hands[seat].length) finish(g,[seat],null,'Final claim survived.');
    else g.turn=step(g,seat);
    return;
  }
  const honest=cards.every(c=>rank(c)===claim);
  const recipient=honest?challenger:seat;
  g.challengeResult={seat,claim,cards,recipient,until:Date.now()+2300};
  g.hands[recipient].push(...g.center.map(item=>item.card));
  g.last={cards,seat};
  g.center=[];g.claim=null;g.passes=0;
  g.notice=honest?'The claim was true. Challenger takes the pile.':'Bluff caught. The claimant takes the pile.';
  if(!g.hands[seat].length) finish(g,[seat],null,g.notice);
  else g.turn=honest?seat:challenger;
}
function rummyFinish(g,winner){
  const delta=g.hands.map((hand,i)=>i===winner?0:g.drops[i]??analyseRummy(hand,g.cut).penalty);
  finish(g,winner===null?[]:[winner],null,winner===null?'Draw pile exhausted.':'Valid declaration',delta);
}
function rummyPlay(g,move,value){
  const seat=g.turn,hand=g.hands[seat];
  if(move==='drop'){
    g.drops[seat]=g.drawn[seat]?g.config.middleDrop:g.config.firstDrop;
  } else if(move==='draw'){
    if(value==='stock'&&!g.stock.length){
      const top=g.discard.pop();
      g.stock=shuffle(g.discard);g.discard=[top];
    }
    if(value==='stock'&&!g.stock.length){rummyFinish(g,null);return;}
    const c=(value==='stock'?g.stock:g.discard).pop();
    hand.push(c);g.taken=value==='open'?c:null;g.drawn[seat]++;
    if(total(g.drawn)>=160){
      g.discard.push(hand.pop());rummyFinish(g,null);g.notice='Draw limit reached. Penalties settled.';return;
    }
    g.phase='discard';return;
  } else {
    const rest=hand.filter(c=>c!==value);
    if(move==='show'){
      const analysis=analyseRummy(rest,g.cut);
      if(analysis.winning) {
        g.hands[seat]=rest;g.declared=analysis.winning;
        rummyFinish(g,seat);return;
      }
      g.drops[seat]=80;
      g.notice='Invalid Show. Seat '+(seat+1)+' receives 80 points.';
      g.discard.push(value);g.hands[seat]=rest;
    }else{
      g.discard.push(value);g.hands[seat]=rest;
    }
  }
  const active=g.hands.flatMap((_,i)=>Object.hasOwn(g.drops,i)?[]:[i]);
  if(active.length===1){rummyFinish(g,active[0]);return;}
  g.turn=nextActive(g,seat,active);g.phase='draw';g.taken=null;
}
export function options(g,seat) {
  if(g?.key==='poker')return pokerOptions(g,seat);
  if(g?.key==='fasterFinger')return fffOptions(g,seat);
  if(g?.key==='fillFifteen')return fillFifteenOptions(g,seat);
  if(g?.key==='sixSafe')return sixOptions(g,seat);
  if(!g||g.phase==='result') return {};
  if(g.phase==='challenge') return seat===g.lastClaim.seat?{}:{challenge:true};
  if(g.turn!==seat) return {};
  const hand=g.hands[seat];
  if(g.phase==='hukum') return g.key==='mendhi'?{hide:hand}:{hukum:suits};
  if(g.phase==='pull') return {return:hand.filter(c=>c!==g.pulled)};
  if(g.phase==='raise') return {raise:g.lastRaise===seat%2?[]:[4,8,16].filter(n=>n>g.stake),continue:true};
  if(tricks.has(g.key)){
    let cards=[...hand,...g.piles[seat].map(p=>p[0]).filter(Boolean)];
    if(g.key==='zhabbu'&&!g.last&&!g.center.length) return {play:['1♠']};
    if(g.center.length){
      const same=cards.filter(c=>suit(c)===suit(g.center[0].card));
      if(same.length) cards=same;
      else if(g.key==='zhabbu'&&g.config.multi){
        const singleton=card=>cards.filter(c=>suit(c)===suit(card)).length===1;
        return {play:cards.filter(singleton),keep:cards.filter(card=>!singleton(card))};
      }else if(g.key==='mendhi'&&g.hiddenTrump)return {revealHukum:true};
    }
    return g.key==='mendhi'&&g.hiddenTrump&&seat===g.trumpOwner&&!cards.length?
      {revealHukum:true}:{play:cards};
  }
  if(g.key==='badaam'){
    const cards=g.layout.length?hand.filter(c=>rank(c)===7||g.layout.some(old=>suit(old)===suit(c)&&Math.abs(rank(old)-rank(c))===1)):['7♥'];
    return cards.length?{play:cards}:{pass:true};
  }
  if(g.key==='bluff') return {claim:g.claim?[g.claim]:cardRanks,pass:g.center.length>0};
  if(g.key==='bhikar') return {flip:true};
  if(g.key==='gulam') {
    const from=nextActive(g,seat);
    return {take:g.hands[from].map((_,i)=>i),from};
  }
  if(g.phase==='draw') return {draw:g.discard.length?['stock','open']:['stock'],drop:true};
  return {discard:hand.filter(c=>c!==g.taken),show:hand.filter(c=>c!==g.taken)};
}
const badaamTurnDelay=3000;
function scheduleBadaamTurn(g,now,legal=options(g,g.turn)){
  if(legal.pass)g.passAt??=now+badaamTurnDelay;
  if(legal.play?.length===1)g.playAt??=now+badaamTurnDelay;
}
export const badaamTurnId=g=>g.tableDeal?.id+':'+(g.moves??0);
export function move(g,seat,action,value,now=Date.now()) {
  if(g.key==='poker')return pokerMove(g,seat,action,value);
  if(g.key==='fasterFinger')return fffMove(g,seat,action,value,now);
  if(g.key==='fillFifteen')return fillFifteenMove(g,seat,action,value);
  if(g.key==='sixSafe')return sixMove(g,seat,action,value);
  const available=options(g,seat), allowed=available[action];
  if(action==='play'&&available.revealHukum)throw Error('Reveal Hukum before playing a card.');
  if(action==='claim'){
    if(!allowed?.includes(value?.rank)||!Array.isArray(value.cards)||!value.cards.length||value.cards.length>4||
      new Set(value.cards).size!==value.cards.length||!value.cards.every(c=>g.hands[seat].includes(c))) throw Error('Select one to four cards and a valid claim.');
  }else if(allowed!==true && (!Array.isArray(allowed)||!allowed.includes(value))) throw Error('That move is unavailable.');
  if(action==='hukum'||action==='hide') chooseHukum(g,value);
  else if(action==='revealHukum')revealHukum(g);
  else if(action==='return'){
    g.hands[seat].splice(g.hands[seat].indexOf(value),1);
    g.hands[g.pullFrom].push(value);g.pullBalance[seat]--;g.pullBalance[g.pullFrom]++;
    advancePull(g);
  }else if(action==='raise'||action==='continue'){
    if(action==='raise'){
      if(g.lastRaise===seat%2) throw Error('Only the other team can counter.');
      g.counter=seat%2===g.dealer%2&&g.lastRaise!==undefined;
      g.lastRaise=seat%2;g.stake=value;g.raisePasses=0;
    } else g.raisePasses++;
    if(g.raisePasses===2||g.stake===16) {g.phase='play';g.turn=g.caller;}
    else g.turn=g.turn===g.caller?g.dealer:g.caller;
  }else if(action==='keep'){
    const give=g.hands[seat].filter(card=>card!==value&&suit(card)===suit(value));
    playTrick(g,give[0],give.slice(1));
  }else if(tricks.has(g.key)) playTrick(g,value);
  else if(g.key==='badaam'){
    delete g.passAt;
    delete g.playAt;
    g.moves=(g.moves??0)+1;
    g.recentPlays=[...(g.recentPlays??[]),{seat,card:action==='play'?value:null}].slice(-6);
    if(action==='play'){
      g.hands[seat].splice(g.hands[seat].indexOf(value),1);g.layout.push(value);
      if(!g.hands[seat].length){finish(g,[seat],null,'Hand emptied',g.hands.map(h=>total(h.map(rank))));return;}
    }
    g.turn=step(g,seat);
    scheduleBadaamTurn(g,now);
  }else if(g.key==='bluff'){
    if(action==='challenge') bluffResolve(g,seat);
    else if(action==='pass'){
      g.passes++;
      if(g.passes===g.n-1) {g.turn=g.lastClaim.seat;g.center=[];g.claim=null;g.passes=0;}
      else g.turn=step(g,seat);
    }else{
      g.hands[seat]=g.hands[seat].filter(c=>!value.cards.includes(c));
      g.center.push(...value.cards.map(card=>({seat,card})));
      g.claim=value.rank;g.lastClaim={seat,cards:value.cards,rank:value.rank};g.passes=0;
      g.phase='challenge';g.deadline=Date.now()+g.config.seconds*1000;g.notice='';g.last=null;g.challengeResult=null;g.moves++;
    }
  }else if(g.key==='bhikar') flip(g);
  else if(g.key==='gulam'){
    g.hands[seat].push(g.hands[available.from].splice(value,1)[0]);pair(g,seat);
    if(total(g.hands.map(h=>h.length))===1) finish(g,[],availableSeats(g)[0],'Unmatched Jack');
    else g.turn=nextActive(g,seat);
  }else rummyPlay(g,action,value);
}
const availableSeats = available;
export function tick(g,now=Date.now(),autoPlay=true){
  if(g?.key==='fasterFinger')return fffTick(g,now);
  if(g?.key==='poker')return pokerTick(g,now);
  if(g?.key==='badaam'){
    const legal=options(g,g.turn);
    scheduleBadaamTurn(g,now,legal);
    if(legal.pass&&now>=g.passAt){move(g,g.turn,'pass',undefined,now);return true;}
    if(autoPlay&&legal.play?.length===1&&now>=g.playAt){move(g,g.turn,'play',legal.play[0],now);return true;}
  }
  if(g?.phase==='challenge'&&now>=g.deadline){bluffResolve(g);return true;}
  return false;
}
function matchTarget({key,config,initial}){
  const {goal,hands}=config;
  if(key==='poker')return hands?
    {label:hands===1?'Most chips after {0} hand':'Most chips after {0} hands',value:hands}:
    {label:'Win all {0} chips',value:total(initial)};
  if(key==='badaam')return {label:'{0} lost lives limit · lowest wins',value:goal};
  if(key==='rummy'||key==='gulam')return {
    label:hands===1?'Lowest total after {0} hand':'Lowest total after {0} hands',value:hands
  };
  if(key==='fasterFinger')return {label:'{0} points to win',value:goal??20};
  if(key==='fillFifteen')return {label:'{0} points to win',value:config.range/5};
  if(key==='zhabbu')return {label:'Highest total after {0} rounds',value:zhabbuRounds};
  if(key==='mendhi')return {label:'Lead with {0}+ team points',value:goal};
  if(key==='ladis')return {label:goal===1?'{0} clearance to win':'{0} clearances to win',value:goal};
  if(key==='bluff'||key==='bhikar')return {label:goal===1?'{0} hand win needed':'{0} hand wins needed',value:goal};
  return {label:goal===1?'{0} point to win':'{0} points to win',value:goal};
}
export function gameView(g,seat){
  const target=matchTarget(g);
  if(g.key==='poker')return {...pokerView(g,seat),tableDeal:g.tableDeal,target};
  if(g.key==='fasterFinger')return {...fffView(g,seat),tableDeal:g.tableDeal,target};
  if(g.key==='fillFifteen')return {...fillFifteenView(g,seat),tableDeal:g.tableDeal,target};
  if(g.key==='sixSafe')return {...sixView(g,seat),tableDeal:g.tableDeal,target};
  const {key,phase,turn,dealer,points,matchWinners,handWinners,loser,notice,config}=g;
  const history=key==='badaam'?g.history.map(({leftoverRanks,...entry})=>
    leftoverRanks?{...entry,yourRanks:leftoverRanks[seat]}:entry):g.history;
  return {key,phase,turn,dealer,points,matchWinners,handWinners,history,loser,notice,help:config.help,tableDeal:g.tableDeal,target,
    ...(key==='badaam'?{recentPlays:g.recentPlays??[],passAt:g.passAt,
      ...(turn===seat&&phase==='play'?{playAt:g.playAt,turnId:badaamTurnId(g)}:{})}:{}),
    ...(key==='zhabbu'?{roundLimit:zhabbuRounds}:{}),
    ...(key==='mendhi'?{maxTricks:g.maxTricks??13,achievements:mendhiAchievements(history)}:{}),
    hand:key==='bhikar'?[]:g.hands[seat],counts:g.hands.map(h=>h.length),layout:g.layout,
    options:options(g,seat),center:key==='bluff'?[]:g.center.slice(-13),pileCount:g.center.length,
    covered:g.piles.map(list=>list.map(p=>({card:p[0]??null,back:p.length>0,under:p.length>1}))),
    trump:g.trump,trumpCard:g.trumpOwner===seat?g.hiddenTrump:null,last:g.last,lastTrick:g.lastTrick,topSeven:permanentSevens(g),
    won:g.won,quotas:g.quotas,exitOrder:g.exitOrder,multi:g.config.multi,tens:g.tens,capturedTens:g.capturedTens,hukumNext:g.hukumNext,debts:g.debts,stake:g.stake??g.config.base,penalty:g.penalty,
    challengeResult:g.challengeResult,claim:g.lastClaim?{seat:g.lastClaim.seat,rank:g.lastClaim.rank,count:g.lastClaim.cards.length}:null,
    deadline:g.deadline,pulled:g.phase==='pull'&&g.turn===seat?g.pulled:null,
    cut:g.cut,rummyOut:key==='rummy'&&Object.hasOwn(g.drops,seat),discard:g.discard?.at(-1),stockCount:key==='rummy'?g.stock.length:undefined,declared:g.declared};
}
export function spectatorView(g){
  if(g.key==='fasterFinger')return {...fffView(g,-1),target:matchTarget(g)};
  const {key,phase,turn,points,tens,won,matchWinners,handWinners}=g;
  const view={phase,turn,points,matchWinners,handWinners,round:g.history.length+(phase==='result'?0:1),target:matchTarget(g),
    counts:g.hands?.map((hand,i)=>key==='poker'&&g.folded[i]?0:hand.length)};
  if(key==='poker')return {...view,board:g.board,pot:total(g.contributed),paused:g.pausedAt!=null,...(phase==='result'?pokerPublicResult(g):{})};
  if(key==='sixSafe')return {...view,lines:g.lines};
  if(key==='fillFifteen'){
    const {forced,repeatPasses,repeatedDraw,lastAction,skippedDraws}=fillFifteenView(g,-1);
    return {...view,boards:g.boards,number:g.number,range:g.range,forced,repeatPasses,repeatedDraw,lastAction,skippedDraws};
  }
  if(key==='badaam')return {...view,layout:g.layout};
  if(key==='rummy')return {...view,discard:g.discard.at(-1)};
  if(key==='bluff')return {...view,pileCount:g.center.length,claim:g.claim};
  if(tricks.has(key))return {...view,trump:g.trump,center:g.center.map(({seat,card})=>({seat,card})),
    lastTrick:g.lastTrick,...(key==='mendhi'?{tens,won}:{}),
    ...(key==='saat'?{covered:g.piles.map(piles=>piles.map(pile=>pile[0]).filter(Boolean))}:{})};
  return view;
}
export function botMove(g,seat){
  if(g.key==='poker')return pokerBot(g,seat);
  if(g.key==='fasterFinger')return null;
  if(g.key==='fillFifteen')return fillFifteenBot(g,seat);
  if(g.key==='sixSafe')return sixBot(g,seat);
  const o=options(g,seat), hand=g.hands[seat];
  if(o.hukum||o.hide){
    const trump=suits.map(s=>[s,total(hand.filter(c=>suit(c)===s).map(c=>1+Math.max(0,high(c)-9)/5))])
      .sort((a,b)=>b[1]-a[1])[0][0];
    return o.hide?['hide',hand.find(c=>suit(c)===trump)]:['hukum',trump];
  }
  if(o.return) return ['return',[...o.return].sort((a,b)=>high(a)-high(b))[0]];
  if(o.continue) return o.raise.length&&g.lastRaise!==seat%2&&hand.filter(c=>high(c)>=12||suit(c)===g.trump).length>=6?['raise',o.raise[0]]:['continue'];
  if(g.key==='zhabbu'&&(o.play||o.keep)){
    if(o.keep?.length)return ['keep',o.keep[randomInt(o.keep.length)]];
    const gave=g.lastTrick?.pickedUp&&g.lastTrick.plays.at(-1).seat===seat;
    if(gave&&!g.center.length){
      const lastSuit=suit(g.lastTrick.plays.at(-1).card);
      const same=o.play.find(card=>suit(card)===lastSuit);
      if(same)return ['play',same];
    }
    return ['play',o.play[randomInt(o.play.length)]];
  }
  if(o.revealHukum)return ['revealHukum'];
  if(o.play){
    const sorted=[...o.play].sort((a,b)=>high(a)-high(b));
    if(g.key==='badaam') return ['play',sorted.at(-1)];
    const led=g.center[0]?.card, current=Math.max(-1,...g.center.map((item,index)=>trickStrength(g,item.card,suit(led),index)));
    const winner=led?sorted.find(c=>trickStrength(g,c,suit(led))>current):null;
    return ['play',winner??(led?sorted[0]:sorted.at(-1))];
  }
  if(o.challenge){
    const copies=g.n>=6?8:4;
    if(g.lastClaim.cards.length+hand.filter(c=>rank(c)===g.lastClaim.rank).length>copies||
       (g.hands[g.lastClaim.seat].length===0?randomInt(2)===0:randomInt(9)===0)) return ['challenge'];
    return null;
  }
  if(o.claim){
    const claim=o.claim.length===1?o.claim[0]:rank(hand[0]);
    const honest=hand.filter(c=>rank(c)===claim);
    if(!honest.length&&o.pass&&randomInt(3)!==0) return ['pass'];
    return ['claim',{rank:claim,cards:honest.length?honest.slice(0,4):[hand[randomInt(hand.length)]]}];
  }
  if(o.pass) return ['pass'];
  if(o.flip) return ['flip'];
  if(o.take) return ['take',o.take[randomInt(o.take.length)]];
  if(o.draw){
    const c=g.discard.at(-1);
    const helpful=c&&hand.some(h=>rank(h)===rank(c)||(suit(h)===suit(c)&&Math.abs(high(h)-high(c))<=2));
    return ['draw',helpful?'open':'stock'];
  }
  if(o.discard){
    const all=analyseRummy(hand,g.cut);
    const winning=o.show.find(card=>all.discards.includes(card));
    if(winning) return ['show',winning];
    const cost=c=>rank(c)===0||rank(c)===(rank(g.cut)||1)?100:hand.filter(h=>h!==c&&
      (rank(h)===rank(c)||(suit(h)===suit(c)&&Math.abs(high(h)-high(c))<=2))).length*12-high(c);
    return ['discard',[...o.discard].sort((a,b)=>cost(a)-cost(b))[0]];
  }
  return null;
}
