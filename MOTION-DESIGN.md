# Patte card motion and effects

## What the research changed

| Finding | Design decision in Patte |
| --- | --- |
| Nielsen Norman Group recommends using brief motion near the player’s focus to show the connection between an action and its result. | Show cards leaving a deck, a hand, or a pile and landing at an identifiable seat or position. A submitted play animates after the table confirms it. A completed trick travels to the winner. |
| Riot’s game-effects guidance puts readable actions and a clear hierarchy first. | A normal deal or play gets a short directional movement. A pot payout, won trick, or Freeze gets a local effect with a named recipient. A match win can briefly light up the table. Cards, turn labels, bets, and scores remain readable during all three. |
| Google’s web performance guide recommends transforms and opacity for animation. | Use two-dimensional translation, scale, and opacity on temporary, non-interactive cards. Reuse the same card artwork as the table. Sample the starting and ending positions at the state change. |
| W3C documents both OS-level reduced motion and player control for optional effects. | Follow the browser’s reduced-motion setting and provide a persistent **Motion** button. Turn, winner, and score labels still give all the gameplay information in static mode. |

Sources

- [Nielsen Norman Group on the purpose of UI motion](https://www.nngroup.com/articles/animation-purpose-ux/)
- [Nielsen Norman Group on executing motion](https://www.nngroup.com/articles/animation-duration/)
- [Riot Games on hierarchy and visual clarity](https://www.leagueoflegends.com/en-us/news/dev/clarity-in-league/)
- [web.dev on performant browser animation](https://web.dev/articles/animations-guide)
- [W3C on animation from interactions](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions)

## What each game shows

| Game | Dealing and play cues |
| --- | --- |
| Mendhikot | Opening five cards, remaining cards after Hukum, cards moving into the trick, and trick collection at the winning seat. |
| Saat-Aath | Opening five cards, then the five covered pairs for each player. Played cards move to the trick and are collected by the winner. |
| Pach-Teen-Do | Opening five cards, the rest after Hukum, followed by play and collection in each trick. |
| Ladis | Opening four cards, the remaining deal at Hukum, and the usual card play and trick collection. |
| Zhabbu | The full deck is dealt. Cards played in a regular or broken trick move to its recipient. |
| Badaam Saat | The full deck is dealt. Each placed card travels to its slot on the suit grid. Ranks and suits stay large on the dense grid. |
| Indian Rummy | All 13-card hands are dealt. The discard and cut joker enter their own positions. Draws and discards travel between the player and the corresponding pile. |
| Challenge | Player hands are dealt. Claims travel face down. A resolved challenge moves the publicly revealed cards toward the pile recipient. |
| Bhikar-Savkar | Face-down packets are dealt. Flips and taking the center pile get separate cues. |
| Gulam Chor | Cards are dealt before the game removes opening pairs. Taking a neighbor’s card is shown with a card back. |
| Texas Hold’em | Two private cards go to each eligible seat. The flop, turn and river reveal community cards in order. Settled pots pay chips to their winners. |
| Six & Safe | One public number tile goes to each player. Subsequent draws and special-card targets get local effects. |

## Timing and information

A normal card flight takes about **235 ms**. Cards in an opening deal start in sequence and ordinarily settle within **630 ms**. Large opponent hands use small packets to keep the cue brief. Related actions can overlap visually when the game continues, and effect playback adds zero wait to the game’s rules or controls. A full table-wide celebration is reserved for an outright match win and lasts about a second.

The deal cue receives the deal stage and counts. It uses the same card values already visible to the viewer. Face-down claims, opponent cards and card choices keep their original visibility. A refresh restores the current table. A new hand triggers a new deal animation, including poker’s automatic deal after five seconds.

The timing values are Patte’s design choices. The test suite checks game states and card counts, and browser checks verify the visible controls and transitions.
