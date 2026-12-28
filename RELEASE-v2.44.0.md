# Patte v2.44.0 — Design polish

Presentation-only release, based on v2.43.0. Retains the existing Patte veranda
artwork, type, palette, navigation, tables, responsive layout grids and all
fourteen games.

- Premium micro-interactions: restrained press feedback, visible keyboard focus,
  touch-friendly filters and brief deck, panel and menu arrivals.
- Homepage: clearer invitation and primary entry actions, with the existing
  nickname, account and multiplayer flows intact. New subtitle localized in
  English, Hindi and Marathi.
- Catalogue: subtle game-family accents on familiar cream cards, clearer seat
  counts and stronger selected-state treatment. Existing filters, player limits,
  setup, lobby and play actions are unchanged.
- Table presentation: state-triggered quiz clue flips, buzz clock, active-turn,
  actual score and poker winnings feedback. No new polling, game timers, animation
  dependencies or changes to game engines, score calculation, card privacy,
  bot decisions or fullscreen controls. Routine polls, fresh joins and new deals
  do not replay presentation animations. The existing Motion off setting and
  system reduced-motion preference disable the new decorative motion.

## Verification

Run `npm test`. New tests cover public-state transitions, repeated snapshots,
turns, scores, poker refunds, reduced motion, the stylesheet and HTTP serving.
Local browser smoke checks included the desktop homepage and catalogue, the
390×844 mobile catalogue and player filter, a 1024×768 tablet-sized Badaam Saat
bot game with a manual play in fullscreen, and a two-player Faster Finger
First hint release. These are desktop browser viewport checks, not physical
iPad Safari profiling. Check actual iPad Safari in portrait and landscape as
part of owner review.

No production deployment or migration is required for the code review. Merge
and deploy only following owner approval, then verify `/api/version` on Render.
Rollback: revert this release's merge commit and deploy the previous tested
revision. No database schema or game rules changed.
