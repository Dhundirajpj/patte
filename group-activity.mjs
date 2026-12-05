const dayLength=86400000;
const istOffset=19800000;
const dayStart=at=>Math.floor((at+istOffset)/dayLength)*dayLength-istOffset;
const dayKey=at=>new Date(dayStart(at)+istOffset).toISOString().slice(0,10);
const ranges={all:0,7:7,30:30,90:90};
const views=new Set(['day','game','table','matches']);
const byRecent=(a,b)=>b.at-a.at||b.sequence-a.sequence;

function summarize(matches){
  const days=new Set(), games=new Set(), tables=new Set(), players=new Set();
  let draws=0, assisted=0, untracked=0;
  for(const match of matches){
    days.add(dayKey(match.at));games.add(match.game);
    if(match.session?.id)tables.add(match.session.id);
    else untracked++;
    for(const player of match.players)if(player.member&&!player.bot)players.add(player.member);
    if(match.draw)draws++;
    if(match.assisted)assisted++;
  }
  return {days:days.size,tables:tables.size,games:[...games],players:[...players],
    completed:matches.length,draws,assisted,untracked};
}
function bucketFor(match,view){
  if(view==='day')return dayKey(match.at);
  if(view==='game')return match.game;
  return match.session?.id??'earlier';
}

export function groupActivity(history,{view,range,game,player,offset,drill},now=Date.now()){
  const activeView=views.has(view)?view:'day';
  const days=typeof range==='string'&&Object.hasOwn(ranges,range)?ranges[range]:0;
  const since=days?dayStart(now)-(days-1)*dayLength:-Infinity;
  const matches=history.filter(match=>match.at>=since&&(game==='all'||!game||match.game===game)&&
    (!player||match.players.some(row=>row.member===player&&!row.bot))).sort(byRecent);
  const totals=summarize(matches);
  const groups=new Map();
  let rows;
  if(activeView==='matches'){
    rows=drill?matches.filter(match=>bucketFor(match,drill.view)===drill.key):matches;
  }else{
    for(const match of matches){
      const key=bucketFor(match,activeView);
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(match);
    }
    rows=[...groups].map(([key,entries])=>({
      key,at:entries[0].at,startedAt:entries[0].session?.startedAt??null,...summarize(entries)
    }));
    if(activeView==='game')rows.sort((a,b)=>b.completed-a.completed||a.key.localeCompare(b.key));
    if(activeView==='table')rows.sort((a,b)=>Number(a.key==='earlier')-Number(b.key==='earlier')||b.at-a.at);
  }
  const first=Number.isSafeInteger(offset)&&offset>=0?offset:0;
  const limit=20;
  return {totals,rows:rows.slice(first,first+limit),size:rows.length,offset:first,
    next:first+limit<rows.length?first+limit:null};
}
