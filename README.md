# PlayHouse Engage — starter foundation

A custom Discord engagement bot for PlayHouse. This first build includes:
- Message activity XP with per-user cooldown and daily XP cap
- Member profile and server leaderboard
- Daily points claim
- Starter missions list
- Admin-only point awards
- SQLite persistence for local development

## Requirements
- Node.js 20.11+
- A Discord application and bot token
- A PlayHouse server where you can install the bot

## 1. Create the Discord application
1. Open https://discord.com/developers/applications
2. Create an application named **PlayHouse Engage**.
3. Open **Bot**, create/reset the bot token, and keep it private.
4. Open **Installation** and configure Guild Install with the `bot` and `applications.commands` scopes.
5. Give it only the permissions it needs initially: View Channels, Send Messages, Embed Links, Read Message History, and Use Application Commands.
6. Copy the Application ID and bot token.
7. Copy the PlayHouse server ID (enable Developer Mode in Discord, then right-click the server icon and choose Copy Server ID).

This starter does not read message text. It counts eligible message events, so the Message Content privileged intent is not needed for its current XP feature. If later modules need to inspect message content or member join/leave events, enable only the required privileged intents in the Developer Portal.

## 2. Configure
```bash
npm install
cp .env.example .env
```
Fill in `DISCORD_TOKEN`, `DISCORD_CLIENT_ID`, and `DISCORD_GUILD_ID`.

## 3. Register slash commands
```bash
npm run deploy:commands
```

## 4. Start the bot
```bash
npm start
```

## Starter commands
- `/profile [member]`
- `/leaderboard`
- `/daily`
- `/missions`
- `/admin-award member amount reason`

## Important
- Never share your bot token or put `.env` in GitHub.
- Keep the bot in a private test server until commands and permissions are verified.
- SQLite is used to make the starter easy to run. Before a larger public rollout, migrate to PostgreSQL and add backups, migrations, dashboard authentication, rate limiting, and audit review.
- XP is awarded for message events, not message content. A cooldown and daily cap reduce spam incentives, but staff should tune these values to fit PlayHouse.
- Social tasks (X, referrals, external campaigns), voice rewards, raffle draws, wallet integrations and cash/crypto payouts are planned modules, not yet active in this starter.


## Social Quest (manual verification, no X API)
- Admins create campaigns with an X post URL and point values for likes, reposts, replies, plus an all-actions bonus.
- Members submit their X username, selected actions, and a public proof URL using `/social-submit`.
- Staff inspect the proof and the actual X post, then approve or reject each submission.
- Approval automatically credits the member's points and writes to the point ledger.
- A member can submit only once per campaign; claims are unique by campaign and Discord user.
- Commands: `/social-create`, `/social-quests`, `/social-submit`, `/social-pending`, `/social-review`, `/social-leaderboard`.
- This module does not call X APIs, scrape X, or log into X accounts. Proof is reviewed by staff and screenshots/links are not independently authenticated.
