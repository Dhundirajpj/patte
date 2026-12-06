export const title='Kootneeti (Court Intrigue)';
export const factions={council:'Rajyasabha (Royal Council)',circle:'Gudhapaksha (Hidden Circle)',independent:'Svapaksha (Independents)'};
export const phases={lobby:'Pravesha (Lobby)',day:'Mantrana (Deliberation)',vote:'Sabhamata (Council Vote)',night:'Nishitha (Night Actions)',dawn:'Ushas (Dawn Report)',result:'Phala (Outcome)'};
export const seals=['Sandhi (Accord)','Nyaya (Justice)','Vishvasa (Trust)'];
const role=(name,faction,priority,target,trigger,interaction,bluff,unlock=5,limited=false)=>({
  name,faction,priority,target,trigger,interaction,bluff,unlock,limited
});
export const roles={
  nakula:role('Nakula (Courtier)','council',0,null,'Debate, claim a role and vote. Repeatable.','Public votes and claims are unaffected.','A role with no private reports to fabricate.'),
  vidura:role('Vidura (Seal Keeper)','council',30,'seal','Guard an intact seal tonight.','Visha disables the guard. Bhranti does not change it.','An intact seal does not prove it was guarded.'),
  bhishma:role('Bhishma (Escort)','council',35,'other','Shield another seat tonight. Choose a different seat from your last action.','Visha disables the shield. Bhranti does not change it.','A quiet dawn has more than one possible explanation.'),
  sahadeva:role('Sahadeva (Pair Reader)','council',75,'pair','Check whether either of two other seats belongs to the Hidden Circle. Each pair can be checked once.','Visha inverts the report. Bhranti can hide or frame a seat.','A claim about a pair invites competing explanations.'),
  yuyutsu:role('Yuyutsu (Vote Auditor)','council',80,'audit','Check whether anyone from the Hidden Circle voted for a banishment in the latest ballot.','Visha inverts the private finding. Bhranti does not change the audit.','The table can compare your claim with the public vote.',7),
  kripa:role('Kripa (Seal Listener)','council',70,'anySeal','Check whether the Circle tried to break one seal tonight.','Visha inverts the finding. Bhranti can conceal a seal attempt.','A claim can support or discredit a suspected guard.',7),
  sanjaya:role('Sanjaya (Envoy)','council',90,'signal','Once per match, send a private Trust, Doubt or Compare Claims signal.','Visha stops delivery. Bhranti does not change the signal.','A recipient can confirm delivery, while the message remains an opinion.',7,true),
  kunti:role('Kunti (Protector Against Visha)','council',10,'other','Clear another seat’s Visha and shield them against it for this night.','Existing Visha disables the cleanse. Bhranti does not change it.','A changed reading could support your claim.',9),
  draupadi:role('Draupadi (Claim Examiner)','council',85,'claim','Once per match, check a seat’s latest published role claim.','Visha inverts the report. Bhranti can make a false claim look true.','A reported contradiction can change a close vote.',9,true),
  yudhishthira:role('Yudhishthira (Restoration Advocate)','council',0,'day','Once per match, call a restoration-only vote during deliberation.','This visible day action is unaffected.','Holding back this power can conceal your role until an urgent vote.',7,true),
  dushasana:role('Dushasana (Circle Loyalist)','circle',50,null,'Vote on the Circle’s shared night move. Repeatable.','Visha and Bhranti leave the faction ballot intact.','Can maintain a cover with no private reports to invent.'),
  shakuni:role('Shakuni (Veil Maker)','circle',25,'veil','Veil a seat or conceal an attempt at one seal tonight.','Visha stops the veil. Bhranti changes only eligible private findings.','Can back a teammate’s cover or create contradictory readings.',7),
  dushala:role('Dushala (Disruptor)','circle',20,'other','Apply Visha to another seat through the next night. Choose a different seat from your last action.','Existing Visha disables the action. Bhranti does not change it.','Can cast doubt on a truthful investigator’s account.',9),
  duryodhana:role('Duryodhana (Seal Jammer)','circle',40,'seal','Once per match, cancel the guard on one seal. The Circle still needs to target it.','Visha stops the jam. Bhranti does not change it.','A successful break can make a genuine guard look like a bluff.',7,true),
  shalya:role('Shalya (Divided Ally)','independent',0,null,'Win personally by surviving two successful seal restorations.','The public ledger determines progress.','Can openly back restoration or conceal why it matters.',11),
  karna:role('Karna (Hidden Allegiance)','independent',0,null,'Win personally by surviving after two different seats claim the same eligible unique role.','Only public claims made by active seats count.','Can invite counterclaims or make one yourself.',18)
};
export const fateRoles=new Set(['sahadeva','kripa']);
export const voiceRooms={main:'Main call',sideA:'Breakout 1',sideB:'Breakout 2',gallery:'Spectator call'};
export const roleFor=id=>Object.hasOwn(roles,id)?roles[id]:null;
export function distribution(size,wild=0){
  const circle=Math.floor((size+1)/4);
  return {circle,independent:wild,council:size-circle-wild};
}

// Devanagari names stay as text so players can zoom, select and read the cards.
export const characterGuide={
  nakula:{script:'नकुल',motif:'✦',action:'Listen, make a claim if it helps, and vote.',example:'If two players claim the same unique role, ask both what they did last night.'},
  vidura:{script:'विदुर',motif:'◈',action:'At night, pick one intact seal to guard.',example:'If you guard Trust and the Circle targets it, it stays intact unless the guard is jammed.'},
  bhishma:{script:'भीष्म',motif:'✥',action:'At night, choose another player to protect from removal.',example:'If you protected Asha last night, select someone else tonight.'},
  sahadeva:{script:'सहदेव',motif:'☉',action:'At night, choose two other players to investigate.',example:'With dice enabled, you receive a separate Yes or No for each player. With dice off, you learn whether at least one of the pair is in the Hidden Circle.'},
  yuyutsu:{script:'युयुत्सु',motif:'☷',action:'After someone votes to banish, you can audit that ballot at night.',example:'A Yes tells you at least one banishment voter belongs to the Hidden Circle. It does not tell you which voter.'},
  kripa:{script:'कृप',motif:'◌',action:'At night, listen for attempts to break seals.',example:'With dice enabled, choose two seals and get a separate answer for each. With dice off, check one seal.'},
  sanjaya:{script:'सञ्जय',motif:'❋',action:'Once per match, choose a player and send a private signal at night.',example:'Send Compare Claims to someone whose account you want to check during the next discussion.'},
  kunti:{script:'कुन्ती',motif:'✧',action:'At night, choose another player to cleanse and shield from corruption.',example:'Protect a player you trust to investigate. Existing corruption can stop your own action.'},
  draupadi:{script:'द्रौपदी',motif:'✺',action:'Once per match, test another player’s current public claim at night.',example:'If a player claims Vidura, your reading compares that claim with the role they were dealt.'},
  yudhishthira:{script:'युधिष्ठिर',motif:'◉',action:'During discussion, call one restoration-only vote when a seal is broken.',example:'Use it if only one seal remains. That ballot can restore a seal or pass.'},
  dushasana:{script:'दुःशासन',motif:'⬢',action:'At night, privately vote with the Hidden Circle on its shared move.',example:'If your Circle picks two different seals, the table settles the tied plan in a fixed order. Agree in private chat first.'},
  shakuni:{script:'शकुनि',motif:'⚄',action:'At night, veil a player or hide an attempt to break a seal.',example:'Veiling an ally can make Sahadeva read them as Council. Veiling a seal can conceal the attempt from Kripa.'},
  dushala:{script:'दुःशला',motif:'✢',action:'At night, corrupt another player through the next night.',example:'Corrupting a guard can stop their protection. Corrupting an investigator can reverse their answer.'},
  duryodhana:{script:'दुर्योधन',motif:'◆',action:'Once per match, jam protection on an intact seal at night.',example:'If you jam Trust, coordinate the shared Circle vote to target Trust as well.'},
  shalya:{script:'शल्य',motif:'◇',action:'Stay seated until the end and see the table restore two seals.',example:'Two successful restorations count even if they are repairs of the same seal.'},
  karna:{script:'कर्ण',motif:'✹',action:'Stay seated until the end after two seats claim the same unique role.',example:'If Asha and Ravi both publicly claim Vidura while active, you have met the claim requirement.'}
};
