# Patte v2.40.0 — Faster Finger First experience

## Player feedback
- Accept case/space/hyphen differences, supported singular and plural forms, and explicitly curated equivalent answers. Misspellings and unrelated answers remain incorrect.
- Select any combination of Wordplay, General knowledge, Entertainment, Sports and Trivia; General includes all five.
- Choose a 10–50-point winning target before a match (default 20). Scores, remaining passes and used questions persist between questions.
- Easy, Medium and Hard question tiers and independently adjustable bot skill. At the end of every full rotation, the table pauses for the host to change settings and continue. A depleted selected genre pool also pauses for the host; no questions repeat in a match.
- Existing opening clues and bank of 1,000 questions remain. Difficulty labels are preliminary editorial classifications; when a selected difficulty runs out of unused questions, the next closest difficulty is used, with the actual tier displayed.
- Larger touch-friendly buzzer, turn and role status, 10-second countdown, private hint choices, two flipping clue cards, clear score/delta and vote displays, and rules available throughout and after play. Reduced-motion preferences respected.

## Verification and deployment
- Automated engine, request-handler, bot, and client tests cover the new behaviour and unchanged scoring, privacy and voting rules.
- Review the pull request and wait for regression checks before merging. Verify the deployed /api/version reports 2.40.0 and run a real multiplayer smoke test. Native iPad Safari and other physical-device testing is still a manual step.
- This release does not change Badam Saat or other game rules.
