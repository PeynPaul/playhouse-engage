# PlayHouse Leveling Bot

## XP rewards
- Chat: 5 XP per eligible message, with a 2-minute per-member cooldown.
- Announcement reaction: 15 XP once per member per announcement message.
- Voice: 10 XP every 5 minutes in configured voice channels or configured parent categories (including Join-to-Create temporary voice rooms).
- Voice XP requires at least two non-bot, non-deaf members in the same voice channel.
- Members can move between temporary rooms in a configured category and continue earning on the normal per-member 5-minute cooldown.
- No daily XP cap.

## Level milestones
Levels 1–100 use a gradually increasing XP curve. Exact milestone totals: Level 5 = 550 XP; Level 10 = 1,800 XP; Level 25 = 9,300 XP; Level 50 = 34,300 XP; Level 100 = 131,175 XP.

## Commands
- `/rank [member]`
- `/leaderboard`
- `/xp-reset-server confirm` — reset XP for every member (requires confirmation).
- `/xp-reset-member member confirm` — reset one member's XP (requires confirmation).
- `/xp-give-member member amount` — add XP to one member.
- `/xp-give-role role amount` — add the specified XP to every human member with a role.
- `/level-config`
- `/level-channel type action channel` — for voice XP, choose either a voice channel or its parent category.
- `/level-announcement-channel channel`
- `/level-milestone-role level role`

Milestone roles replace the previous configured milestone role. Configure channel and role settings directly in Discord; they persist in SQLite.

## Railway and Discord setup
Set `DISCORD_TOKEN`, `DISCORD_CLIENT_ID`, and `DISCORD_GUILD_ID` in Railway. Keep the token secret. The bot auto-registers guild slash commands at startup.
Enable the Server Members privileged intent. Grant View Channels, Send Messages, Embed Links, Read Message History, and Manage Roles. Move the bot role above all milestone roles.

## Data
SQLite remains at `data/playhouse-engage.sqlite`. Existing member XP is preserved. The former points/shop/social quest commands are removed from the bot interface. Back up the Railway volume before deploying.


## Official Server Tag role automation
- Configure with `/server-tag-role set role:@Role` (requires Manage Server).
- The bot checks the official Discord Server Tag identity, not nickname text.
- Members displaying the PlayHouse Server Tag receive the configured role; the role is removed when they stop displaying it or switch their primary tag.
- Run `/server-tag-role sync` to reconcile existing members. The bot also performs a sync on startup when a role is configured.
- Requires the Server Members intent and the bot's Manage Roles permission. Move the bot's highest role above the role it manages.
- Uses Discord.js `UserUpdate` data (`primaryGuild.identityGuildId` and `primaryGuild.identityEnabled`) to detect the official tag identity.
