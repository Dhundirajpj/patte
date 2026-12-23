# Faster Finger First — editorial rules

## The point of the game
The player should say “I knew that word — how did I not think of it?” The puzzle is the connection between clue and answer, not specialist recall or a rare spelling. General is a social English-word buzzer game, not a general knowledge exam.

## Default versus opt-in
- General draws from ten everyday themes: Wordplay, Everyday objects, Home & kitchen, Nature around us, Actions & habits, Feelings & ideas, Work, school & play, Travel & places, Food & drink, Body & senses.
- Default answers are familiar nouns, verbs, expressions and ideas. A player should recognise the answer immediately after reveal, without needing to look it up.
- No celebrities, named historical figures, specific countries/cities, events, dates, obscure scientific terms, or specialist facts are required in General. Named-entity and fact-recall questions remain in explicitly chosen specialist trivia.
- A player can choose a specific everyday theme, a specialist theme, or explicitly mix them. General never includes specialist themes automatically.
- Do not use anagrams, spelling reconstruction, or bulk association templates as a substitute for a creative clue.

## Writing each card
1. Select an ordinary, reasonably short word or expression; imagine the answer revealed at a party.
2. Find three genuinely different associations, metaphors, double meanings, surprising consequences, or perspectives. Each clue must be independently fair with its opening letters, not merely a paraphrase of the other two.
3. Make the wording vivid and concise (20–160 characters in data; aim for 1–2 short sentences). Avoid the answer itself, its obvious inflections, and partial giveaways that defeat the challenge.
4. Test each clue separately against the opening letter pattern. If a different answer fits just as naturally, sharpen a detail or explicitly curate the legitimate alternative. No unrestricted semantic or fuzzy-spelling matching.
5. Judge clue difficulty, not typing difficulty. Easy uses concrete images; Medium uses less direct properties or an unexpected connection; Hard uses perspective shifts, dual meanings, consequences, or gentle misdirection. Hard must still have a familiar answer.
6. Keep clues readable aloud and easy to scan within the ten-second answer workflow. Don't penalise players by requiring an obscure proper name.
7. Validate every answer, three distinct clues, letter pattern, editorial tier, alias collisions and pool coverage; conduct human playtesting to calibrate solve times and ambiguity. Structural automated tests cannot establish subjective clue quality.

## Examples
- Match: “I may start a fire or end with a handshake.” / “A pair becomes my name when the two things fit perfectly.” / “A box contains me, but a stadium can also host me.”
- Zipper: “My two armies of teeth stop fighting when a traveller moves between them.”
- Horizon: “I am a border you can follow forever without arriving at it.”
- Excuse: “I try to make a mistake look as though it had a reasonable parent.”
- Referee: “I must pick neither side even when both sides shout at me.”

## Stable data and future additions
New everyday riddles are explicit authored text in quiz-data/aha-words-*.mjs. Do not reorder or remove published records: saved rounds use stable numeric indices. Add new records at the end. Archived questions remain available only for round restoration unless marked playable. New gameplay must not repeat an exact answer or an approved alias after a configuration change. Preserve current scoring, unanimous passes, two-hint limit, rotation, separate bot skill and ten-second buzz window.
