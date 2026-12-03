import { localDay } from './date.js';
import { db, ensureMember } from '../db/database.js';\nimport { manilaDateKey } from './time.js';

export function getProfile(guildId, userId) {
  ensureMember(guildId, userId);
  return db.prepare(`SELECT * FROM members WHERE guild_id = ? AND user_id = ?`).get(guildId, userId);
}

export function getLeaderboard(guildId, limit = 10) {
  return db.prepare(`
    SELECT user_id, xp, points, message_count
    FROM members WHERE guild_id = ?
    ORDER BY xp DESC, message_count DESC LIMIT ?
  `).all(guildId, limit);
}

export function awardPoints(guildId, userId, amount, reason, actorId) {
  if (!Number.isInteger(amount) || amount <= 0 || amount > 100000) {
    throw new Error('Amount must be a whole number between 1 and 100,000.');
  }
  ensureMember(guildId, userId);
  const update = db.transaction(() => {
    db.prepare(`UPDATE members SET points = points + ?, updated_at = CURRENT_TIMESTAMP
                WHERE guild_id = ? AND user_id = ?`).run(amount, guildId, userId);
    db.prepare(`INSERT INTO point_ledger (guild_id, user_id, amount, reason, actor_id)
                VALUES (?, ?, ?, ?, ?)`).run(guildId, userId, amount, reason.slice(0, 250), actorId);
  });
  update();
}

export function claimDaily(guildId, userId, points) {
  ensureMember(guildId, userId);
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date());
  const member = getProfile(guildId, userId);
  if (member.last_daily_at === today) return { ok: false, balance: member.points };
  const claim = db.transaction(() => {
    db.prepare(`UPDATE members SET points = points + ?, last_daily_at = ?, updated_at = CURRENT_TIMESTAMP
                WHERE guild_id = ? AND user_id = ?`).run(points, today, guildId, userId);
    db.prepare(`INSERT INTO point_ledger (guild_id, user_id, amount, reason, actor_id)
                VALUES (?, ?, ?, ?, ?)`).run(guildId, userId, points, 'Daily claim', 'SYSTEM');
  });
  claim();
  return { ok: true, balance: getProfile(guildId, userId).points };
}
