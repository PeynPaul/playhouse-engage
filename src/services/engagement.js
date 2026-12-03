import { localDay } from './date.js';
import { db, ensureMember } from '../db/database.js';
import { config } from '../config.js';
import { manilaDateKey } from './time.js';
import { getXpPolicy, calculateXpAward } from './xpPolicy.js';

export function recordMessage(guildId, userId, isServerTagHolder = false) {
  const now = Math.floor(Date.now() / 1000);
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date());
  ensureMember(guildId, userId);
  const member = db.prepare(`SELECT last_xp_at FROM members WHERE guild_id = ? AND user_id = ?`).get(guildId, userId);
  db.prepare(`UPDATE members SET message_count = message_count + 1, updated_at = CURRENT_TIMESTAMP
              WHERE guild_id = ? AND user_id = ?`).run(guildId, userId);

  if (now - member.last_xp_at < config.xpCooldownSeconds) return { awarded: 0, reason: 'cooldown' };

  const daily = db.prepare(`SELECT xp_awarded FROM daily_xp WHERE guild_id = ? AND user_id = ? AND day = ?`)
    .get(guildId, userId, today);
  const earned = daily?.xp_awarded || 0;
  const policy = getXpPolicy(isServerTagHolder);
  const remaining = Math.max(0, policy.dailyCap - earned);
  if (!remaining) return { awarded: 0, reason: 'daily-cap' };

  const roll = Math.floor(Math.random() * (config.xpMax - config.xpMin + 1)) + config.xpMin;
  const amount = calculateXpAward(roll, isServerTagHolder, remaining);
  const tx = db.transaction(() => {
    db.prepare(`UPDATE members SET xp = xp + ?, chat_xp = chat_xp + ?, last_xp_at = ?, updated_at = CURRENT_TIMESTAMP
                WHERE guild_id = ? AND user_id = ?`).run(amount, amount, now, guildId, userId);
    db.prepare(`INSERT INTO daily_xp (guild_id, user_id, day, xp_awarded) VALUES (?, ?, ?, ?)
                ON CONFLICT(guild_id, user_id, day) DO UPDATE SET xp_awarded = xp_awarded + excluded.xp_awarded`)
      .run(guildId, userId, today, amount);
  });
  tx();
  return { awarded: amount, reason: 'ok' };
}
