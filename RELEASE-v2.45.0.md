# Patte v2.45.0 — Club experience, integrated

## Design direction
The earlier design polish is replaced by a consistent editorial Indian card-club identity: warm cream, deep forest, gold action color, expressive existing brand typography, the original veranda artwork, and game-specific card/number illustrations. The primary action adapts to the guest's real invite/resume state. No invented social proof, pricing, statistics, or product claims.

## Experience changes by journey
- Guest entry: distinct create/join controls, nickname/avatar retained, direct catalogue entry, honest request feedback.
- Catalogue: 14 distinct game treatments (feature posters and an editorial Indian card index), combined category/seat/name/type/native-language search, real counts, empty/reset state, and illustrated setup. Rules remain available and are reorganized into a readable index.
- Signed-in lobby: unequal sections with clear ranked, solo, and friend-room entry.
- Private rooms: real occupied-seat progress, distinct ready/start action and existing controls, invite/settings menu animation and request feedback. No change to rules, host authority, room codes, seat selection, or bot behavior.
- Groups: active table is a focal section, membership and actual group stats use a quieter hierarchy. Activity view transitions use the selected state, not fabricated results.
- Rankings: true account/queue state and leaderboard; region/history segmented controls move when selection changes. Real fetch status; no fake ranking or dummy numbers.
- Account and membership: quiet editorial form layout and distinct actual membership status; actual promise-bound button feedback. Authentication, checkout and cancellation logic unchanged.
- Guides: real search over eight existing guide articles, a count, empty state and reset, with accessible links to the original rules. No removal of ads/consent.
- Mayasabha: retains the original narrative and artwork; lobby requests now acknowledge real pending states. No change to role, faction or phase logic.
- In games: existing table geometry and motion engine retained. Refined active-turn, result, score, prompt and card-face presentation. Existing FFF reveal and ranking state transitions, poker payout/reveal and turn motion stay driven by server state.

## Reel techniques
- Toggle squash: decorative knobs on actual existing table preferences.
- Hold to confirm: deliberately not made a requirement; preserve existing destructive-action confirmations and fast play.
- Magnetic button: only inner label on discovery entry/setup controls on a fine pointer; stationary hitboxes.
- Tab pill glide: catalogue, group activity, ranked region and history.
- Skeleton handoff: actual first load and group stats, no artificial wait or looping shimmer.
- Button-to-progress: actual entry, lobby, group, ranked, account, membership and Mayasabha operations; request lifetime only, no invented percentage.
- Origin-aware menu: native disclosure, invite, game rules, music and table tools, anchored to their existing layout.
- Search expand: catalogue search expands on user action; guide search filters actual guide content.
- Velocity tilt: adapted to very small bounded pointer-follow tilt on non-interactive catalogue artwork, never on live cards or touch.
- Liquid heart: deliberately not made an artificial favorite or reaction feature. Existing maker credit remains.

## Performance and accessibility
No external library, asset, font, polling interval, game-state payload, auth, or scoring changes. New scripts/styles are approximately 55 KiB uncompressed; no additional image downloads. Motion is limited to transform or opacity, with static fallbacks, no new intervals, global observers or continuous animation loops. Fine-pointer-only artwork motion and preference/reduced-motion support. Existing full-screen geometry, timings and hit targets remain unchanged.

## Verification
- Full automated suite: 155 tests passed / 0 failed (includes seven new catalogue, filtering, pending feedback, segmented-control, guide and style tests).
- Local browser: all 14 catalogue games opened, full-screen outer app matched viewport at 1024×768 and 768×1024, no outer horizontal overflow, exit-only top control.
- Played Badaam Saat card, FFF private room with 1/2 -> 2/2 seat occupancy and hint reveal, poker pause/resume and preaction Call Any checked, Mendhikot motion preference off/on.
- Guest mobile catalogue search/categories/seats, empty/reset, Hindi layout; mobile guide search/reset and ranked region controls; public-facing groups, account, premium pages reached without console errors.
- Physical iPad Safari and production network/load were not available; tablet sizes used in local Chromium. Authenticated and payment live credentials were deliberately not used; automated adapter tests cover relevant backend behavior. Do not merge without reviewing screenshots/preview and physical iPad gameplay.

No production merge or deployment. Review this branch independently first.
