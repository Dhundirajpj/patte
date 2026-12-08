export const title='Mayasabha';
export const titleSubtitle='Palace of Illusions';
export const titleIAST='Mayasabhā';
export const titleScript='मयसभा';
export const seatLimits={min:4,max:25,defaultSize:7};
export const factions={council:'Rajya Sabha (Council)',circle:'Kaurava Conspiracy (Evil)',external:'Atithi (External · secret allegiance)'};
export const phases={support:'Veils and blessings',intel:'Private intelligence',day:'Sabha · Debate and vote',night:'Night · Lock attack plans',ward:'Night · Ward and resolve',dawn:'Dawn report',result:'Final verdict'};
export const jyoti=['Sandhi','Nyaya','Vishvasa','Dharma','Smriti'];
export const voiceRooms={main:'Main call',sideA:'Breakout 1',sideB:'Breakout 2',gallery:'Spectator call'};
const role=(name,script,label,faction,rank,unlock,intro,move,timing,limit,privateInfo,edge)=>({name,script,label,faction,rank,unlock,intro,move,timing,limit,privateInfo,edge});
export const roles={
 samanya:role('Samanya Jana','सामान्य जन','Citizen','council','Citizen',5,'Your judgment and your vote keep the court honest.','Ask for an omen about an adjacent living seat.','Private intelligence','One omen per match','You see the omen, never the die.','A 1 inverts a Council or Evil reading, 2–3 gives a Citizen/Specialist clue, and 4–6 gives a faction reading. Redirects, corruption and armor can change the result. At seven or more all presets have Citizens.'),
 vidura:role('Vidura','विदुर','Jyoti Guardian','council','Defender',4,'You keep the sacred lights burning.','Ward one lit Jyoti, including one just rekindled.','Night · Ward and resolve','One charge per ward, within the starting budget','Ember Sight can show two candidate flames after attack plans lock.','The charge is spent even if no attack targets that flame. If you could ward but passed, survived and a flame went out, you may receive a hint next night.'),
 bhishma:role('Bhishma','भीष्म','Oath Keeper','council','Defender',4,'You stand between a loyalist and a night attack.','Nominate another living player. A Council target is protected from a Strike.','Night · Ward and resolve','Once per round; no repeat in consecutive rounds','You do not learn the chosen seat’s faction.','Your oath protects the final destination of a redirected Strike. It does not stop Banishment, Jyoti loss or Arjuna.'),
 arjuna:role('Arjuna','अर्जुन','Marksman','council','Investigator',4,'Take a public shot at someone you suspect is on the Evil team.','Choose another active player. If the final die roll is 4–6 and that player is on the Evil team, they are captured.','Private intelligence, round 2 onward','One starting shot; Draupadi can replenish it','The shot and target are public. The die is hidden.','A final roll of 1–3 misses and blocks another shot next round, even if recharged. Jayadratha can block the attempt. A high roll against a non-Evil seat has no effect. The shot bypasses the shields of Ashwatthama, Shishupala, and an Evil-aligned Rukmi.'),
 gandhari:role('Gandhari','गान्धारी','Ballot Oracle','circle','Specialist',15,'You read the Council’s strength in a public vote.','After a Banishment ballot, learn how many Council players backed the sole leading target.','After Assembly · Passive','Once per ballot with a single leader','You see totals without individual voter names.','The target need not reach a majority. Ties and empty ballots give no reading. This does not reveal secret allies.'),
 sahadeva:role('Sahadeva','सहदेव','Council Seer','council','Investigator',7,'You count signs of loyalty in the court.','Choose two other active players. Learn whether 0, 1, or 2 appear to be on the Council.','Private intelligence','One pair per round','You see the count, without a reading for either player individually.','External players count according to their secret allegiance. Redirects and Karna’s armor can change the count. Shakuni or Jayadratha can suppress the reading.'),
 nakula:role('Nakula','नकुल','Twin Seer','council','Investigator',15,'You read links between two seats.','Choose two distinct other living seats and read Same or Different.','Private intelligence','One pair per round','Only you see the comparison.','External players are read according to their secret allegiance. Redirects, Karna’s armor and either blocker can affect the report. A match does not identify a specific faction.'),
 draupadi:role('Draupadi','द्रौपदी','Hearth Keeper','council','Defender',11,'A blessing can shelter a player or restore a spent power.','Commit a Hearth, or recharge an exhausted Vidura or Arjuna.','Hearth before intelligence; recharge during Ward','One charge at 11–14, two at 15+; at most one per round','You choose privately. A successful recharge is reported only to its recipient.','Hearth stops Shakuni and a Strike but leaves Jayadratha’s block. New Shranta can stop pending Night protection. Recharge restores one charge and leaves Arjuna’s miss restriction in force.'),
 ghatotkacha:role('Ghatotkacha','घटोत्कच','Redirector','council','Defender',15,'You secretly exchange two destinations.','Link two other living seats. Strikes and investigations swap destinations between them.','Veils and blessings','One pair per round','Only you see the link.','A link is applied once. It cannot redirect the public shot, a ward, a Hearth or a public vote. An Evil or captured Strike destination makes the attempt fizzle.'),
 duryodhana:role('Duryodhana','दुर्योधन','Strike Leader','circle','Original leader',4,'You lead the Conspiracy and decide its tied Strike ballots.','Vote on a Strike. At 4–6 seats, choose between a Strike and a Jyoti attack in the same round.','Night · Lock attack plans','Strike unavailable in round 1 and on the round after any attempt','You know the visible Conspiracy seats. Dusshasana is hidden.','A blocked Strike spends the attempt and cooldown. At 7+, if Dusshasana falls, inherit the Jyoti attack from the next round. Your capture can end the match.'),
 dushasana:role('Dusshasana','दुःशासन','Flame Breaker','circle','Original leader',7,'You sabotage the Jyoti alone until succession.','Name a lit Jyoti and, if Surge applies, a second distinct target.','Night · Lock attack plans','One regular target; a second slot under Surge','You begin without an ally roster or private Conspiracy chat.','If Duryodhana falls, succession reveals your living allies immediately. The Strike is locked for that night. You can lead it from the next round.'),
 shakuni:role('Shakuni','शकुनि','Corruptor','circle','Specialist',11,'You interfere with the Council’s early intelligence.','Nominate another living seat. A Council target has a blocked pair read or a −2 die modifier, minimum 1.','Veils and blessings','Once per round; no consecutive repeat','The target’s faction and outcome stay hidden.','Draupadi’s Hearth prevents corruption. Votes and wards are unaffected.'),
 ashwatthama:role('Ashwatthama','अश्वत्थामा','Immortal','circle','Specialist',15,'Your shield buys the Conspiracy another vote.','Survive your first successful Banishment motion.','Assembly · Passive','One shield per match','The first shield use reveals your role publicly.','A second Banishment captures you. Arjuna’s successful shot bypasses this shield.'),
 karna:role('Karna','कर्ण','Armored','circle','Specialist',19,'Your armor can pass a single truth test.','Appear as Council to the first eligible pair read or truthful faction omen.','Private intelligence · Passive','One armor use per match','The investigator receives the altered reading.','An inverted or structural omen, or a blocked investigation, does not consume armor. Check the redirected destination.'),
 jayadratha:role('Jayadratha','जयद्रथ','Gatekeeper','circle','Specialist',23,'You can close one path to intelligence each round.','Nominate another living seat. A non-Evil target’s Seer read, omen or shot is blocked.','Veils and blessings','Once per round; no consecutive repeat','The target’s faction stays hidden.','A committed omen or shot spends its charge. You cannot stop a ward, oath, passive defense or vote. Hearth does not block this ability.'),
 shishupala:role('Shishupala','शिशुपाल','Provocateur','circle','Specialist',19,'You stand with the Conspiracy and defy the Assembly once.','Your first successful Banishment motion spends your shield and leaves you in play.','Assembly · Passive','One shield per match','The vote publicly reveals your role when it breaks your shield.','Arjuna’s successful shot bypasses the shield. Your victory follows the Conspiracy’s result.'),
 kunti:role('Kunti','कुन्ती','Matriarch','council','Confidante',5,'One loyal player is known to you from the start.','Privately learn one randomly chosen Council specialist at setup. Vote with the Council’s goal in mind.','Setup · Passive','One confirmed Council player','Neither that seat nor the rest of the table receives your confirmation.','The connection gives information only. Kunti shares the Council’s result like any member.'),
 rukmi:role('Rukmi','रुक्मी','Unbidden King','external','Unbidden King',16,'Your secret allegiance determines which court you support.','Your first Banishment or Night Strike that would capture you spends your shield instead.','Assembly or Night · Passive','One immunity shield','Banishment reveals your role; a shield used at Night stays private.','You win with your secretly assigned faction. A second attempt can capture you even in the same round.'),
 balarama:role('Balarama','बलराम','Pilgrim','external','Pilgrim',24,'You keep ties on both sides of the palace doors.','Privately learn one Council specialist and one Evil specialist at setup.','Setup · Passive','One Council and one Evil specialist; neither original Evil leader is eligible','Only you know the bonds.','You win with your secretly assigned faction; the bonds remain private information.')
};
const defenders=['vidura','bhishma'];
const late=[...defenders,'sahadeva','nakula','draupadi','ghatotkacha'];
const councilSpecialists=[
 [4,4,[...defenders,'arjuna']],
 [5,6,[...defenders,'kunti']],
 [7,8,[...defenders,'sahadeva','arjuna']],
 [9,10,[...defenders,'sahadeva']],
 [11,14,[...defenders,'sahadeva','draupadi']],
 [15,18,late],
 [19,22,[...late,'arjuna']],
 [23,25,[...late,'arjuna','kunti']]
];
const evilSpecialists={
 3:['shakuni'],
 4:['gandhari','ashwatthama'],
 5:['shakuni','shishupala','karna'],
 6:['gandhari','shishupala','karna','jayadratha']
};
export function setupFor(size, override){
 const row=councilSpecialists.find(([lo,hi])=>size>=lo&&size<=hi);
 if(!row)throw new RangeError('Choose 4 to 25 seats.');
 const [,,specialists]=row;
 const circle=Math.floor((size+1)/4),external=size>=24?2:size>=16?1:0,council=size-circle-external;
 const evil=circle===1?['duryodhana']:['duryodhana','dushasana',...(evilSpecialists[circle]??[])];
 const budget=override??candidateBudget(size);
 validateBudget(size,budget);
 return {...budget,counts:{council,circle,external},
  deal:[...evil,...['rukmi','balarama'].slice(0,external),...specialists,...Array(council-specialists.length).fill('samanya')]};
}
export const distribution=size=>setupFor(size).counts;
export const seatMixes=Array.from({length:22},(_,i)=>({size:i+4,...setupFor(i+4)}));

// Locked Mayasabha launch profile. The rulebook and lobby use the same preset.
export function candidateBudget(size){
 return {
  rounds:size===4?5:size<=7?6:size<=17?7:size<=20?8:9,
  flames:Math.min(size-2,5),
  rekindles:size<=9?1:size<=17?2:size<=20?3:4,
  wards:size<=9?4:size===10?3:size===11?2:1,
  strikes:size<=5?1:size===6?2:null
 };
}
export function validateBudget(size,b){
 if(!Number.isInteger(size)||size<4||size>25)throw new RangeError('Choose 4 to 25 seats.');
 for(const [k,min,max] of [['rounds',1,20],['flames',1,jyoti.length],['rekindles',0,20],['wards',0,20]])if(!Number.isInteger(b[k])||b[k]<min||b[k]>max)throw new RangeError('Invalid '+k);
 if(size>=7?b.strikes!==null:!Number.isInteger(b.strikes)||b.strikes<0||b.strikes>20)throw new RangeError('Invalid strike budget');
 if(Object.keys(b).sort().join(',')!=='flames,rekindles,rounds,strikes,wards')throw new Error('Only existing resource budgets can be overridden');
}
