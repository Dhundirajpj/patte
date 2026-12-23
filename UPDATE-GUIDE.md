# Patte v2.39.0

See [RELEASE-v2.39.0.md](RELEASE-v2.39.0.md) for Faster Finger First, iPad/Badaam Saat verification, local testing, deployment, and rollback. The notes below document the v2.38.1 baseline and earlier features.

# Patte v2.38.1

FillFifteen is available from Browse games and Group tables. The range defaults to 1–1,000. Hosts can set the highest number from 15 to 1,000,000. The match target is one fifth of that number. The next-round dialog displays the round’s score calculation and totals stay on the boards. A repeat on a player’s own board forces a pass. From Browse games, choose two to ten seats to challenge one to nine bots. The board fits in three ordered rows on narrow screens.


Mayasabha v2.38.1 uses the locked 4–25-seat launch presets and keeps Atithi allegiance private until the verdict. Open `/mayasabha-guide` for the online rulebook and `/Mayasabha-Rulebook-English.pdf` for the English PDF. The website uses the illustrated rulebook diagrams, and each guide links to the PDF in its language. Mayasabha bots share the card games’ nickname list. Test a private Mayasabha table before merging the release branch.

1. Unzip `patte-v2.38.1.zip` and open Terminal in the extracted folder.
2. Run `PORT=3001 node app.mjs` and leave that window open.
3. Open [Patte](http://localhost:3001). Enter a nickname and choose a game with bots or create a private room.

## Mayasabha · Palace of Illusions
Council cards use blue, Evil cards use red, and Atithi cards use a gray background and outline. Seat colors appear only after a role is publicly revealed.

Open **Social Deduction → Open Mayasabha** from the home page or open it from a Group with no active table. The game is at `/mayasabha`. The title page has new palace artwork and a language selector. Marathi, Hindi, and Sanskrit use the title **मयसभा**. Each rulebook links to the other editions. Old `/gudhasabha` and `/kootneeti` links continue to work.

1. Choose 4–25 seats and fill every slot with players or bots. Use the private link and an optional separately shared room password, or start inside an existing Group. Configure phase timers before the deal.
2. Press **Start match**. Read your private card. Resolve opening powers, private intelligence, the Assembly's two ballots, then Night plans and wards. The public ledger and your private findings report the outcome.
3. Open **Character cards** for the table's playable deck, or browse all 19 illustrated roles in the guide. Every card shows its faction, responsibility, moves, timing, charges, and interactions.
4. Optional external calling links can still be saved under **Edit call links**. Use the separate in-game Conspiracy chat for secret coordination. Dusshasana gains that channel only after succession.
5. After a match ends, open the next lobby or return to the Group. The existing Groups scorebook records completed matches and flags bot-assisted play.

### The Pact of the Lamps

- Gandhari and Shishupala are now with the Conspiracy. Gandhari’s private tally counts Council votes, and Shishupala’s shield stops one Banishment. Kunti joins the Council and privately knows one Council specialist. Rukmi and Balarama receive private Atithi allegiances and share their assigned faction’s result.
- Sahadeva reads how many of two selected players appear to be on the Council. Nakula still reports Same or Different. The faction sizes and starting Jyoti budgets remain fixed. The revised roster is listed in all four rulebooks.
- The opening story, scene transitions, lamp effects, private-card reveal, and faction-colored verdict all follow public game progress or the viewer’s own private information.

### Match timeline and controls

- The timeline shows Day 1, Night 1, and later rounds. The active marker follows play. Scroll or use the arrows to look ahead or back. The panel below shows the exact phase, playable steps, and a countdown.
- Hosts and co-hosts can pause, skip only the current phase, or skip to the next round. Both skips ask for confirmation. Submitted choices resolve in normal order, missing choices count as passes, and any winner ends the match. If the clock is paused, the new phase opens paused.
- The latest event appears below the timer. Public effects show shots, captures, shields and changes to Jyoti. Private findings are shown only to the relevant player. The game follows the device’s reduced-motion preference.

### Rules and starting presets

- Mayasabha uses fixed, tuned deals and Jyoti budgets for each table size. The legacy configurable Kootneeti role pool, optional ghost votes, and Fate Die settings have been replaced by the finalized rules.
- Council wins by capturing the original Evil leaders or surviving the round cap. Evil wins at Dawn through Total Darkness, strict majority with one light, or removal of every Council seat. At higher counts, Rukmi and Balarama win with their assigned faction.
- The rulebooks list the starting budgets, character hierarchy and abilities, victory order, private information rules, and worked examples. Choose [English](Mayasabha-Guide.md), [मराठी](Mayasabha-Guide.mr.md), [हिन्दी](Mayasabha-Guide.hi.md), or [संस्कृतम्](Mayasabha-Guide.sa.md). Online, open the **Rulebook** from Mayasabha’s title page.
- This release runs on the existing Node service. No new environment variables are required. Deployments restart temporary active tables. Group history continues to use Patte’s existing storage.

## Previous updates included in this release

- Open **Group Stats** on the group landing page for totals and four views: by day, game, table session, or completed match. The period, game, and player filters include bot-assisted activity. Player standings below still begin with **Humans only**. Dates use India Standard Time, and older matches without a table session appear under **Earlier matches**.

- The table header shows the current match’s target or winning condition, including custom settings. For Badaam Saat it shows the lost-lives limit and lowest-score rule. For hands- or rounds-based games it shows the configured count and the score that wins.

- In Badaam Saat, a human player with exactly one legal card has three seconds to play before the table plays it for them. The blocked-turn auto-pass still applies.
- Active group tables show one notice when a seated player leaves or goes offline. The offline notice has a 15-second grace period.

- Open **Groups** and sign in to create a named group. Choose **Invite friends → Copy group invite** and send the entire link, including the part starting with `#invite=`. A new guest will see a nickname field and **Join group**. Use **Copy member link** to return to a group you have already joined. In **Group settings**, you can replace the invitation, appoint co-hosts, or issue an expiring guest recovery code.
- Guests can join by nickname and avatar. Save the personal rejoin code shown on the first visit. On a new device, open the group link and use **Rejoin group** with the code. A recovery code issues a new personal code and invalidates the old one.
- Each group can have one active table. Members can open it, join it, or watch. The table host and group moderators can manage a table. **Change game** can queue a switch after the full match, or switch now and discard the unfinished match from group history.
- **Group Scorebook** combines completed matches from all sessions into one player table. Filter by game, player, and participation type. Standings start with human-only matches. Use **Show bot-assisted results** if no human-only results match. Select a player for game-by-game records, recent form, and head-to-head results from the matches loaded below. Download the filtered standings as CSV.
- **Match history** uses one scorecard per table session. Switch games at the same table to continue that session. Select a match for final scores and round details. Older saved matches still count in the standings and appear under **Earlier matches** if they have no session ID. **Play again** opens the last completed setup in a fresh table.
- **Edit my profile** changes your group nickname and character live, including at the table. Group owners and co-hosts can rename the group beside its heading.
- **Music** and **Mute music** are on the lobby and table headers. The track and volume carry between the group lobby and table in the same tab. The turn chime has its own control.
- Groups use the configured server-side Firestore store when available. Local development can persist group data in the Patte data directory. For the Render setup, use the existing Firebase configuration for durable group membership and scores. Active tables retain Patte's temporary room lifecycle.


- Use **Choose avatar** before joining or from **Table menu** to pick a cartoon character. **Initial** restores the first letter of your name.
- In private and solo Mendhikot or Ladis, open **Table menu → Team names** at any time. A seated player can rename their own team. The room host and co-host can rename either team. Clear the name to bring back **Team 1** or **Team 2**. Names stay with the game's team seats in that room.

- In a private room, open **Table menu → Room settings** to set an optional password or appoint one co-host. Give new guests the password separately from the invite link.
- If you join during a hand, use **Watch ongoing match** from the lobby. You see only public information while you wait for a seat.
- The host or co-host can use **Add players to this game** in **Room settings**. Select waiting players and a supported seat count, then add them in an open lobby or queue them for the next match. **New match after this hand** lets the host start a fresh match with them sooner. Current match scores reset at that point and completed session results remain in the recap.
- **Table menu** also contains optional **Suit stacks**, **Music**, **Music volume**, and a **Turn chime** toggle. Suit stacks and audio preferences affect only your device. The three music loops are off by default.
- Badaam Saat places Ace first within each suit in your hand. Mendhikot shows the Hukum setter by name and scores 2–2 as 0–0, 3–1 as 1–0, Kot as 4–0 and Bavani as 5–0. Previously settled hands retain their scores.

Choose **मराठी** or **हिन्दी** from the header. The selected language appears above smaller English labels on navigation, table controls, and turn prompts. The detailed rules use the selected language.

Use **Players at your table** to find games that support your group size. The card sounds, Poker chip clacks and short round-end chime play after your first interaction. Adjust the volume using your device controls or mute Patte from **Table menu**.

Use **Change game** in **Table menu**. As a private-room host, you can queue the next game or confirm ending the current hand and open the new lobby in the same room. In a bot game, confirming starts the selected game at your table. In public play, the option lets you leave and choose another game.

Use **Full screen** beside or inside **Table menu**. **Exit full screen** returns you to the regular view. On browsers that keep their own bars visible, the table fills the available browser window.

Mendhikot shows live tens and tricks alongside match points. In Poker, **Your stack** displays your remaining play chips next to your private cards. The pot and your current bet have their own stacks. Values are printed on the chips, and multipliers show repeated denominations.

The Poker table reserves space for its chip stacks and betting controls. An unusually wide stack can be scrolled sideways within its allotted space.

In fullscreen, the hands and action controls have their own space below the felt. Crowded areas can scroll within the table. Open **Sign in** beside **Browse games** to reach your account. Once signed in, your public name appears there and opens your profile. The veranda nickname and room-code fields use the same green and gold palette as the landing page.

In Saat-Aath, the opponent’s table cards sit beneath their seat. The centre shows two card outlines that fill as players play a trick and clear when it is collected. The other trick games show one slot per seat. When a hand ends, the centre resets and displays the result. Use **Last trick** or **Final trick** to review collected cards, and **Last hand** in Poker to review the public community cards and pot awards.

Open **Session** or **Leave table** to see **Poker session stats** in the recap. The report counts each completed poker hand, including hands from before a game switch or chip reset in the same room. Open a player’s row for preflop rates, aggression, showdown results, and a breakdown by street and position. The recap PNG includes each player’s net chips and BB/100. Poker hands from before this release lack the action data needed for this report.

The runtime now includes `poker-session.mjs`. Keep it beside `app.mjs` and `poker.mjs` when uploading the release files to your branch.

Room-wide wins, the shareable recap and five-second poker auto-deal are available. See [Motion design notes](MOTION-DESIGN.md) for the sources, timings, and examples by game.

Run `npm test` to check deal counts, all game sizes, game rules, room changes, and persistence.

## Ranked beta

From the home page, open **Ranked**. Sign in with Google or a verified email and password, then choose a public name. Guest nicknames and invite codes still work in friend rooms. The country and state fields are optional and self-reported. Enable the region setting to appear on regional boards.

Each game has fixed ranked rules. Search for human opponents and confirm the table when the prompt appears. If nobody matches after 30 seconds, you can keep waiting or choose **Play ranked vs bots**. Human results count toward the public leaderboard after five placements. Bot results change a separate rating and can be reviewed in your account. Both kinds of matches display the rating change after the match is saved. Bhikar-Savkar has a forced flip and Gulam Chor uses blind draws. Their ratings move less to reflect how much chance drives the outcomes.

### Set up a free Firebase project

1. In the [Firebase console](https://console.firebase.google.com/), create a dedicated Patte project on the **Spark** plan. In **Project settings → General → Your apps**, register a **Web** app. Copy its configuration object and keep it ready as valid JSON with double-quoted keys and strings. Keep `authDomain` as `<project-id>.firebaseapp.com`.
2. Go to **Authentication → Get started → Sign-in method**. Enable **Google** and **Email/Password**. Select a public support email when enabling Google. In **Authentication → Settings → Authorized domains**, add the exact production hostname, such as `patte.in`. Also add `www.patte.in` if visitors stay on it, the Render hostname if you test there, and `localhost` if you test locally.
3. Open **Firestore Database → Create database**. Choose **Standard edition**, the default database ID and a region, then create it in production mode. Location is a one-time decision. The included rules deny browser access. Patte’s Node server uses a private service account to act on behalf of the site.
4. From the extracted release folder, run the following commands. Replace `YOUR_PROJECT_ID` with the Firebase project ID from its settings. Wait for the indexes to show **Enabled** in **Firestore Database → Indexes**.

   ```bash
   npx firebase-tools login
   npx firebase-tools deploy --only firestore --project YOUR_PROJECT_ID
   ```

5. In [Google Cloud IAM](https://console.cloud.google.com/iam-admin/serviceaccounts), select the Firebase project. Create a service account for Patte and grant it **Cloud Datastore User** (`roles/datastore.user`). Open that account’s **Keys → Add key → Create new key → JSON**, if your Google Cloud project permits key creation. Keep this file private and out of GitHub. Patte checks Firebase sign-in tokens separately through Firebase Authentication.

### Set up Render and release

1. In the existing Render **patte** service, open **Environment**. Add `PATTE_FIREBASE_WEB_CONFIG` using the public web configuration JSON from step 1. Add `PATTE_FIREBASE_SERVICE_ACCOUNT` using the full private JSON from step 5. Keep all other existing variables. Save the variables. To test locally, set the same variables in your shell and run `npm start`.
2. In GitHub, create `deploy-v2.38.1` from `main`. Copy the **contents** of the extracted `patte-v2.38.1` folder to the repository root on that branch, including the Firebase files and `tests/`. Commit on the branch, open a pull request into `main`, and merge when ready. Never upload the service-account JSON or a local `.patte-data` directory.
3. In Render, open **Events** and wait for the deploy tied to that merged commit to show **Live**. Open the production **Ranked** page. Verify Google sign-in and email verification, save a profile, and test matchmaking with two accounts on Saat-Aath. Verify the bot option after 30 seconds. Finish the entire ranked bot match, then use **View bot results** on the table to open that game’s Bot Rating and match history. For Six & Safe, continue until someone wins the match at 100 points or above. The public player ladder tracks matches against people. In a private browser window, join a friend room using only a nickname and code.
4. Open **Groups** in the signed-in browser and create or open a group. Use **Invite friends → Copy group invite**, then paste the full link into a private window. Join there as a guest, save the rejoin code, and use it to rejoin from a new private session. Open a group table and finish a match. For a match with bots, select **Include bot-assisted** in the scorebook to check the result and **Play again** to check the saved setup.

The live queue and active rooms belong to the running Node instance. Use one Render instance. Free Render instances may sleep or restart. If the instance loses its local room files, interrupted matches may need to be replayed. Ratings and settled history persist in Firestore. Check **Firestore → Usage** during the beta. The server throttles ranked storage requests and holds unsaved results for retry while its room state is available. Local friend and solo play do not require Firebase. Remove the two ranked environment variables to disable sign-in and matchmaking at the next restart. The Firestore results remain in the project.

## Card guides and Premium

`/learn` is the card guide and the only page with an ad slot. `/premium` handles account and billing. Both ads and sales ship switched off. You can merge and deploy the code with the current Render settings to review the guide and unchanged game flows. The Premium page shows that checkout is closed. Confirm the deployed commit in **Render → patte → Events** before starting provider setup. The original Firebase project and server access also back Premium. This release needs no additional Firestore indexes.

### Launch the guide ad

1. In [AdSense](https://adsense.google.com/), add `patte.in` under **Sites** and choose the **ads.txt** verification method. In the existing Render service’s **Environment** tab, add `PATTE_ADSENSE_CLIENT` as `ca-pub-` followed by your 16-digit publisher ID. After that configuration deploys, open `https://patte.in/ads.txt` and confirm the publisher ID. Use **Verify** and **Request review** in AdSense. Wait for **Ready**. Leave **Auto ads** off.
2. Under **Ads → By ad unit**, make one display unit for the 300 × 250 placement. Copy its `data-ad-slot` number into `PATTE_ADSENSE_SLOT`. In **Privacy & messaging**, publish European regulations and applicable US state messages, enable consent mode for advertising purposes, and point them to `https://patte.in/privacy`. Put the Google Privacy & Messaging loader URL for the same publisher in `PATTE_GOOGLE_CMP_URL`. This looks like `https://fundingchoicesmessages.google.com/i/pub-YOUR_PUBLISHER_ID?ers=1`. Copy the actual URL from the provider’s tag. The Patte guide loads that tag and waits for consent signals before requesting an ad.
3. Add a monitored address in `PATTE_SUPPORT_EMAIL`. Add `PATTE_ADS_ENABLED=on` once the site is approved and the consent setup is ready. Check `/learn` in a signed-out window, consent and decline using AdSense’s messaging preview, and confirm in the browser’s **Network** tab that AdSense loads only on `/learn`. Check a friend-room invite, a ranked table, and a Poker table in fullscreen. Leave Poker and all table routes out of your AdSense placements.

### Test and launch Premium

1. In the [Razorpay dashboard](https://dashboard.razorpay.com/), select **Test Mode** and make a plan under **Subscriptions → Plans**. Use INR, a one-month interval, and your intended monthly price. Prepare a staging URL using this release. Configure Firebase sign-in for that hostname. Use a separate Firebase project for staging if you want staging accounts and results isolated from Patte’s live ladder.
2. Set the following variables on the staging Render service. Create a Razorpay Test Mode webhook pointed to `https://YOUR_STAGING_HOST/api/razorpay/webhook`. Use the same webhook secret in Razorpay and Render. Keep the API and webhook secrets private.

   | Render variable | Staging value |
   | --- | --- |
   | `PATTE_BILLING_MODE` | `test` |
   | `PATTE_RAZORPAY_KEY_ID` | The Razorpay `rzp_test_…` key ID |
   | `PATTE_RAZORPAY_KEY_SECRET` | Its key secret |
   | `PATTE_RAZORPAY_PLAN_ID` | Your test `plan_…` ID |
   | `PATTE_RAZORPAY_WEBHOOK_SECRET` | The webhook signing secret, at least 20 characters |
   | `PATTE_PREMIUM_CYCLES` | Monthly payments per subscription term, 12 by default |
   | `PATTE_PREMIUM_SALES` | `on` |
   | `PATTE_SUPPORT_EMAIL` | Your billing and privacy contact |

3. In the webhook settings, subscribe to `subscription.authenticated`, `subscription.activated`, `subscription.charged`, `subscription.completed`, `subscription.updated`, `subscription.pending`, `subscription.halted`, `subscription.cancelled`, `subscription.paused`, `subscription.resumed`, and `refund.processed`. On `/premium`, sign in with a test account, check the price, and follow the hosted checkout link using Razorpay’s test payment details. Return to `/premium` and confirm the paid-through date, receipt, and end-of-cycle cancellation. Repeat with a failed or abandoned checkout and a full refund. Use **Refresh billing status** to check recovery after a missed event. Test mode entitlements are kept apart from live ones.
4. Before accepting real payments, complete Razorpay’s merchant onboarding for the Patte site, confirm the subscription plan, fees, and the site’s customer-facing billing and refund terms. Configure separate **Live Mode** keys, a live monthly plan, and a live webhook to `https://patte.in/api/razorpay/webhook` with its own signing secret. On the production Render service set `PATTE_BILLING_MODE=live` with those values and keep `PATTE_PREMIUM_SALES` off while you verify the site. Switch `PATTE_PREMIUM_SALES=on` after the guide ad has been verified and you’re ready to accept purchases. Live purchases also require the guide ad configuration to be enabled. The final checkout price is fetched from Razorpay. The app collects no payment details itself.
5. Verify that paid, signed-in accounts load neither the Google consent script nor the ad script on `/learn`. Verify that a guest or free account with consent can reach the slot. Check a free friend-room join, a ranked match, and a full-screen table on desktop and mobile. Verify the exact deployed commit in Render for each rollout.

Set `PATTE_ADS_ENABLED=off` to remove the guide ad. Set `PATTE_PREMIUM_SALES=off` to pause new subscriptions while keeping existing billing status, webhooks, and cancellation available. Keep the live billing credentials and webhook running for existing subscribers. A hosted checkout link that has already been issued can remain usable until it expires. Manage customer payment disputes and refunds in Razorpay. A full refund removes access for that paid period after reconciliation.

## Patte Administration

### Set up an admin bookmark once

1. In **Render → patte → Environment**, keep `PATTE_ADMIN_PASSWORD` if you already use it. Set a unique password using your password manager if you are enabling admin for the first time.
2. Set `PATTE_ADMIN_PATH` to `/ops/` followed by a private bookmark name of 10–80 lowercase letters, numbers, or hyphens. Start the name with a letter or number. Do this in Render so the actual address stays out of GitHub. Add `PATTE_ADMIN_HOST=patte.in` if you open the dashboard on `https://patte.in`. Use the exact hostname you will bookmark, including `www` if applicable.
3. Save the settings and verify the `deploy-v2.38.1` merge is **Live** in **Render → patte → Events**. Open `https://patte.in` followed by your chosen path and bookmark it privately. The earlier `/admin` and `/api/admin` routes return 404 when the custom path is set. Existing password-only setups can still reach `/admin` directly until you set the new route. Admin is disabled without an admin password.
4. To require both your approved Google account and the admin password, enable Google sign-in in the same Firebase project used for rankings. In Firebase under **Authentication → Users**, copy the UID for your existing Google account. Set `PATTE_ADMIN_GOOGLE_UIDS` in Render to that UID. You can enter more than one UID separated by commas. Confirm you can sign in on the bookmark and that a normal player account cannot. Enable two-step verification on the Google account you approve. To recover from a mistyped host, path, or UID, correct its value in Render and wait for the configuration deploy.

The login page and its API are absent from public navigation and excluded from search indexing. The URL reduces incidental visits. The server password, optional approved Google account, rate limit and short session control access. A deployment or restart signs administrators out. For a stronger perimeter later, add Cloudflare Access in front of the admin hostname or path and configure the origin to validate its tokens. That setup is separate from this release.

### What the tabs control

| Tab | What you can do |
| --- | --- |
| Overview | See tables, online seats, queue counts, traffic totals when configured, and the current status of Firebase, ads and billing. Pause new friend or solo rooms, public or ranked matching, public reactions, Card Guides ads, or new Premium subscriptions. Publish or remove a timed homepage announcement. |
| Games | Set new-match availability, public matching and ranked matching per game. Edit casual rules and player help, undo a change, or restore the factory rules. Five recent rule versions per game are kept. Ranked rules remain fixed. |
| Tables | Search by room code or game and filter by type. Lock a friend room to new guests, mute or clear chat, or close a table. An active ranked table closed by an admin becomes a no-contest. A table saving a ranked result is left to settle. |
| Reports | Filter open, reviewed and dismissed reports. Review, dismiss, or reopen a report. |
| Changes | See the last 80 changes and download a copy of the current settings. |

Pausing new matches leaves ongoing matches playable. Locking invites lets existing guests rejoin. Closing a table is the separate, explicit action for ending it. Dashboard ads and checkout controls pause or resume the services you have already set up in Render. Existing Premium billing, webhooks, and cancellation keep running when you pause new purchases. Secrets, provider approvals, and plan prices are managed with the providers and in Render.

Dashboard settings, rules, notices, and the change history persist in Firestore when configured. If Firebase is disabled they live in the server’s local state file. Room moderation state and player reports follow the existing local room storage, so an ephemeral Render restart can clear them. Transactions on the dashboard wait for storage to reconnect. Current tables keep serving their game state during a reconnect.
