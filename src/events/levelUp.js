import { EmbedBuilder } from 'discord.js';
import { getAnnouncementChannel, getMilestoneRoles } from '../services/leveling.js';

const milestoneLevels = [5, 10, 25, 50, 100];

export async function announceLevelUp(client, guild, member, result) {
  const reached = milestoneLevels.filter(level => result.oldLevel < level && result.newLevel >= level);
  const milestone = reached.length ? Math.max(...reached) : null;
  if (milestone) {
    const configuredRoles = getMilestoneRoles(guild.id);
    const target = configuredRoles.find(item => item.level === milestone);
    try {
      if (target) {
        const allRoleIds = configuredRoles.map(item => item.role_id);
        const removeIds = allRoleIds.filter(id => id !== target.role_id && member.roles.cache.has(id));
        if (removeIds.length) await member.roles.remove(removeIds, 'PlayHouse level milestone role replacement');
        if (!member.roles.cache.has(target.role_id)) await member.roles.add(target.role_id, 'Reached PlayHouse level milestone');
      }
    } catch (error) {
      console.error('Milestone role update failed:', error);
    }
  }

  const channelId = getAnnouncementChannel(guild.id);
  if (!channelId) return;
  try {
    const channel = await client.channels.fetch(channelId);
    if (!channel?.isTextBased() || channel.guildId !== guild.id) return;
    const title = milestone ? `🎉 Level ${milestone} Milestone!` : '⬆️ Level Up!';
    const embed = new EmbedBuilder().setColor(0xF97316).setTitle(title)
      .setDescription(`Congratulations ${member}! You reached **Level ${result.newLevel}**.`)
      .addFields({ name: 'Total XP', value: result.totalXp.toLocaleString(), inline: true })
      .setThumbnail(member.displayAvatarURL()).setTimestamp();
    await channel.send({ embeds: [embed] });
  } catch (error) {
    console.error('Level-up announcement failed:', error);
  }
}
