# Patte.in

Patte.in is a browser-based Indian card game site. The full edition includes ten games, solo play against bots, mixed private rooms, public matchmaking, and a rules dashboard.

## Play on your Mac

1. Stop the earlier prototype by pressing Control + C in its Terminal window.
2. Unzip this download. Open the new `patte-full` folder in Terminal. Type `cd` followed by a space, drag the folder from Finder into Terminal, then press Return.
3. Run `node app.mjs`. When you see “Patte is ready,” leave Terminal open.
4. Open http://localhost:3000. Enter a nickname, choose a game, and click **Play with bots**.

The same Node.js installation used for the prototype works. The app starts without installing packages. Try a private table by inviting another browser profile, or use **Add bot** to fill the remaining places. To let people on different networks play together, deploy the website first.

## Configure the rules on your Mac

Stop the server with Control + C. Restart it with `PATTE_ADMIN_PASSWORD='choose-your-own-password' node app.mjs`, substituting a password of your choice. Open http://localhost:3000/admin and sign in. Save a rules change to make it the default for new matches. Use **Restore previous version** to undo the last change. The help text is editable separately from gameplay settings.

The dashboard lets you close rooms, review player reports, and pause new rooms or public matchmaking for individual games. Guest players use nicknames. The server keeps the rooms, settings, and reports in a private data directory. Inactive rooms expire after four hours.

## Hosting

1. Put the files in a **private Git repository** that you own. The supplied ignore file excludes local game data and environment files.
2. For an invited rehearsal, create a Render Node.js web service in Singapore. Use `node --check app.mjs` as the build command and `node app.mjs` as the start command. Share Render’s temporary address with your testers. Test at least one match between devices on separate networks. A free rehearsal can sleep while idle and may lose local rooms during an instance restart.
3. For launch, use the included `render.yaml` as a Render Blueprint, or copy its settings into an existing service. It specifies Starter compute and a 1 GB persistent disk. Review the current charges in your account before provisioning it. Enter a unique admin password when asked. Keep it in your password manager.
4. Add `patte.in` under Custom Domains once you control it. Apply the DNS record Render shows at your registrar. Wait until HTTPS works. The HTTPS site serves the browser interface and sends each seat only the game state it can see.
5. Before sharing widely, verify an invite, a public match, a mid-hand refresh, an admin edit, and a service restart with a live room. Test mobile Safari and Chrome. Check usage and latency after the beta before increasing capacity. The current app is designed for one server instance.

Game engines, hidden cards, bot decisions, and credential configuration live on the server. Visitors can inspect the HTML, CSS, and browser JavaScript their browser downloads. Production traffic uses HTTPS, and the admin cookie is HTTP-only. Keep the repository and disk backups private.

## Game defaults

| Game | Default match rules and admin settings |
|---|---|
| Saat-Aath | Two players. Quotas 7 and 8. Each surplus trick earns one point. First to 10. Fresh shuffle, alternating dealer, and no card pulling. Admin can change the winning score. |
| Pach-Teen-Do | Three players. Quotas 5, 3, and 2. Surplus earns points and governs the next hand’s blind exchanges. Exchanges start at the new dealer’s right, and the pulled card cannot be returned on that exchange. First to 10. Admin can change the goal, top-sevens rule, and exchange toggle. |
| Badaam Saat | Three to six. Play outward from the sevens. When any player reaches 100 penalty points, the lowest total wins. Admin can change the penalty limit. |
| Indian Rummy | Two to six. Two decks, printed jokers, and a cut joker. Choose a finish card and declare. The server finds valid groups automatically. First drop is 20, middle drop 40, and wrong declaration 80. The discard pile is recycled while preserving its top card. The hand closes after 160 draws to bound repeated recycling. Admin can change the hand count and drop penalties. |
| Mendhikot | Four in partnerships. Choose Band Hukum from the first five. Captured tens decide the result, with tricks breaking a tie. Dealer movement follows the outcome. A team wins the match after three hand wins by default. Admin can change that target. |
| Challenge | Three to eight. Two decks from six players. An A♠ holder opens, chosen at random if two seats hold one. The default challenge window is five seconds. Admin can change the window and match target. |
| Bhikar-Savkar | Two to six blind packets. Court-card penalties transfer on a new court card. The first player to collect the deck wins. The largest packet wins if the move limit is reached. Admin can change the limit and the match target. |
| Zhabbu | Three to six. A♠ opens. The highest card of the led suit picks up on a suit break. If the winner of a clean trick goes out, the next active player leads. Admin can change the number of hands. |
| Gulam Chor | Three to six. Default 49-card deck with J♠ unmatched. A player draws from a neighbouring hidden fan, with pairs discarded automatically. Admin can enable the 51-card variant or change the number of hands. |
| Ladis | Four in partnerships. Start with 4 Kalya per team and a base of 1. Alternating captains can raise to 4, 8, or 16. A 4–4 after a dealing-team counter-call leaves the debt unchanged by default. First debt clearance wins by default. Admin can change the opening debt, base, clearance target, and tie settlement. |

Bots use one built-in difficulty per game. Public queues fill leftover seats with bots only when the waiting group has opted in and waited at least 20 seconds. A bot covers a seat after 90 seconds away during a hand, and a returning player can reclaim it from the same browser.
