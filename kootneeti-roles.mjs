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
export const voiceRooms={main:'Sabha (Main voice)',sideA:'Kaksha I (Breakout 1)',sideB:'Kaksha II (Breakout 2)',gallery:'Prekshagriha (Spectator voice)'};
export const roleFor=id=>Object.hasOwn(roles,id)?roles[id]:null;
export function distribution(size,wild=0){
  const circle=Math.floor((size+1)/4);
  return {circle,independent:wild,council:size-circle-wild};
}
