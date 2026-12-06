export const title='Mayasabha';
export const titleSubtitle='Palace of Illusions';
export const titleIAST='Mayasabhā';
export const titleScript='मयसभा';
export const seatLimits={min:4,max:25,defaultSize:7};
export const factions={council:'Rajya Sabha (Council)',circle:'Kaurava Conspiracy (Evil)',independent:'Atithi (Independent)'};
export const phases={support:'Veils and blessings',intel:'Private intelligence',day:'Sabha · Debate and vote',night:'Night · Lock attack plans',ward:'Night · Ward and resolve',dawn:'Dawn report',result:'Final verdict'};
export const jyoti=['Sandhi','Nyaya','Vishvasa','Dharma','Smriti'];
export const voiceRooms={main:'Main call',sideA:'Breakout 1',sideB:'Breakout 2',gallery:'Spectator call'};
const role=(name,script,label,faction,rank,unlock,intro,move,timing,limit,privateInfo,edge)=>({name,script,label,faction,rank,unlock,intro,move,timing,limit,privateInfo,edge});
export const roles={
 samanya:role('Samanya Jana','सामान्य जन','Citizen','council','Citizen',5,'Your judgment and your vote keep the court honest.','Ask for an omen about an adjacent living seat.','Private intelligence','One omen per match','You see the omen, never the die.','A 1 inverts a Council or Evil reading, 2–3 gives a Citizen/Specialist clue, and 4–6 gives a faction reading. Redirects, corruption and armor can change the result. At seven or more all presets have Citizens.'),
 vidura:role('Vidura','विदुर','Jyoti Guardian','council','Defender',4,'You keep the sacred lights burning.','Ward one lit Jyoti, including one just rekindled.','Night · Ward and resolve','One charge per ward, within the starting budget','Ember Sight can show two candidate flames after attack plans lock.','The charge is spent even if no attack targets that flame. If you could ward but passed, survived and a flame went out, you may receive a hint next night.'),
 bhishma:role('Bhishma','भीष्म','Escort','council','Defender',4,'You stand between a loyalist and a night attack.','Nominate another living player. A Council target is protected from a Strike.','Night · Ward and resolve','Once per round; no repeat in consecutive rounds','You do not learn the chosen seat’s faction.','The escort protects the final destination of a redirected Strike. It does not stop Banishment, Jyoti loss or Arjuna.'),
 arjuna:role('Arjuna','अर्जुन','Marksman','council','Investigator',4,'One public shot can end a conspiracy.','Name one other living seat. An effective roll of 4–6 captures an Evil target.','Private intelligence, round 2 onward','One starting shot; Draupadi can replenish it','The shot and target are public. The die is hidden.','A 1–3 spends the shot and bars the next round even if recharged. Jayadratha can block the attempt. A high roll against a non-Evil seat has no effect. The shot bypasses Ashwatthama’s shield.'),
 gandhari:role('Gandhari','गान्धारी','Ballot Oracle','council','Investigator',5,'You read the pattern behind the Assembly’s votes.','Learn the exact Evil vote count on the sole leading Banishment candidate.','After Assembly · Passive','Once per non-tied ballot at 5–6 players','You see totals without individual voter names.','The leader need not reach a majority. A tie or no votes gives no reading.'),
 sahadeva:role('Sahadeva','सहदेव','Pair Seer','council','Investigator',7,'You compare allegiances without naming them.','Choose two distinct other living seats and read Same or Different.','Private intelligence','One pair per round','Only you see the comparison.','Independents form a third faction. Redirects, Karna’s armor and either blocker can affect your report.'),
 nakula:role('Nakula','नकुल','Twin Seer','council','Investigator',15,'Like Sahadeva, you read links between two seats.','Choose two distinct other living seats and read Same or Different.','Private intelligence','One pair per round','Only you see the comparison.','Same rules as Sahadeva. An apparent match never identifies a specific faction.'),
 draupadi:role('Draupadi','द्रौपदी','Hearth Keeper','council','Defender',11,'A blessing can shelter a player or restore a spent power.','Commit a Hearth, or recharge an exhausted Vidura or Arjuna.','Hearth before intelligence; recharge during Ward','One charge at 11–14, two at 15+; at most one per round','You choose privately. A successful recharge is reported only to its recipient.','Hearth stops Shakuni and a Strike but leaves Jayadratha’s block. New Shranta can stop pending Night protection. Recharge restores one charge and leaves Arjuna’s miss restriction in force.'),
 ghatotkacha:role('Ghatotkacha','घटोत्कच','Redirector','council','Defender',15,'You secretly exchange two destinations.','Link two other living seats. Strikes and investigations swap destinations between them.','Veils and blessings','One pair per round','Only you see the link.','A link is applied once. It cannot redirect the public shot, a ward, a Hearth or a public vote. An Evil or captured Strike destination makes the attempt fizzle.'),
 duryodhana:role('Duryodhana','दुर्योधन','Strike Leader','circle','Original leader',4,'You lead the Conspiracy and decide its tied Strike ballots.','Vote on a Strike. At 4–6 seats, choose between a Strike and a Jyoti attack in the same round.','Night · Lock attack plans','Strike unavailable in round 1 and on the round after any attempt','You know the visible Conspiracy seats. Dusshasana is hidden.','A blocked Strike spends the attempt and cooldown. At 7+, if Dusshasana falls, inherit the Jyoti attack from the next round. Your capture can end the match.'),
 dushasana:role('Dusshasana','दुःशासन','Flame Breaker','circle','Original leader',7,'You sabotage the Jyoti alone until succession.','Name a lit Jyoti and, if Surge applies, a second distinct target.','Night · Lock attack plans','One regular target; a second slot under Surge','You begin without an ally roster or private Conspiracy chat.','If Duryodhana falls, succession reveals your living allies immediately. The Strike is locked for that night. You can lead it from the next round.'),
 shakuni:role('Shakuni','शकुनि','Corruptor','circle','Specialist',11,'You interfere with the Council’s early intelligence.','Nominate another living seat. A Council target has a blocked pair read or a −2 die modifier, minimum 1.','Veils and blessings','Once per round; no consecutive repeat','The target’s faction and outcome stay hidden.','Draupadi’s Hearth prevents corruption. Votes and wards are unaffected.'),
 ashwatthama:role('Ashwatthama','अश्वत्थामा','Immortal','circle','Specialist',15,'Your shield buys the Conspiracy another vote.','Survive your first successful Banishment motion.','Assembly · Passive','One shield per match','The first shield use reveals your role publicly.','A second Banishment captures you. Arjuna’s successful shot bypasses this shield.'),
 karna:role('Karna','कर्ण','Armored','circle','Specialist',19,'Your armor can pass a single truth test.','Appear as Council to the first eligible pair read or truthful faction omen.','Private intelligence · Passive','One armor use per match','The investigator receives the altered reading.','An inverted or structural omen, or a blocked investigation, does not consume armor. Check the redirected destination.'),
 jayadratha:role('Jayadratha','जयद्रथ','Gatekeeper','circle','Specialist',23,'You can close one path to intelligence each round.','Nominate another living seat. A non-Evil target’s Seer read, omen or shot is blocked.','Veils and blessings','Once per round; no consecutive repeat','The target’s faction stays hidden.','A committed omen or shot spends its charge. You cannot stop a ward, escort, passive or vote. Hearth does not block this ability.'),
 shishupala:role('Shishupala','शिशुपाल','Provocateur','independent','Solo contender',15,'Survive a real attempt on your seat and then outlast the court.','Your first eligible Banishment or Strike spends a shield without capturing you.','Assembly or Night · Passive','One immunity shield','Banishment reveals the role; Strike shield use is private.','If alive at the last Dawn with the shield spent, you win alone only after all Evil Dawn conditions fail. A second attempt can capture you, even in the same round.'),
 kunti:role('Kunti','कुन्ती','Matriarch','independent','Co-winner',23,'Your bonds cross the court’s dividing line.','Keep at least one of your two secretly bonded specialists alive.','Setup and final verdict · Passive','One Council and one Evil specialist, with neither original leader eligible','Only you know the bonds.','You must also survive. Join a Council or Evil win; Shishupala’s solo victory has no co-winner.')
};
const defenders=['vidura','bhishma'];
const late=[...defenders,'sahadeva','nakula','draupadi','ghatotkacha'];
const budgets=[
 [4,4,6,4,1,2,1,[...defenders,'arjuna']],
 [5,5,6,3,2,4,1,[...defenders,'gandhari']],
 [6,6,6,4,1,4,2,[...defenders,'gandhari']],
 [7,8,6,3,2,3,null,[...defenders,'sahadeva','arjuna']],
 [9,9,6,4,2,1,null,[...defenders,'sahadeva']],
 [10,10,6,3,3,4,null,[...defenders,'sahadeva']],
 [11,14,8,3,3,5,null,[...defenders,'sahadeva','draupadi']],
 [15,18,8,4,4,1,null,late],
 [19,22,9,4,4,4,null,[...late,'arjuna']],
 [23,25,9,4,4,4,null,[...late,'arjuna']]
];
const evil=['duryodhana','dushasana','shakuni','ashwatthama','karna','jayadratha'];
export function setupFor(size){
 const row=budgets.find(([lo,hi])=>size>=lo&&size<=hi);
 if(!row)throw new RangeError('Choose 4 to 25 seats.');
 const [,,rounds,flames,rekindles,wards,strikes,specialists]=row;
 const circle=Math.floor((size+1)/4),independent=size>=23?2:size>=15?1:0,council=size-circle-independent;
 return {rounds,flames,rekindles,wards,strikes,counts:{council,circle,independent},
  deal:[...evil.slice(0,circle),...['shishupala','kunti'].slice(0,independent),...specialists,...Array(council-specialists.length).fill('samanya')]};
}
export const distribution=size=>setupFor(size).counts;
export const seatMixes=Array.from({length:22},(_,i)=>({size:i+4,...setupFor(i+4)}));
