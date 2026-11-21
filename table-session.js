/* A room recap is drawn locally from the public table scores. */
let recapDialog, recapLeave, recapSource, recapImage;
const recapNumber=(value)=>new Intl.NumberFormat(language).format(value);
const recapGame=key=>say(catalog[key]?.name??key);
const recapWinCount=n=>tr(n===1?'{0} win':'{0} wins',recapNumber(n));
const recapMatchCount=n=>tr(n===1?'{0} match':'{0} matches',recapNumber(n));

function sessionButton(compact=false){
  const score=room?.sessionScore;
  if(!score?.matches)return '';
  const yours=score.players.find(player=>player.you)?.wins??0;
  return compact?
    '<button type="button" class="mk-session-link" data-action="sessionRecap">'+ui('Session')+
      ' <b>'+h(recapWinCount(yours))+'</b></button>':
    '<button type="button" class="button session-link" data-action="sessionRecap">'+ui('Session')+
      ' · '+h(recapWinCount(yours))+'</button>';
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
  return score.games.map(game=>'<li><span><strong>'+ui(catalog[game.key]?.name??game.key)+'</strong><small>'+
      h(recapGameWinners(score,game.key)||say('No outright winner'))+
      '</small></span><span>'+h(recapMatchCount(game.matches))+'</span></li>').join('');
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
  const header='<header class="recap-head"><span class="recap-emblem" aria-hidden="true">♜</span><div><p>Patte.in</p>'+
    '<h2 id="recap-title">'+ui('Table session')+'</h2></div>'+
    '<button type="button" data-recap="close" class="recap-close" aria-label="'+t('Close')+'" autofocus>×</button></header>';
  const stats='<div class="recap-total"><span><b>'+recapNumber(score.matches)+'</b>'+ui('Matches completed')+'</span><span><b>'+
    recapNumber(yours)+'</b>'+ui('Your wins')+'</span><span><b>'+recapNumber(score.draws)+'</b>'+ui('Tied matches')+'</span></div>';
  const standings=score.matches?'<div class="recap-scores"><h3>'+ui('Standings')+'</h3><div class="recap-columns"><span>'+
    ui('Player')+'</span><span>'+ui('Played')+'</span><span>'+ui('Wins')+'</span></div><ol>'+recapPlayers(score.players)+
    '</ol><h3>'+ui('By game')+'</h3><ul class="recap-games">'+recapGames(score)+'</ul></div>':
    '<p class="recap-empty">'+t('No matches finished at this table yet.')+'</p>';
  const leader=leaders.length?'<div class="recap-leader"><span aria-hidden="true">✧</span><div><small>'+leaderText+'</small><strong>'+
    leaders.map(person=>h(person.name)).join(' · ')+'</strong></div></div>':'';
  const exportActions=score.matches?'<div class="recap-exports">'+
    (navigator.clipboard?.write&&window.ClipboardItem?'<button data-recap="copy" type="button">'+ui('Copy image')+'</button>':'')+
    (navigator.share?'<button data-recap="share" type="button">'+ui('Share image')+'</button>':'')+
    '<button data-recap="download" type="button">'+ui('Download PNG')+'</button></div>':'';
  recapDialog.innerHTML=header+'<div class="recap-body">'+stats+leader+standings+'</div><footer class="recap-footer">'+exportActions+
    '<p class="recap-feedback" role="status" hidden></p><div class="recap-nav">'+
    (leave?'<button data-recap="close" type="button">'+ui('Keep playing')+'</button>'+
      '<button data-recap="leave" type="button" class="recap-primary">'+ui('Leave & browse games')+'</button>':
      '<button data-recap="close" type="button" class="recap-primary">'+ui('Back to table')+'</button>')+'</div></footer>';
  recapImage=score.matches?drawSessionImage(score,leaders):null;
  recapDialog.showModal();
}
function drawSessionImage(score,leaders){
  const rows=score.players.slice(0,12), omitted=score.players.length-rows.length;
  const canvas=document.createElement('canvas');
  canvas.width=1080;
  canvas.height=606+rows.length*60+score.games.length*70+(omitted?35:0);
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
  return new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
}
async function leaveSession(){
  const code=room?.code;
  if(!code)return;
  await operate(async()=>{
    const out=await api('leave',{code});
    sessionStorage.removeItem(tableSession);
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
