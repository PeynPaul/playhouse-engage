import { db, ensureMember } from '../db/database.js';
import { config } from '../config.js';

const anchors = [
  [1, 0], [5, 550], [10, 1800], [15, 3675], [20, 6175], [25, 9300],
  [30, 13050], [40, 22675], [50, 34300], [60, 48425], [70, 64550],
  [80, 82675], [90, 105300], [100, 131175]
];

export function xpForLevel(level) {
  const target = Math.max(1, Math.min(100, Math.floor(level)));
  let i = 0;
  while (i < anchors.length - 1 && anchors[i + 1][0] < target) i++;
  const [l1, x1] = anchors[i];
  const [l2, x2] = anchors[Math.min(i + 1, anchors.length - 1)];
  if (l1 === l2) return x1;
  return Math.round(x1 + ((x2 - x1) * (target - l1)) / (l2 - l1));
}

export function levelForXp(xp) {
  let low = 1, high = 100;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (xp >= xpForLevel(mid)) low = mid;
    else high = mid - 1;
  }
  return low;
}

export function getMember(guildId, userId) {
  ensureMember(guildId, userId);
  return db.prepare('SELECT * FROM members WHERE guild_id=? AND user_id=?').get(guildId, userId);
}

export function getLeaderboard(guildId, limit = 10) {
  return db.prepare('SELECT user_id,xp FROM members WHERE guild_id=? ORDER BY xp DESC LIMIT ?').all(guildId, limit);
}

export function getChannels(guildId, type) {
  return db.prepare('SELECT channel_id FROM level_channels WHERE guild_id=? AND channel_type=? ORDER BY channel_id')
    .all(guildId, type).map(row => row.channel_id);
}

export function setChannel(guildId, channelId, type, add) {
  if (add) db.prepare('INSERT OR IGNORE INTO level_channels (guild_id,channel_id,channel_type) VALUES (?,?,?)').run(guildId, channelId, type);
  else db.prepare('DELETE FROM level_channels WHERE guild_id=? AND channel_id=? AND channel_type=?').run(guildId, channelId, type);
}

export function setAnnouncementChannel(guildId, channelId) {
  db.prepare(`INSERT INTO level_settings (guild_id,setting_key,setting_value) VALUES (?,'announcement_channel',?)
    ON CONFLICT(guild_id,setting_key) DO UPDATE SET setting_value=excluded.setting_value`).run(guildId, channelId);
}

export function getAnnouncementChannel(guildId) {
  return db.prepare("SELECT setting_value FROM level_settings WHERE guild_id=? AND setting_key='announcement_channel'").get(guildId)?.setting_value || null;
}

export function setMilestoneRole(guildId, level, roleId) {
  db.prepare(`INSERT INTO level_milestone_roles (guild_id,level,role_id) VALUES (?,?,?)
    ON CONFLICT(guild_id,level) DO UPDATE SET role_id=excluded.role_id`).run(guildId, level, roleId);
}

export function getMilestoneRoles(guildId) {
  return db.prepare('SELECT level,role_id FROM level_milestone_roles WHERE guild_id=? ORDER BY level').all(guildId);
}

export function awardXp(guildId, userId, amount, source) {
  ensureMember(guildId, userId);
  const before = getMember(guildId, userId);
  const oldLevel = levelForXp(before.xp);
  const column = source === 'chat' ? 'chat_xp' : source === 'voice' ? 'voice_xp' : source === 'reaction' ? 'reaction_xp' : null;
  if (column) {
    db.prepare(`UPDATE members SET xp=xp+?, ${column}=${column}+?, updated_at=CURRENT_TIMESTAMP WHERE guild_id=? AND user_id=?`)
      .run(amount, amount, guildId, userId);
  } else {
    db.prepare('UPDATE members SET xp=xp+?, updated_at=CURRENT_TIMESTAMP WHERE guild_id=? AND user_id=?')
      .run(amount, guildId, userId);
  }
  const after = getMember(guildId, userId);
  return { amount, oldLevel, newLevel: levelForXp(after.xp), totalXp: after.xp };
}

export function awardChatXp(guildId, userId) {
  const now = Math.floor(Date.now() / 1000);
  ensureMember(guildId, userId);
  const member = getMember(guildId, userId);
  db.prepare('UPDATE members SET message_count=message_count+1 WHERE guild_id=? AND user_id=?').run(guildId, userId);
  if (now - member.last_xp_at < config.chatCooldownSeconds) return null;
  db.prepare('UPDATE members SET last_xp_at=? WHERE guild_id=? AND user_id=?').run(now, guildId, userId);
  return awardXp(guildId, userId, config.chatXp, 'chat');
}

export function awardVoiceXp(guildId, userId) {
  const now = Math.floor(Date.now() / 1000);
  ensureMember(guildId, userId);
  const member = getMember(guildId, userId);
  if (now - member.last_voice_xp_at < config.voiceXpIntervalSeconds) return null;
  db.prepare('UPDATE members SET last_voice_xp_at=? WHERE guild_id=? AND user_id=?').run(now, guildId, userId);
  return awardXp(guildId, userId, config.voiceXp, 'voice');
}

export function awardReactionXp(guildId, userId, messageId) {
  const insert = db.prepare('INSERT OR IGNORE INTO reaction_xp_claims (guild_id,user_id,message_id) VALUES (?,?,?)')
    .run(guildId, userId, messageId);
  if (!insert.changes) return null;
  return awardXp(guildId, userId, config.reactionXp, 'reaction');
}

export function profileEmbedData(guildId, userId) {
  const member = getMember(guildId, userId);
  const level = levelForXp(member.xp);
  return {
    level, xp: member.xp, chatXp: member.chat_xp, voiceXp: member.voice_xp,
    reactionXp: member.reaction_xp, currentLevelXp: xpForLevel(level),
    nextLevelXp: level < 100 ? xpForLevel(level + 1) : null,
    progress: level >= 100 ? 100 : Math.floor(((member.xp - xpForLevel(level)) / (xpForLevel(level + 1) - xpForLevel(level))) * 100)
  };
}


export function resetMemberXp(guildId, userId) {
  ensureMember(guildId, userId);
  db.prepare(`UPDATE members SET xp=0, chat_xp=0, voice_xp=0, reaction_xp=0,
    last_xp_at=0, last_voice_xp_at=0, updated_at=CURRENT_TIMESTAMP
    WHERE guild_id=? AND user_id=?`).run(guildId, userId);
}

export function resetServerXp(guildId) {
  return db.prepare(`UPDATE members SET xp=0, chat_xp=0, voice_xp=0, reaction_xp=0,
    last_xp_at=0, last_voice_xp_at=0, updated_at=CURRENT_TIMESTAMP WHERE guild_id=?`).run(guildId).changes;
}

export function awardAdminXp(guildId, userId, amount) {
  return awardXp(guildId, userId, amount, 'admin');
}
