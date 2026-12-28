# Patte 2.43.0 — Poker round flow and fullscreen

- **Call Any:** private, cancellable one-turn pre-action; checks when no bet is owed or calls the legal amount (including a short all-in). Setting it clears Check/Fold and vice versa.
- **Showdown:** every actual main/side-pot winner reveals both cards at their seat. Show awarded chips and winning hand category; report uncalled refunds separately. Non-winners, folded players and refund-only seats retain privacy.
- **Win by folds:** only the winner may elect to show left, right, both or neither. Reveals keep their original slots; no late reveal into a subsequent hand. Community cards stay on the table during the result, with a five-second auto-deal review window (extended after a voluntary reveal).
- **Pause game:** host/co-host can pause ordinary poker (not ranked). Server blocks actions, bots and auto-deal; remaining turn/deal time and queued actions persist. Resume from the same remaining time. Existing auto-deal-only preference is retained.
- **Fullscreen:** shared game headers and Mendhikot's custom header show only Exit full screen; normal menu controls return on exit. In-game controls remain available.
- Rules updated in English, Marathi and Hindi.

Validation: deterministic engine and HTTP handler tests for queued actions, all-in/refund privacy, voluntary reveal slots, stale requests, permissions, paused turn and inter-hand timers. Shared client rendering and existing regression tests are included. Physical iPad/Safari gameplay and screen fit require post-merge verification. Do not merge or deploy until reviewed.
