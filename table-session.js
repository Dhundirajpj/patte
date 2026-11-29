/* The room recap combines public match scores with settled poker hand totals. */
let recapDialog, recapLeave, recapSource, recapImage;
const recapNumber=(value)=>new Intl.NumberFormat(language).format(value);
const recapGame=key=>say(catalog[key]?.name??key);
const recapWinCount=n=>tr(n===1?'{0} win':'{0} wins',recapNumber(n));
const recapMatchCount=n=>tr(n===1?'{0} match':'{0} matches',recapNumber(n));

function sessionButton(compact=false){
  const score=room?.sessionScore;
  if(!score?.matches&&!score?.hands&&score?.pokerHands===undefined)return '';
  const yours=score.players.find(player=>player.you)?.wins??0;
  const summary=score.matches?recapWinCount(yours):score.hands?tr('{0} hands',recapNumber(score.hands)):recapPokerHands(score.pokerHands);
  return compact?
    '<button type="button" class="mk-session-link" data-action="sessionRecap">'+ui('Session')+
      ' <b>'+h(summary)+'</b></button>':
    '<button type="button" class="button session-link" data-action="sessionRecap">'+ui('Session')+
      ' · '+h(summary)+'</button>';
}
function recapPlayers(rows){
  return rows.map(person=>'<li><span class="recap-rank">'+recapNumber(rows.findIndex(other=>other.wins===person.wins)+1)+'</span><span class="recap-name">'+
    '<strong>'+h(person.name)+'</strong>'+(person.bot?' <small>'+t('Bot')+'</small>':'')+
    (person.you?' <small>'+t('you')+'</small>':'')+'</span><span class="recap-played">'+recapNumber(person.played)+'</span>'+
    '<b>'+recapNumber(person.wins)+'</b></li>').join('');
}
function recapGameWinners(score,key){
  return score.players.filter(person=>person.games[key]?.wins)
    .sort((a,b)=>b.games[key].wins-a.games[key].wins)
    .map(person=>person.name+' × '+recapNumber(person.games[key].wins)).join(' · ');
}
function recapGames(score){
  return score.games.map(game=>{
    const played=recapMatchCount(game.matches)+(game.hands?' · '+tr('{0} hands',recapNumber(game.hands)):'');
    const rows=score.players.filter(person=>person.games[game.key]).map(person=>{
      const stats=person.games[game.key];
      return '<tr><th scope="row">'+h(person.name)+(person.you?' <small>'+t('you')+'</small>':'')+
        (person.bot?' <small>'+t('Bot')+'</small>':'')+'</th><td>'+recapNumber(stats.played)+'</td><td>'+recapNumber(stats.wins)+'</td>'+
        (game.hands?'<td>'+(stats.hands===undefined?'–':recapNumber(stats.hands))+'</td><td>'+
          (stats.handsWon===undefined?'–':recapNumber(stats.handsWon))+'</td>':'')+'</tr>';
    }).join('');
    const headings=['Player','Matches','Wins',...(game.hands?['Hands','Hands won']:[])];
    return '<li><details class="recap-game"><summary><strong>'+ui(catalog[game.key]?.name??game.key)+'</strong><span>'+h(played)+'</span></summary>'+
      '<div class="recap-poker-scroll" tabindex="0" role="region" aria-label="'+h(recapGame(game.key))+'"><table><thead><tr>'+
      headings.map(label=>'<th scope="col">'+t(label)+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table></div></details></li>';
  }).join('');
}
const recapPokerHands=n=>tr(n===1?'{0} poker hand':'{0} poker hands',recapNumber(n));
const pokerNumber=(n,decimals=1,signed=false)=>new Intl.NumberFormat(language,{
  maximumFractionDigits:decimals,signDisplay:signed?'exceptZero':'auto'
}).format(Math.abs(n)<1e-10?0:n);
const pokerRate=(count=0,opportunities=0)=>opportunities?'<b>'+h(pokerNumber(count*100/opportunities))+'%</b><small>'+h(recapNumber(count)+' / '+recapNumber(opportunities))+'</small>':'<b>–</b>';
const pokerBb100=(bb,hands)=>hands?pokerNumber(bb*100/hands,2,true):'–';
const pokerMetric=(label,value)=>'<div><dt>'+t(label)+'</dt><dd>'+value+'</dd></div>';
const pokerStreets=['Pre-flop','Flop','Turn','River'];
const pokerPreflop=[['rfi','RFI'],['limp','Limp'],['coldCall','Cold call'],['threeBet','3-bet'],['fourBet','4-bet'],
  ['fold3','Fold to 3-bet'],['fold4','Fold to 4-bet'],['squeeze','Squeeze'],['steal','Steal attempt'],['foldSB','SB fold to steal'],['foldBB','BB fold to steal']];
function pokerAggression(actions){
  const {bet=0,raise=0,call=0,fold=0}=actions;
  const aggressive=bet+raise;
  return [call?h(pokerNumber(aggressive/call,2)):aggressive?'∞':'–',pokerRate(aggressive,aggressive+call+fold)];
}
function pokerPlayerReport(player,open){
  const {counts,rates,actions,positions}=player;
  const {hands,flop=0,showdown=0}=counts;
  const rate=(key,denominator=hands)=>pokerRate(counts[key],denominator);
  const offered=key=>pokerRate(...(rates[key]??[]));
  const amount=n=>'<b>'+h(pokerNumber(n,2,true))+'</b>';
  const cards=metrics=>'<dl class="recap-poker-metrics">'+metrics.map(([label,value])=>pokerMetric(label,value)).join('')+'</dl>';
  const sum=actions.slice(1).reduce((total,row)=>{
    for(const [key,n] of Object.entries(row))total[key]=(total[key]??0)+n;
    return total;
  },{});
  const [af,afq]=pokerAggression(sum);
  const table=(label,columns,rows)=>'<div class="recap-poker-scroll" tabindex="0" role="region" aria-label="'+t(label)+'"><table><caption>'+t(label)+'</caption>'+
    '<thead><tr>'+columns.map(column=>'<th scope="col">'+t(column)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(([heading,...cells])=>
      '<tr><th scope="row">'+t(heading)+'</th>'+cells.map(value=>'<td>'+value+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  const byStreet=table('Postflop opportunities',['Street','C-bet','Fold to C-bet','Check-raise','AF','AFq'],pokerStreets.slice(1).map((street,index)=>[
    street,offered('cbet'+(index+1)),offered('foldCbet'+(index+1)),offered('checkRaise'+(index+1)),...pokerAggression(actions[index+1])
  ]));
  const byAction=table('Actions by street',['Street','Bets','Raises','Calls','Checks','Folds'],pokerStreets.map((street,index)=>[
    street,...['bet','raise','call','check','fold'].map(key=>h(recapNumber(actions[index][key]??0)))
  ]));
  const byPosition=table('Results by position',['Position','Hands dealt','Net chips','BB/100','VPIP','PFR'],
    ['UTG','UTG+1','LJ','HJ','CO','BTN','BTN/SB','SB','BB'].filter(key=>positions[key]).map(key=>{
      const pos=positions[key];
      return [key,h(recapNumber(pos.hands)),amount(pos.net),h(pokerBb100(pos.bb,pos.hands)),pokerRate(pos.vpip,pos.hands),pokerRate(pos.pfr,pos.hands)];
    }));
  return '<details class="recap-poker-player"'+(open?' open':'')+'><summary><span><strong>'+h(player.name)+'</strong>'+
    (player.bot?' <small>'+t('Bot')+'</small>':'')+(player.you?' <small>'+t('you')+'</small>':'')+'</span><span class="recap-poker-player-net">'+
    h(recapNumber(hands))+' '+t(hands===1?'hand':'hands')+' · '+amount(player.net)+' '+t('chips')+'</span></summary><div class="recap-poker-player-body">'+
    '<h4>'+t('Results')+'</h4>'+cards([['Hands won',rate('won')],['Net big blinds',amount(player.bb)],['BB/100','<b>'+h(pokerBb100(player.bb,hands))+'</b>'],
      ['Showdown net',amount(player.showdownNet)],['Non-showdown net',amount(player.nonShowdownNet)],['Biggest win',amount(player.biggestWin)],
      ['Biggest loss',amount(player.biggestLoss)],['Voluntary all-in',rate('allIn')]])+
    '<h4>'+t('Preflop')+'</h4>'+cards([['VPIP',rate('vpip')],['PFR',rate('pfr')],...pokerPreflop.map(([key,label])=>[label,offered(key)])])+
    '<h4>'+t('Postflop')+'</h4>'+cards([['Saw flop',rate('flop')],['Saw turn',rate('turn')],['Saw river',rate('river')],
      ['WWSF',rate('wonFlop',flop)],['WTSD',rate('showdown',flop)],['W$SD',rate('wonShowdown',showdown)],
      ['AF','<b>'+af+'</b>'],['AFq',afq]])+byStreet+byAction+byPosition+'</div></details>';
}
function pokerRecap(report){
  const note=report.legacy?'<p class="recap-poker-note">'+t('Poker hands from before this update aren’t tracked.')+'</p>':'';
  if(!report.hands)return note+'<p class="recap-poker-note">'+t('No tracked poker hands have finished.')+'</p>';
  const yourRow=report.players.findIndex(player=>player.you);
  return '<div class="recap-poker-top"><span><b>'+h(recapNumber(report.hands))+'</b> '+t(report.hands===1?'Hand dealt':'Hands dealt')+'</span><span><b>'+
    h(recapNumber(report.showdowns))+'</b> '+t(report.showdowns===1?'Showdown':'Showdowns')+'</span></div>'+note+
    '<p class="recap-poker-note">'+t('Settled hands only. Percentages show events / opportunities. A dash means no opportunities.')+'</p>'+
    '<details class="recap-poker-glossary"><summary>'+t('How to read these stats')+'</summary><dl>'+
    [['VPIP / PFR','Voluntarily put chips in preflop / raised preflop. Forced blinds are excluded.'],
      ['RFI','Raised first in when no one had called or raised.'],['WWSF / WTSD / W$SD','Won after seeing the flop / reached showdown after seeing the flop / won at showdown. Split and side pots count.'],
      ['BB/100','Net chips converted at each hand’s big blind, per 100 hands. Net excludes chip resets.'],
      ['AF / AFq','Bets and raises divided by calls / bets and raises divided by bets, raises, calls and folds.'],
      ['C-bet','Followed a preflop raise with the first flop bet, then kept betting first on later streets.'],
      ['Steal attempt','Opened from the cutoff, button or small blind with no callers or raises.'],
      ['Position','UTG: first to act. LJ/HJ: lojack/hijack. CO: cutoff. BTN: button. SB/BB: small/big blind.']]
      .map(([term,meaning])=>'<div><dt>'+h(term)+'</dt><dd>'+t(meaning)+'</dd></div>').join('')+'</dl></details>'+
    report.players.map((player,index)=>pokerPlayerReport(player,index===(yourRow<0?0:yourRow))).join('');
}
function showSessionRecap(leave=false){
  const score=room?.sessionScore??{matches:0,draws:0,players:[],games:[]};
  if(!recapDialog){
    recapDialog=document.createElement('dialog');
    recapDialog.className='session-recap';
    recapDialog.setAttribute('aria-labelledby','recap-title');
    recapDialog.addEventListener('click',handleRecap);
    recapDialog.addEventListener('close',()=>{
      (recapSource?.isConnected?recapSource:document.querySelector('.mk-menu > summary, .room-head [data-action="leave"]'))?.focus();
      recapSource=null;
    });
    document.body.append(recapDialog);
  }
  recapSource=document.activeElement;
  recapLeave=leave;
  const leaders=score.players.filter(person=>person.wins>0&&person.wins===score.players[0]?.wins);
  const leaderText=ui(leaders.length===1?'Session leader':'Session leaders');
  const yours=score.players.find(person=>person.you)?.wins??0;
  const hasPoker=score.pokerHands!==undefined;
  const header='<header class="recap-head"><span class="recap-emblem" aria-hidden="true">♜</span><div><p>Patte.in</p>'+
    '<h2 id="recap-title">'+ui('Table session')+'</h2></div>'+
    '<button type="button" data-recap="close" class="recap-close" aria-label="'+t('Close')+'" autofocus>×</button></header>';
  const stats='<div class="recap-total"><span><b>'+recapNumber(score.matches)+'</b>'+ui('Matches completed')+'</span><span><b>'+
    recapNumber(score.hands||score.pokerHands||0)+'</b>'+ui('Hands played')+'</span><span><b>'+
    recapNumber(yours)+'</b>'+ui('Your wins')+'</span><span><b>'+recapNumber(score.draws)+'</b>'+ui('Tied matches')+'</span></div>';
  const standings=score.players.length?'<section class="recap-scores" aria-labelledby="recap-standing"><h3 id="recap-standing">'+
    ui('Session standings')+'</h3><div class="recap-columns"><span>'+ui('Player')+'</span><span>'+ui('Played')+'</span><span>'+ui('Wins')+
    '</span></div><ol>'+recapPlayers(score.players)+'</ol></section>':
    '<p class="recap-empty">'+t('No completed hands at this table yet.')+'</p>';
  const games=score.games.length?'<section id="recap-by-game" class="recap-scores" tabindex="-1"><h3>'+ui('By game')+
    '</h3><ul class="recap-games">'+recapGames(score)+'</ul></section>':'';
  const navigation=games||hasPoker?'<nav class="recap-jumps" aria-label="'+t('Session sections')+'">'+
    '<button type="button" data-recap="jump" data-section="recap-overview">'+ui('Overview')+'</button>'+
    (games?'<button type="button" data-recap="jump" data-section="recap-by-game">'+ui('By game')+'</button>':'')+
    (hasPoker?'<button type="button" data-recap="jump" data-section="recap-poker">'+ui('Poker stats')+'</button>':'')+'</nav>':'';
  const leader=leaders.length?'<div class="recap-leader"><span aria-hidden="true">✧</span><div><small>'+leaderText+'</small><strong>'+
    leaders.map(person=>h(person.name)).join(' · ')+'</strong></div></div>':'';
  const exportActions=score.matches||score.hands||score.pokerHands?'<div class="recap-exports">'+
    (navigator.clipboard?.write&&window.ClipboardItem?'<button data-recap="copy" type="button">'+ui('Copy image')+'</button>':'')+
    (navigator.share?'<button data-recap="share" type="button">'+ui('Share image')+'</button>':'')+
    '<button data-recap="download" type="button">'+ui('Download PNG')+'</button></div>':'';
  const poker=hasPoker?'<section class="recap-poker" id="recap-poker" tabindex="-1" aria-labelledby="recap-poker-title"><h3 id="recap-poker-title">'+ui('Poker session stats')+
    '</h3><div class="recap-poker-report" aria-busy="true"><p class="recap-poker-note" role="status">'+t('Loading poker stats…')+'</p></div></section>':'';
  const forfeiting=leave&&room.ranked?.status==='playing';
  const notice=forfeiting?'<p class="recap-empty">'+t('Leaving now forfeits this ranked match.')+'</p>':'';
  recapDialog.innerHTML=header+navigation+'<div class="recap-body"><div id="recap-overview" tabindex="-1">'+stats+leader+standings+
    '</div>'+games+poker+'</div><footer class="recap-footer">'+exportActions+
    notice+'<p class="recap-feedback" role="status" hidden></p><div class="recap-nav">'+
    (leave?'<button data-recap="close" type="button">'+ui('Keep playing')+'</button>'+
      '<button data-recap="leave" type="button" class="recap-primary">'+ui(forfeiting?'Forfeit & leave':'Leave & browse games')+'</button>':
      '<button data-recap="close" type="button" class="recap-primary">'+ui('Back to table')+'</button>')+'</div></footer>';
  const reportNode=recapDialog.querySelector('.recap-poker-report');
  const pokerReport=hasPoker?api('pokerSession').then(({poker})=>{
    reportNode.innerHTML=poker?pokerRecap(poker):'';
    return poker;
  }).catch(()=>{
    reportNode.innerHTML='<p class="recap-poker-note" role="status">'+t('Couldn’t load poker stats. Reopen the recap to try again.')+'</p>';
    return null;
  }).finally(()=>reportNode.removeAttribute('aria-busy')):Promise.resolve(null);
  recapImage=score.matches||score.hands||score.pokerHands?pokerReport.then(poker=>score.matches||score.hands||poker?.hands?drawSessionImage(score,leaders,poker):null):null;
  recapDialog.showModal();
}
function drawSessionImage(score,leaders,poker){
  const rows=score.players.slice(0,12), omitted=score.players.length-rows.length;
  const pokerRows=poker?.players.slice(0,12)??[];
  const pokerOmitted=poker?.players.length-pokerRows.length;
  const canvas=document.createElement('canvas');
  canvas.width=1080;
  canvas.height=606+rows.length*60+score.games.length*70+(omitted?35:0)+
    (pokerRows.length?100+pokerRows.length*42+(pokerOmitted?32:0):0);
  const ctx=canvas.getContext('2d');
  if(!ctx)return Promise.resolve(null);
  const gold='#d8bb7a', ivory='#f9efd8', jade='#163b2e';
  const width=canvas.width, height=canvas.height;
  const gradient=ctx.createLinearGradient(0,0,width,height);
  gradient.addColorStop(0,'#254b3e');gradient.addColorStop(1,'#112c24');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,width,height);
  ctx.strokeStyle=gold;ctx.lineWidth=2;ctx.strokeRect(27,27,width-54,height-54);
  const paint=(value,x,y,{size=30,color=ivory,weight=400,serif=false,max=920,align='left'}={})=>{
    ctx.font=weight+' '+size+'px '+(serif?'Georgia, serif':'system-ui, sans-serif');
    ctx.textAlign=align;ctx.fillStyle=color;
    let text=String(value);
    if(ctx.measureText(text).width>max){
      const glyphs=Array.from(text);
      while(glyphs.length&&ctx.measureText(glyphs.join('')+'…').width>max)glyphs.pop();
      text=glyphs.join('')+'…';
    }
    ctx.fillText(text,x,y);
  };
  paint('♣  Patte.in',76,108,{size:36,color:gold,serif:true});
  paint(say('Table session'),76,203,{size:70,serif:true});
  const counts=[[score.matches,'Matches completed'],[score.players.find(person=>person.you)?.wins??0,'Your wins'],[score.draws,'Tied matches']];
  counts.forEach(([value,label],index)=>{
    const x=76+index*320;
    paint(recapNumber(value),x,296,{size:46,color:gold,serif:true});
    paint(say(label),x,334,{size:24,max:295});
  });
  ctx.fillStyle=ivory;ctx.fillRect(63,370,954,height-438);
  paint(say(leaders.length===1?'Session leader':'Session leaders'),93,419,{size:22,color:jade,weight:650});
  paint(leaders.map(person=>person.name).join(' · ')||say('No outright winner'),93,462,{size:38,color:jade,serif:true,max:885});
  paint(say('Played'),810,516,{size:21,color:jade,align:'right'});
  paint(say('Wins'),982,516,{size:21,color:jade,align:'right'});
  let y=558;
  rows.forEach((person,index)=>{
    ctx.fillStyle=index%2===0?'#f0e4cb':ivory;ctx.fillRect(83,y-30,915,53);
    paint(person.name+(person.bot?' · '+say('Bot'):''),100,y+4,{size:26,color:jade,max:580,weight:600});
    paint(recapNumber(person.played),810,y+4,{size:25,color:jade,align:'right'});
    paint(recapNumber(person.wins),982,y+4,{size:29,color:jade,weight:700,align:'right'});
    y+=60;
  });
  if(omitted){paint(tr('+{0} more players',recapNumber(omitted)),100,y-1,{size:21,color:jade});y+=35;}
  score.games.forEach(game=>{
    paint(recapGame(game.key),101,y,{size:25,color:jade,weight:600,max:570});
    paint(recapMatchCount(game.matches),982,y,{size:22,color:jade,align:'right',max:365});
    paint(recapGameWinners(score,game.key)||say('No outright winner'),101,y+28,{size:19,color:jade,max:870});
    y+=70;
  });
  if(pokerRows.length){
    paint(say('Poker session stats'),101,y+7,{size:34,color:jade,serif:true});
    paint(recapPokerHands(poker.hands),101,y+43,{size:21,color:jade});
    paint(say('Net chips'),746,y+43,{size:20,color:jade,align:'right'});
    paint('BB/100',982,y+43,{size:20,color:jade,align:'right'});
    y+=85;
    for(const player of pokerRows){
      paint(player.name,101,y,{size:24,color:jade,max:440,weight:600});
      paint(pokerNumber(player.net,0,true),746,y,{size:23,color:jade,align:'right'});
      paint(pokerBb100(player.bb,player.counts.hands),982,y,{size:23,color:jade,align:'right'});
      y+=42;
    }
    if(pokerOmitted)paint(tr('+{0} more players',recapNumber(pokerOmitted)),101,y,{size:21,color:jade});
  }
  return new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
}
async function leaveSession(){
  const code=room?.code;
  if(!code)return;
  await operate(async()=>{
    const out=await api('leave',{code});
    sessionStorage.removeItem(tableSession);
    if(room.group){
      recapDialog.close();
      returnToGroup();
      return;
    }
    suppressInvite=true;
    history.replaceState(null,'','/#games');
    recapDialog.close();
    if(verandaPrototype){location.assign('/#games');return;}
    update(out);
    document.getElementById('games')?.scrollIntoView({block:'start'});
  });
}
async function handleRecap(event){
  const button=event.target.closest('[data-recap]');
  if(!button||button.disabled)return;
  const action=button.dataset.recap;
  if(action==='close'){recapDialog.close();return;}
  if(action==='jump'){
    const target=recapDialog.querySelector('#'+button.dataset.section);
    if(target){target.focus({preventScroll:true});target.scrollIntoView({block:'start'});}
    return;
  }
  if(action==='leave'&&recapLeave){await leaveSession();return;}
  const status=recapDialog.querySelector('.recap-feedback');
  const message=text=>{status.hidden=false;status.textContent=say(text);};
  const image=recapImage;
  const download=blob=>{
    const url=URL.createObjectURL(blob);
    const link=document.createElement('a');
    link.href=url;link.download='patte-table-session.png';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  button.disabled=true;
  try{
    if(action==='copy'){
      await navigator.clipboard.write([new ClipboardItem({'image/png':image.then(blob=>{
        if(!blob)throw Error('No image');
        return blob;
      })})]);
      message('Image copied');
      return;
    }
    const blob=await image;
    if(!blob)throw Error('No image');
    if(action==='share'){
      const file=new File([blob],'patte-table-session.png',{type:'image/png'});
      if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file]});return;}
    }
    download(blob);
    message('PNG downloaded');
  }catch(error){
    if(error.name!=='AbortError')message('Couldn’t share or copy the image. Try Download PNG.');
  }finally{button.disabled=false;}
}
