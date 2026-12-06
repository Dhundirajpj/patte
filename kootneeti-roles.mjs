export const seatLimits={min:4,max:25,defaultSize:7};
export const title='Kootneeti (Court Intrigue)';
export const factions={council:'Rajyasabha (Royal Council)',circle:'Gudhapaksha (Hidden Circle)',independent:'Svapaksha (Independents)'};
export const phases={lobby:'Pravesha (Lobby)',day:'Mantrana (Deliberation)',vote:'Sabhamata (Council Vote)',night:'Nishitha (Night Actions)',dawn:'Ushas (Dawn Report)',result:'Phala (Outcome)'};
export const seals=['Sandhi (Accord)','Nyaya (Justice)','Vishvasa (Trust)'];
const role=(name,faction,priority,target,trigger,interaction,bluff,unlock=seatLimits.min,limited=false)=>({
  name,faction,priority,target,trigger,interaction,bluff,unlock,limited
});
export const baseRoles=['samanya','dushasana'];
export const roles={
  samanya:role('Samanya Jana (Ordinary Citizen)','council',0,null,'Discuss, make public claims and vote like any other active seat.','There is no night power for Visha to disable.','Several players can genuinely hold this card.'),
  nakula:role('Nakula (Second Voice)','council',0,'day','Once per match, add 20 seconds to the current discussion.','This visible day action is unaffected by Visha or Bhranti.','Use it when you need time to compare stories. The ledger names the player who called for more time.',7,true),
  vidura:role('Vidura (Seal Keeper)','council',30,'seal','Guard an intact seal tonight.','Visha disables the guard. Bhranti does not change it.','An intact seal does not prove it was guarded.'),
  bhishma:role('Bhishma (Escort)','council',35,'other','Shield another seat tonight. Choose a different seat from your last action.','Visha disables the shield. Bhranti does not change it.','A quiet dawn has more than one possible explanation.'),
  sahadeva:role('Sahadeva (Pair Reader)','council',75,'pair','Check whether either of two other seats belongs to the Hidden Circle. Each pair can be checked once.','Visha inverts the report. Bhranti can hide or frame a seat.','A claim about a pair invites competing explanations.',5),
  yuyutsu:role('Yuyutsu (Vote Auditor)','council',80,'audit','Check whether anyone from the Hidden Circle voted for a banishment in the latest ballot.','Visha inverts the private finding. Bhranti does not change the audit.','The table can compare your claim with the public vote.',7),
  kripa:role('Kripa (Seal Listener)','council',70,'anySeal','Check whether the Circle tried to break one seal tonight.','Visha inverts the finding. Bhranti can conceal a seal attempt.','A claim can support or discredit a suspected guard.',7),
  sanjaya:role('Sanjaya (Envoy)','council',90,'signal','Once per match, send a private Trust, Doubt or Compare Claims signal.','Visha stops delivery. Bhranti does not change the signal.','A recipient can confirm delivery, while the message remains an opinion.',7,true),
  kunti:role('Kunti (Protector Against Visha)','council',10,'other','Clear another seat’s Visha and shield them against it for this night.','Existing Visha disables the cleanse. Bhranti does not change it.','A changed reading could support your claim.',9),
  draupadi:role('Draupadi (Claim Examiner)','council',85,'claim','Once per match, check a seat’s latest published role claim.','Visha inverts the report. Bhranti can make a false claim look true.','A reported contradiction can change a close vote.',9,true),
  yudhishthira:role('Yudhishthira (Restoration Advocate)','council',0,'day','Once per match, call a restoration-only vote during deliberation.','This visible day action is unaffected.','Holding back this power can conceal your role until an urgent vote.',7,true),
  vikarna:role('Vikarna (Night Witness)','council',88,'other','Check whether another seat submitted an individual night power.','Visha reverses the answer. Hidden Circle plans and Fate Die rolls do not count as separate powers. A blocked power still counts as an attempt.','A Yes establishes activity without giving away what the power was.',11),
  dushasana:role('Dushasana (Circle Loyalist)','circle',50,null,'Vote on the Circle’s shared night move. Repeatable.','Visha and Bhranti leave the faction ballot intact.','Can maintain a cover with no private reports to invent.'),
  shakuni:role('Shakuni (Veil Maker)','circle',25,'veil','Veil a seat or conceal an attempt at one seal tonight.','Visha stops the veil. Bhranti changes only eligible private findings.','Can back a teammate’s cover or create contradictory readings.',7),
  dushala:role('Dushala (Disruptor)','circle',20,'other','Apply Visha to another seat through the next night. Choose a different seat from your last action.','Existing Visha disables the action. Bhranti does not change it.','Can cast doubt on a truthful investigator’s account.',9),
  duryodhana:role('Duryodhana (Seal Jammer)','circle',40,'seal','Once per match, cancel the guard on one seal. The Circle still needs to target it.','Visha stops the jam. Bhranti does not change it.','A successful break can make a genuine guard look like a bluff.',7,true),
  ashwatthama:role('Ashwatthama (Silencer)','circle',27,'other','Once per match, stop another player from posting a role claim during the next discussion.','Visha stops the silence. It does not remove claims already posted or prevent chat, voting or day powers.','Delay a rival’s public claim when timing matters.',19,true),
  shalya:role('Shalya (Divided Ally)','independent',0,null,'Win personally by surviving two successful seal restorations.','The public ledger determines progress.','Can openly back restoration or conceal why it matters.',11),
  karna:role('Karna (Hidden Allegiance)','independent',0,null,'Win personally by surviving after two different seats claim the same eligible unique role.','Only public claims made by active seats count.','Can invite counterclaims or make one yourself.',18),
  gandhari:role('Gandhari (Arbiter)','independent',0,null,'Survive until the end after the council has both restored a seal and banished a player by vote.','Only completed public vote outcomes count. Night removals do not count.','You can back an early banishment and a later repair, or the other way around.',23)
};
export const fateRoles=new Set(['sahadeva','kripa']);
export const voiceRooms={main:'Main call',sideA:'Breakout 1',sideB:'Breakout 2',gallery:'Spectator call'};
export const roleFor=id=>Object.hasOwn(roles,id)?roles[id]:null;
export const allowedByChaos=(id,chaos)=>chaos||!['shakuni','dushala'].includes(id);
export const maxIndependents=size=>Number(size>=11)+Number(size>=18)+Number(size>=23);
export function distribution(size,wild=0){
  const circle=Math.floor((size+1)/4);
  return {circle,independent:wild,council:size-circle-wild};
}

export function specialistLimits(size,wild=0){
  const {council,circle,independent}=distribution(size,wild);
  return {council:size===seatLimits.min?1:council-1,circle:circle-1,independent};
}

export const seatMixes=Array.from({length:seatLimits.max-seatLimits.min+1},(_,index)=>{
  const size=seatLimits.min+index;
  const counts=Array.from({length:maxIndependents(size)+1},(_,wild)=>distribution(size,wild));
  return {size,counts};
});

// Devanagari names stay as text so players can zoom, select and read the cards.
export const characterGuide={
  samanya:{script:'सामान्य जन',motif:'✦',action:'You are an ordinary citizen on the good side. Listen, question stories, and vote. You have no night action.',example:'If two players claim to be Vidura, ask each which seal they guarded. Use what you hear to decide how to vote.'},
  nakula:{script:'नकुल',motif:'◷',action:'Once per match, press Ask for more time during discussion. Everyone gets 20 extra seconds.',example:'If two stories clash just before the vote, use the extra time to ask each player what they did.'},
  vidura:{script:'विदुर',motif:'◈',action:'At night, pick one intact seal to guard.',example:'If you guard Trust and the Circle targets it, it stays intact unless the guard is jammed.'},
  bhishma:{script:'भीष्म',motif:'✥',action:'At night, choose another player to protect from removal.',example:'If you protected Asha last night, select someone else tonight.'},
  sahadeva:{script:'सहदेव',motif:'☉',action:'At night, choose two other players to investigate.',example:'With dice enabled, you receive a separate Yes or No for each player. With dice off, you learn whether at least one of the pair is in the Hidden Circle.'},
  yuyutsu:{script:'युयुत्सु',motif:'☷',action:'After someone votes to banish, you can audit that ballot at night.',example:'A Yes tells you at least one banishment voter belongs to the Hidden Circle. It does not tell you which voter.'},
  kripa:{script:'कृप',motif:'◌',action:'At night, listen for attempts to break seals.',example:'With dice enabled, choose two seals and get a separate answer for each. With dice off, check one seal.'},
  sanjaya:{script:'सञ्जय',motif:'❋',action:'Once per match, choose a player and send a private signal at night.',example:'Send Compare Claims to someone whose account you want to check during the next discussion.'},
  kunti:{script:'कुन्ती',motif:'✧',action:'At night, choose another player to cleanse and shield from corruption.',example:'Protect a player you trust to investigate. Existing corruption can stop your own action.'},
  draupadi:{script:'द्रौपदी',motif:'✺',action:'Once per match, test another player’s current public claim at night.',example:'If a player claims Vidura, your reading compares that claim with the role they were dealt.'},
  yudhishthira:{script:'युधिष्ठिर',motif:'◉',action:'During discussion, call one restoration-only vote when a seal is broken.',example:'Use it if only one seal remains. That ballot can restore a seal or pass.'},
  vikarna:{script:'विकर्ण',motif:'◉',action:'At night, choose another active player to learn whether they submitted their own night power.',example:'A Yes means they tried an individual power, even if it was blocked. A shared Circle vote alone gives a No.'},
  dushasana:{script:'दुःशासन',motif:'⬢',action:'At night, privately vote with the Hidden Circle on its shared move.',example:'If your Circle picks two different seals, the table settles the tied plan in a fixed order. Agree in private chat first.'},
  shakuni:{script:'शकुनि',motif:'⚄',action:'At night, veil a player or hide an attempt to break a seal.',example:'Veiling an ally can make Sahadeva read them as Council. Veiling a seal can conceal the attempt from Kripa.'},
  dushala:{script:'दुःशला',motif:'✢',action:'At night, corrupt another player through the next night.',example:'Corrupting a guard can stop their protection. Corrupting an investigator can reverse their answer.'},
  duryodhana:{script:'दुर्योधन',motif:'◆',action:'Once per match, jam protection on an intact seal at night.',example:'If you jam Trust, coordinate the shared Circle vote to target Trust as well.'},
  ashwatthama:{script:'अश्वत्थामा',motif:'✸',action:'Once per match, choose another player at night. They cannot post a new role claim during the next discussion.',example:'A rival can still say “I am Vidura” in ordinary chat. They cannot use the official Publish claim control until a later round.'},
  shalya:{script:'शल्य',motif:'◇',action:'Stay seated until the end and see the table restore two seals.',example:'Two successful restorations count even if they are repairs of the same seal.'},
  karna:{script:'कर्ण',motif:'✹',action:'Stay seated until the end after two seats claim the same unique role.',example:'If Asha and Ravi both publicly claim Vidura while active, you have met the claim requirement.'},
  gandhari:{script:'गान्धारी',motif:'⚖',action:'Survive the match and see the council both restore a seal and banish someone through a public vote.',example:'A seal restoration in Round 2 and a council banishment in Round 3 meet your condition if you survive.'}
};

export const sides={
  council:{label:'Good side',goal:'Find and banish every Hidden Circle player.',groups:{
    'Ordinary citizen':['samanya'],
    'Daytime support':['nakula','yudhishthira'],
    'Night protection':['vidura','bhishma','kunti'],
    'Investigators':['sahadeva','yuyutsu','kripa','draupadi','vikarna'],
    'Messenger':['sanjaya']
  }},
  independent:{label:'Neutral side',goal:'Stay active until the end and meet your own goal.',groups:{
    'Personal objectives':['shalya','karna','gandhari']
  }},
  circle:{label:'Bad side',goal:'Break all three seals or match the other active players in number.',groups:{
    'Shared night plan':['dushasana'],
    'Deceive and disrupt':['shakuni','dushala','duryodhana','ashwatthama']
  }}
};
export const rolePlaces=Object.fromEntries(Object.values(sides).flatMap(side=>
  Object.entries(side.groups).flatMap(([place,ids])=>ids.map(id=>[id,place]))));
