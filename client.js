const app=document.querySelector('#app'), feedback=document.querySelector('#feedback');
const adminPage=location.pathname==='/admin';
const invite=new URLSearchParams(location.search).get('room')?.toUpperCase();
const suitClass={'♠':'spades','♥':'hearts','♦':'diamonds','♣':'clubs'};
let fourColorDeck=localStorage.patteDeck!=='classic';
function applyDeckPreference() {
  document.documentElement?.classList.toggle('four-color-deck',fourColorDeck);
  document.getElementById('deck-switch')?.setAttribute('aria-pressed',String(fourColorDeck));
}
applyDeckPreference();
const symbols=['♠','♥','♦','♣'];
const labelRank=n=>({0:'★',1:'A',11:'J',12:'Q',13:'K'}[n]||n);
const face=card=>card?.split(':')[0];
const caption=card=>{const c=face(card);return c?(c.startsWith('0')?'★':labelRank(Number(c.slice(0,-1)))+c.slice(-1)):'';};
const h=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const languagePicker=document.getElementById('language');
let language=['mr','hi'].includes(localStorage.patteLanguage)?localStorage.patteLanguage:'en';
const languageIndex=()=>language==='mr'?0:1;
const say=text=>language==='en'?text:(Object.hasOwn(patteWords,text)?patteWords[text][languageIndex()]:text);
const t=text=>h(say(text));
const tr=(text,...values)=>say(text).replace(/\{(\d+)\}/g,(_,index)=>String(values[index]));
const seatName=i=>room.seats[i]?.name??tr('Seat {0}',i+1);
const ui=text=>h(say(text)===text?text:text+' / '+say(text));
function buttonLabel(text){
  const dynamic=text.match(/^(Select|Hukum|Call|All-in|Stay · secure|Vakkhai|Discard|Declare with) (.+)$/);
  if(language==='en')return text;
  if(dynamic){
    const [,label,value]=dynamic;
    const key=label==='Select'?Object.keys(catalog).find(key=>h(catalog[key].name)===value):null;
    const translatedValue=key?h(say(catalog[key].name)):label==='Declare with'?value.replace(' as finish card',''):value;
    return text+' / '+t(label)+' '+translatedValue;
  }
  return ui(text);
}
function updateLanguageHeader(){
  if(document.documentElement)document.documentElement.lang=language;
  if(languagePicker)languagePicker.value=language;
  for(const [id,label] of Object.entries({'language-label':'Language','browse-label':'Browse games','credit-label':'Developed by Dhundi','admin-label':'Admin'})){
    const el=document.getElementById(id);
    if(el)el.textContent=id==='credit-label'?say(label):say(label)===label?label:label+' / '+say(label);
  }
  document.getElementById('game-links')?.setAttribute('aria-label',say('Game links'));
}
languagePicker?.addEventListener('change',()=>{
  if(!['en','mr','hi'].includes(languagePicker.value))return;
  language=languagePicker.value;
  localStorage.patteLanguage=language;
  updateLanguageHeader();
  showTotals();
  if(Object.keys(catalog).length)render();
});
updateLanguageHeader();
let id=localStorage.patteId, name=localStorage.patteName||'', catalog={}, room=null, queue=null;
let game='saat',size=2,allowBots=false,locked=false,version=0,selected=[],claimRank=null;
let soundOn=localStorage.patteSound==='true',audioContext;
function playSound(kind){
  if(!soundOn||document.hidden)return;
  try{
    audioContext??=new (window.AudioContext||window.webkitAudioContext)();
    if(audioContext.state==='suspended')audioContext.resume();
    const osc=audioContext.createOscillator(),gain=audioContext.createGain(),now=audioContext.currentTime;
    osc.type='sine';osc.frequency.setValueAtTime(kind==='win'?660:kind==='turn'?440:230,now);
    if(kind==='win')osc.frequency.setValueAtTime(880,now+.1);
    gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.055,now+.01);gain.gain.exponentialRampToValueAtTime(.0001,now+.18);
    osc.connect(gain);gain.connect(audioContext.destination);osc.start(now);osc.stop(now+.2);
  }catch{}
}
let admin=null,adminGame='saat',messageTimer,resume=false,suppressInvite=false;
const button=(text,action,variant='',attributes='')=>'<button type="button" class="button '+variant+'" data-action="'+action+'" '+attributes+'>'+buttonLabel(text)+'</button>';
const control=(text,action,value,variant='')=>button(text,'move',variant,'data-move="'+action+'"'+
  (value===undefined?'':' data-value="'+h(JSON.stringify(value))+'"'));
const teamGame=key=>['mendhi','ladis'].includes(key);
const player=i=>h(seatName(i));
const sizeText=sizes=>sizes.length===1?sizes[0]+' '+t('players'):sizes[0]+'–'+sizes.at(-1)+' '+t('players');
function toast(message){
  clearTimeout(messageTimer);
  feedback.textContent=say(message);
  feedback.hidden=!message;
  if(message) messageTimer=setTimeout(()=>{feedback.hidden=true;},5500);
}
async function request(path,action,data={}){
  const response=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,id,...data})});
  const body=await response.json();
  if(!response.ok) throw Error(body.error||'Could not connect.');
  return body;
}
const api=(action,data={})=>request('/api',action,{code:room?.code,...data});
const manage=(action,data={})=>request('/api/admin',action,data);
function sizes(key,value,choices=catalog[key].sizes){
  return '<label class="field">'+ui('Seats')+'<select id="size">'+choices.map(n=>'<option '+(n===value?'selected':'')+'>'+n+'</option>').join('')+'</select></label>';
}
const gamesSelect=(key)=>'<label class="field">'+ui('Game')+'<select id="lobby-game">'+Object.entries(catalog).map(([k,g])=>'<option value="'+k+'" '+(k===key?'selected':'')+'>'+ui(g.name)+'</option>').join('')+'</select></label>';
function card(value,action,moveValue,label,unavailable=false){
  const suit=value?face(value).slice(-1):'';
  const color=suitClass[suit]?' suit-'+suitClass[suit]:'';
  const classes='playing-card'+(!value?' back':/[♥♦]/.test(suit)?' red':'')+color+(selected.includes(value)&&action==='select'?' selected':'')+(unavailable?' unavailable-card':'');
  const content=value?'<span class="card-corner">'+caption(value)+'</span><span class="card-pip">'+h(face(value).slice(-1))+'</span><span class="card-corner bottom">'+caption(value)+'</span>':'✦';
  if(!action) return '<span class="'+classes+'"'+(unavailable?' title="'+t('This card can’t be played now')+'"':'')+'>'+content+'</span>';
  const description=label??(value?caption(value):'Draw covered card '+(moveValue+1));
  const payload=moveValue??value;
  const data=payload!=null?' data-value="'+h(JSON.stringify(payload))+'"':'';
  return '<button type="button" class="'+classes+'" aria-label="'+h(description)+'"'+
    (action==='select'?' aria-pressed="'+selected.includes(value)+'"':'')+' data-action="'+
    (action==='select'?'select':'move')+'" data-move="'+action+'"'+data+'>'+content+'</button>';
}
const gameGuides = {
  poker: [
    'Every player receives two private cards. The two blinds put chips into the pot before the first betting round. The dealer button moves after each hand.',
    'The shared cards arrive in stages: three on the flop, one on the turn and one on the river. Make the best five-card hand from any combination of your two cards and the five on the board.',
    'Check when nothing is owed, call to match the bet, raise to a new total for the street, or fold. No-limit means you can bet up to your whole stack. An all-in can create side pots for the players who contributed to them.',
    'The last player left wins immediately. Otherwise, the best hand wins at showdown and tied hands split the eligible pot. From highest to lowest: straight flush, four of a kind, full house, flush, straight, three of a kind, two pair, pair, high card. A royal flush is the highest straight flush.'
  ],
  sixSafe: [
    'Everyone starts with one number from 1 to 10. On your turn, draw or stay. A duplicate busts your round and scores zero.',
    'Six distinct numbers secure your score automatically. Staying does the same immediately. The other players continue until everyone has stopped or busted.',
    'Add your numbers and then add four points for each consecutive pair. A row of 3, 4 and 5 scores 12 + 8 = 20. Round points are banked when all players finish. The default target is 150; tied leaders play on.'
  ],
  saat: [
    'Two players play 15 tricks with a 30-card pack: A through 8 in each suit, plus 7♥ and 7♠. After five cards each, the non-dealer chooses Hukum (trump). Each seat then gets five face-up table cards, each covering one face-down card.',
    'The non-dealer leads. Play from your hand or exposed table cards, and follow suit if you can from either place. Highest trump wins; if no trump is played, highest card of the led suit wins. The winner leads next. A covered card turns face up when the card above it has been played and the trick ends.',
    'The dealer needs 7 tricks and the non-dealer needs 8. Each extra trick earns one match point. For example, 9 tricks on an 8-trick quota earns +1. Deal alternates. Under the default ranks, A is high and K♠ beats 7♠ in spades. The optional permanent-sevens rule makes 7♥ and 7♠ the top trumps.'
  ],
  pach: [
    'Three players use the same 30-card pack as Saat-Aath. The seats need 5, 3 and 2 tricks, with 2 assigned to the dealer. The 5-trick seat chooses Hukum after five cards and leads after the rest are dealt.',
    'Follow suit if possible. The highest trump wins, or the highest card of the led suit if no trump is played. The winner leads the next trick.',
    'After ten tricks, each trick above your quota earns a match point. When the exchange rule is on, surplus players take random cards from deficit players in the next hand and return a different card for each one taken.'
  ],
  badaam: [
    'The holder of 7♥ opens. Lay the other sevens to start their suits, or extend an existing suit by one rank at either end. Ace is low and King is high.',
    'Play one legal card per turn. You may only pass if you cannot play. The first player out of cards ends the hand.',
    'Players left with cards score their ranks as penalties, with Ace worth 1 and King worth 13. When someone reaches the penalty limit, the lowest total wins.'
  ],
  rummy: [
    'You start with 13 cards. The cut card makes all cards of the same rank wild, and printed jokers are wild too. When the cut card is a printed joker, all aces are wild.',
    'Draw one card from the closed pile or take the open card, then discard one. You cannot immediately discard the exact open card you just picked up.',
    'Declare by choosing a finish card so the other 13 form valid groups. You need a pure same-suit sequence and at least one other sequence. Groups have at least three cards. Sets share a rank and cannot duplicate a suit. A wild card can count as its natural card in a pure sequence.',
    'With no pure sequence, all remaining cards count toward penalties. With a pure sequence, only ungrouped cards count. Face cards and aces are worth 10, jokers are zero and other cards count at face value. Penalties are capped at 80. An invalid declaration costs 80. Default early and later drops cost 20 and 40.'
  ],
  mendhi: [
    'Four players form two partnerships, with partners opposite one another. The caller hides one card from the first five to set Hukum. It is revealed when another player cannot follow suit, or when the caller has no other cards left.',
    'Play one card each and follow suit if possible. Highest trump wins; otherwise the highest card in the led suit wins. The winning partnership collects any tens in the trick.',
    'A partnership wins by capturing at least three tens. If the tens split 2–2, the partnership with more tricks wins. Collecting all four tens is a Mendhikot; collecting all four and all 13 tricks is Bavan-Patti.'
  ],
  bluff: [
    'The A♠ holder opens by claiming aces. On a turn, place one to four cards face down and claim the active rank, or pass when there is a pile. The actual cards can differ from the claim.',
    'Other players can challenge before the timer runs out. Reveal the most recent cards. If the claim was false the claimant takes the pile. If it was true the challenger takes the pile.',
    'If everyone else passes, clear the pile and the last claimant opens a new one. To win, empty your hand and survive the final challenge window.'
  ],
  bhikar: [
    'Keep your packet face down and flip one card at a time. A number card normally passes the turn. A Jack demands 1 card, a Queen 2, a King 3 and an Ace 4.',
    'The same player pays the required cards. If they flip a court card, that sets a new penalty for the next player. If they finish without one or run out first, the most recent court-card player collects the center pile.',
    'The last player with cards wins. If the move limit is reached, the largest packet wins instead.'
  ],
  zhabbu: [
    'The A♠ holder opens. On later turns the trick winner leads. Follow the led suit whenever you can.',
    'If everyone follows suit, discard the trick. If a player cannot follow and plays another suit, stop the trick immediately. Whoever has played the highest card of the led suit takes the entire pile into their hand.',
    'A player exits when they have no cards at the end of a trick. The last player holding cards loses and takes a penalty point.'
  ],
  gulam: [
    'One Jack remains unpaired. The standard Patte pack keeps J♠ and removes the other three Jacks. The optional 51-card pack removes only one Jack.',
    'Pairs of the same rank are discarded automatically. On your turn, draw one face-down card from your neighbour’s fan. Newly created pairs are discarded immediately.',
    'Players leave the rotation when their hands are empty. Whoever holds the final unmatched Jack loses and takes a penalty point.'
  ],
  ladis: [
    'Four players sit in two partnerships. After four cards each, the non-dealing side chooses Hukum. The remaining cards are dealt and there are eight tricks.',
    'Before the first trick, sides may raise the stake with Vakkhai to 4, 8 or 16 Kalya. Follow suit when you can. Highest trump wins, otherwise the highest card of the led suit wins.',
    'The dealing side reduces its Kalya debt with at least four tricks. If it falls short, the stake is added to its debt. After a counter-Vakkhai, a 4–4 tie leaves debt unchanged by default. Clearing the debt earns a clearance. Sixteen Kalya make one Ladoo.'
  ]
};

function ruleSteps(key) {
  return '<ol class="rule-steps">'+(language==='en'?gameGuides[key]:patteGuides[key]?.[languageIndex()]||gameGuides[key]).map(line=>'<li>'+h(line)+'</li>').join('')+'</ol>';
}
function rulebook() {
  return '<section id="rules" class="rulebook" aria-labelledby="rules-title"><div class="rulebook-heading"><h2 id="rules-title" class="section-title">'+ui('How to play')+'</h2><p>'+t('Setup, turns and scoring for each game on Patte.')+'</p></div>'+
    Object.entries(catalog).map(([key,entry])=>'<details id="game-'+key+'" class="rule-entry"><summary><span>'+ui(entry.name)+'</span><small>'+sizeText(entry.sizes)+'</small></summary><div class="rule-detail">'+ruleSteps(key)+
      button('Select '+h(entry.name),'game','','data-game="'+key+'"')+'</div></details>').join('')+'</section>';
}
function browseAnchor() {
  const match=location.hash?.match(/^#game-([A-Za-z]+)$/);
  return match&&catalog[match[1]]?match[1]:null;
}
function openRuleAnchor() {
  if(room||adminPage)return;
  const key=browseAnchor();
  const section=key?'game-'+key:location.hash==='#rules'?'rules':null;
  if(!section)return;
  const target=document.getElementById(section);
  if(!target)return;
  if(key)target.open=true;
  target.scrollIntoView({block:'start'});
}
let navigationMode;
function renderGameLinks() {
  const nav=document.getElementById('game-links');
  const mode=Boolean(room||adminPage), viewKey=mode+':'+language;
  if(!nav||navigationMode===viewKey)return;
  if(!Object.keys(catalog).length)return;
  navigationMode=viewKey;
  nav.innerHTML=Object.entries(catalog).map(([key,entry])=>'<a href="/#game-'+key+'"'+
    (mode?' target="_blank" rel="noopener"':'')+'>'+ui(entry.name)+'</a>').join('')+
    '<a class="all-game-link" href="/#rules"'+(mode?' target="_blank" rel="noopener"':'')+'>'+ui('All rules')+'</a>';
}
document.getElementById('game-nav')?.addEventListener('keydown',event=>{
  if(event.key!=='Escape')return;
  event.currentTarget.open=false;
  event.currentTarget.querySelector('summary')?.focus();
});
document.getElementById('game-links')?.addEventListener('click',event=>{
  if(!event.target.closest('a'))return;
  document.getElementById('game-nav').open=false;
});
document.addEventListener('click',event=>{
  const menu=document.getElementById('game-nav');
  if(menu?.open&&!menu.contains(event.target))menu.open=false;
});
window.addEventListener('hashchange',openRuleAnchor);

function home(){
  const active=catalog[game];
  const tiles=Object.entries(catalog).map(([key,g],i)=>'<button class="tile '+(key===game?'active':'')+
    '" data-action="game" data-game="'+key+'" aria-pressed="'+(key===game)+'"><span class="suit-mark">'+symbols[i%4]+
    '</span><h3>'+ui(g.name)+'</h3><small>'+t(g.type)+' · '+sizeText(g.sizes)+'</small></button>').join('');
  app.innerHTML='<section class="hero"><div><span class="eyebrow">'+t('THE TABLE IS YOURS')+'</span><h1>'+t('A little luck.')+'<br><em>'+t('Great company.')+'</em></h1><p>'+t('Indian favourites, poker, and Six & Safe. A card game site for friends, old and new.')+'</p>'+
    '<div class="actions">'+button('Create private room','create','gold')+'<a class="button" href="#games">'+ui('Explore games')+'</a></div></div><div class="art" aria-hidden="true"><span class="art-card">✺</span><span class="art-card"><i>7</i>♥</span></div></section>'+
    '<section class="panel quick"><form id="nick-form"><label class="field">'+ui('Your nickname')+'<input id="nickname" maxlength="24" autocomplete="nickname" value="'+h(name)+'" placeholder="'+t('Enter a nickname')+'"></label>'+
    (invite&&!suppressInvite?button('Join invited table','invite','primary'):resume?button('Resume table','resume','primary'):'')+'</form>'+
    '<form id="join-form"><label class="field">'+ui('Room code')+'<input id="join-code" maxlength="8" placeholder="'+t('8-character code')+'"></label><button class="button">'+ui('Join room')+'</button></form></section>'+
    (queue?'<section class="panel queue"><p>'+t('Waiting for a table')+' · '+queue.count+'/'+queue.size+' '+t('players')+(queue.allowBots?' · '+t('bots can fill spare seats'):'')+'</p>'+button('Cancel search','cancel')+'</section>':'')+
    '<section id="games"><div class="catalog-heading"><h2 class="section-title">'+t('Choose your game.')+'</h2><span class="subtle">'+t('12 games · friends & bots')+'</span></div><div class="catalog">'+tiles+'</div></section>'+
    '<section id="selection" class="panel selection"><div><h2>'+ui(active.name)+'</h2><p class="subtle">'+(language==='en'?h(active.native):t(active.type))+' · '+sizeText(active.sizes)+'</p></div>'+
    '<p>'+(language==='en'?h(active.rules):h(patteGuides[game][languageIndex()][0]))+'</p><div class="actions">'+sizes(game,size)+'</div><div class="actions">'+button('Play with bots','solo','primary')+
    button('Find public table','queue')+'</div><label class="inline-check"><input type="checkbox" id="allow-bots" '+(allowBots?'checked':'')+'> '+ui('Allow bots to fill empty seats in public matches')+'</label></section>'+rulebook();
}
function roomHead(){
  return '<div class="room-head"><div><h1 class="room-title">'+ui(catalog[room.game]?.name||'Private room')+'</h1><p class="subtle">'+
    (room.mode==='private'?(room.game?t('Private room')+' ':t('Room code')+' ')+room.code:room.mode==='solo'?t('Playing with bots'):t('Public table'))+
    ' · '+room.seats.length+(room.game?'/'+room.size+' '+t('players'):' '+t(room.seats.length===1?'player joined':'players joined'))+ '</p></div><div class="actions">'+
    (room.mode==='private'?button('Copy invite','copy'):'')+button(soundOn?'Sound on':'Sound off','sound','','aria-pressed="'+soundOn+'"')+button('4-colour deck','deck','deck-switch','id="deck-switch" aria-pressed="'+fourColorDeck+'"')+(!room.lobby&&document.fullscreenEnabled?button('Full screen','fullscreen'):'')+button('Report','report')+button('Leave table','leave')+'</div></div>';
}
function lobby(){
  const host=room.seat===room.adminSeat;
  const humans=room.seats.filter(seat=>!seat.bot).length;
  const seatsToShow=room.game?room.size:room.seats.length;
  const slots=Array.from({length:seatsToShow},(_,i)=>{
    const seat=room.seats[i];
    const changes=host&&seat&&room.game?(seat.bot?button('Remove bot','removeBot','','data-index="'+i+'"'):'')+
      (i<room.seats.length-1?button('Swap down','swap','','data-index="'+i+'"'):''):'';
    return '<div class="lobby-seat"><span>'+(seat?h(seat.name):t('Open seat'))+
      (i===room.seat?' ('+t('you')+')':'')+(teamGame(room.game)?' · '+t('Team')+' '+(i%2+1):'')+'</span><div class="actions">'+changes+'</div></div>';
  }).join('');
  const eligible=Object.entries(catalog).filter(([,entry])=>entry.available!==false&&entry.sizes.some(n=>n>=humans));
  if(game&&!eligible.some(([key])=>key===game)){game='';size=0;}
  if(game&&size<humans) size=catalog[game].sizes.find(n=>n>=humans);
  const ready=room.game&&room.seats.length===room.size;
  const picker='<div class="actions lobby-picker"><label class="field">'+ui('Game')+'<select id="lobby-game">'+
    '<option value="">'+ui('Choose a game')+'</option>'+eligible.map(([key,entry])=>'<option value="'+key+'"'+(game===key?' selected':'')+'>'+ui(entry.name)+'</option>').join('')+
    '</select></label>'+(game?sizes(game,size,catalog[game].sizes.filter(n=>n>=humans)):'')+
    button('Set game','settings','primary',game?'':'disabled')+'</div>';
  const startControls=room.game?'<div class="actions hand">'+button('Start hand','start','primary',ready?'':'disabled')+
    button('Add bot','addBot','',ready?'disabled':'')+'</div>':'';
  const boards=Object.entries(room.scorecards).map(([k,p])=>h(catalog[k].name)+' · '+p.join(' / ')).join(' | ');
  const instruction=room.game?tr('{0} of {1} seats filled',room.seats.length,room.size):
    say('Share the invite or pick a game when you’re ready.');
  const waiting=room.game?tr('Waiting for {0} to start the hand',seatName(room.adminSeat)):
    tr('Waiting for {0} to choose a game',seatName(room.adminSeat));
  app.innerHTML=roomHead()+'<section class="panel private-lobby"><h2>'+t('Room lobby')+'</h2><p class="subtle">'+h(instruction)+'</p>'+
    '<div class="lobby-seats">'+slots+'</div>'+(boards?'<p class="subtle">'+boards+'</p>':'')+
    (host?picker+startControls:'<p>'+h(waiting)+'</p>')+
    '</section>'+pokerSettings();
}
const penaltyGames=new Set(['badaam','rummy','zhabbu','gulam']);
function penaltyClass(amount, totals){
  return amount>0?(amount===Math.max(...totals)?'loss-high':'loss-score'):'';
}
const trickGames = new Set(['saat', 'pach', 'mendhi', 'ladis', 'zhabbu']);
function tableau(slots, label, action = () => null, guide = false) {
  if (!slots?.length) return '';
  const cards=slots.map(slot=>{
    if(!slot.back)return '<span class="tableau-slot spent-slot" aria-label="'+t('Empty card slot')+'"></span>';
    const move=slot.card?action(slot.card):null;
    return '<span class="tableau-slot '+(slot.under?'covered-stack':'')+'">'+
      card(slot.card,move,null,null,guide&&Boolean(slot.card)&&!move)+'</span>';
  });
  return '<div class="tableau"><span class="eyebrow">'+label+'</span><div class="cards">'+cards.join('')+'</div></div>';
}
function trickRow(plays, winner) {
  return '<div class="trick-cards">'+plays.map(play =>
    '<div class="trick-play '+(play.seat===winner?'winning-play':'')+'">'+card(play.card)+
    '<small>'+player(play.seat)+'</small></div>'
  ).join('')+'</div>';
}
function lastTrick(g, compact) {
  const trick = g.lastTrick;
  if (!trick) return '';
  const summary = player(trick.winner)+' · '+t(trick.pickedUp?'Collected trick':'Won trick');
  return '<section class="trick-display '+(compact?'compact-trick':'')+'"><span class="eyebrow">'+t('Last trick')+'</span>'+
    trickRow(trick.plays, trick.winner)+'<p class="trick-result">'+summary+
    '<span> · '+t(trick.reason)+'</span></p></section>';
}
const suitNames = {'♠':'Spades','♥':'Hearts','♦':'Diamonds','♣':'Clubs'};
function sequenceBoard(game) {
  const rows=symbols.map(suit=>'<div class="row" aria-label="'+suitNames[suit]+'">'+
    Array.from({length:13},(_,index)=>{
      const value=(index+1)+suit;
      const rank=labelRank(index+1);
      return game.layout.includes(value) ? card(value) :
        '<span class="blank '+(rank===7?'sequence-root':'')+'" aria-hidden="true">'+(rank===7?suit:rank)+'</span>';
    }).join('')+'</div>');
  return '<div class="sequence-board" aria-label="Suit layout">'+rows.join('')+'</div>';
}

function pile(front, caption, stacked = false) {
  return '<div class="card-pile"><div class="pile-card'+(stacked?' stacked':'')+'">'+front+
    '</div><small>'+caption+'</small></div>';
}
function rummyTable(game) {
  const canDraw=value=>game.options.draw?.includes(value);
  return '<div class="table-piles">'+
    pile(card(null,canDraw('stock')?'draw':null,'stock',''+t('Draw from')+' the closed pile'),t('Closed pile')+' · '+game.stockCount,game.stockCount>1)+
    pile(game.discard?card(game.discard,canDraw('open')?'draw':null,'open','Take '+caption(game.discard)+' from the open pile'):'<span class="card-slot"></span>',t('Open pile'))+
    pile(card(game.cut),t('Cut joker'))+'</div>';
}
function bluffTable(game) {
  const reveal=game.last?'<section class="trick-display"><span class="eyebrow">'+t('Challenged cards')+'</span><div class="cards">'+
    game.last.cards.map(value=>card(value)).join('')+'</div></section>':'';
  const claim=game.claim&&game.pileCount ? player(game.claim.seat)+' · '+t('Claimed')+' '+game.claim.count+' × '+labelRank(game.claim.rank) : '';
  return '<div class="table-piles">'+
    pile(game.pileCount?card(null):'<span class="card-slot"></span>',t('Claim pile')+' · '+game.pileCount,game.pileCount>1)+
    '</div>'+(claim?'<p>'+claim+'</p>':'')+reveal;
}
function gulamTable(game) {
  const {take,from}=game.options;
  const draw=take?.length ? '<div class="tableau"><span class="eyebrow">'+t('Draw from')+' '+player(from)+'</span>'+
    '<div class="draw-fan">'+take.map(index=>card(null,'take',index)).join('')+'</div></div>' :
    game.phase==='result' ? '' : '<p class="table-note">'+t('Draw a card from your neighbour when it’s your turn.')+'</p>';
  const latest=game.last?'<div class="tableau"><span class="eyebrow">'+t('Last pair')+' · '+player(game.last.seat)+
    '</span><div class="cards">'+game.last.cards.map(value=>card(value)).join('')+'</div></div>':'';
  return draw+latest;
}
function bhikarTable(game) {
  const top=game.center.at(-1)?.card;
  const current=pile(top?card(top):'<span class="card-slot"></span>',t('Center pile')+' · '+game.pileCount,game.pileCount>1);
  const latest=!top&&game.last?.cards[0]?pile(card(game.last.cards[0]),t('Last flip')+' · '+player(game.last.seat)):'';
  return '<div class="table-piles">'+current+latest+'</div>'+
    (game.penalty?'<p class="table-note">'+game.penalty+' '+t('cards to pay')+'</p>':'');
}
function visibleTable(g){
  if(g.key==='badaam') return sequenceBoard(g);
  if(g.key==='rummy') return rummyTable(g);
  if(g.key==='bluff') return bluffTable(g);
  if(g.key==='gulam') return gulamTable(g);
  if(g.key==='bhikar') return bhikarTable(g);
  if(trickGames.has(g.key)){
    let content=g.key==='saat'?tableau(g.covered[1-room.seat],t('Opponent’s table cards')):'';
    if(g.center.length){
      content+='<section class="trick-display"><span class="eyebrow">'+t('Current trick')+'</span>'+trickRow(g.center)+'</section>';
      content+=lastTrick(g,true);
    }else{
      content+=lastTrick(g,false)||'<p class="table-note">'+t('Played cards appear here.')+'</p>';
    }
    if(g.key==='mendhi')content+='<p class="table-note">'+t('Tens captured')+' · '+g.tens.join(' / ')+'</p>';
    if(g.debts)content+='<p class="table-note">'+t('Kalya debt')+' · '+g.debts.map(n=>n>=16?Math.floor(n/16)+' Ladoo + '+n%16:n).join(' / ')+' · '+t('Hand value')+' '+g.stake+'</p>';
    return content;
  }
  return '';
}
function numberTable(game) {
  const round=game.history.length+(game.phase==='result'?0:1);
  const draw=game.options.hit ? card(null,'hit',null,say('Draw a card')) : card(null);
  const deck=pile(game.stockCount?draw:'<span class="card-slot"></span>',t('Draw pile')+' · '+game.stockCount,game.stockCount>1);
  const last=game.lastDraw?pile(numberCard(game.lastDraw.card),t('Last draw')+' · '+player(game.lastDraw.seat)):'';
  return '<span class="eyebrow">'+t('Round')+' '+round+' · '+t('first to')+' '+game.goal+'</span><div class="table-piles">'+deck+last+'</div>';
}
function playControls(g){
  const o=g.options;
  let html='';
  if(g.key==='poker'){
    if(o.fold)html+=control('Fold','fold',undefined,'quiet');
    if(o.check)html+=control('Check','check',undefined,'primary');
    if(o.call)html+=control('Call '+o.call,'call',undefined,'primary');
    if(o.bet)html+='<label class="field">'+ui(g.bets.every(v=>v===0)?'Bet to':'Raise to')+'<input id="bet-amount" type="number" inputmode="numeric" min="'+Math.min(o.bet.min,o.bet.max)+'" max="'+o.bet.max+'" step="1" value="'+Math.min(o.bet.min,o.bet.max)+'"></label>'+button('Confirm bet','pokerBet','primary')+control('All-in · '+o.bet.max,'bet',o.bet.max);
  }
  if(o.hit&&g.key!=='sixSafe')html+=control('Draw a card','hit',undefined,'primary');
  if(o.stay)html+=control('Stay · secure '+g.live[room.seat],'stay');
  if(o.hukum) html+=o.hukum.map(s=>control('Hukum '+s,'hukum',s,'primary')).join('');
  if(o.pass) html+=control('Pass','pass');
  if(o.challenge) html+=control('Challenge!','challenge',undefined,'primary');
  if(o.raise) html+=o.raise.map(n=>control('Vakkhai · '+n,'raise',n)).join('');
  if(o.continue) html+=control('Continue','continue',undefined,'primary');
  if(o.drop) html+=control('Drop hand','drop');
  if(o.claim){
    const chosen=o.claim.includes(claimRank)?claimRank:o.claim[0];
    html+='<label class="field">'+ui('Claim')+'<select id="claim-rank">'+o.claim.map(n=>'<option value="'+n+'" '+(n===chosen?'selected':'')+'>'+labelRank(n)+'</option>').join('')+'</select></label>'+
      button('Play selected cards','claim','primary',selected.length?'':'disabled');
  }
  if(o.discard&&selected.length){
    html+=control('Discard '+caption(selected[0]),'discard',selected[0],'primary')+
      control('Declare with '+caption(selected[0])+' as finish card','show',selected[0]);
  }
  return '<div class="actions">'+html+'</div>';
}
function numberCard(value, mini = false) {
  return '<span class="flip-card number'+(mini?' mini':'')+'">'+h(value)+'</span>';
}
const chipAmount = amount => amount.toLocaleString('en-IN');
function chipStack(amount, bigBlind) {
  if (!amount) return '';
  const scale = amount / bigBlind;
  const height = Math.min(5, 1 + Math.max(0, Math.floor(Math.log2(scale))));
  const color = scale >= 12 ? 'oxblood' : scale >= 4 ? 'ochre' : 'bone';
  return '<span class="chip-stack '+color+'" aria-hidden="true">'+
    '<i></i>'.repeat(height)+'</span>';
}
function pokerBoard(game) {
  const settled = game.phase === 'result';
  const total = settled ? game.pots.filter(pot=>!pot.refund).reduce((sum,pot)=>sum+pot.amount,0) : game.pot;
  const board = Array.from({length:5}, (_,index) =>
    game.board[index] ? card(game.board[index]) : '<span class="card-slot" aria-label="Undealt community card"></span>'
  ).join('');
  const street = ['Pre-flop','Flop','Turn','River'][game.street];
  return '<div class="poker-pot '+(settled?'settled':'')+'" aria-label="'+t(settled?'Pot awarded':'Total pot')+
    '"><span class="eyebrow">'+t(settled?'Pot awarded':'Total pot')+'</span><div class="pot-value">'+
    chipStack(total,game.settings.bigBlind)+'<strong>'+chipAmount(total)+'</strong>'+
    '<span class="pot-unit">'+t('chips')+'</span></div></div>'+
    '<div class="community cards" aria-label="'+t('Community cards')+'">'+board+'</div>'+
    '<p class="table-note">'+t(street)+' <span aria-hidden="true">·</span> '+t('Blinds')+' '+
    chipAmount(game.settings.smallBlind)+' / '+chipAmount(game.settings.bigBlind)+'</p>';
}
function pokerFan(game, hand, seat) {
  if (!hand.length) return '';
  const folded = game.folded[seat];
  const label = folded ? 'Folded' : game.revealed[seat]?.length ? 'Your showdown cards' : 'Your private cards';
  return '<div class="poker-player-cards"><div class="cards">'+
    hand.map(value=>card(folded?null:value)).join('')+'</div><span class="eyebrow">'+t(label)+'</span></div>';
}
function pokerBreakdown(g, entry, isLatest){
  const seat=room.seat;
  let chips=entry.chips?.[seat];
  if(!chips&&isLatest&&g.phase==='result'){
    const received=g.payouts[seat];
    const refund=g.pots.filter(pot=>pot.refund&&pot.winners.includes(seat)).reduce((sum,pot)=>sum+pot.amount,0);
    chips=[received-refund,received-entry.delta[seat],refund];
  }
  if(!chips)return '';
  const [won, invested, refund]=chips;
  const items=[['You won',won],['You put in',invested],
    ...(refund?[['Uncalled return',refund]]:[]),['Net change',entry.delta[seat]]];
  return '<dl class="poker-settlement" aria-label="'+t('Your chip breakdown')+'">'+
    items.map(([label,amount])=>'<div><dt>'+t(label)+'</dt><dd>'+
      (label==='Net change'?signed(amount):chipAmount(amount))+'</dd></div>').join('')+'</dl>';
}
const signed=n=>(n>0?'+':'')+chipAmount(n);

function scoreBreakdown(g, entry, isLatest){
  if(g.key==='poker')return pokerBreakdown(g,entry,isLatest);
  const tricks=entry.tricks||(isLatest&&g.phase==='result'&&g.quotas?g.won.map((count,i)=>[count,g.quotas[i]]):null);
  if(tricks)return '<ul class="score-lines">'+tricks.map(([won,quota],i)=>
    '<li>'+player(i)+' <span>'+h(tr(won<quota?'{0} tricks · Needed {1} · 0 points':'{0} tricks − {1} needed = {2}',
      won,quota,signed(entry.delta[i])))+'</span></li>').join('')+'</ul>';
  if(entry.yourRanks?.length){
    const ranks=entry.yourRanks.map(labelRank).join(' + ');
    return '<p>'+h(tr('{0} = {1} lives lost',ranks,entry.delta[room.seat]))+'</p>';
  }
  return '';
}
function scoreHistory(g){
  if(!g.history.length)return '';
  const penalty=penaltyGames.has(g.key);
  const headers=teamGame(g.key)?[t('Team')+' 1',t('Team')+' 2']:room.seats.map((_,i)=>player(i));
  const rows=g.history.map((entry,i)=>{
    const detail=scoreBreakdown(g,entry,i===g.history.length-1);
    const label=t(g.key==='sixSafe'?'Round':'Hand')+' '+(i+1);
    return '<tr><th scope="row">'+(detail?'<details id="score-hand-'+i+'"><summary>'+label+'</summary>'+detail+'</details>':label)+
      '</th>'+entry.delta.map(amount=>'<td class="'+(penalty?penaltyClass(amount,entry.delta):'')+'">'+signed(amount)+'</td>').join('')+'</tr>';
  }).join('');
  return '<details id="score-history" class="panel history"><summary>'+ui(g.key==='poker'?'Chip history':penalty?'Lost lives':'Scorecard')+
    '</summary><table><thead><tr><th>'+t(g.key==='sixSafe'?'Round':'Hand')+'</th>'+headers.map(label=>'<th>'+label+'</th>').join('')+
    '</tr></thead><tbody>'+rows+'</tbody></table>'+(penalty?'<p class="subtle">'+t('Fewest lost lives wins')+'</p>':'')+'</details>';
}
function pokerSettings(){
  if(room.game!=='poker')return '';
  const c=room.pokerSettings,host=room.seat===room.adminSeat;
  if(!host)return '<p class="table-note">'+t('Blinds')+' '+c.smallBlind+' / '+c.bigBlind+' · '+c.seconds+'s · '+t('play chips')+'</p>';
  return '<details id="poker-settings" class="panel settings-panel"><summary>'+ui('Table settings')+' <span>'+t('Host controls')+'</span></summary><p>'+t('Blinds, timer and hand limit apply next hand. Starting chips apply to a new match. Change seat count from the lobby after the hand.')+'</p><form id="poker-form"><div class="settings-fields">'+
    [['chips','Starting chips',100,1000000],['smallBlind','Small blind',1,100000],['bigBlind','Big blind',2,200000],['seconds','Seconds per turn',10,120],['hands','Hand limit · 0 = no limit',0,500]].map(([key,label,min,max])=>'<label class="field">'+ui(label)+'<input id="poker-'+key+'" data-poker="'+key+'" type="number" min="'+min+'" max="'+max+'" step="1" value="'+c[key]+'" required></label>').join('')+'</div><button class="button primary">'+ui('Save table settings')+'</button></form></details>';
}
function turnCue(g){
  const o=g.options;
  if(g.phase==='challenge')return say('Challenge window open');
  if(g.turn!==room.seat)return tr('{0}’s turn',seatName(g.turn));
  let cue='';
  if(o.hukum||o.hide)cue=say(o.hide?'Choose your secret Hukum card':'Choose Hukum');
  else if(o.return)cue=say('Return a different card');
  else if(o.continue)cue=say('Set the stake or continue');
  else if(o.draw)cue=say('Draw a card');
  else if(o.discard)cue=say(selected.length?'Discard or declare':'Choose a card to discard');
  else if(o.take)cue=tr('Take a card from {0}',seatName(o.from));
  else if(o.flip)cue=say('Flip top card');
  else if(o.hit)cue=say('Draw or stay');
  else if(o.claim)cue=say('Choose cards to play face down');
  else if(o.call)cue=tr('{0} to call',o.call);
  else if(o.check)cue=say(o.bet?'Check or bet':'Check');
  else if(o.play&&trickGames.has(g.key)&&g.center.length){
    const led=face(g.center[0].card).slice(-1);
    if(o.play.length&&o.play.every(value=>face(value).endsWith(led)))cue=tr('Follow {0}',led);
    else if(g.trump&&o.play.length&&o.play.every(value=>face(value).endsWith(g.trump)))cue=tr('Play {0}',g.trump);
  }
  if(!cue&&o.play?.length)cue=say('Play a highlighted card');
  if(!cue&&o.pass)cue=say('No card fits · Pass');
  return cue?tr('Your turn · {0}',cue):say('Your turn');
}

function latestMove(g){
  const action=g.key==='poker'?g.log.at(-1):null;
  if(action){
    const amount=action.text.match(/^(Call|Raise to|All-in) (\d+)$/);
    const label=amount?tr(amount[1]+' {0}',amount[2]):say(action.text);
    return seatName(action.seat)+' · '+label;
  }
  if(g.lastTrick){
    const trick=g.lastTrick;
    const winning=trick.plays.find(play=>play.seat===trick.winner);
    return tr(trick.pickedUp?'{0} picked up the trick with {1}':'{0} won the trick with {1}',
      seatName(trick.winner),caption(winning?.card));
  }
  return '';
}

function roundResult(g){
  const seats=g.matchWinners.length?g.matchWinners:g.handWinners;
  if(!seats.length)return g.loser!=null?tr('{0} lost a life',seatName(g.loser)):say('Round complete');
  const names=seats.map(seatName).join(' & ');
  if(g.matchWinners.length)return tr('Match winner · {0}',names);
  if(g.key==='sixSafe'&&seats.length>1)return tr('Tied for the round · {0}',names);
  if(g.key==='poker'&&seats.length===1){
    const pot=g.pots.filter(item=>!item.refund).reduce((sum,item)=>sum+item.amount,0);
    return tr('{0} won {1} chips',names,chipAmount(pot));
  }
  const entry=g.history.at(-1);
  const amounts=seats.map(i=>entry?.delta[teamGame(g.key)?i%2:i]);
  if(g.key!=='poker'&&amounts[0]>0&&amounts.every(amount=>amount===amounts[0]))
    return tr('{0} won · {1} {2}',names,signed(amounts[0]),say(amounts[0]===1?'point':'points'));
  return tr(g.key==='poker'?'Pot won by {0}':'Hand won by {0}',names);
}

function tableDetail(label,body,preview=''){
  if(!body)return '';
  const id=label==='Scoring'?'table-scoring':'table-last-move';
  return '<details id="'+id+'" class="table-detail"><summary id="'+id+'-toggle"'+
    (preview?' title="'+h(preview)+'"':'')+'>'+t(label)+'</summary><div class="table-detail-body">'+body+'</div></details>';
}
let chatSeen=null, chatMuted=false, chatSending=false, totals=null;
function chatPanel(){
  if(room.mode==='solo')return '';
  const composer=room.mode==='public'?'<div class="actions chat-reactions">'+
    ['Nice hand','One sec','Well played'].map(text=>button(text,'chatReaction','chat-control','data-text="'+text+'"')).join('')+'</div>':
    '<form id="chat-form"><input id="chat-input" type="text" autocomplete="off" required maxlength="240" '+
    'aria-label="'+t('Message')+'" placeholder="'+t('Message')+'"><button id="chat-send" class="button gold"'+
    (chatSending?' disabled':'')+'>'+ui('Send')+'</button></form>';
  return '<details id="table-chat" class="table-chat"><summary id="chat-toggle">'+t('Chat')+
    '<span id="chat-unread" class="chat-dot" hidden aria-label="'+t('New messages')+'"></span></summary>'+
    '<div class="chat-drawer"><div class="chat-top"><strong>'+t('Table chat')+'</strong>'+
    button(chatMuted?'Unmute chat':'Mute chat','chatMute','chat-control','id="chat-mute"')+
    button('Close chat','chatClose','chat-control')+'</div>'+
    '<ol id="chat-messages" class="chat-messages" aria-live="polite" aria-label="'+t('Table chat')+'"></ol>'+
    composer+'</div></details>';
}
function syncChat(scrollToEnd=false){
  const drawer=document.getElementById('table-chat');
  if(!drawer)return;
  const messages=room.chat||[], latest=messages.at(-1)?.key??null;
  const unread=document.getElementById('chat-unread');
  const list=document.getElementById('chat-messages');
  unread.hidden=chatMuted||drawer.open||latest===chatSeen;
  if(drawer.open)chatSeen=latest;
  if(!drawer.open||(!scrollToEnd&&list.dataset.latest===(latest??'')))return;
  const atEnd=list.scrollHeight-list.scrollTop-list.clientHeight<32;
  list.dataset.latest=latest??'';
  list.innerHTML=messages.length?messages.map(entry=>'<li><b>'+h(entry.sender)+'</b> '+(room.mode==='public'?t(entry.text):h(entry.text))+'</li>').join(''):
    '<li>'+t('No messages yet')+'</li>';
  if(atEnd||scrollToEnd)list.scrollTop=list.scrollHeight;
}
app.addEventListener('toggle',event=>{
  if(event.target.id==='table-chat')syncChat(event.target.open);
},true);

let cardPress=null;
function releaseCard(event){
  if(cardPress!==event.pointerId)return;
  if(event.type==='pointercancel')cardPress=null;
  else setTimeout(()=>{if(cardPress===event.pointerId)cardPress=null;},0);
}
app.addEventListener('pointerdown',event=>{
  if(event.isPrimary&&event.target.closest('button.playing-card[data-action]'))cardPress=event.pointerId;
});
window.addEventListener('pointerup',releaseCard);
window.addEventListener('pointercancel',releaseCard);
window.addEventListener('blur',()=>{cardPress=null;});

function showTotals(){
  const footer=document.getElementById('site-totals');
  if(!footer||!totals)return;
  footer.hidden=false;
  footer.textContent=tr('{0} site hits · {1} games completed',chipAmount(totals.hits),chipAmount(totals.games));
}
function table(){
  const g=room.gameState,o=g.options,mine=g.turn===room.seat,flip=g.key==='sixSafe',poker=g.key==='poker';
  const penalty=penaltyGames.has(g.key);
  const result=g.phase==='result';
  const scoreUnit=poker?'chips':penalty?'Lost lives':'pts';
  const winners=g.handWinners||[];
  const status=result?roundResult(g):turnCue(g);
  const score=i=>{
    const value=g.points[teamGame(g.key)?i%2:i];
    return '<b class="'+(penalty?penaltyClass(value,g.points):'')+'">'+chipAmount(value)+'</b>'+
      (flip&&!result?'<span class="live-score"> +'+g.live[i]+' '+t('this round')+'</span>':'<span> '+t(scoreUnit)+'</span>');
  };
  const scoreboard='<div class="score-ribbon" aria-label="Scores">'+room.seats.map((_,i)=>'<div class="ribbon-player '+(i===room.seat?'you':'')+'"><span>'+player(i)+(i===room.seat?' · '+t('you'):'')+'</span><div>'+score(i)+'</div></div>').join('')+'</div>';
  const seatViews=room.seats.map((seat,i)=>{
    const isTurn=g.turn===i&&!result;
    const wonHand=result&&winners.includes(i);
    const tookTrick=!result&&g.lastTrick?.winner===i&&!g.center.length;
    const award=wonHand?(poker?'Won pot':flip?'Round winner':'Won hand'):
      tookTrick?(g.lastTrick.pickedUp?'Collected trick':'Won trick'):null;
    let detail=seat.bot?'Bot':seat.away?'Bot covering':'Online';
    detail=say(detail);
    if(teamGame(g.key))detail+=' · '+say('Team')+' '+(i%2+1);
    if(g.quotas)detail+=' · '+g.won[i]+'/'+g.quotas[i]+' '+say('tricks');
    if(poker){
      const action=g.actions[i]?.match(/^(Call|Raise to|All-in)( \d+)?$/);
      detail=g.folded[i]?say(g.stacks[i]?'Folded':'Out'):
        action?say(action[1])+(action[2]||''):say(g.actions[i])||detail;
    }
    if(seat.away)detail=say('Bot covering');
    if(flip&&!seat.away)detail=say({active:'In play',stayed:'Stayed · secured',safe:'Six cards · secured',bust:'Busted · +0'}[g.states[i]])+(seat.bot?' · '+say('Bot'):'');
    const badges=poker?(i===g.dealer?'<span class="dealer-button">D</span>':'')+(i===g.smallSeat?'<span class="blind-tag">SB</span>':'')+(i===g.bigSeat?'<span class="blind-tag">BB</span>':''):'';
    let fan='';
    if(flip&&i!==room.seat)fan='<div class="seat-cards public-line">'+g.lines[i].map(c=>numberCard(c,true)).join('')+'</div>';
    else if(poker&&i!==room.seat&&g.revealed[i]?.length)fan='<div class="seat-cards">'+g.revealed[i].map(c=>card(c)).join('')+'</div>';
    else if(i!==room.seat&&g.counts[i]&&!(g.key==='gulam'&&o.take&&o.from===i))fan='<div class="seat-cards card-fan" aria-label="'+g.counts[i]+' hidden cards">'+Array.from({length:Math.min(g.counts[i],3)},()=>card(null)).join('')+'<small>×'+g.counts[i]+'</small></div>';
    const pokerResult=poker&&result?(g.payouts[i]?'<span class="payout">+'+chipAmount(g.payouts[i])+' '+t('received')+'</span>':'')+(g.ranks?.[i]?'<small>'+t(g.ranks[i])+'</small>':''):'';
    const placement=i===room.seat?'self':'opponent';
    const wager=poker&&g.bets[i]&&g.phase!=='result' ? '<span class="seat-bet" title="Bet this street">'+
      chipStack(g.bets[i],g.settings.bigBlind)+'<span>'+chipAmount(g.bets[i])+'</span></span>' : '';
    const position=i===room.seat?'':' data-seat="'+i+'"';
    const lost=result&&g.loser===i;
    return '<div class="table-seat '+placement+' '+(isTurn?'active ':'')+(award?'won-seat ':'')+(lost?'lost-seat ':'')+(poker&&g.folded[i]?'folded ':'')+'"'+position+' data-player-index="'+i+'" data-turn-label="'+t('TURN')+'"><div class="seat-name"><span class="avatar">'+h(room.seats[i].name.slice(0,1).toUpperCase())+'</span><strong>'+player(i)+(i===room.seat?' <small>'+t('you')+'</small>':'')+'</strong>'+badges+'</div><div class="seat-score">'+score(i)+'</div><small class="seat-detail">'+h(detail)+'</small>'+(award?'<span class="seat-award">'+t(award)+'</span>':lost?'<span class="seat-award">'+t('Lost a life')+'</span>':'')+fan+pokerResult+wager+'</div>';
  });
  const otherSeats=seatViews.slice(room.seat+1).concat(seatViews.slice(0,room.seat)).join('');
  const opponents='<div class="opponent-seats">'+otherSeats+'</div>';
  let center='';
  if(poker)center=pokerBoard(g);
  else if(flip)center=numberTable(g);
  else center=visibleTable(g);
  const hand=[...g.hand].sort((a,b)=>face(a).slice(-1).localeCompare(face(b).slice(-1))||Number(face(a).slice(0,-1))-Number(face(b).slice(0,-1)));
  const clickCard=c=>o.play?.includes(c)?'play':o.hide?.includes(c)?'hide':o.return?.includes(c)?'return':o.claim||o.discard?.includes(c)?'select':null;
  const guide=mine&&!result&&Boolean(o.play||o.discard||o.hide||o.return);
  const cards=flip?'<div class="your-cards number-hand"><span class="eyebrow">'+t('Your round')+' · '+t(g.states[room.seat])+
    '</span><div class="cards">'+g.lines[room.seat].map(value=>numberCard(value)).join('')+'</div></div>':
    !poker&&g.phase!=='result'&&hand.length?'<div class="your-cards"><span class="eyebrow">'+t('Your hand')+' · '+hand.length+
    '</span><div class="cards">'+hand.map(value=>card(value,clickCard(value),null,null,guide&&!clickCard(value))).join('')+'</div></div>':'';
  const own=g.key==='saat'&&g.phase!=='result'?tableau(g.covered[room.seat],t('Your table cards'),clickCard,guide):'';
  const packet=g.key==='bhikar'&&g.counts[room.seat]&&g.phase!=='result'?
    pile(card(null,o.flip?'flip':null,null,say('Flip top card')),t('Your packet')+' · '+g.counts[room.seat],g.counts[room.seat]>1):'';
  const next=g.phase==='result'&&room.seat===room.adminSeat?'<div class="actions">'+button(g.matchWinners.length?'New match':flip?'Next round':'Next hand','start','primary')+(room.mode==='private'?button('Back to lobby','lobby'):'')+(poker&&!g.matchWinners.length?button('Reset match chips','resetPoker'):'')+'</div>':result?'<p class="subtle">'+h(tr(flip?'Waiting for {0} to start the next round':'Waiting for {0} to start the next hand',seatName(room.adminSeat)))+'</p>':'';
  const trump=g.trump?'<span class="trump-badge">'+t('Hukum')+' '+g.trump+(g.topSeven?' · '+t('Top sevens'):'')+'</span>':'';
  const clock=g.deadline?'<span class="turn-clock" data-deadline="'+g.deadline+'"></span>':'';
  const turn='<div role="status" class="turn-status '+(mine&&g.phase!=='result'?'your-turn':'')+'"><span class="turn-dot"></span><strong>'+h(status)+'</strong><span class="reconnect-label">'+t('Reconnecting…')+'</span>'+trump+clock+'</div>';
  const invalid=g.notice?.match(/^Invalid Show\. Seat (\d+) receives 80 points\.$/);
  const notice=invalid?t('Invalid declaration · 80 lost lives')+' · '+player(Number(invalid[1])-1):
    g.notice?.startsWith('Zhabbu: seat ')?'':t(g.notice);

  const exchange=g.pulled?'<p class="notice">'+t('You pulled')+' '+caption(g.pulled)+'. '+t('Return a different card')+'.</p>':'';

  const declared=g.declared?'<div class="declared-groups">'+g.declared.map(group=>'<div class="cards">'+group.map(c=>card(c)).join('')+'</div>').join('')+'</div>':'';
  const entry=result?g.history.at(-1):null;
  const lastMove=result?'':latestMove(g);
  const scoring=entry?scoreBreakdown(g,entry,true):'';
  const changes=entry&&!poker?'<div class="settlement">'+(penalty?'<span class="settlement-label">'+t('Lost lives')+'</span>':'')+
    entry.delta.map((amount,i)=>'<span>'+(teamGame(g.key)?t('Team')+' '+(i+1):player(i))+
      ' <b class="'+(penalty?penaltyClass(amount,entry.delta):'')+'">'+signed(amount)+'</b></span>').join('')+'</div>':'';
  const showNotice=notice&&(result||g.key==='rummy'||g.key==='bluff');
  const note=showNotice?'<p class="notice">'+notice+'</p>':'';
  const detail=result?tableDetail('Scoring',note+scoring+changes):
    tableDetail('Last move',lastMove?'<p>'+h(lastMove)+'</p>':'',lastMove);
  const rail='<div class="play-rail"><div class="rail-ident">'+seatViews[room.seat]+turn+detail+'</div>'+
    playControls(g)+(result?'':note)+exchange+next+'</div>';
  const feltHand=own+cards+packet+declared;
  const handArea=feltHand?'<div class="felt-hand" aria-label="'+t('Your cards on the table')+'">'+feltHand+'</div>':'';
  const html=roomHead()+(flip?scoreboard:'')+'<section data-size="'+room.size+'" data-layout="'+h(room.code+':'+g.key+':'+language)+'" class="table-stage game-'+g.key+
    '" aria-label="Game table"><div class="table-arena"><div class="table-center">'+center+'</div>'+opponents+
    (poker?pokerFan(g,hand,room.seat):'')+'</div>'+handArea+rail+chatPanel()+'</section>'+pokerSettings()+scoreHistory(g)+
    '<details id="game-help" class="panel"><summary>'+ui('How to play')+'</summary>'+(language==='en'?'<p>'+h(g.help)+'</p>':'')+ruleSteps(g.key)+'</details>';
  const layout=room.code+':'+g.key+':'+language;
  const current=app.querySelector?.('.table-stage');
  const chat=current?.querySelector('#table-chat');
  if(chat&&current.dataset.layout===layout){
    const template=document.createElement('template');
    template.innerHTML=html;
    const next=template.content.querySelector('.table-stage');
    for(const child of [...app.children])if(child!==current)child.remove();
    const panels=[...template.content.children];
    const index=panels.indexOf(next);
    current.before(...panels.slice(0,index));
    current.after(...panels.slice(index+1));
    for(const child of [...current.children])if(child!==chat)child.remove();
    next.querySelector('#table-chat')?.remove();
    chat.before(...next.children);
    current.dataset.size=next.dataset.size;
  }else app.innerHTML=html;
  updateClock();
}
function updateClock(){
  document.querySelectorAll('[data-deadline]').forEach(el=>{const seconds=Math.max(0,Math.ceil((Number(el.dataset.deadline)-Date.now())/1000));el.textContent=seconds+'s';el.classList.toggle('urgent',seconds<=5);});
}
setInterval(updateClock,250);
function dashboard(){
  if(!admin){
    app.innerHTML='<h1 class="room-title">Site admin</h1><form id="admin-login" class="panel"><div class="actions"><label class="field">Password<input id="admin-password" type="password" required></label><button class="button primary">Sign in</button></div></form>';
    return;
  }
  const rules=admin.rules[adminGame];
  const access=admin.availability[adminGame];
  const fields=Object.entries(catalog[adminGame].fields).map(([key,field])=>typeof field.value==='boolean'?
    '<label><input data-field="'+key+'" type="checkbox" '+(rules[key]?'checked':'')+'>'+h(field.label)+'</label>':
    '<label class="field">'+h(field.label)+'<input data-field="'+key+'" type="number" min="'+field.min+'" max="'+field.max+'" value="'+rules[key]+'" required></label>').join('');
  app.innerHTML='<div class="room-head"><h1 class="room-title">Site admin</h1>'+button('Sign out','adminLogout')+'</div><div class="admin-grid"><section class="panel"><h2>Game rules</h2>'+
    '<form id="admin-rules">'+gamesSelect(adminGame)+fields+'<label class="field">Player help<textarea maxlength="2500" id="rule-help" required>'+h(rules.help)+'</textarea></label>'+
    '<div class="actions"><button class="button primary">Save for new matches</button>'+
    button('Restore previous version','restore','',admin.history[adminGame]?'':'disabled')+'</div></form><details class="hand"><summary>Availability</summary>'+
    '<div class="hand"><label><input id="access-game" type="checkbox" '+(access.enabled?'checked':'')+'> Allow new tables</label>'+
    '<label><input id="access-public" type="checkbox" '+(access.public?'checked':'')+'> Allow public matchmaking</label>'+button('Save availability','availability')+'</div></details>'+
    '</section><section class="panel"><h2>Active tables</h2><div class="lobby-seats">'+
    (admin.rooms.length?admin.rooms.map(r=>'<div class="lobby-seat"><span>'+h(r.code)+' · '+h(catalog[r.game]?.name||'Game not chosen')+' · '+r.players+'</span>'+
      button('Close','closeRoom','','data-room="'+h(r.code)+'"')+'</div>').join(''):'<p>There are no rooms yet.</p>')+'</div>'+button('Refresh tables','adminRefresh')+
      '<div class="hand"><h2>Player reports</h2>'+admin.reports.map(r=>'<p>'+h(r.code)+' · '+h(r.reason)+'</p>'+
      button('Dismiss','dismiss','','data-key="'+h(r.key)+'"')).join('')+(admin.reports.length?'':'<p>No reports.</p>')+'</div></section></div>';
}
let renderedContext='',renderedDeadline=null;
function render(){
  const context=(room?.code||'home')+':'+(room?.game||game);
  const sameContext=context===renderedContext;
  const opened=[...document.querySelectorAll('details[open][id]')].map(el=>el.id);
  const focused=sameContext?document.activeElement?.id:null;
  const drafts=Object.fromEntries([...document.querySelectorAll('#poker-form input, #bet-amount, #join-code, #chat-input')].map(el=>[el.id,el.value]));
  if(adminPage) dashboard();
  else if(!room) home();
  else if(room.lobby) lobby();
  else table();
  renderGameLinks();
  if(!sameContext)for(const key of Object.keys(drafts))delete drafts[key];
  if(renderedDeadline!==room?.gameState?.deadline)delete drafts['bet-amount'];
  renderedContext=context;renderedDeadline=room?.gameState?.deadline;
  for(const key of (sameContext?opened:[])){const el=document.getElementById(key);if(el)el.open=true;}
  for(const [key,value] of Object.entries(drafts)){const el=document.getElementById(key);if(el)el.value=value;}
  syncChat();
  if(focused&&document.activeElement?.id!==focused)document.getElementById(focused)?.focus({preventScroll:true});
}
function winnerTransfers(previous, current){
  if(!previous||!current||previous.key!==current.key)return [];
  const settled=current.phase==='result'&&previous.phase!=='result';
  if(current.key==='poker'){
    if(!settled)return [];
    return current.handWinners.map(seat=>{
      const refund=current.pots.filter(pot=>pot.refund&&pot.winners.includes(seat))
        .reduce((sum,pot)=>sum+pot.amount,0);
      return {seat,kind:'chips',amount:current.payouts[seat]-refund};
    }).filter(transfer=>transfer.amount>0);
  }
  if(current.lastTrick&&current.won.some((count,seat)=>count>(previous.won?.[seat]??0))){
    return [{seat:current.lastTrick.winner,kind:'trick'}];
  }
  if(!settled)return [];
  return current.handWinners.map(seat=>({seat,kind:current.key==='sixSafe'?'numbers':'cards'}));
}

function animateWinners(transfers, gameState){
  if(!transfers.length||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const center=document.querySelector('.table-center');
  if(!center)return;
  for(const {seat,kind,amount} of transfers){
    const destination=document.querySelector('[data-player-index="'+seat+'"]');
    if(!destination)continue;
    const target=destination.getBoundingClientRect();
    const origin=center.querySelector(kind==='chips'?'.poker-pot .pot-value':kind==='trick'?'.trick-display:has(.trick-result) .trick-cards':'.table-piles')||center;
    const bounds=origin.getBoundingClientRect();
    if(bounds.bottom<0||bounds.top>window.innerHeight)continue;
    const token=document.createElement('div');
    token.className='winner-transfer '+kind;
    token.setAttribute('aria-hidden','true');
    if(kind==='chips')token.innerHTML=chipStack(amount,gameState.settings.bigBlind)+'<span>+'+chipAmount(amount)+'</span>';
    else if(kind==='trick')token.innerHTML=gameState.lastTrick.plays.map(play=>card(play.card)).join('');
    else if(kind==='numbers')token.innerHTML=gameState.lines[seat].slice(-2).map(value=>numberCard(value,true)).join('');
    else token.innerHTML=card(null)+card(null);
    const x=bounds.left+bounds.width/2;
    const y=bounds.top+bounds.height/2;
    token.style.left=x+'px';
    token.style.top=y+'px';
    document.body.append(token);
    const dx=target.left+target.width/2-x;
    const dy=target.top+target.height/2-y;
    const flight=token.animate([
      {transform:'translate(-50%, -50%) scale(.92)',opacity:0},
      {transform:'translate(-50%, -53%) scale(1)',opacity:1,offset:.18},
      {transform:'translate(calc(-50% + '+dx+'px), calc(-50% + '+dy+'px)) scale(.62)',opacity:0}
    ],{duration:690,delay:140,easing:'cubic-bezier(.36,.05,.24,1)',fill:'both'});
    flight.finished.then(()=>token.remove(),()=>token.remove());
    destination.classList.add('award-arrival');
  }
}

function update(out){
  const previous = room?.code===out.code ? room?.gameState : null;
  if(out.code){
    const first=room?.code!==out.code;
    if(first){chatSeen=out.chat?.at(-1)?.key??null;chatMuted=false;}
    if(!first&&JSON.stringify({...room,chat:undefined})===JSON.stringify({...out,chat:undefined})){
      if(room.chat?.at(-1)?.key!==out.chat?.at(-1)?.key){room.chat=out.chat;syncChat();}
      return;
    }
    if(out.gameState?.phase!==room?.gameState?.phase||out.gameState?.turn!==room?.gameState?.turn) selected=[];
    const changed=room?.gameState&&JSON.stringify(out.gameState)!==JSON.stringify(room.gameState);
    const wasMyTurn=room?.gameState?.turn===room?.seat;
    if(changed)playSound(out.gameState?.phase==='result'?'win':out.gameState?.turn===out.seat&&!wasMyTurn?'turn':'card');
    const chosenChanged=first||out.game!==room?.game||out.size!==room?.size;
    room=out;queue=null;resume=false;
    sessionStorage.setItem('patteTable',out.code);
    if(chosenChanged){game=out.game||'';size=out.game?out.size:0;}
    if(first)window.scrollTo(0,0);
  }else{
    if(JSON.stringify(queue)===JSON.stringify(out.queued?out:null)&&!room) return;
    room=null;queue=out.queued?out:null;
    if(!catalog[game]){game='saat';size=catalog.saat?.sizes[0]||2;}
  }
  if(!out.code||!out.gameState)document.querySelectorAll('.winner-transfer').forEach(token=>token.remove());
  render();
  animateWinners(winnerTransfers(previous,out.gameState),out.gameState);
  if (out.gameState?.key === 'poker') {
    if (previous?.pot !== out.gameState.pot) document.querySelector('.poker-pot')?.classList.add('pot-changed');
    const board = out.gameState.board;
    const alreadyDealt = previous?.board?.every((value,index)=>value===board[index]) ? previous.board.length : 0;
    document.querySelectorAll('.community .playing-card').forEach((element,index)=>{
      if (index>=alreadyDealt) element.classList.add('dealt-card');
    });
  } else {
    document.querySelector('.table-center')?.classList.add('updated');
  }
}
async function signGuest(){
  if(!name.trim()){
    document.querySelector('#nickname')?.focus();throw Error('Enter a nickname first.');
  }
  const guest=await api('guest',{name});
  id=guest.id;name=guest.name;
  localStorage.setItem('patteId',id);localStorage.setItem('patteName',name);
}
async function operate(fn){
  if(locked) return;
  locked=true;version++;
  try{await fn();}catch(error){toast(error.message);}
  finally{locked=false;}
}
app.addEventListener('change',event=>{
  const el=event.target;
  if(el.id==='size') size=Number(el.value);
  if(el.id==='allow-bots') allowBots=el.checked;
  if(el.id==='claim-rank') claimRank=Number(el.value);
  if(el.id==='lobby-game'){
    if(adminPage) adminGame=el.value;
    else {game=el.value;size=game?(catalog[game].sizes.find(n=>n>=room.seats.filter(p=>!p.bot).length)??0):0;}
    render();
  }
});
app.addEventListener('input',event=>{if(event.target.id==='nickname') name=event.target.value;});
app.addEventListener('submit',event=>{
  event.preventDefault();
  if(event.target.id==='chat-form'){void sendChat();return;}
  operate(async()=>{
    if(event.target.id==='poker-form'){
      const settings=Object.fromEntries([...event.target.querySelectorAll('[data-poker]')].map(input=>[input.dataset.poker,Number(input.value)]));
      update(await api('pokerSettings',{settings}));toast('Settings saved. Blinds and timer apply next hand; starting chips apply next match.');
    }else if(event.target.id==='join-form'){
      const code=document.querySelector('#join-code').value.trim().toUpperCase();
      await signGuest();update(await api('join',{code}));
    }else if(event.target.id==='admin-login'){
      await manage('login',{password:document.querySelector('#admin-password').value});
      admin=await manage('get');render();
    }else if(event.target.id==='admin-rules'){
      const rules={help:document.querySelector('#rule-help').value};
      for(const input of event.target.querySelectorAll('[data-field]')) rules[input.dataset.field]=input.type==='checkbox'?input.checked:Number(input.value);
      await manage('save',{game:adminGame,rules});admin=await manage('get');render();toast('Rules saved for new matches.');
    }
  });
});
async function sendChat(reaction){
  if(chatSending||!room)return;
  const code=room.code,input=document.getElementById('chat-input');
  const text=reaction??input?.value.trim();
  if(!text)return;
  chatSending=true;
  const send=document.getElementById('chat-send');
  if(send)send.disabled=true;
  try{
    await api('chat',{text});
    const current=document.getElementById('chat-input');
    if(room?.code===code&&current?.value.trim()===text)current.value='';
  }catch(error){toast(error.message);}
  finally{
    chatSending=false;
    const send=document.getElementById('chat-send');
    if(send)send.disabled=false;
  }
}
app.addEventListener('click',event=>{
  const el=event.target.closest('[data-action]');
  if(!el||el.disabled)return;
  const action=el.dataset.action;
  if(action==='chatClose'){
    document.getElementById('table-chat').open=false;
    document.getElementById('chat-toggle').focus();
    return;
  }
  if(action==='chatReaction'){void sendChat(el.dataset.text);return;}
  if(action==='chatMute'){
    chatMuted=!chatMuted;
    el.innerHTML=ui(chatMuted?'Unmute chat':'Mute chat');
    syncChat();return;
  }
  if(action==='fullscreen'){
    if(document.fullscreenElement)void document.exitFullscreen().catch(()=>{});
    else void document.documentElement.requestFullscreen().catch(()=>{});
    return;
  }
  if(locked){
    if(el.matches('.playing-card'))toast(say('Sending your previous move…'));
    return;
  }
  if(action==='deck'){
    fourColorDeck=!fourColorDeck;
    localStorage.patteDeck=fourColorDeck?'four':'classic';
    applyDeckPreference();
    return;
  }
  if(action==='sound'){soundOn=!soundOn;localStorage.patteSound=String(soundOn);if(soundOn)playSound('turn');render();return;}
  if(action==='game'){
    game=el.dataset.game;size=catalog[game].sizes.includes(4)?4:catalog[game].sizes[0];render();
    document.querySelector('#selection').scrollIntoView({block:'nearest'});return;
  }
  if(action==='select'){
    const value=JSON.parse(el.dataset.value), multiple=Boolean(room.gameState.options.claim);
    selected=selected.includes(value)?selected.filter(c=>c!==value):multiple?[...selected,value].slice(-4):[value];
    render();return;
  }
  operate(async()=>{
    if(adminPage){
      if(action==='adminLogout'){await manage('logout');admin=null;render();return;}
      if(action==='closeRoom'&&confirm('Close this table for every player?')) await manage('close',{code:el.dataset.room});
      if(action==='restore'&&confirm('Restore the previous rules for new matches?')) await manage('restore',{game:adminGame});
      if(action==='dismiss') await manage('dismiss',{key:el.dataset.key});
      if(action==='availability') await manage('availability',{game:adminGame,enabled:document.querySelector('#access-game').checked,
        public:document.querySelector('#access-public').checked});
      admin=await manage('get');render();return;
    }
    if(action==='copy'){
      const url=new URL(location.origin);
      url.searchParams.set('room',room.code);
      try{await navigator.clipboard.writeText(url.href);toast('Invite link copied.');}
      catch{prompt('Copy this invite link',url.href);}
      return;
    }
    if(action==='report'){
      const reason=prompt('What happened at this table?');
      if(reason?.trim()){await api('report',{reason});toast('Report sent.');}
      return;
    }
    if(action==='resetPoker'&&!confirm('Start a new poker match? This resets every player’s chips and the poker scorecard.'))return;
    let out;
    if(['solo','create','queue','invite'].includes(action)){
      await signGuest();
      out=action==='invite'?await api('join',{code:invite}):action==='create'?await api('create'):await api(action,{game,size,allowBots});
    }else if(action==='resume'){
      out=await api('get',{code:sessionStorage.getItem('patteTable')});
    }else if(action==='move'){
      const value=el.dataset.value===undefined?undefined:JSON.parse(el.dataset.value);
      if(el.dataset.move==='show'&&!confirm(say('Declare this hand? An invalid declaration costs 80 lost lives.'))) return;
      const isCard=el.classList.contains('playing-card');
      if(isCard)el.classList.add('sending-card');
      try{
        out=await api('move',{move:el.dataset.move,value});selected=[];
      }finally{if(isCard)el.classList.remove('sending-card');}
    }else if(action==='pokerBet'){
      out=await api('move',{move:'bet',value:Number(document.querySelector('#bet-amount').value)});
    }else if(action==='claim'){
      out=await api('move',{move:'claim',value:{rank:Number(document.querySelector('#claim-rank').value),cards:selected}});selected=[];
    }else{
      const index=Number(el.dataset.index);
      out=await api(action,{game,size,index,other:index+1});
      if(action==='leave'){
        sessionStorage.removeItem('patteTable');suppressInvite=true;
        history.replaceState(null,'','/');
      }
    }
    update(out);
  });
});
let checking=false;
setInterval(async()=>{
  if(adminPage||locked||checking||cardPress!==null||(!room&&!queue)||!id) return;
  checking=true;
  const revision=version;
  try{
    const out=await api(room?'get':'status');
    app.classList.remove('connection-lost');
    if(revision===version&&!locked&&cardPress===null)update(out);
  }catch(error){
    if(revision===version&&!locked){
      if(error.message==='Table not found.'){toast(error.message);update({});}
      else app.classList.add('connection-lost');
    }
  }finally{checking=false;}
},420);
async function boot(){
  try{
    catalog=await request('/api/catalog','get');
    if(adminPage) try{admin=await manage('get');}catch{}
    else if(id&&!browseAnchor()&&location.hash!=='#rules'){
      const last=invite||sessionStorage.getItem('patteTable');
      if(last) try{update(await api('get',{code:last}));}catch{resume=false;}
    }
    render();
    openRuleAnchor();
    if(!adminPage)void fetch('/api/stats').then(response=>response.json()).then(data=>{
      if(Number.isSafeInteger(data?.hits)&&Number.isSafeInteger(data?.games)){totals=data;showTotals();}
    }).catch(()=>{});
  }catch(error){toast(error.message);}
}
boot();
