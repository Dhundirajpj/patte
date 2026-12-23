// Faster Finger First — authoritative, serializable human and bot question rounds.
import {randomUUID,randomInt} from 'node:crypto';
import {questionBank,categories,legacyQuestionCount,isPlayableQuestion,answerKeys,playableQuestionBank} from './faster-finger-questions.mjs';
import {normalizeQuizSettings,includesGenre,fffQuestionDifficulty,fffAcceptedAnswer,fffRotationEnded,FFF_LEVELS} from './faster-finger-settings.mjs';
export {categories};
export const FFF_GOAL=20, FFF_SECONDS=10;
export const fffSizes=Array.from({length:24},(_,i)=>i+2);
const validAnswer=value=>typeof value==='string'&&value.trim()&&value.length<=160;
function shuffle(values){
 const copy=[...values];for(let i=copy.length-1;i>0;i--){const j=randomInt(i+1);[copy[i],copy[j]]=[copy[j],copy[i]];}return copy;
}
const difficultyRevision=3;
const buckets=Array.from({length:3},()=>categories.map(()=>[]));
questionBank.forEach((q,i)=>{if(isPlayableQuestion(q))buckets[fffQuestionDifficulty(q)][q.category].push(i);});
function pool(config,used=[]){
 const seen=new Set(used.flatMap(i=>questionBank[i]?answerKeys(questionBank[i]):[])),{genreMask,questionDifficulty}=config;
 const levels=[questionDifficulty];
 const deck=[];
 // Use only the requested difficulty; balance the selected genres.
 for(const level of levels){
  let groups=buckets[level].flatMap((indices,c)=>c&&includesGenre(genreMask,c)?[shuffle(indices.filter(i=>!answerKeys(questionBank[i]).some(k=>seen.has(k))))]:[]).filter(g=>g.length);
  while(groups.length){
   for(const group of shuffle(groups)){
    let i;while(group.length){const candidate=group.pop();if(!answerKeys(questionBank[candidate]).some(k=>seen.has(k))){i=candidate;break;}}
    if(i!==undefined){deck.push(i);for(const k of answerKeys(questionBank[i]))seen.add(k);}
   }
   groups=groups.filter(group=>group.length);
  }
 }
 return deck.reverse();
}
function previousUsed(previous){
 if(Array.isArray(previous.usedQuestions))return [...previous.usedQuestions];
 // Existing v2.39.1 matches have an unused deck rather than a used ledger.
 const config=previous.config??{},remaining=new Set(previous.deck??[]);
 // Pre-ledger decks came from the old factual General pool; infer only from the
 // actual historical selection, not the migrated everyday-word mask.
 const oldMask=config.genreMask??(config.category>0?1<<(config.category-1):31);
 return questionBank.slice(0,previous.bankSize??legacyQuestionCount).flatMap((q,i)=>includesGenre(oldMask,q.category)&&!remaining.has(i)?[i]:[]);
}
export function newFasterFinger(n,rawConfig={},previous){
 if(!fffSizes.includes(n))throw Error('Choose 2–25 players.');
 const config=normalizeQuizSettings(rawConfig);
 const continuing=previous?.phase==='result'&&previous.n===n&&!previous.matchWinners.length&&!previous.exhausted;
 if(continuing)config.goal=normalizeQuizSettings(previous.config).goal;
 const used=continuing?previousUsed(previous):[];
 const oldConfig=continuing?normalizeQuizSettings(previous.config):null;
 const samePool=continuing&&previous.bankSize===questionBank.length&&previous.difficultyRevision===difficultyRevision&&Array.isArray(previous.usedQuestions)&&oldConfig.genreMask===config.genreMask&&oldConfig.questionDifficulty===config.questionDifficulty;
 const deck=samePool?[...previous.deck]:pool(config,used);
 if(!deck.length)throw Error('No unused questions remain for the selected genres and difficulty. Choose more genres, change difficulty or start a new match.');
 const question=deck.pop(),giver=continuing?(previous.giver+1)%n:0;
 return {key:'fasterFinger',n,config,bankSize:questionBank.length,difficultyRevision,deck,question,usedQuestions:[...used,question],giver,turn:giver,
 phase:'hint',phaseAt:Date.now(),stageId:0,roundId:randomUUID(),round:continuing?previous.round+1:1,points:continuing?[...previous.points]:Array(n).fill(0),
 released:[],votes:Array(n).fill(null),
 buzzSeat:null,deadline:null,clueAt:null,history:continuing?[...previous.history]:[],matchWinners:[],handWinners:[],notice:'',outcome:null};
}
export function fffOptions(g,seat){
 if(!g||!Number.isInteger(seat)||seat<0||seat>=g.n||g.phase==='result')return {};
 if((g.phase==='hint'||g.phase==='extra')&&seat===g.giver)return {release:[0,1,2].filter(i=>!g.released.includes(i))};
 if(g.phase==='buzz'&&seat!==g.giver)return {buzz:true,voteHint:g.released.length===1,votePass:true,clearVote:g.votes[seat]!==null};
 if(g.phase==='answer'&&seat===g.buzzSeat)return {answer:true};
 return {};
}
function settle(g,why,seat=null,guess=null){
 if(g.phase==='result')return;
 const delta=Array(g.n).fill(0),count=g.released.length;
 if(why==='correct')delta[seat]=count===1?2:1;
 if(why==='incorrect'||why==='timeout'){delta[seat]=-1;delta[g.giver]=count===1?1:2;}
 g.points=g.points.map((p,i)=>p+delta[i]);
 g.handWinners=delta.flatMap((p,i)=>p>0?[i]:[]);
 g.matchWinners=g.points.flatMap((p,i)=>p>=normalizeQuizSettings(g.config).goal?[i]:[]);
 // A depleted selected genre pool pauses for the host rather than repeating.
 g.poolExhausted=g.deck.length===0&&!g.matchWinners.length;
 if(!g.matchWinners.length&&(g.bankSize!==questionBank.length||g.difficultyRevision!==difficultyRevision))g.poolExhausted=pool(normalizeQuizSettings(g.config),previousUsed(g)).length===0;
 const usedKeys=g.poolExhausted?new Set(previousUsed(g).flatMap(i=>questionBank[i]?answerKeys(questionBank[i]):[])):null;
 g.exhausted=Boolean(usedKeys&&playableQuestionBank.every(q=>answerKeys(q).some(k=>usedKeys.has(k)))&&!g.matchWinners.length);
 g.outcome={why,seat,delta,answer:questionBank[g.question].answer,guess};
 g.notice=why==='correct'?'Correct answer':why==='incorrect'?'Incorrect answer':why==='timeout'?'Answer timed out':'Question passed';
 g.history.push({delta,winners:[...g.handWinners],notice:g.notice});
 g.phase='result';g.stageId++;g.deadline=null;g.votes.fill(null);
}
export function fffMove(g,seat,action,value,now=Date.now()){
 if(fffTick(g,now))return;
 const o=fffOptions(g,seat);if(!o[action])throw Error('This action is not available.');
 if(action==='release'){
  if(!o.release.includes(value))throw Error('Choose an unreleased hint.');
  g.released.push(value);g.clueAt=now;g.phase='buzz';g.phaseAt=now;g.stageId++;g.votes.fill(null);g.turn=g.giver;return;
 }
 if(action==='buzz'){
  g.buzzSeat=seat;g.turn=seat;g.deadline=now+FFF_SECONDS*1000;g.phase='answer';g.phaseAt=now;g.stageId++;g.votes.fill(null);return;
 }
 if(action==='answer'){
  if(!validAnswer(value))throw Error('Type an answer of up to 160 characters.');
  settle(g,fffAcceptedAnswer(questionBank[g.question],value)?'correct':'incorrect',seat,value.trim());return;
 }
 g.votes[seat]=action==='clearVote'?null:action==='voteHint'?'hint':'pass';
 const contestants=g.votes.filter((_,i)=>i!==g.giver);
 if(contestants.every(v=>v==='hint')){g.phase='extra';g.phaseAt=now;g.stageId++;g.votes.fill(null);g.turn=g.giver;}
 else if(contestants.every(v=>v==='pass'))settle(g,'passed');
}
export function fffTick(g,now=Date.now()){
 if(g?.phase==='answer'&&now>=g.deadline){settle(g,'timeout',g.buzzSeat);return true;}
 return false;
}
// Never include question index, deck, unused answers or unused clues in contestant views.
export function fffView(g,seat){
 const q=questionBank[g.question],giver=seat===g.giver,result=g.phase==='result',config=normalizeQuizSettings(g.config);
 const view={key:g.key,phase:g.phase,turn:g.turn,giver:g.giver,stageId:g.stageId,roundId:g.roundId,round:g.round,n:g.n,
  rotation:Math.floor((g.round-1)/g.n)+1,rotationQuestion:(g.round-1)%g.n+1,rotationEnded:fffRotationEnded(g),
  points:[...g.points],matchWinners:[...g.matchWinners],handWinners:[...g.handWinners],history:g.history,notice:g.notice,
  help:g.config.help,opening:q.opening,category:categories[q.category],questionBand:FFF_LEVELS[fffQuestionDifficulty(q)],
  selectedCategory:config.category,genreMask:config.genreMask,goal:config.goal,questionDifficulty:config.questionDifficulty,botSkill:config.botSkill,
  clues:g.released.map(i=>q.hints[i]),clueAt:g.clueAt,votes:{hint:g.votes.filter(v=>v==='hint').length,pass:g.votes.filter(v=>v==='pass').length,total:g.n-1},
  myVote:g.votes[seat]??null,seatVotes:[...g.votes],buzzSeat:g.buzzSeat,deadline:g.deadline,options:fffOptions(g,seat),
  exhausted:Boolean(g.exhausted),poolExhausted:Boolean(g.poolExhausted),hand:[],counts:Array(g.n).fill(0),won:Array(g.n).fill(0)};
 if(giver&&!result){view.privateAnswer=q.answer;view.choices=q.hints.map((text,i)=>({index:i,text,released:g.released.includes(i)}));}
 if(result)view.outcome=g.outcome;
 return view;
}
