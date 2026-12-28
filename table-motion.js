const tableMotionPreference=window.matchMedia?.('(prefers-reduced-motion: reduce)');
function tableMotionEnabled(){
  return !document.hidden&&localStorage.patteMotion!=='off'&&!tableMotionPreference?.matches;
}
function syncTableMotion(){
  const off=localStorage.patteMotion==='off'||tableMotionPreference?.matches;
  document.documentElement?.classList.toggle('table-motion-off',Boolean(off));
  if(off){
    document.querySelectorAll('.table-stage').forEach(stage=>{
      for(const motion of stage.getAnimations?.({subtree:true})??[])motion.cancel();
      stage.querySelector('.table-motion')?.replaceChildren();
    });
    document.querySelectorAll('.match-sparks').forEach(node=>node.remove());
  }
}
tableMotionPreference?.addEventListener?.('change',syncTableMotion);
syncTableMotion();
function motionButton(){
  const enabled=localStorage.patteMotion!=='off';
  return button(enabled?'Motion on':'Motion off','tableMotion','',
    'id="table-motion-toggle" aria-pressed="'+enabled+'"');
}
function toggleTableMotion(){
  localStorage.patteMotion=localStorage.patteMotion==='off'?'on':'off';
  syncTableMotion();
}
const motionHand='.mk-hand,.felt-hand,.poker-player-cards';
const motionHandFaces=motionHand.split(',').map(s=>s+' [data-face]').join(',');
function tablePoint(element){
  const r=element?.getBoundingClientRect();
  return r?.width&&r.height?{x:r.left+r.width/2,y:r.top+r.height/2}:null;
}
function captureTableMotion(){
  if(!tableMotionEnabled())return null;
  const stage=app.querySelector('.table-stage');
  if(!stage)return null;
  const hand=new Map([...stage.querySelectorAll(motionHandFaces)]
    .map(el=>[el.dataset.face,tablePoint(el)]));
  const tricks=new Map([...stage.querySelectorAll('[data-trick-seat]')]
    .map(el=>[Number(el.dataset.trickSeat),tablePoint(el.firstElementChild)]));
  const piles=[...stage.querySelectorAll('.table-center .card-pile')].map(tablePoint);
  return {hand,tricks,piles,fillDraw:tablePoint(stage.querySelector('[data-fill-draw]'))};
}
function travelCard(layer,markup,from,to,{duration=235,delay=0,collect=false,packet=false,visibleArrival=false}={}){
  if(!from||!to||Math.max(from.y,to.y)<0||Math.min(from.y,to.y)>window.innerHeight)return;
  const token=document.createElement('div');
  token.className='table-flight'+(packet?' table-flight-packet':'');
  token.innerHTML=markup;
  token.style.left=from.x+'px';
  token.style.top=from.y+'px';
  const dx=to.x-from.x,dy=to.y-from.y;
  layer.append(token);
  const flight=token.animate([
    {transform:'translate(-50%, -50%) scale('+(collect?'1':'.78')+')',opacity:collect?1:0},
    {transform:'translate(calc(-50% + '+dx*.33+'px), calc(-50% + '+(dy*.33-7)+'px))',opacity:1,offset:.33},
    ...(visibleArrival?[{transform:'translate(calc(-50% + '+dx*.92+'px), calc(-50% + '+dy*.92+'px)) scale(.86)',opacity:1,offset:.86}]:[]),
    {transform:'translate(calc(-50% + '+dx+'px), calc(-50% + '+dy+'px)) scale(.68)',opacity:0}
  ],{duration,delay,fill:'both',easing:'cubic-bezier(.2,.65,.36,1)'});
  flight.finished.then(()=>token.remove(),()=>token.remove());
}
function landCard(target,duration,delay=0){
  target?.animate([{opacity:.16},{opacity:.16,offset:.58},{opacity:1}],
    {duration,delay,fill:'backwards'});
}
function tableDealChanged(previous,current,fresh){
  const before=previous?.tableDeal,after=current?.tableDeal;
  return Boolean(after&&(fresh||previous&&(before?.id!==after.id||before?.stage!==after.stage)));
}
function animateTableDeal(previous,g,out,layer,stage,origin,seat){
  const deal=g.tableDeal, opening=deal.stage==='opening';
  const numbers=g.key==='sixSafe', tableau=deal.stage==='tableau', packet=g.key==='bhikar';
  const numberSeat=i=>i===out.seat?stage.querySelector('.number-hand .flip-card'):
    seat(i)?.querySelector('.public-line .flip-card');
  const ownHand=[...stage.querySelectorAll(motionHandFaces)]
    .filter(el=>opening||!previous?.hand.includes(el.dataset.face));
  const ownSlots=[...stage.querySelectorAll('.felt-hand [data-tableau-slot]')];
  const otherSlots=[...stage.querySelectorAll('.saat-opponent [data-tableau-slot]')];
  const pile=stage.querySelector('.felt-hand .pile-card');
  const routes=deal.counts.map((count,i)=>{
    if(!count)return [];
    if(numbers){
      const tile=numberSeat(i),value=tile?.dataset.numberCard;
      return [{target:tile,at:tablePoint(tile??seat(i)),markup:value==null?card(null):numberCard(Number(value))}];
    }
    if(tableau){
      const slots=i===out.seat?ownSlots:otherSlots;
      return [...slots,...slots].map((el,j)=>({target:j>=slots.length?el:null,at:tablePoint(el),
        markup:j>=slots.length?card(el.querySelector('[data-face]')?.dataset.face):card(null)}));
    }
    const at=tablePoint(i===out.seat&&packet&&pile?pile:seat(i)?.querySelector('.card-fan,.mk-mini-fan')??seat(i));
    const limit=i===out.seat&&!packet?Math.min(count,ownHand.length):Math.min(count,4);
    return Array.from({length:Math.max(limit,1)},(_,j)=>{
      const target=i===out.seat&&!packet?ownHand[j]:null;
      return {target,at:tablePoint(target)??at,markup:card(null),packet:count>limit&&j===limit-1};
    });
  });
  const total=routes.reduce((sum,route)=>sum+route.length,0);
  const deck=stage.querySelector('.mk-stock,.table-center .table-piles .card-pile:first-child .mk-back');
  const start=tablePoint(deck)??origin;
  if(!start||!total)return;
  if(!deck){
    const stock=document.createElement('div');
    stock.className='table-flight table-dealing-stock';
    stock.style.left=start.x+'px';stock.style.top=start.y+'px';
    stock.innerHTML=card(null);
    layer.append(stock);
    const fade=stock.animate([{opacity:.9},{opacity:.9,offset:.47},{opacity:0}],{duration:570});
    fade.finished.then(()=>stock.remove(),()=>stock.remove());
  }
  let index=0;
  const gap=Math.min(68,330/Math.max(total-1,1));
  for(let pass=0;pass<Math.max(...routes.map(route=>route.length));pass++){
    for(let offset=1;offset<=out.size;offset++){
      const route=routes[(g.dealer+offset)%out.size][pass];
      if(!route)continue;
      const delay=index++*gap;
      travelCard(layer,route.markup,start,route.at,{duration:300,delay,packet:route.packet});
      landCard(route.target,300,delay);
    }
  }
  if(opening&&g.key==='rummy'){
    const piles=stage.querySelectorAll('.table-center .card-pile');
    travelCard(layer,card(g.discard),start,tablePoint(piles[1]),{delay:330});
    travelCard(layer,card(g.cut),start,tablePoint(piles[2]),{delay:376});
  }
}
function animatePokerChips(previous,g,stage,layer,newDeal){
  const paid=pokerChipPayments(previous,g);
  const settled=g.phase==='result'&&(newDeal||previous?.phase!=='result');
  if(!paid.length&&!settled)return;
  const pot=stage.querySelector('.pot-chips');
  const center=tablePoint(pot);
  const seat=i=>stage.querySelector('[data-player-index="'+i+'"]');
  const stack=(amount,addition)=>'<div class="poker-chip-flight">'+chipStack(amount)+
    '<strong>'+(addition?'+':'')+chipAmount(amount)+'</strong></div>';
  for(const {seat:i,amount} of paid){
    const player=seat(i);
    travelCard(layer,stack(amount,false),tablePoint(player?.querySelector('.seat-bet')??player),center,
      {duration:280,delay:newDeal?95:0});
  }
  if(paid.length)stage.querySelector('.poker-pot')?.classList.add('pot-changed');
  if(!settled)return;
  const awards=winnerTransfers(newDeal?{key:'poker',phase:'play'}:previous,g);
  for(const refund of g.pots.filter(pot=>pot.refund))awards.push({seat:refund.winners[0],amount:refund.amount,refund:true});
  for(const {seat:i,amount,refund} of awards){
    const player=seat(i);
    travelCard(layer,stack(amount,true),center,tablePoint(player),
      {duration:320,delay:paid.length?285:0,collect:true});
    if(!refund)player?.classList.add('award-arrival');
  }
}
function showZhabbuFinishes(previous,current){
  if(current?.key!=='zhabbu'||previous?.key!==current.key||previous.tableDeal?.id!==current.tableDeal?.id)return;
  const places=current.exitOrder?.slice(previous.exitOrder?.length??0)??[];
  if(!places.length)return;
  const stage=app.querySelector('.game-zhabbu');
  if(!stage)return;
  const announcements=document.createElement('div');
  announcements.className='zhabbu-finish-announcements';
  announcements.setAttribute('role','status');
  for(const seat of places){
    const rect=stage.querySelector('[data-player-index="'+seat+'"]')?.getBoundingClientRect();
    const place=current.exitOrder.indexOf(seat)+1;
    const mark=document.createElement('div');
    if(rect?.height&&rect.bottom>0&&rect.top<window.innerHeight){
      mark.className='zhabbu-finish-halo';
      for(const [name,value] of Object.entries({left:rect.left,top:rect.top,width:rect.width,height:rect.height}))
        mark.style[name]=value+'px';
    }else mark.className='zhabbu-finish-message';
    const label=document.createElement('span');
    label.textContent=tr('{0} finished · Place {1}',seatName(seat),place);
    mark.append(label);
    announcements.append(mark);
  }
  stage.append(announcements);
  setTimeout(()=>announcements.remove(),1450);
}
function animateFillFifteen(previous,out,geometry,stage,layer){
  const g=out.gameState;
  const sameRound=g.roundId===previous?.roundId;
  const draw=stage.querySelector('[data-fill-draw]');
  if(draw&&(!sameRound||g.drawId!==previous.drawId)){
    draw.animate([{opacity:.35,transform:'translateY(-9px) scale(.94)'},{opacity:1,transform:'none'}],
      {duration:235,easing:'ease-out'});
  }
  const action=g.lastAction;
  if(!sameRound||g.turnId===previous.turnId||!action)return;
  if(action.slot!==undefined){
    const player=stage.querySelector(action.seat===out.seat?'.ff-own':'#ff-seat-'+action.seat);
    const slot=player?.querySelector('[data-ff-slot="'+action.slot+'"] .ff-slot');
    const at=tablePoint(slot);
    const destination=at?slot:player?.querySelector('summary');
    travelCard(layer,'<span class="ff-flight-number">'+h(action.number)+'</span>',
      geometry?.fillDraw??tablePoint(draw),at??tablePoint(destination),{duration:290,visibleArrival:true});
    destination?.animate([{filter:'brightness(1)'},{filter:'brightness(1.4)',offset:.67},{filter:'brightness(1)'}],
      {duration:430,easing:'ease-out'});
  }else if(draw&&g.drawId===previous.drawId){
    draw.animate([{transform:'translateX(-5px)'},{transform:'none'}],{duration:200,easing:'ease-out'});
  }
  if(g.forced?.length||g.skippedDraws||action.slot===undefined){
    stage.querySelector('.ff-activity')?.animate([{opacity:.32},{opacity:1}],{duration:250});
  }
}
function animateTable(previous,out,geometry,fresh){
  const g=out.gameState;
  if(!g||!tableMotionEnabled())return;
  const stage=app.querySelector('.table-stage'),layer=stage?.querySelector('.table-motion');
  if(!layer?.animate)return;
  if(g.key==='fillFifteen'){animateFillFifteen(previous,out,geometry,stage,layer);return;}
  const center=stage.querySelector('.mk-board,.table-center');
  const origin=tablePoint(stage.querySelector('.mk-deal-origin'))??tablePoint(center);
  const seat=i=>stage.querySelector('[data-player-index="'+i+'"]');
  const ownTarget=value=>[...stage.querySelectorAll('[data-face]')]
    .find(el=>el.dataset.face===value&&el.closest(motionHand));
  const playFrom=(i,value)=>i===out.seat?geometry?.hand.get(value)??tablePoint(seat(i)):tablePoint(seat(i));
  const fly=(value,from,to,options)=>travelCard(layer,card(value),from,to,options);
  const newDeal=tableDealChanged(previous,g,fresh);
  if(newDeal)animateTableDeal(previous,g,out,layer,stage,origin,seat);
  if(g.key==='poker'&&(newDeal||previous?.key==='poker'))animatePokerChips(previous,g,stage,layer,newDeal);
  if(!previous||previous.key!==g.key||newDeal){
    // An all-in blind can turn the board as part of the same poker deal.
    if(newDeal&&g.key==='poker'&&g.board.length)animateCommunityCards(stage,layer,origin,g.board,0,335);
    return;
  }
  if(trickGames.has(g.key)){
    const slot=i=>stage.querySelector('[data-trick-seat="'+i+'"]')?.firstElementChild;
    const won=g.lastTrick&&g.won.some((count,i)=>count>(previous.won?.[i]??0));
    if(won){
      const recipient=seat(g.lastTrick.winner);
      const target=tablePoint(recipient);
      if(g.key==='zhabbu'&&g.lastTrick.pickedUp){
        g.lastTrick.plays.forEach(({seat:i,card:value},index)=>{
          const slotPoint=geometry?.tricks.get(i)??tablePoint(slot(i))??origin;
          const at=slotPoint?{x:slotPoint.x+(index%3-1)*6,y:slotPoint.y}:null;
          if(!previous.center.some(play=>play.seat===i&&play.card===value))
            fly(value,playFrom(i,value),at,{duration:195,delay:index*18});
          fly(value,at,target,{duration:640,delay:208+index*26,collect:true,visibleArrival:true});
        });
        recipient?.classList.add('award-arrival');
        return;
      }
      g.lastTrick.plays.forEach(({seat:i,card:value},index)=>{
        const at=geometry?.tricks.get(i)??tablePoint(slot(i))??origin;
        if(!previous.center.some(p=>p.seat===i&&p.card===value))fly(value,playFrom(i,value),at,{duration:145});
        if(!g.lastTrick.previewUntil)fly(value,at,target,{duration:265,delay:148+index*14,collect:true});
      });
      seat(g.lastTrick.winner)?.classList.add('award-arrival');
    }else{
      for(const {seat:i,card:value} of g.center.filter(p=>!previous.center.some(old=>old.seat===p.seat&&old.card===p.card))){
        const target=slot(i);
        fly(value,playFrom(i,value),tablePoint(target));
        landCard(target,235);
      }
    }
    return;
  }
  if(g.key==='poker'){
    animateCommunityCards(stage,layer,origin,g.board,previous.board.length);
  }else if(g.key==='badaam'){
    const board=[...center.querySelectorAll('.sequence-board [data-face]')];
    const played=(g.recentPlays??[]).filter(p=>!previous.layout.includes(p.card));
    played.forEach(({card:value,seat:i},index)=>{
      const target=board.find(el=>el.dataset.face===value),delay=index*42;
      fly(value,playFrom(i,value),tablePoint(target)??origin,{delay});
      landCard(target,235,delay);
    });
  }else if(g.key==='rummy'){
    if(g.phase==='discard'&&previous.phase==='draw'){
      const drawn=g.hand.find(value=>!previous.hand.includes(value));
      const open=g.stockCount===previous.stockCount;
      fly(open?previous.discard:null,geometry?.piles[open?1:0]??origin,
        tablePoint(drawn?ownTarget(drawn):seat(g.turn)));
    }else if(g.discard&&g.discard!==previous.discard){
      fly(g.discard,playFrom(previous.turn,g.discard),tablePoint(stage.querySelector('.table-center .card-pile:nth-child(2)'))??origin);
    }
  }else if(g.key==='bluff'){
    if(g.claim&&g.pileCount>previous.pileCount){
      for(let i=0;i<Math.min(g.claim.count,4);i++)fly(null,tablePoint(seat(g.claim.seat)),origin,{delay:i*34});
    }else if(g.challengeResult&&g.challengeResult.until!==previous.challengeResult?.until){
      const {cards,recipient}=g.challengeResult;
      cards.slice(0,4).forEach((value,i)=>fly(value,origin,tablePoint(seat(recipient)),{delay:240+i*34,collect:true}));
    }
  }else if(g.key==='bhikar'){
    const top=g.center.at(-1)?.card, last=g.last?.cards[0];
    if(top&&g.pileCount!==previous.pileCount)fly(top,tablePoint(seat(previous.turn)),origin);
    else if(!top&&last&&(previous.pileCount||last!==previous.last?.cards[0])){
      fly(last,origin,tablePoint(seat(g.last.seat)),{collect:true});
    }
  }else if(g.key==='gulam'){
    if(g.counts.some((count,i)=>count<previous.counts[i])){
      const i=previous.turn;
      const neighbour=Array.from({length:out.size-1},(_,j)=>(i+j+1)%out.size).find(s=>previous.counts[s]>0);
      const drawn=i===out.seat?g.hand.find(value=>!previous.hand.includes(value)):null;
      fly(null,tablePoint(seat(neighbour)),tablePoint((drawn&&ownTarget(drawn))||seat(i)));
    }
  }else if(g.key==='sixSafe'){
    const draw=g.lastDraw;
    if(draw&&draw.serial!==previous.lastDraw?.serial){
      travelCard(layer,numberCard(draw.card),tablePoint(stage.querySelector('.table-piles .pile-card'))??origin,
        tablePoint(stage.querySelector('.table-piles [data-number-card]'))??origin);
    }
    const special=g.lastSpecial;
    if(special&&special.until!==previous.lastSpecial?.until){
      const target=seat(special.target);
      target?.classList.add(special.special==='Freeze'?'effect-frost':'award-arrival');
    }
  }
}
function animateCommunityCards(stage,layer,origin,board,alreadyDealt,delay=0){
  const spots=stage.querySelectorAll('.community-slot');
  board.slice(alreadyDealt).forEach((value,index)=>{
    const target=spots[alreadyDealt+index]?.firstElementChild, offset=delay+index*70;
    const dealt=target?.hasAttribute('data-face');
    travelCard(layer,card(dealt?null:value),origin,tablePoint(target),{duration:230,delay:offset});
    if(dealt)landCard(target,230,offset);
  });
}

// v2.44.0: compare public state, never a polling timestamp or DOM replacement.
// Fresh joins, deal/round changes, repeated snapshots and paused turns are silent.
function tablePresentationChanges(previous,current){
  const plan={turn:false,buzz:false,points:[],winnings:[],clues:[]};
  if(!previous||!current||previous.key!==current.key)return plan;
  const identity=g=>g.key==='fasterFinger'||g.key==='fillFifteen'?g.roundId:g.tableDeal?.id;
  if(!identity(current)||identity(previous)!==identity(current))return plan;
  if(current.key==='fasterFinger'){
    const oldClues=previous.clues??[],newClues=current.clues??[];
    for(let i=0;i<Math.min(newClues.length,2);i++)if(oldClues[i]===undefined&&newClues[i]!==undefined)plan.clues.push(i);
    plan.buzz=current.phase==='answer'&&previous.phase!=='answer';
  }else if(!current.paused&&current.phase!=='result'&&Number.isInteger(current.turn)&&previous.turn!==current.turn){
    plan.turn=true;
  }
  if(current.key==='poker'){
    // No score bounce on ordinary bets, or when only uncalled chips are returned.
    if(current.phase==='result'&&previous.phase!=='result')
      plan.winnings=(current.wonPots??[]).flatMap((amount,i)=>amount>0?[i]:[]);
  }else if(Array.isArray(previous.points)&&Array.isArray(current.points)&&previous.points.length===current.points.length){
    plan.points=current.points.flatMap((amount,i)=>Number.isFinite(amount)&&Number.isFinite(previous.points[i])&&amount!==previous.points[i]?[i]:[]);
  }
  return plan;
}

function animateTablePresentation(previous,current){
  if(!tableMotionEnabled())return;
  const plan=tablePresentationChanges(previous,current);
  if(!plan.turn&&!plan.buzz&&!plan.points.length&&!plan.winnings.length&&!plan.clues.length)return;
  const stage=app.querySelector('.table-stage');
  if(!stage)return;
  const pulse=(element,kind)=>{
    if(!element?.animate)return;
    // Safari versions without a compatible Web Animations implementation must
    // still render and play normally; animation failures are non-essential.
    try{
      const frames=kind==='flip'?[
        {transform:'scaleX(.28)',opacity:.86},
        {transform:'scaleX(1.018)',opacity:1,offset:.8},
        {transform:'scaleX(1)',opacity:1}
      ]:kind==='turn'?[
        {transform:'scale(.82)',opacity:.82},
        {transform:'scale(1.16)',opacity:1,offset:.55},
        {transform:'scale(1)',opacity:1}
      ]:[
        {transform:'scale(1)'},{transform:'scale(1.09)',offset:.4},{transform:'scale(1)'}
      ];
      element.animate(frames,{duration:kind==='flip'?210:235,easing:'cubic-bezier(.2,.7,.2,1)'});
    }catch{ /* decorative motion only */ }
  };
  if(plan.turn)pulse(stage.querySelector('.turn-dot,.mk-turn-dot'),'turn');
  if(plan.buzz)pulse(stage.querySelector('.quiz-clock'),'turn');
  if(plan.clues.length){
    const slots=[...stage.querySelectorAll('[data-quiz-card]')];
    for(const i of plan.clues){
      const slot=slots.find(el=>el.dataset.quizCard===current.roundId+':'+i);
      pulse(slot?.querySelector('.quiz-card-face'),'flip');
    }
  }
  for(const i of plan.winnings)
    pulse(stage.querySelector('[data-player-index="'+i+'"] .poker-winnings'),'score');
  if(plan.points.length){
    if(current.key==='fasterFinger'){
      for(const i of plan.points)pulse(stage.querySelector('[data-quiz-seat="'+i+'"] .quiz-number'),'score');
    }else if(current.key==='mendhi'){
      for(const i of plan.points)pulse(stage.querySelector('.mk-team[data-team="'+i+'"] .mk-match-points b'),'score');
    }else{
      for(const seat of stage.querySelectorAll('[data-player-index]')){
        const index=Number(seat.dataset.playerIndex);
        if(plan.points.includes(current.key==='ladis'?index%2:index))pulse(seat.querySelector('.score-amount'),'score');
      }
    }
  }
}
