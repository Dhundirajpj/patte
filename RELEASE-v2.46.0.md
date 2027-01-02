# Patte v2.46.0 — Complete fullscreen tables

## Design and behavior
- The header has only Exit full screen across all 14 shared table games. Game context, target and personal score (where appropriate) sit in a compact table footer.
- Game info provides actual player/team scores and round deltas, existing score/chip history, rules, table settings, session recap and relevant menu options without exiting the game. The original controls are moved, not cloned. Ranked status and deadline remain visible. All normal-mode panels retain their existing positions.
- Mendhikot's live team points, tens, tricks, Kot and Bavani are visible. The hand/result actions have their own region, with last trick/rules/settings reachable through Game info.
- Poker action/reveal/deal rows size to their content instead of preset heights. Narrow landscape uses a board/hand column and a dedicated action column; the opponents form a horizontally scrollable strip. Actual pot payouts are summarized after settlement; existing showdown rules, voluntary reveal and pause behavior are unchanged.
- Faster Finger First's role, opening clue, public hints, timer, current actions and ranked scores use independent layout regions. Giver cards are emphasized, compact and scrollable when needed; at short landscape sizes clues and actions sit side by side. Vote, Buzz, submit and release use existing authoritative actions.
- FillFifteen's draw and board share the landscape width; number placement, pass and next-round controls keep their original behavior.
- Short screens and very large tables may need local scrolling for board, private clues or detailed histories, but not the full browser page. No hidden duplicate action forms.
- Existing v2.45 editorial catalogue, entry, group, rankings, account, guides, table branding, and micro-interactions remain. No new external assets, packages, animation loops, timers, API routes or game rules. The native disclosure is stable during idle updates; no repeated entrance animation.
- Mayasabha has a separate UI with no existing shared-table full-screen control. Its existing flows are unchanged.

## Verification
- Local suite: 156 tests, including a new maximum-seat DOM ownership test for all 14 shared table games, zero failures on the final release verification.
- Browser smoke testing used an isolated local server and Chromium desktop/tablet/phone viewports (1366×768, 1024×768, 768×1024, 390×844 and 844×390). Opened all 14 games and inspected viewport containment, exit controls, enabled hit targets, duplicate IDs and internal overflow. Iterated on and rechecked Mendhikot, poker and FFF short-screen layouts. Played Mendhikot Hukum, FillFifteen number placement, FFF hint release, poker host pause/resume; inspected live poker Call Any, host settings and tool drawer. No browser console errors observed in the final smoke tests.
- Existing automated game-engine, HTTP, multiplayer, scoring, ranked, bot, privacy, and result-phase tests remain in place.
- Physical iPad Safari, real mobile keyboards and live Render network/load are not available in local QA. Please perform a physical iPad/Badam Saat smoke test after merging into a preview or first deployment. No production deployment was performed.

No merge or deployment. Review this PR and verify before production release.
