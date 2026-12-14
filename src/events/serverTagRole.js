import { Events, PermissionFlagsBits } from 'discord.js';
import { db } from '../db/database.js';
import { config } from '../config.js';

db.exec(`
CREATE TABLE IF NOT EXISTS server_tag_role_settings (
  guild_id TEXT PRIMARY KEY,
  role_id TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
`);

export function getServerTagRole(guildId) {
  return db.prepare('SELECT role_id FROM server_tag_role_settings WHERE guild_id=?').get(guildId)?.role_id || null;
}

export function setServerTagRole(guildId, roleId) {
  db.prepare(`INSERT INTO server_tag_role_settings(guild_id,role_id) VALUES(?,?)
    ON CONFLICT(guild_id) DO UPDATE SET role_id=excluded.role_id, updated_at=CURRENT_TIMESTAMP`)
    .run(guildId, roleId);
}

async function applyTagRole(member, user = member.user) {
  const roleId = getServerTagRole(member.guild.id);
  if (!roleId) return 'unconfigured';

  const role = member.guild.roles.cache.get(roleId);
  if (!role) {
    console.error(`Configured Server Tag role ${roleId} no longer exists in guild ${member.guild.id}.`);
    return 'missing-role';
  }

  const primaryGuild = user.primaryGuild;
  const wearsThisServerTag =
    primaryGuild?.identityGuildId === member.guild.id &&
    primaryGuild?.identityEnabled === true;
  const alreadyHasRole = member.roles.cache.has(roleId);

  if (wearsThisServerTag && !alreadyHasRole) {
    await member.roles.add(role, 'Member is displaying this server’s official Server Tag');
    return 'added';
  }
  if (!wearsThisServerTag && alreadyHasRole) {
    await member.roles.remove(role, 'Member is no longer displaying this server’s official Server Tag');
    return 'removed';
  }
  return 'unchanged';
}

export async function syncServerTagMembers(guild) {
  const roleId = getServerTagRole(guild.id);
  if (!roleId) throw new Error('Set a Server Tag role first with /server-tag-role set.');

  const me = await guild.members.fetchMe();
  const role = guild.roles.cache.get(roleId);
  if (!role) throw new Error('The configured role no longer exists. Set a new role.');
  if (role.managed || role.position >= me.roles.highest.position) {
    throw new Error('Move the bot’s highest role above the configured Server Tag role, then try again.');
  }
  if (!me.permissions.has(PermissionFlagsBits.ManageRoles)) {
    throw new Error('The bot needs the Manage Roles permission.');
  }

  const members = await guild.members.fetch();
  const counts = { added: 0, removed: 0, unchanged: 0, failed: 0 };
  for (const member of members.values()) {
    if (member.user.bot) continue;
    try {
      const result = await applyTagRole(member);
      if (Object.hasOwn(counts, result)) counts[result]++;
    } catch (error) {
      counts.failed++;
      console.error(`Could not sync Server Tag role for ${member.id}:`, error);
    }
  }
  return { total: members.size, ...counts };
}

export function registerServerTagRole(client) {
  client.on(Events.UserUpdate, async (_oldUser, newUser) => {
    try {
      const guild = client.guilds.cache.get(config.guildId);
      if (!guild || !getServerTagRole(guild.id)) return;
      const member = guild.members.cache.get(newUser.id)
        || await guild.members.fetch(newUser.id).catch(() => null);
      if (!member || member.user.bot) return;
      await applyTagRole(member, newUser);
    } catch (error) {
      console.error('Server Tag role update failed:', error);
    }
  });

  client.on(Events.GuildMemberAdd, async member => {
    if (member.guild.id !== config.guildId || member.user.bot) return;
    try {
      await applyTagRole(member);
    } catch (error) {
      console.error(`Could not assign Server Tag role to new member ${member.id}:`, error);
    }
  });
}
