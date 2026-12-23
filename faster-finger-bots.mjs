// Configurable quiz bot simulation. Decisions are deterministic per round/stage/seat
// so a poll/restart cannot repeatedly reroll the bot's knowledge or reaction time.
import {createHash} from 'node:crypto';
import {questionBank,playableQuestionBank} from './faster-finger-questions.mjs';
import {fffAcceptedAnswer,normalizeQuizSettings} from './faster-finger-settings.mjs';
import {fffOptions,FFF_SECONDS} from './faster-finger.mjs';

function sample(g,seat,salt){
  return createHash('sha256').update(g.roundId+':'+g.stageId+':'+seat+':'+salt).digest().readUInt32BE(0)/0x100000000;
}
const correctProbability=g=>[[.36,.54],[.58,.74],[.76,.88]][normalizeQuizSettings(g.config).botSkill][g.released.length===2?1:0];
function wrongGuess(g,seat){
  const question=questionBank[g.question];
  const [,kind,letters]=question.opening.match(/^(Starts with|Ends with|Contains) “([A-Z]+)”$/);
  const valid=q=>{const a=q.answer.toUpperCase();return (kind==='Starts with'?a.startsWith(letters):kind==='Ends with'?a.endsWith(letters):a.includes(letters))&&!fffAcceptedAnswer(question,q.answer);};
  const domain=playableQuestionBank.filter(q=>(q.kind==='aha-riddle')===(question.kind==='aha-riddle'));
  const sameCategory=domain.filter(q=>q.category===question.category&&valid(q));
  const choices=sameCategory.length?sameCategory:domain.filter(valid);
  if(!choices.length)return 'I am not sure';
  return choices[Math.floor(sample(g,seat,'guess')*choices.length)].answer;
}
export function fffBotTurn(g,botSeats,now=Date.now()){
  if(!g||g.phase==='result'||!botSeats.length)return null;
  const bots=new Set(botSeats.filter(seat=>Number.isInteger(seat)&&seat>=0&&seat<g.n));
  const at=g.phaseAt??g.clueAt??now;
  const result=(seat,move,due)=>({seat,move,due});
  if(g.phase==='hint'||g.phase==='extra'){
    if(!bots.has(g.giver))return null;
    const choices=fffOptions(g,g.giver).release;
    const due=at+1800+Math.floor(sample(g,g.giver,'release-time')*2200);
    return now>=due?result(g.giver,['release',choices[Math.floor(sample(g,g.giver,'choice')*choices.length)]],due):null;
  }
  if(g.phase==='answer'){
    const seat=g.buzzSeat;if(!bots.has(seat)||now>=g.deadline)return null;
    const due=g.deadline-FFF_SECONDS*1000+1800+Math.floor(sample(g,seat,'typing-time')*4500);
    if(now<due)return null;
    // Simulate selected skill rather than grant a guaranteed correct answer.
    const correct=sample(g,seat,'knowledge')<correctProbability(g);
    return result(seat,['answer',correct?questionBank[g.question].answer:wrongGuess(g,seat)],due);
  }
  if(g.phase!=='buzz')return null;
  const contestants=[...bots].filter(s=>s!==g.giver);
  const humans=g.votes.flatMap((_,i)=>i!==g.giver&&!bots.has(i)?[i]:[]);
  const humanChoice=humans.length&&humans.every(i=>g.votes[i]&&g.votes[i]===g.votes[humans[0]])?g.votes[humans[0]]:null;
  const actions=[];
  for(const seat of contestants){
    const o=fffOptions(g,seat);
    // If all human contestants ask for a hint/pass, bots agree after a reading delay.
    // Bots never vote for the human players themselves.
    if(humanChoice&&((humanChoice==='hint'&&o.voteHint)||(humanChoice==='pass'&&o.votePass))){
      const due=at+4500+Math.floor(sample(g,seat,'agree')*1600);
      if(g.votes[seat]!==humanChoice)actions.push(result(seat,[humanChoice==='hint'?'voteHint':'votePass'],due));
      continue;
    }
    // Scale willingness and stagger reactions as bot count increases, so a large
    // table does not crowd out a human with a near-instant perfect answer.
    const skill=normalizeQuizSettings(g.config).botSkill;
    const eagerness=([[.42,.64],[.60,.82],[.78,.94]][skill][g.released.length===2?1:0])/Math.sqrt(Math.max(1,contestants.length));
    const willing=sample(g,seat,'willing')<eagerness;
    const buzzAt=at+[7500,5500,3500][skill]+Math.floor(sample(g,seat,'reaction')*([8500,7000,5500][skill]+contestants.length*350));
    if(willing){actions.push(result(seat,['buzz'],buzzAt));continue;}
    const choice=o.voteHint?'hint':o.votePass?'pass':null;
    if(choice&&g.votes[seat]!==choice)actions.push(result(seat,[choice==='hint'?'voteHint':'votePass'],at+12500+Math.floor(sample(g,seat,'vote')*4000)));
    // When no unanimous vote happens, an uncertain bot
    // eventually attempts an answer instead of leaving the game permanently stuck.
    actions.push(result(seat,['buzz'],at+20500+Math.floor(sample(g,seat,'fallback')*7500)));
  }
  return actions.filter(a=>a.due<=now).sort((a,b)=>a.due-b.due||a.seat-b.seat)[0]??null;
}
