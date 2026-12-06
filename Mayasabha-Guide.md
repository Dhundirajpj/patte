# Mayasabha · Palace of Illusions

## Start here

Mayasabha (मयसभा), or **Palace of Illusions**, is a hidden-role game for 4–25 players. The Council protects the Jyoti while the Kaurava Conspiracy tries to extinguish them or take control. Independents pursue personal wins at larger tables. The game takes its name from the Mahabharata’s assembly hall built by Maya.

1. Create a private or Group table, choose the seat count and add any bots. Share the invite.
2. The host starts a match after every seat is filled. Each player receives a private card.
3. Resolve opening powers and intelligence. At the Assembly, vote on Banishment and Rekindle separately. Night plans lock before Council wards are chosen.
4. At Dawn, read the public ledger and privately check your card for findings. Repeat until a faction or eligible Independent wins.

## Faction hierarchy

| Side | Role hierarchy | What the hierarchy means |
| --- | --- | --- |
| Council | Defenders · Investigators · Citizens | Each living seat has one vote per lane. Defenders protect and recharge. Investigators gather evidence or take a shot. Citizens can request an omen. |
| Evil | Duryodhana and Dusshasana · Specialists | The original leaders carry the Strike and Jyoti powers. The second surviving leader may inherit power. Specialists help disrupt the Council and never inherit leadership. |
| Independent | Shishupala · Kunti | They vote like other living seats. Shishupala can win alone at the cap. Kunti can share a primary faction victory. |

The playable roster is fixed for each table size below. The character deck is a reference and showing a card from it does not reveal who holds that role.

## 1. Setup and terminology

- **Seat.** A fixed position assigned one secret role. A captured seat is permanently out of the action. A disconnected seat remains in play and may reconnect or be controlled by a bot.
- **Living or active.** All seats that have not been captured, including Independents and disconnected seats. Unless an action specifies a narrower group, those are the seats counted in votes and faction share.
- **Jyoti.** A sacred flame. All start lit. A dark Jyoti can be rekindled only by a successful vote. These flames are named Sandhi, Nyaya, Vishvasa, Dharma and Smriti in order. The names carry no mechanical advantage.
- **Council.** The Good faction, also called Rajya Sabha. It includes specialists and Samanya Jana (Citizens).
- **Evil.** The Kaurava Conspiracy. Its original leader is Duryodhana. At seven or more seats the original leaders are Duryodhana and Dusshasana. Everyone else in the faction is a specialist without succession rights.
- **Independent.** A third faction. Independents vote and count as active seats. They do not count as Good for the Outnumbered Surge, Shranta selection or the Total Elimination check.
- **Strike.** One Evil attempt to capture a player at Night. A stopped strike still counts as an attempt.
- **Banishment.** A public vote to capture a player. It is distinct from a Strike and has its own threshold.
- **Charge.** A limited use per match. A valid attempt consumes its charge when it resolves, unless the specific action says otherwise.

### 1.1 Default setup by table size

| Seats | Evil / Council / Independent | Rounds | Jyoti | Rekindles | Vidura wards | Solo Strike attempts |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| 4 | 1 / 3 / 0 | 6 | 4 | 1 | 2 | 1 |
| 5 | 1 / 4 / 0 | 6 | 3 | 2 | 4 | 1 |
| 6 | 1 / 5 / 0 | 6 | 4 | 1 | 4 | 2 |
| 7–8 | 2 / 5–6 / 0 | 6 | 3 | 2 | 3 | Shared cooldown |
| 9 | 2 / 7 / 0 | 6 | 4 | 2 | 1 | Shared cooldown |
| 10 | 2 / 8 / 0 | 6 | 3 | 3 | 4 | Shared cooldown |
| 11–14 | 3 / 8–11 / 0 | 8 | 3 | 3 | 5 | Shared cooldown |
| 15–18 | 4 / 10–13 / 1 | 8 | 4 | 4 | 1 | Shared cooldown |
| 19–22 | 5 / 13–16 / 1 | 9 | 4 | 4 | 4 | Shared cooldown |
| 23–25 | 6 / 15–17 / 2 | 9 | 4 | 4 | 4 | Shared cooldown |

The Evil count is floor((starting seats + 1) / 4). Use the starting Evil count for Surge throughout the match. Recalculate living populations after captures. Shared cooldown means there is no lifetime Strike cap, subject to the same mandatory one-round wait, Round 1 lock and succession blackout used for solo games.

### 1.2 Preset roster by seat count

| Seats | Evil roster | Council specialists | Council Citizens | Independents |
| --- | --- | --- | ---: | --- |
| 4 | Duryodhana | Vidura, Bhishma, Arjuna | 0 | None |
| 5 | Duryodhana | Vidura, Bhishma, Gandhari | 1 | None |
| 6 | Duryodhana | Vidura, Bhishma, Gandhari | 2 | None |
| 7–8 | Duryodhana, Dusshasana | Vidura, Bhishma, Sahadeva, Arjuna | 1–2 | None |
| 9–10 | Duryodhana, Dusshasana | Vidura, Bhishma, Sahadeva | 4–5 | None |
| 11–14 | Previous Evil roster + Shakuni | Vidura, Bhishma, Sahadeva, Draupadi | 4–7 | None |
| 15–18 | Previous Evil roster + Ashwatthama | Vidura, Bhishma, Sahadeva, Nakula, Draupadi, Ghatotkacha | 4–7 | Shishupala |
| 19–22 | Previous Evil roster + Karna | Vidura, Bhishma, Sahadeva, Nakula, Draupadi, Ghatotkacha, Arjuna | 6–9 | Shishupala |
| 23–25 | Previous Evil roster + Jayadratha | Vidura, Bhishma, Sahadeva, Nakula, Draupadi, Ghatotkacha, Arjuna | 8–10 | Shishupala, Kunti |

Gandhari is reserved for 5–6 in the preset. Large tables use the seven listed specialists and fill all remaining Council slots with Citizens. All non-Citizen roles are unique. Each match starts with a randomized deal. In a controlled experiment, retain the same deal seed across variants.

### 1.3 Setup knowledge

| Player | Private knowledge at setup |
| --- | --- |
| Duryodhana and Evil specialists | Own role and the identities of one another's seats. Dusshasana is excluded from their roster, chat and Strike ballots. |
| Dusshasana | Own role and Jyoti power. Starts without the identity of any other Evil seat and without Evil Council chat. |
| Kunti | Own role, the identity of one Good specialist and one Evil specialist drawn without favoring particular characters. Her Evil bond excludes Duryodhana and Dusshasana. The two bonded players receive no notice. |
| Other players | Own role and public setup only. |

The table sees seat count, round cap, known preset, Jyoti status and shared rekindle budget. A player's role, unused personal charges, secret targets, exact die faces and private notes belong to that player. Role claims in live discussion are statements from players and carry no automatic proof.

## How to win

### 2.1 Immediate leadership capture

The Council wins immediately when all leaders from the opening deal are captured. At 4–6 this means Duryodhana. At 7–25 it means Duryodhana **and** Dusshasana. A living Evil specialist cannot continue the match after both leaders are gone. Check immediately after Arjuna resolves and again after the public Banishment resolves. Close the round and cancel every unresolved action.

### 2.2 Dawn win order

1. **Evil wins by Total Darkness** if zero Jyoti are lit.
2. **Evil wins by Majority and Darkness** if exactly one Jyoti is lit and living Evil is strictly more than half of all living seats. Independents count in the denominator. At two Evil vs. two others there is no strict majority.
3. **Evil wins by Total Elimination** if zero Council players remain. Independents may still be alive.
4. If the round cap has been reached and Evil has met none of those conditions, personal victory goes to a living Shishupala with a spent immunity shield.
5. At the round cap, the Council wins by Endurance if none of the preceding conditions applies.
6. A living Kunti co-wins alongside a primary faction if at least one of her bonded specialists remains alive. She has no co-win when Shishupala is the sole winner.

If more than one Evil victory applies, use the first applicable reason above for logs and statistics. Round caps are inclusive. An Evil condition achieved at the final Dawn takes priority over both Endurance and Shishupala's cap objective. Capturing the final original leader earlier in that round takes priority over queued Night actions.

## 3. Exact round sequence

The match begins at Round 1. The two ballots share one Assembly, with different targets and separate inputs. Pre-Assembly intelligence resolves before players commit those ballots. The browser gives opening powers, intelligence, Assembly, Night planning and warding separate deadlines. Dawn lasts six seconds. Private plans should remain private until the appropriate resolution.

| Step | Phase | Collect and resolve |
| ---: | --- | --- |
| 1 | Pre-Assembly support | Lock Draupadi's Hearth, Ghatotkacha's link, Shakuni's corruption and Jayadratha's block. Establish the dark-at-open snapshot. |
| 2 | Pre-Assembly intelligence | Resolve eligible Seers and Citizen omens in numbered seat order, then Arjuna's public shot. Check immediate leadership victory. |
| 3 | Sabha (Assembly) | Snapshot the living electorate after the shot. Collect both ballots. Resolve Rekindle and Shranta first, then Banishment. Check immediate leadership victory. |
| 4 | Night | Lock the Flame Breaker's targets and Evil Strike ballot. Deliver Vidura's eligible Ember Sight privately. Resolve Draupadi's optional recharge, ward and escort, then the Strike and the locked Jyoti attacks. |
| 5 | Dawn | Apply the victory order. If play continues, clear expiring statuses and move to the next round. |

All submissions are optional. A player may update their input until its lock. An absent input is a pass. Resolve once per lock on the server. Ballots and abilities from a previous phase cannot be resubmitted in a later phase.

### 3.1 Pre-Assembly support and private reads

1. Draupadi's Hearth is committed first. It protects its target from Shakuni this round and, if still active at Night, from the Strike.
2. Ghatotkacha commits a two-seat link. A link swaps investigation destinations and the eventual Strike destination once. Arjuna's public shot is outside the link.
3. Shakuni nominates a target and corrupts the target if that seat is Council and is outside the Hearth. Jayadratha nominates a target and blocks it if that seat is non-Evil. Either can nominate another living seat even if their faction is unknown. An invalid faction silently causes no effect.
4. A Seer or Citizen whose investigation proceeds reads the redirected destination, but the note refers to the target they selected. No hidden role is revealed by the shape of a target picker, a failed attempt, or a redirected report.
5. If a powered action is restricted by the previous round's Shranta, it is skipped without consuming its charge. A lawful Citizen omen or Arjuna shot stopped by Jayadratha counts as attempted and consumes its charge.
6. Record Arjuna's attempt publicly, with shooter and target. Only a successful capture identifies its outcome. A failed or blocked shot is no reliable alignment proof. Immediate Council victory can follow this capture before either ballot opens.

### 3.2 Assembly, majority and Shranta

- Eligible electorate = seats alive when Assembly opens, after Pre-Assembly. Required votes on **each** ballot = floor(living eligible seats / 2) + 1. Abstentions do not change this number.
- Each seat may vote for at most one other living seat on Banishment and independently for at most one Jyoti on Rekindle. Voter totals across lanes are unrelated. The same set of seats can pass both. A tie or no qualifying candidate means the relevant lane has no effect.
- A Rekindle must name a Jyoti that was dark at **Round opening** and spend a remaining shared charge. You may cast this vote with multiple lit flames remaining. If players divide the Rekindle vote among several dark Jyoti, those votes are counted separately.
- A successful Rekindle relights one Jyoti, then Shranta exhausts **one randomly chosen living Council voter who backed that Jyoti**, if such a voter exists. Independents and Evil remain eligible to vote, and are never selected for Shranta.
- Shranta blocks the selected seat's pending Night protection or recharge in **this** round and its private Pre-Assembly action in **the next** round. It does not stop voting, erase earlier resolved intelligence, or prevent protection in the next round's Night. If the selected player is banished immediately afterward, the token leaves with them. New Shranta can be assigned again when another Rekindle passes.
- Resolve Banishment after Rekindle. Bhishma's escort and Draupadi's Hearth apply only to Strikes. Passive immunity can absorb a qualifying capture attempt.
- Example. Three of four seats vote to relight Sandhi and three vote to banish seat 4. Both can pass. Sandhi is lit, a qualifying Yes voter receives Shranta, and seat 4 is then captured if it has no applicable shield. If seat 4 is the last original leader, play stops after that capture.

### 3.3 Night, cooldown and Surge

- **Round 1.** Evil can target a Jyoti. Strike attempts are unavailable.
- **Strike selection.** The living Strike leader and authorized Evil Council members each submit one private target vote. Highest count wins. The living leader's vote breaks a tie when they picked a tied target. Otherwise select uniformly from the tied targets using server randomness. All abstentions give no Strike attempt.
- **Target visibility.** A player can nominate another living seat outside their known Evil roster. A secretly Evil seat, including Dusshasana before the reveal, can be nominated by mistake. If the final destination is Evil, the Strike fizzles and gives no role confirmation. An Independent is a legal destination. A destination captured before resolution also fizzles.
- **Costs.** A selected Strike spends one available attempt even if stopped by protection, a redirect, or Shishupala's shield. After a Strike attempt in round R, the next Strike is available no earlier than R+2. A pass consumes nothing. At 4–6, selecting a Strike also suppresses that round's Jyoti attack even if the Strike is blocked. At 7+, the two powers can execute in parallel when available.
- **Flame targets.** The authorized Flame Breaker privately submits up to two different lit targets in preference order. The first is the normal target. The second is attempted only if Surge is active. Pending targets must be lit when the Night actions lock. A ward blocks attacks against its named Jyoti. Blocked targets do not roll over to a different flame.
- **Outnumbered Surge.** At the start of Night resolution after Banishment and Rekindle, check living Council >= 4 × starting Evil, and at least two lit Jyoti. Check before applying the Strike. Independents are excluded from the Council count. With the presets, Surge is reachable at 5, 6 and 10 starting seats. It can cease after captures. No table-size override applies.
- **Simultaneous Night plans.** Flame targets and Strike votes are locked before Vidura's Ember Sight response. After any valid recharge, resolve ward and escort. Resolve the Strike against its post-link destination, then the Jyoti attacks from the locked flame list. A captured Council player whose ward, escort, or link already took effect keeps that resolved protection for the current Night. Dawn then checks the win conditions.

## 4. Leadership succession and visibility

| Event | Immediate effect | Following round |
| --- | --- | --- |
| Solo Duryodhana captured | Council wins immediately. | No later round. |
| Duryodhana captured in a 7+ match while Dusshasana lives | Strike disabled for the current full Night. Notify the surviving Evil privately of the succession. Dusshasana and the surviving Evil Council learn one another's identities and share the private chat. Dusshasana may still attack Jyoti. | Dusshasana can lead the Strike, subject to the normal Round 1 lock and cooldown. The special missed night overlaps any ordinary cooldown already scheduled. |
| Dusshasana captured while Duryodhana lives | Cancel any unresolved Jyoti attack that belonged to Dusshasana. Duryodhana can still lead a legal Strike this Night. | Duryodhana inherits the Jyoti power and may both lead a legal Strike and target Jyoti. |
| Final original leader captured | Council wins before any remaining Night action. | No later round. |

These cases cover Pre-Assembly and Assembly, which are the legal phases in which an Evil original leader can be captured. A disconnect, timeout, spectator entry or bot takeover never triggers succession. Original leadership roles stay fixed in match history even when powers change hands. The public captured-seat announcement does not name a leader merely because of succession.

## Character abilities and edge cases

### 5.1 Evil roles

| Role | Timing and limit | Exact resolution |
| --- | --- | --- |
| **Duryodhana (Senapati / Strike Leader)** | Night. Solo charges at 4–6, shared cooldown from 7 onward. | At 4–6 chooses Strike or Jyoti attack per round. At 7+ leads the team Strike and resolves tied choices if his vote is tied for first. Gains the flame power next round if Dusshasana is captured. |
| **Dusshasana (Agni-Nashak / Flame Breaker)** | Night. One flame slot per round, two under Surge. | Submits Jyoti targets independently of the Evil Council. Starts fully isolated. Takes leadership after Duryodhana falls, with a one-Night Strike blackout and private roster reveal. |
| **Shakuni (Maya-Jali / Corruptor)** | Pre-Assembly, once per round. Cannot repeat a nominated seat in consecutive rounds. | Nominate one other living seat. An unprotected Council target's Seer result becomes No result, or its Citizen/Arjuna die receives −2 with a minimum effective face of 1. This does not alter votes, wards or passives. |
| **Ashwatthama (Chiranjeevi / Immortal)** | Passive, once per match. | First qualifying Banishment publicly reveals the role and spends the shield. Second captures. A successful Arjuna shot bypasses the shield. |
| **Karna (Kavacha-Dhari / Armored)** | Passive, once per match. | First eligible Seer comparison or truthful alignment Omen targeting Karna reads him as Council and consumes Kavacha. A structural clue, inverted Omen or blocked investigation spends no armor. Use the redirected recipient. Simultaneous eligible reads resolve in ascending investigator seat order, then ascending destination within each pair. |
| **Jayadratha (Sindhu-Avarodha / Gatekeeper)** | Pre-Assembly, once per round. Cannot nominate the same seat consecutively. | A nominated non-Evil seat's Seer reading, Citizen omen, or Arjuna shot has No result this round. A submitted omen or shot still consumes its charge. Ward, escort, votes and passive defenses are unaffected. Hearth prevents Shakuni corruption but leaves Jayadratha's block in effect. |

### 5.2 Council roles

| Role | Timing and limit | Exact resolution |
| --- | --- | --- |
| **Vidura (Jyoti-Rakshak / Guardian)** | Night. One charge per warded Jyoti per round. Setup sets the charge budget. | Select one currently lit Jyoti, including one rekindled earlier that round. A valid ward spends a charge even if no attack reaches that flame. Ember Sight triggers if Vidura could ward, spends no ward, survives, and a Jyoti goes out. At the next Night, after targets lock, Vidura sees the primary valid flame target plus one randomly chosen other lit Jyoti, in an unmarked pair. If no attack is possible or it was passed, both candidates are random. With fewer than two lights there is no hint. The hint expires that Night and is advice. All lit flames remain eligible for a ward. |
| **Bhishma (Pratigya-Rakshak / Escort)** | Night. Once per round, cannot nominate the same seat on consecutive Nights. | Nominate another living seat. A Council target receives protection from a Strike after redirects. If the target is another faction, the attempt has no effect and confers no diagnostic information. Does not stop votes, corruption or flame attacks. |
| **Sahadeva (Trikaladarshi / Pair Seer)** and **Nakula (Ashvini-Drishti / Twin Seer)** | Pre-Assembly. One comparison per round per Seer. | Select two distinct other living seats. Receive Same or Different for their effective factions. Independent is a distinct third faction for both Seers. The report names the submitted seats. Ghatotkacha swaps destinations and Karna can appear Council on his first eligible read. Shakuni or Jayadratha may suppress a result. |
| **Arjuna (Savyasachi / Marksman)** | Pre-Assembly from Round 2. One starting shot charge. | Submit one other living target. Effective die 4–6 captures an Evil target. A high roll leaves a Council or Independent target alive. Effective 1–3 consumes the shot and prevents another shot next round even if recharged. Jayadratha can stop the attempt after it is committed, with no additional miss penalty. The shot bypasses Ashwatthama and is unaffected by escorts, Hearth, redirects and Karna's armor. Shishupala is Independent and therefore cannot be captured by this shot. |
| **Gandhari (Andha-Drishti / Ballot Oracle)** | Passive, each Banishment ballot at 5–6 seats. | Receives a private tally of actual Evil supporters of the single most-voted candidate, even if below the capture threshold. Tied leaders yield no oracle reading. Her own view omits individual voter names from ballot records. Her private audit is not a Shakuni/Jayadratha target. |
| **Draupadi (Akshaya-Patra / Hearth Keeper)** | Shared budget of one charge at 11–14 or two from 15 onward. | Spend at most one charge per round. Either commit Hearth in Pre-Assembly or restore one exhausted Vidura ward or Arjuna shot charge at Night. Hearth can target any living seat, including Draupadi. It stops Shakuni early and the Strike later. Newly assigned Shranta cancels her pending Night part, while immunity already applied in Pre-Assembly stays resolved. Recharge is for a living role with zero charges, caps at one, and never removes Arjuna's miss restriction. |
| **Ghatotkacha (Mayavi-Rakshak / Redirector)** | Pre-Assembly, one link per round. | Link two other distinct living seats. The server swaps Strike or investigation destinations A ↔ B exactly once. Compare or report using the swapped destination while retaining the declared target labels. Does not reroute Arjuna, protection, public votes, flame targets or corruption. A Strike redirected to an Evil or captured seat fizzles and spends its attempt. |
| **Samanya Jana (Praja / Citizen)** | Pre-Assembly, one lifetime die. | Select either adjacent living seat in the fixed seating ring, skipping captured seats. Both directions may point to the same sole neighbor. The server rolls a d6 and returns the Omen below. Citizens choose when to attempt their die. Voting remains available afterward. |

**Aksha-Dyuta (Citizen omen)**

| Effective die | Private result |
| --- | --- |
| 1 | Inverted faction for Council/Evil. If the actual destination is Independent, return No result. |
| 2–3 | Truthful structural clue: Citizen or Specialist. Any non-Citizen counts as Specialist for this clue. |
| 4–6 | Truthful faction: Council, Evil or Independent, subject to any eligible Karna armor. |

Council and Evil omens have the same presentation whether truthful or inverted. Raw and effective die faces stay private to the server. An uncorrupted ordinary Council/Evil alignment reading is truthful on three of the four contributing die faces. That statement describes the die mechanic and does not assume players' prior probabilities about any individual seat.

### 5.3 Independent roles

| Role | Exact resolution |
| --- | --- |
| **Shishupala (Shat-Aparadh / Provocateur)** | Starts with one shield. The first lethal Banishment or Strike that reaches him expends it and leaves him alive. A Banishment shield use publicly reveals him. A Strike shield use is private. A later lethal attempt can capture him, including a Strike later in the same round. If he survives to the cap with the shield spent and Evil fails its Dawn checks, he wins alone. |
| **Kunti (Gupta-Mata / Matriarch)** | Starts knowing the selected Good and Evil specialists to whom she is bound. At the end she co-wins if she and at least one bond survive and there is a primary faction winner. Her bonds may include passives and remain the same after any promotion or shield use. |

## Worked examples and corner cases

**Four players and a spent Strike.** Four Jyoti begin lit. Duryodhana extinguishes one in Round 1. The Council can vote to rekindle it in Round 2 even though three other Jyoti remain lit. If Duryodhana elects to Strike in Round 2 and Bhishma escorts the target, the attempt is spent. He cannot use the flame lane in Round 2 after choosing the Strike.

**Three voters after a capture.** If Arjuna captures one seat before Assembly, the remaining three seats form both electorates and two votes pass either ballot. If a capture happens during Assembly as a result of Banishment, the ballots keep the original Assembly electorate. A Rekindle may exhaust a seat that is captured later in that Assembly.

**A leader's last action.** At seven seats, the Council already removed Duryodhana. Arjuna succeeds against Dusshasana before Assembly while one flame remains. The Council wins immediately and nobody runs Assembly or Night. If he misses and the public Banishment captures Dusshasana instead, the Council still wins before Night.

**A wrong Strike target.** Before the succession, the Evil Council accidentally votes to Strike its hidden Flame Breaker. The Strike fizzles, costs the cooldown, and does not publish the role or why the Strike failed. Dusshasana's own eligible Jyoti plan can still execute.

**Link and protection order.** Ghatotkacha links seat 5 to seat 7. Evil names 5, so resolve the Strike against 7. A ward on Sandhi cannot help seat 7. Bhishma's escort of seat 7 or Draupadi's applicable Hearth can stop the redirected Strike.

**Round cap with two simultaneous claims.** Shishupala is alive with his shield spent and Kunti is alive with a living bond. If the last Jyoti goes dark on the final Night, Evil wins and Kunti can co-win. If Evil meets no condition, Shishupala wins alone and Kunti has no primary faction win to join.

## Rooms, reconnects, and disclosure

- The host or co-host controls table size and phase timers in the lobby, fills empty seats with bots and can pause or resume an active phase. Only the host appoints or removes a seated co-host. An invalid phase command is rejected by the server.
- Browser reconnects keep the same seat while its room credential is available. The host can replace an eligible non-host player with a bot after the seat has been offline for 30 seconds. A takeover preserves the role and state of the seat. It does not count as a capture. Captured players can continue watching the public ledger.
- Old `/gudhasabha` and `/kootneeti` links still open the game under its new title. Already-running rooms are held in server memory. Start a new table if a restart has ended the old room.
- Watchers can see public state and final reveals. Private room credentials and password-protected watcher access are separate. Use the private table's password when requested.
- Evil Council chat is available to authorized living Evil seats during Night planning. Dusshasana cannot read or send there before succession. During the Assembly, living seats can use the public chat. A public call is optional and works via a host-supplied HTTPS link.
- Bots submit through the same validated actions as humans using a seat-specific view. Their choices are browser-game heuristics. The Python balance simulation uses the same rules and starting budgets, with its own policies. Use its figures as bot evidence and use human matches to evaluate actual play.
- If the timer closes while you edit a form, that form's unsubmitted choice does not count. Use **Save** to submit and **Clear / pass** to retract a move. A blank second Jyoti target does not change the first.
- An unavailable Strike or missing vote spends nothing. A locked Strike consumes its attempt even if redirected to a captured or Evil seat, blocked by an escort or Hearth, or absorbed by Shishupala.
- A seat can be banished and struck in the same round only if it still lives when the Strike resolves. For example, Shishupala can spend his shield in Assembly and be captured that night.
- No active-game result reveals all roles. Arjuna's public shot identifies the shooter by the action; the ledger records the target and any capture. A passive shield publicly reveals its owner only where explicitly stated. At the end the table reveals every role.

## Name and game setting

The title takes inspiration from Maya’s assembly hall in the *Sabha Parva* of the Mahabharata. The character abilities and Jyoti conflict belong to this game’s fictional court. [Mahabharata, Sabha Parva](https://ebooks.tirumala.org/downloads/the_mahabharata.pdf#page=114)
