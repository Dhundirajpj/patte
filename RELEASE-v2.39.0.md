# Patte v2.39.0 — Faster Finger First and iPad performance candidate

Base: v2.38.1, GitHub commit `cb5e383a0a13f3e2a7f790d1f6eba59e24db68a5`. This is an isolated release candidate; production must not change until review and approval.

## What changed

- Faster Finger First: private/group multiplayer, 2–25 human players, rotating hint-giver, default General mix or specific Wordplay / General knowledge / Entertainment / Sports / Trivia.
- Each answer has an opening letter-pattern clue and three private hint choices. Release one; eligible players buzz or vote for another hint/pass. Only unanimous, reversible votes take effect; maximum two hints. A server-controlled 10-second answer opportunity goes to the first buzz received. Compare answers case-insensitively, trimming exterior space, with explicitly listed spelling variants only.
- Correct after one hint: +2 to contestant; after two: +1. Incorrect/timeout: contestant −1, giver +1/+2, respectively. No retry; unanimous pass awards no points, consuming one shared pass from players + 1. First to 20 or more points wins. Scoreboard, round, role, votes, timers and pass count are visible. Result recap then auto-rotation while all players are connected; players can rejoin their seats. Scores reset for a new match.
- Question bank: 1,000 unique answers, 3,000 hints, 1,000 opening patterns. 337 individually authored three-riddle entries; 663 constructed-wordplay entries (original whole-answer clue, cryptic component clue, anagram). General cycles through the five categories initially. Specific categories: Wordplay 728, General knowledge 70, Entertainment 67, Sports 70, Trivia 65. No reuse within a match. Question data is not a web asset and views hide private answers/unused hints; however, the repository is public, so the underlying bank is readable on GitHub. Move the repo to private only with owner approval. This is a structurally validated first edition, not a claim of 1,000 individually expert-reviewed difficult clues. Factual/content/difficulty review and balancing remain recommended. English questions; translated rule steps remain available.
- Badaam Saat: reduce board DOM replacement by preserving unchanged sequence slots and other unchanged sections; avoid redundant clock text writes; recover stuck touch tracking on visibility changes, lost capture, or stale press; requests time out rather than locking polling/actions indefinitely. These address plausible causes, **not a measured diagnosis on a physical iPad**. No changes to auto-play, scoring or existing card rules.
- `GET /api/version` returns the deployed application version, suitable for Render verification.

## Local verification before merge

Requires Node.js 20 or newer; no dependencies to install.

```sh
node --version
npm test
PORT=3001 PATTE_DATA="$(mktemp -d)" npm start
```

Open http://localhost:3001 in independent browser profiles/devices on a reachable development server. Browse games → Faster Finger First → choose seat count and category → Create quiz room. Share invite; fill all seats with humans; Start hand. Check all scoring paths, pass cap, vote changes, timeout, result rotation, rejoin, and only one successful buzz. Also test a group table.

For iPad: actual Safari (portrait, landscape, normal and fullscreen); 3–5-player Badaam Saat for several complete hands. Try rapid legal taps, auto-play, rotate, background/foreground, weak connection/recovery, lobby and chat. Confirm no persistent touch lock, board updates, timers, no duplicate moves, normal result and new hand. Also play a quiz round, including typing after buzz, with the software keyboard open. Collect device/model, iPadOS, browser, recording or Safari Web Inspector performance trace if glitches remain. Repeat existing desktop/mobile regression.

Local automated tests that do not require listening sockets passed; the app's real HTTP request callback was exercised in-process. This environment disallows binding TCP ports, so existing native-socket API/admin/ranked/stats tests cannot be certified here. Run the complete suite locally or in CI before approving deployment. No physical iPad was available in the build environment.

## Deploy only after acceptance

1. Check Render service `patte-v4ik` current deployed commit and branch. Preserve the previous v2.38.1 ZIP and deployed commit/rollback option. Existing configuration and data directory stay unchanged.
2. Review the separate release PR, run full tests, and confirm physical iPad acceptance. If Render auto-deploys main, disable auto-deploy temporarily before merging if you want to keep merge and deployment as separate approvals.
3. Approve and merge into main. After separate deployment approval, Render → service → Manual Deploy → Deploy latest commit. Wait until live; inspect logs.
4. Open https://patte-v4ik.onrender.com/api/version — expected `{"version":"2.39.0"}`. Open the website, refresh and check Faster Finger First and Badaam Saat with live private rooms.
5. If needed, roll back Render to the prior verified deployed commit, not a guessed release. Preserve PATTE_DATA and cloud data; no database migration or environment variable changes are required.

