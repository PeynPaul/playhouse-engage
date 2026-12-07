import { Events } from 'discord.js';
import { awardReactionXp, getChannels } from '../services/leveling.js';
import { announceLevelUp } from './levelUp.js';

export function registerReactionXp(client) {
  client.on(Events.MessageReactionAdd, async (reaction, user) => {
    try {
      if (user.bot) return;
      if (reaction.partial) await reaction.fetch();
      if (reaction.message.partial) await reaction.message.fetch();
      const message = reaction.message;
      if (!message.guild || !getChannels(message.guild.id, 'reaction').includes(message.channelId)) return;
      const member = await message.guild.members.fetch(user.id);
      const result = awardReactionXp(message.guild.id, user.id, message.id);
      if (result?.newLevel > result.oldLevel) await announceLevelUp(client, message.guild, member, result);
    } catch (error) {
      console.error('Reaction XP error:', error);
    }
  });
}
