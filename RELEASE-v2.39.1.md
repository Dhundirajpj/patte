# Patte v2.39.1 — Faster Finger First bots and rules

Following v2.39.0, quiz rooms support average-level bots. Private rooms begin with open seats; the host may add or remove bots or fill empty seats with bots. Solo practice fills all remaining seats. Group setup offers optional bot filling. The game remains private/group/solo only (no public matchmaking or ranked play).

Bots rotate through hint-giver and contestant roles, vote for extra hints/passes, and use the same authoritative buzzer and answer actions as humans. Their medium skill is a simulation: delayed clue selection, delayed buzz/typing, 58% modeled correct-answer probability after one hint and 74% after two; wrong guesses use other answers matching the opening clue, not the correct spelling. More bots reduce individual buzz eagerness. Real humans retain their own seats and votes, including during disconnection; bots cannot play for them. Scores and the shared passes rule are unchanged. Tests cover timing, role rotation, vote unanimity, answer privacy, incorrect responses, and the actual room scheduler.

Game rules now appear in the home rulebook, Learn page, private lobby, in-game How to play dialog (including fullscreen), and expanded bottom rules panel at the final result. Marathi/Hindi guidance includes bots.

Review the release PR and completed regression checks before merging. No environment changes or migrations. After separate approval deploy the latest main commit to Render; verify GET /api/version returns 2.39.1. Physical iPad testing of the previous release's performance improvements remains pending. Bot fairness and question difficulty should be evaluated with real players over several games.
