import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

fs.mkdirSync('data', { recursive: true });
export const db = new Database(path.resolve('data/playhouse-engage.sqlite'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS members (
  guild_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  xp INTEGER NOT NULL DEFAULT 0,
  points INTEGER NOT NULL DEFAULT 0,
  message_count INTEGER NOT NULL DEFAULT 0,
  last_xp_at INTEGER NOT NULL DEFAULT 0,
  last_daily_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (guild_id, user_id)
);
CREATE TABLE IF NOT EXISTS daily_xp (
  guild_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  day TEXT NOT NULL,
  xp_awarded INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (guild_id, user_id, day)
);
CREATE TABLE IF NOT EXISTS point_ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  amount INTEGER NOT NULL,
  reason TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS missions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  reward_points INTEGER NOT NULL DEFAULT 0,
  mission_type TEXT NOT NULL DEFAULT 'manual',
  active INTEGER NOT NULL DEFAULT 1,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS mission_claims (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  mission_id INTEGER NOT NULL REFERENCES missions(id),
  guild_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  proof TEXT,
  reviewed_by TEXT,
  reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(mission_id, user_id)
);
CREATE TABLE IF NOT EXISTS reward_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  cost_points INTEGER NOT NULL,
  stock INTEGER,
  active INTEGER NOT NULL DEFAULT 1,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS reward_redemptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id INTEGER NOT NULL REFERENCES reward_items(id),
  guild_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
`);

// Track XP earned from chat and voice separately for profile breakdowns.
const xpSourceColumns = db.prepare('PRAGMA table_info(members)').all().map(column => column.name);
if (!xpSourceColumns.includes('chat_xp')) db.exec('ALTER TABLE members ADD COLUMN chat_xp INTEGER NOT NULL DEFAULT 0');
if (!xpSourceColumns.includes('voice_xp')) db.exec('ALTER TABLE members ADD COLUMN voice_xp INTEGER NOT NULL DEFAULT 0');

// Add voice XP timestamp safely for existing persistent databases.
const memberColumns = db.prepare(`PRAGMA table_info(members)`).all().map(column => column.name);
if (!memberColumns.includes('last_voice_xp_at')) {
  db.exec(`ALTER TABLE members ADD COLUMN last_voice_xp_at INTEGER NOT NULL DEFAULT 0`);
}

export function ensureMember(guildId, userId) {
  db.prepare(`INSERT OR IGNORE INTO members (guild_id, user_id) VALUES (?, ?)`).run(guildId, userId);
}


// Social Quest: submissions are reviewed by staff; no X API or scraping is used.
db.exec(`
CREATE TABLE IF NOT EXISTS social_campaigns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL,
  title TEXT NOT NULL,
  post_url TEXT NOT NULL,
  like_points INTEGER NOT NULL DEFAULT 0,
  repost_points INTEGER NOT NULL DEFAULT 0,
  comment_points INTEGER NOT NULL DEFAULT 0,
  bonus_points INTEGER NOT NULL DEFAULT 0,
  ends_at TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS social_claims (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id INTEGER NOT NULL REFERENCES social_campaigns(id),
  guild_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  x_username TEXT NOT NULL,
  actions TEXT NOT NULL,
  proof_url TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  awarded_points INTEGER NOT NULL DEFAULT 0,
  reviewed_by TEXT,
  reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(campaign_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_social_claims_pending ON social_claims(guild_id,status,created_at);
CREATE INDEX IF NOT EXISTS idx_social_claims_campaign ON social_claims(guild_id,campaign_id,status);
`);


// Add direct X reply URL to Social Quest submissions without affecting existing claims.
const socialClaimColumns = db.prepare('PRAGMA table_info(social_claims)').all().map(column => column.name);
if (!socialClaimColumns.includes('comment_url')) {
  db.exec('ALTER TABLE social_claims ADD COLUMN comment_url TEXT');
}
